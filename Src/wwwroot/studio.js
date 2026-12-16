const labs = ["NovaRetail", "SqlLearning", "PerformanceLab", "ConcurrencyLab", "ArchitectureLab"];
const tasks = [
  [
    "Branch performance",
    "مبلغ و تعداد سفارش‌های پرداخت‌شده را به تفکیک شهر شعبه گزارش کن.",
    "City, Orders, Revenue",
    `SELECT s.City, COUNT(*) AS Orders, SUM(o.Amount) AS Revenue
FROM dbo.Orders AS o
JOIN dbo.Stores AS s ON s.Id = o.StoreId
WHERE o.Status = 'Paid'
GROUP BY s.City
ORDER BY Revenue DESC;`,
  ],
  [
    "Monthly growth",
    "فروش ماهانه و فروش ماه قبل را کنار هم قرار بده. برای ماه اول مقدار ماه قبل تهی است.",
    "Month, Sales, Previous",
    `WITH Monthly AS (
    SELECT CONVERT(char(7), CreatedAt, 126) AS [Month], SUM(Amount) AS Sales
    FROM dbo.Orders WHERE Status = 'Paid'
    GROUP BY CONVERT(char(7), CreatedAt, 126)
)
SELECT *, LAG(Sales) OVER (ORDER BY [Month]) AS Previous
FROM Monthly ORDER BY [Month];`,
  ],
  [
    "Net collections",
    "مبلغ پرداخت موفق و دریافتی خالص پس از مرجوعی را به تفکیک روش پرداخت حساب کن.",
    "Method, Gross, Net",
    `WITH Returned AS (
    SELECT PaymentId, SUM(Amount) AS Refund FROM dbo.Refunds GROUP BY PaymentId
)
SELECT p.Method, SUM(p.Amount) AS Gross, SUM(p.Amount - ISNULL(r.Refund,0)) AS Net
FROM dbo.Payments p LEFT JOIN Returned r ON p.Id=r.PaymentId
WHERE p.Status='Captured'
GROUP BY p.Method;`,
  ],
  [
    "Product leaders",
    "برای هر دسته سه محصول با بیشترین تعداد واحد فروخته‌شده در سفارش‌های پرداخت‌شده را پیدا کن. در تساوی، شناسهٔ کوچک‌تر مقدم است.",
    "CategoryId, ProductId, Units, Position",
    `WITH Sales AS (
    SELECT ProductId, SUM(Quantity) AS Units
    FROM dbo.OrderItems AS i JOIN dbo.Orders AS o ON i.OrderId=o.Id
    WHERE o.Status='Paid' GROUP BY ProductId
), Ranked AS (
    SELECT p.CategoryId, s.ProductId, s.Units,
           ROW_NUMBER() OVER (PARTITION BY p.CategoryId ORDER BY s.Units DESC, p.Id) AS Position
    FROM Sales s JOIN dbo.Products p ON s.ProductId=p.Id
)
SELECT * FROM Ranked WHERE Position<=3 ORDER BY CategoryId, Position;`,
  ],
  [
    "Inventory risk",
    "تعداد محصولاتی که موجودی آن‌ها از آستانهٔ سفارش کمتر است به تفکیک شعبه چقدر است؟",
    "StoreId, Shortages",
    `SELECT StoreId, COUNT(*) AS Shortages FROM dbo.Inventory
WHERE OnHand < ReorderLevel GROUP BY StoreId;`,
  ],
];
let editor,
  active,
  serial = 0,
  recent = [],
  tabs = [],
  trees = {},
  savedTabs;
try {
  savedTabs = JSON.parse(localStorage.getItem("atlas.tabs.v1"));
  recent = JSON.parse(localStorage.getItem("atlas.recent.v1")) || [];
} catch {}
function makeTab(db = "NovaRetail", sql = "", title = "", details = {}) {
  const t = {
    key: ++serial,
    session: crypto.randomUUID(),
    db,
    sql,
    title: title || "Query " + numLocal(serial),
    section: "Results",
    result: 0,
    page: 0,
    ...details,
  };
  tabs.push(t);
  return t;
}
function numLocal(i) {
  return String(i).padStart(2, "0");
}
if (Array.isArray(savedTabs))
  for (const t of savedTabs.slice(0, 20))
    if (labs.includes(t.db)) makeTab(t.db, t.sql, t.title, { lesson: t.lesson, task: t.task });
active = tabs[0] || makeTab("NovaRetail", tasks[0][3], "Branch sales");
function persist() {
  try {
    localStorage.setItem(
      "atlas.tabs.v1",
      JSON.stringify(tabs.map(({ db, sql, title, lesson, task }) => ({ db, sql, title, lesson, task }))),
    );
    localStorage.setItem("atlas.recent.v1", JSON.stringify(recent));
  } catch {}
}
async function request(path, method = "GET", data) {
  const response = await fetch("/api/" + path, {
    method,
    headers: { "X-Atlas": "studio", "Accept-Language": language, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (response.status === 204) return;
  const body = await response.json();
  if (!response.ok) throw Error(body.error || body.title || response.statusText);
  return body;
}
async function disconnect(t) {
  const id = t.session;
  t.session = crypto.randomUUID();
  t.spid = null;
  t.tran = 0;
  try {
    await request("sessions/" + id, "DELETE");
  } catch (e) {
    showAlert(e.message);
  }
}
function openLesson(id) {
  const l = getLesson(id),
    db = lessonDatabase(id);
  if (sessions[id]) {
    const group = crypto.randomUUID();
    const pair = ["A", "B"].map((who) => makeTab(db, "", l.title + " · " + who, { group, who, lesson: id }));
    active = pair[0];
    active.sql = sessions[id][0][1];
  } else active = makeTab(db, l.sql, l.title, { lesson: id });
  persist();
  go("lab");
}
function openProject(i) {
  active = makeTab("SqlLearning", projects[i][2], projects[i][0]);
  persist();
  go("lab");
}
function labpage() {
  return `<div class="labTitle flex"><div><div class="eyebrow flex"><i class="led"></i> SQL SERVER 2022 <span> / </span> DEVELOPER</div><h1>Query workspace</h1></div><div class="spacer"></div>
 <button id="watch" onclick="toggleMonitor()" aria-pressed="false">${icon("speed", 16)} Activity</button><button onclick="showDialog('Guide')">${icon("book", 16)} Lab guide</button>
 <button onclick="showDialog('History')">History</button><button class="taskButton" onclick="showDialog('Challenges')">${icon("level", 16)} Challenges</button></div>
 <div id="activity"></div><div id="labAlert" role="alert"></div><div class="studio"><section class="schema"><div class="schemaTop flex">${icon("db", 17)}<select id="dataset" aria-label="Database" onchange="newDatabase(this.value)">${labs.map((n) => `<option>${n}</option>`).join("")}</select></div>
 <div class="treeTitle flex">Explorer<span class="spacer"></span><button class="plain" onclick="refreshTree()">Refresh</button><button class="plain" onclick="resetLab()">Reset</button></div>
 <input id="filterSchema" placeholder="Find objects…" aria-label="Filter schema" oninput="paintTree()"><div id="tree"></div></section>
 <div class="bench"><div id="tabs"></div><div id="task"></div>
 <div id="editor"></div>
 <div class="runbar flex"><button id="run" class="primary" onclick="runOrCancel()"></button><span class="desktop">Ctrl + Enter</span>
 <button onclick="formatQuery()">Format</button><button id="plan" onclick="toggleOption('plan')">Actual plan</button><button id="stats" onclick="toggleOption('stats')">IO & time</button><span class="spacer"></span><span id="status"></span></div>
 <div id="output"></div></div></div>
 <div class="footer">Each tab has its own SQL session. Idle connections close after 20 minutes. Closing a tab or stopping a query rolls back open transactions. Changes already committed stay in the lab.</div>
 <dialog id="labDialog"><div class="flex"><h2 class="spacer" id="dialogTitle"></h2><div class="locale" role="group" aria-label="Lesson language"><button lang="fa" onclick="setLanguage(this.lang)">فارسی</button><button lang="en" onclick="setLanguage(this.lang)">EN</button></div><button class="icon" onclick="$('labDialog').close()" aria-label="Close">${icon("close")}</button></div><div id="dialogBody"></div></dialog>`;
}
function mountLab() {
  if (current !== "lab") return;
  selectTab(active.key);
  if (active.group) toggleMonitor();
}
function selectTab(key) {
  const t = tabs.find((x) => x.key === key);
  if (!t) return;
  active = t;
  editor?.destroy();
  $("dataset").value = t.db;
  $("labAlert").textContent = "";
  editor = createStudio(
    $("editor"),
    t.sql,
    (sql) => {
      t.sql = sql;
      persist();
      if ($("fresh")) $("fresh").textContent = t.executed !== sql ? "Previous run" : "";
    },
    runOrCancel,
  );
  $("filterSchema").value = "";
  taskPanel();
  paintTree();
  render();
  persist();
  if (!trees[t.db]) refreshTree();
}
function newDatabase(db) {
  const t = makeTab(db, db === "NovaRetail" ? tasks[0][3] : "SELECT TOP (20) * FROM dbo.Orders;");
  if (current !== "lab") {
    active = t;
    go("lab");
  } else selectTab(t.key);
}
async function closeTab(key) {
  const t = tabs.find((x) => x.key === key);
  if ((t.tran || t.busy) && !confirm("Disconnect and roll back this tab?")) return;
  tabs = tabs.filter((x) => x !== t);
  if (!tabs.length) makeTab(t.db);
  if (t === active) selectTab(tabs.at(-1).key);
  else render();
  persist();
  await disconnect(t);
}
function formatQuery() {
  try {
    editor.format();
  } catch (e) {
    showAlert(e.message);
  }
}
function toggleOption(name) {
  active[name] = !active[name];
  render();
}
function showAlert(message) {
  if ($("labAlert")) $("labAlert").textContent = message;
}
async function refreshTree() {
  const db = active.db;
  try {
    const result = await request(db + "/schema");
    trees[db] = result.rows;
    if (current === "lab" && active.db === db) paintTree();
  } catch (e) {
    showAlert(e.message);
  }
}
function paintTree() {
  const rows = trees[active.db];
  if (!rows) {
    $("tree").innerHTML = '<p class="empty">Reading schema…</p>';
    return;
  }
  editor.schema(rows.flatMap((r) => [r[1], r[3]]).filter(Boolean));
  const term = $("filterSchema").value.toLowerCase(),
    groups = new Map();
  for (const [schema, name, kind, col, type, target, to, pk] of rows) {
    const id = schema + "." + name;
    if (!groups.has(kind)) groups.set(kind, new Map());
    const g = groups.get(kind);
    if (!g.has(id)) g.set(id, { name, schema, cols: [] });
    if (col) g.get(id).cols.push({ col, type, target, to, pk });
  }
  const list = [];
  $("tree").innerHTML =
    [...groups]
      .sort(([a], [b]) => Number(b === "USER_TABLE") - Number(a === "USER_TABLE"))
      .map(([kind, objects]) => {
        let items = [...objects.values()].filter((o) =>
          [o.name, ...o.cols.map((c) => c.col)].join(" ").toLowerCase().includes(term),
        );
        if (!items.length) return "";
        return `<details class="objectGroup" ${term || kind === "USER_TABLE" ? "open" : ""}><summary>${icon("chev", 13)}${esc(kind.replace("USER_TABLE", "Tables").replaceAll("_", " ").toLowerCase())}<span class="spacer"></span>${items.length}</summary>
 ${items
   .map(
     (
       o,
     ) => `<details ${term ? "open" : ""}><summary>${icon("chev", 12)}${icon("home", 13)}<span class="spacer">${esc(o.name)}</span>${["USER_TABLE", "VIEW"].includes(kind) ? `<button class="plain" title="Load SELECT" onclick="event.preventDefault();previewObject(${list.push(o) - 1})">${icon("right", 14)}</button>` : ""}</summary>
 ${o.cols.map((c) => `<div class="column">${esc(c.col)}<small>${c.pk ? "PK " : ""}${esc(c.target ? "→ " + c.target + "." + c.to : c.type || "")}</small></div>`).join("")}</details>`,
   )
   .join("")}</details>`;
      })
      .join("") || '<p class="empty">No objects</p>';
  active.objects = list;
}
function previewObject(i) {
  const o = active.objects[i],
    quote = (s) => "[" + s.replaceAll("]", "]]") + "]";
  selectTab(
    makeTab(active.db, "SELECT TOP (100) * FROM " + quote(o.schema) + "." + quote(o.name) + ";", o.name).key,
  );
}
async function resetLab() {
  const lab = active.db;
  if (
    !confirm("Rebuild " + lab + "? All tabs in this database will disconnect and data changes will be lost.")
  )
    return;
  showAlert("Restoring " + lab + "…");
  try {
    await request(lab + "/reset", "POST");
    for (const t of tabs.filter((t) => t.db === lab)) {
      t.spid = null;
      t.tran = 0;
      t.output = null;
      t.session = crypto.randomUUID();
    }
    delete trees[lab];
    showAlert("");
    render();
    await refreshTree();
  } catch (e) {
    showAlert(e.message);
  }
}
function taskPanel() {
  const t = active,
    l = t.lesson && getLesson(t.lesson);
  if (l) {
    const steps = t.group ? sessions[l.id] : null;
    $("task").innerHTML = `<div class="lessonBar"><button onclick="go('${l.id}')">← ${esc(l.title)}</button>
 ${steps ? steps.map(([who], i) => `<button onclick="loadStep(${i})">${i + 1} · ${who}</button>`).join("") : "<span>Use Reset for a fresh dataset before repeating schema changes.</span>"}</div>`;
  } else if (t.task !== undefined) {
    const [name, desc, cols] = tasks[t.task];
    $("task").innerHTML =
      `<div class="brief"><b>${name}</b>${localeText("retail." + t.task, desc)}<div class="flex"><code>${cols}</code><span class="spacer"></span><button onclick="editor.view.setValue(tasks[active.task][3])">Solution</button><button onclick="executeTab(true)">Check answer</button></div></div>`;
  } else $("task").innerHTML = "";
}
function loadStep(i) {
  const [who, sql] = sessions[active.lesson][i];
  const t = tabs.find((t) => t.group === active.group && t.who === who) || (who === "A + B" ? active : null);
  if (!t) {
    showAlert("Reopen the lesson to restore both tabs.");
    return;
  }
  if (t.busy) return;
  t.sql = sql;
  selectTab(t.key);
}
function showDialog(page) {
  $("dialogTitle").textContent = page;
  $("dialogBody").innerHTML =
    page === "History"
      ? recent
          .map(
            ({ db, sql }, i) =>
              `<button class="historyLine" onclick="$('labDialog').close();selectTab(makeTab(recent[${i}].db,recent[${i}].sql).key)">${esc(db)} · ${esc(sql.slice(0, 240))}</button>`,
          )
          .join("") || "<p>Run a query to begin.</p>"
      : page === "Challenges"
        ? tasks
            .map(
              ([name, desc], i) =>
                `<button class="historyLine" onclick="$('labDialog').close();selectTab(makeTab('NovaRetail','-- '+tasks[${i}][2]+'\\n',tasks[${i}][0],{task:${i}}).key)">${numLocal(i + 1)} · ${name}</button>${localeText("retail." + i, desc)}`,
            )
            .join("")
        : localeText(
            "lab.0",
            "از صفحهٔ هر درس، مثال را در آزمایشگاه باز کن. هر تب یک اتصال مستقل دارد. با Ctrl + Enter متن انتخاب‌شده یا کل کد را اجرا کن. دستور GO را در خط جداگانه بنویس. برای بررسی هزینه، پیش از اجرا Actual plan و IO & time را فعال کن.",
          ) +
          localeText(
            "lab.1",
            "برای تمرین‌های هم‌زمانی روی شمارهٔ مرحله بزن و دستور آن را اجرا کن. در بن‌بست، وقتی مرحلهٔ سوم منتظر است به مرحلهٔ چهارم برو و اجرا کن. مرحلهٔ آخر را در هر دو تب اجرا کن. برای فعال کردن RCSI ابتدا بقیهٔ تب‌های ConcurrencyLab را ببند.",
          ) +
          localeText(
            "lab.2",
            "داده‌های اصلی در SqlLearning، تمرین‌های فروشگاه در NovaRetail و آزمایش توزیع نامتوازن در PerformanceLab هستند. در NovaRetail مبلغ سفارش پس از تخفیف است. در محاسبهٔ دریافتی فقط Captured را منظور کن و مرجوعی‌ها را کم کن. هر سفارش ممکن است چند قلم و چند پرداخت داشته باشد.",
          ) +
          localeText(
            "lab.3",
            "قبل از آزمایش مستقل، با Reset داده‌ها را بازسازی کن. این کار تغییرات همهٔ تب‌های همان دیتابیس را حذف می‌کند. عملیات را فقط روی داده‌های تمرینی انجام بده. این نمونه تک‌سروری است و قابلیت‌های Replication و Always On را در سطح تشخیص وضعیت نشان می‌دهد.",
          );
  setLanguage(language);
  $("labDialog").showModal();
}
async function runOrCancel() {
  if (active.busy) {
    const t = active;
    await disconnect(t);
    t.busy = false;
    t.output = { error: "Execution stopped. Session disconnected." };
    render();
    return;
  }
  await executeTab(false);
}
async function executeTab(grade) {
  const t = active,
    session = t.session,
    sql = editor.sql();
  if (!sql.trim() || t.busy) return;
  t.busy = true;
  t.output = null;
  t.executed = t.sql;
  t.selection = sql !== t.sql;
  t.page = t.result = 0;
  t.section = "Results";
  t.sort = null;
  showAlert("");
  render();
  recent = [{ sql, db: t.db }, ...recent.filter((r) => r.sql !== sql)].slice(0, 40);
  persist();
  try {
    const out = await request(t.db + "/execute", "POST", {
      session,
      sql,
      previousSpid: t.spid,
      plan: !!t.plan,
      statistics: !!t.stats,
    });
    if (t.session !== session) return;
    t.output = out;
    t.spid = out.spid;
    t.tran = out.transactions;
    if (!out.results.length && !out.error) t.section = out.plans.length ? "Plan" : "Messages";
    if (grade && !out.error) {
      const ref = crypto.randomUUID();
      try {
        const expected = await request("NovaRetail/execute", "POST", { session: ref, sql: tasks[t.task][3] });
        if (expected.error) throw Error(expected.error);
        const normalize = (g) =>
          JSON.stringify(
            g.rows
              .map((row) =>
                JSON.stringify(
                  row.map((x) => (typeof x === "string" && /^-?\d+(\.\d+)?$/.test(x) ? Number(x) : x)),
                ),
              )
              .sort(),
          );
        const a = out.results[0],
          b = expected.results[0];
        out.grade =
          !a || out.results.length !== 1
            ? "Return exactly one result set."
            : a.cut || b.cut
              ? "Too many rows to compare."
              : a.cols.length !== b.cols.length
                ? "Check the column count."
                : a.rows.length !== b.rows.length
                  ? "Expected " + b.rows.length + " rows."
                  : normalize(a) === normalize(b)
                    ? "Passed · all values match the reference query."
                    : "Row counts match. Check values and column order.";
      } finally {
        await request("sessions/" + ref, "DELETE");
      }
    }
    if (/\b(create|drop|alter)\b/i.test(sql) && !t.tran && t.db === active.db && current === "lab")
      await refreshTree();
  } catch (e) {
    if (t.session === session) {
      t.output = { error: e.message };
      await disconnect(t);
      t.busy = false;
      render();
    }
  } finally {
    if (t.session === session) {
      t.busy = false;
      render();
    }
  }
}
function render() {
  if (current !== "lab" || !$("tabs")) return;
  $("tabs").innerHTML =
    tabs
      .map(
        (t) =>
          `<div class="sheet ${t === active ? "chosen" : ""}"><button onclick="selectTab(${t.key})">${icon("code", 14)} ${esc(t.title)}${t.busy ? " …" : t.tran ? " ●" : ""}</button><button aria-label="Close tab" onclick="closeTab(${t.key})">×</button></div>`,
      )
      .join("") + `<button title="New query" onclick="selectTab(makeTab(active.db).key)">＋</button>`;
  $("tabs").querySelector(".chosen")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  $("plan").setAttribute("aria-pressed", !!active.plan);
  $("stats").setAttribute("aria-pressed", !!active.stats);
  $("run").textContent = active.busy ? "■ Stop" : "▶  Run query";
  $("status").textContent = active.busy
    ? "Running…"
    : active.spid
      ? "SPID " + active.spid + (active.tran ? " · " + active.tran + " open transaction" : "")
      : "Ready";
  const t = active,
    out = t.output;
  if (!out) {
    $("output").innerHTML =
      `<div class="empty">${t.busy ? "Executing on SQL Server…" : "Run a query to inspect rows, messages and the actual execution plan."}</div>`;
    return;
  }
  let html = `<div class="resultsHead flex">${["Results", "Messages", "Plan"].map((n) => `<button class="plain" aria-pressed="${t.section === n}" onclick="active.section='${n}';render()">${n}</button>`).join("")}<small id="fresh">${t.sql !== t.executed ? "Previous run" : t.selection ? "Selection" : ""}</small><span class="spacer"></span>${out.time !== undefined ? out.time + " ms" : ""}</div>`;
  if (out.error)
    html += `<div class="errorBox"><b>${out.number ? "SQL " + out.number + " · Line " + out.line : "Execution error"}</b><pre>${esc(out.error)}</pre></div>`;
  if (out.grade) html += '<div class="notice">' + esc(out.grade) + "</div>";
  if (t.section === "Messages")
    html +=
      '<pre class="messages">' +
      esc([...(out.messages || []), (out.affected || 0) + " affected rows"].join("\n")) +
      "</pre>";
  else if (t.section === "Plan")
    html +=
      (out.plans || []).map(planTree).join("") || '<p class="empty">Enable Actual plan and run a query.</p>';
  else if (out.results?.length) html += gridHtml(t, out.results);
  $("output").innerHTML = html;
}
function gridHtml(t, sets) {
  const g = sets[t.result],
    data = [...g.rows],
    start = t.page * 50;
  if (t.sort) {
    const { i, dir } = t.sort;
    data.sort((a, b) => dir * String(a[i]).localeCompare(String(b[i]), "en", { numeric: true }));
  }
  return `<div class="pagination flex">${sets.length > 1 ? `<select aria-label="Result set" onchange="active.result=+this.value;active.page=0;active.sort=null;render()">${sets.map((_, i) => `<option value="${i}" ${i === t.result ? "selected" : ""}>Result ${i + 1}</option>`).join("")}</select>` : ""}
 <span class="spacer"></span>${data.length ? `${start + 1}–${Math.min(start + 50, data.length)} of ` : ""}${data.length}${g.cut ? "+ (preview)" : ""} rows
 ${data.length > 50 ? `<button ${start ? "" : "disabled"} onclick="active.page--;render()">←</button><button ${start + 50 < data.length ? "" : "disabled"} onclick="active.page++;render()">→</button>` : ""}</div>
 <div class="tablewrap"><table><thead><tr><th>#</th>${g.cols.map((c, i) => `<th><button onclick="active.sort={i:${i},dir:active.sort?.i===${i}?-active.sort.dir:1};active.page=0;render()">${esc(c || "(expression)")}${t.sort?.i === i ? (t.sort.dir === 1 ? " ↑" : " ↓") : ""}</button></th>`).join("")}</tr></thead>
 <tbody>${data
   .slice(start, start + 50)
   .map(
     (r, i) =>
       `<tr><td class="muted">${start + i + 1}</td>${r.map((x) => "<td>" + (x === null ? '<i class="muted">NULL</i>' : esc(x)) + "</td>").join("")}</tr>`,
   )
   .join("")}</tbody></table></div>`;
}
function planTree(xml) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  function node(el) {
    const count = [...el.querySelectorAll(":scope > RunTimeInformation > RunTimeCountersPerThread")].reduce(
      (n, c) => n + Number(c.getAttribute("ActualRows")),
      0,
    );
    const children = [...el.querySelectorAll(":scope > * > RelOp")];
    return `<li><div><b>${esc(el.getAttribute("PhysicalOp"))}</b><br>Actual ${count} · Estimate ${Number(el.getAttribute("EstimateRows")).toFixed(1)}<br>Subtree cost ${esc(el.getAttribute("EstimatedTotalSubtreeCost"))}</div>${children.length ? "<ul>" + children.map(node).join("") + "</ul>" : ""}</li>`;
  }
  return (
    '<ul class="planTree">' +
    [...doc.querySelectorAll("QueryPlan > RelOp")].map(node).join("") +
    "</ul><details><summary>Showplan XML</summary><pre>" +
    esc(xml) +
    "</pre></details>"
  );
}
let activitySocket;
function stopMonitor() {
  if (activitySocket) {
    activitySocket.onclose = null;
    activitySocket.close();
    activitySocket = null;
  }
}
function toggleMonitor() {
  const box = $("activity");
  if (activitySocket) {
    stopMonitor();
    box.innerHTML = "";
    $("watch").setAttribute("aria-pressed", "false");
    return;
  }
  $("watch").setAttribute("aria-pressed", "true");
  box.innerHTML = '<div class="sessionList">Connecting…</div>';
  const socket = (activitySocket = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/activity",
  ));
  socket.onmessage = (event) => {
    const rows = JSON.parse(event.data) || [];
    box.innerHTML =
      '<div class="sessionList"><div class="flex"><i class="led"></i> Live sessions</div>' +
      (rows
        .map(
          ([spid, db, state, depth, blocker, wait, ms, elapsed]) =>
            `<div class="sessionCard ${blocker ? "blocked" : ""}"><b>SPID ${spid} · ${esc(db)}</b><span>${blocker ? "Waiting for SPID " + blocker + " · " + esc(wait) + " · " + ms + " ms" : esc(state) + " · " + depth + " open transactions" + (elapsed ? " · " + elapsed + " ms" : "")}</span></div>`,
        )
        .join("") || "Run a query to open a session.") +
      "</div>";
  };
  socket.onclose = () => {
    activitySocket = null;
    box.innerHTML = "";
    $("watch")?.setAttribute("aria-pressed", "false");
  };
}
function showSessionHome() {
  const links = [
    ["db", "Retail analytics", "500K orders · 11 tables", "newDatabase('NovaRetail')"],
    ["speed", "Execution plans", "Compare two query plans", "openLesson('3-12')"],
    ["lock", "Deadlock lab", "Two concurrent sessions", "openLesson('4-6')"],
  ];
  return (
    '<div class="startLabs">' +
    links
      .map(
        ([k, label, sub, action]) =>
          `<button onclick="${action}">${icon(k, 22)}<span class="spacer">${label}<small>${sub}</small></span>${icon("right", 16)}</button>`,
      )
      .join("") +
    "</div>"
  );
}
window.addEventListener("pagehide", () => {
  stopMonitor();
  for (const t of tabs) {
    if (t.spid || t.busy) {
      fetch("/api/sessions/" + t.session, {
        method: "DELETE",
        headers: { "X-Atlas": "studio" },
        keepalive: true,
      }).catch(() => {});
      t.session = crypto.randomUUID();
      t.spid = null;
      t.tran = 0;
      t.busy = false;
    }
  }
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted && current === "lab") render();
});