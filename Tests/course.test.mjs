import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

const { all, sessions, projects, lessonDatabase } = vm.runInNewContext(
  readFileSync("Src/wwwroot/curriculum.js", "utf8") + ";({all,sessions,projects,lessonDatabase})",
);
const host = process.env.ATLAS_URL || "http://127.0.0.1:5086";
async function api(path, method = "POST", data) {
  const response = await fetch(host + "/api/" + path, {
    method,
    headers: { "X-Atlas": "studio", "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const body = await response.text();
  assert.ok(response.ok, path + " " + body.slice(0, 200));
  return body ? JSON.parse(body) : null;
}
const run = async (lab, session, sql, options = {}) =>
  await api(lab + "/execute", "POST", { session, sql, ...options });
const close = async (key) => await api("sessions/" + key, "DELETE");
const reset = async (lab) => await api(lab + "/reset");
function check(r) {
  assert.equal(r.error, null, JSON.stringify([r.number, r.line, r.error]));
}
async function isolated(lab, sql) {
  const key = randomUUID();
  try {
    const r = await run(lab, key, sql);
    check(r);
    return r;
  } finally {
    await close(key);
  }
}
async function pair(id, lab) {
  const A = randomUUID(),
    B = randomUUID(),
    steps = sessions[id];
  const step = async (i) => await run(lab, steps[i][0] === "A" ? A : B, steps[i][1]);
  try {
    if (id === "4-6") {
      check(await step(0));
      check(await step(1));
      const a = step(2);
      await delay(350);
      const results = await Promise.all([a, step(3)]);
      assert.equal(results.filter((r) => r.number === 1205).length, 1);
      check(results.find((r) => r.number !== 1205));
      for (const conn of [A, B]) check(await run(lab, conn, steps[4][1]));
    } else {
      const values = [];
      for (let i = 0; i < steps.length; i++) {
        let r = await step(i);
        check(r);
        if (r.results.length) values.push(Number(r.results[0].rows[0][0]));
      }
      assert.deepEqual(values, { "4-3": [0, 1000], "4-4": [3, 4], "4-5": [1000, 800] }[id]);
    }
  } finally {
    await Promise.all([close(A), close(B)]);
  }
}

test("SQL Server curriculum", async (t) => {
  assert.equal(all.length, 73);
  for (const lab of ["SqlLearning", "ConcurrencyLab", "ArchitectureLab"]) await reset(lab);
  for (const l of all)
    await t.test(l.id + " " + l.title, async () => {
      const lab = lessonDatabase(l.id);
      if (["3-1", "4-3", "5-6"].includes(l.id)) await reset(lab);
      if (sessions[l.id]) return await pair(l.id, lab);
      const r = await isolated(lab, l.sql);
      if (l.id === "1-1")
        assert.deepEqual(r.results[0].rows, [
          [1, 1],
          [2, 2],
        ]);
      if (l.id === "3-1") assert.ok(r.plans.length);
      if (l.id === "5-6") assert.equal(r.results.at(-1).rows[0]?.[1], "Ali");
      if (l.id === "5-2") assert.equal(r.results[0].rows[0][1], "Idle");
    });
  await reset("SqlLearning");
  for (const [name, , sql] of projects)
    await t.test("Project " + name, async () => {
      await isolated("SqlLearning", sql);
    });
});
test("Lab HTTP contract", async (t) => {
  const db = "SqlLearning";
  await t.test("reject invalid and cross-origin requests", async () => {
    for (const [path, headers, code] of [
      ["SqlLearning/schema", {}, 403],
      ["SqlLearning/schema", { "X-Atlas": "studio", Origin: "https://example.net" }, 403],
      ["master/schema", { "X-Atlas": "studio" }, 400],
    ])
      assert.equal((await fetch(host + "/api/" + path, { headers })).status, code);
    for (const language of ["fa", "en"]) {
      const response = await fetch(host + "/api/SqlLearning/execute", {
        method: "POST",
        headers: { "X-Atlas": "studio", "Content-Type": "application/json", "Accept-Language": language },
        body: JSON.stringify({ session: randomUUID(), sql: " " }),
      });
      assert.equal(response.status, 400);
      assert.equal(/[\u0600-\u06ff]/.test((await response.json()).error), language === "fa");
    }
  });
  await t.test("student is not sysadmin and cannot edit a second lab", async () => {
    const result = await isolated(db, "SELECT IS_SRVROLEMEMBER('sysadmin'),HAS_DBACCESS('NovaRetail')");
    assert.deepEqual(result.results[0].rows, [[0, 0]]);
  });
  await t.test("GO ignores strings and nested comments, preserves line numbers and PRINT", async () => {
    const key = randomUUID();
    try {
      const r = await run(
        db,
        key,
        "SELECT 'first\nGO\nlast';\n/* /* nested */\nGO\n*/\nGO\nPRINT 'done'; SELECT 2;\nGO 2\nSELECT )",
      );
      assert.equal(r.results.length, 3);
      assert.equal(r.number, 102);
      assert.equal(r.line, 10);
      assert.equal(r.messages.filter((s) => s.includes("done")).length, 2);
    } finally {
      await close(key);
    }
  });
  await t.test("temp table survives GO, disconnect rolls back an unfinished transfer", async () => {
    const key = randomUUID();
    try {
      check(
        await run(
          db,
          key,
          "SELECT 1 AS N INTO #OnlyHere;\nGO\nBEGIN TRAN; UPDATE Accounts SET Balance=12 WHERE Id=1;",
        ),
      );
      const r = await run(db, key, "SELECT * FROM #OnlyHere");
      assert.equal(r.transactions, 1);
      assert.equal(r.results[0].rows[0][0], 1);
    } finally {
      await close(key);
    }
    assert.equal(
      Number((await isolated(db, "SELECT Balance FROM Accounts WHERE Id=1")).results[0].rows[0][0]),
      1000,
    );
  });
  await t.test("schema and retail integrity", async () => {
    const schema = await api("NovaRetail/schema", "GET");
    assert.ok(schema.rows.some((row) => row[1] === "Orders" && row[5] === "Customers"));
    const r = await isolated(
      "NovaRetail",
      `SELECT COUNT(*) FROM Orders;
    SELECT COUNT(*) FROM OrderItems;
    SELECT COUNT(*) FROM Refunds;
    SELECT COUNT(*) FROM Orders o LEFT JOIN (
      SELECT OrderId, SUM(Amount) AS Paid FROM Payments WHERE Status='Captured' GROUP BY OrderId
    ) p ON p.OrderId=o.Id WHERE o.Status='Paid' AND ISNULL(p.Paid,0)<>o.Amount;`,
    );
    assert.deepEqual(
      r.results.map((g) => g.rows[0][0]),
      [500000, 2000000, 45000, 0],
    );
  });
  await t.test("all challenge reference queries fit the result window", async () => {
    const tasks = vm.runInNewContext(
      readFileSync("Src/wwwroot/studio.js", "utf8").split("let editor")[0] + ";tasks",
    );
    for (const [, , , sql] of tasks) {
      const r = await isolated("NovaRetail", sql);
      assert.ok(r.results[0].rows.length > 0 && !r.results[0].cut);
    }
  });
  await t.test("disconnect cancels a running operation, same-tab concurrency is rejected", async () => {
    const key = randomUUID();
    const pending = run(db, key, "WAITFOR DELAY '00:00:15'; SELECT 1;").then(
      () => false,
      () => true,
    );
    await delay(500);
    await assert.rejects(run(db, key, "SELECT 42"));
    const start = Date.now();
    await close(key);
    assert.ok(await pending);
    assert.ok(Date.now() - start < 5000);
  });
  await t.test("openapi exposes all four lab routes", async () => {
    const response = await fetch(host + "/openapi/v1.json");
    assert.equal(response.status, 200);
    const schema = await response.json();
    assert.equal(Object.keys(schema.paths).filter((path) => path.startsWith("/api/")).length, 4);
  });
  for (const lab of ["SqlLearning", "ConcurrencyLab", "ArchitectureLab"]) await reset(lab);
});