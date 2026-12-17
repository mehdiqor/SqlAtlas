import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

const config = JSON.parse(await readFile("apps/desktop-mobile/src-tauri/tauri.conf.json", "utf8"));
const root = resolve("apps/desktop-mobile/dist");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
// Serve the bundled WebView assets only in this test process.
const server = createServer(async (req, res) => {
  const name = resolve(root, "." + (req.url === "/" ? "/index.html" : req.url));
  try {
    assert.ok(name.startsWith(root + sep));
    res.setHeader("Content-Security-Policy", config.app.security.csp);
    res.setHeader("Content-Type", mime[extname(name)] || "application/octet-stream");
    res.end(await readFile(name));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
let browser;
try {
  browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {});
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.policyViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      policyViolations.push([event.violatedDirective, event.blockedURI]);
    });
    const saved = () => JSON.parse(sessionStorage.getItem("snapshot") || "{}");
    const mode = { engine: "sqlite", training: false, databases: ["NovaRetail", "SqlLearning"], capabilities: { actualPlan: false, statistics: false, activity: false, reset: true } };
    window.__TAURI__ = { core: { Channel: class {}, async invoke(command, args) {
      switch (command) {
        case "get_mode": return mode;
        case "load_learning_data": return saved();
        case "save_learning_data": sessionStorage.setItem("snapshot", JSON.stringify({ ...saved(), ...args.values })); return;
        case "get_database_schema":
          if (window.failSchema) throw { key: "invalid_request" };
          return { rows: [["main", "Orders", "USER_TABLE", "Id", "INTEGER", null, null, 1]] };
        case "list_connections": return [];
        case "close_session": return;
        case "cancel_query": window.releaseQuery?.(); return;
        case "execute_query":
          if (args.query.sql === "SELECT invalid_request") throw { key: "invalid_request" };
          if (args.query.sql === "SELECT driver_error")
            return { results: [], plans: [], sqlitePlans: [], error: "no such column: driver_error", transactions: 0 };
          if (args.query.sql === "SELECT slow") await new Promise((resolve) => { window.releaseQuery = resolve; });
          if (args.query.plan === "estimated")
            return { results: [], plans: [], sqlitePlans: [[{ id: 2, parent: 0, detail: "SCAN Orders" }]] };
          const grid = { cols: ["Id"], rows: [[1]], cut: false };
          args.resultChannel.onmessage?.(grid);
          return { results: [grid], plans: [], sqlitePlans: [], transactions: 0 };
        default: throw new Error(command);
      }
    } } };
  });
  await page.goto("http://127.0.0.1:" + server.address().port);
  const change = async (lang) => await page.click("header button[lang=" + lang + "]");
  for (const lang of ["fa", "en"]) {
    await change(lang);
    const coverage = await page.evaluate((locale) => {
      let count = 0;
      for (const id of [...all.map((l) => l.id), ...quizzes.map((_, i) => "quiz-" + i), "guide"]) {
        go(id);
        const blocks = [...document.querySelectorAll(".localized")];
        if (blocks.length < (getLesson(id) ? 4 : id === "guide" ? 1 : 3)) throw Error(id + " missing blocks");
        for (const block of blocks) {
          count++;
          if (!block.textContent.trim() || block.textContent === "undefined" || block.lang !== locale ||
              /[\u0600-\u06ff]/.test(block.textContent) !== (locale === "fa"))
            throw Error(id + " " + block.dataset.text);
        }
      }
      return count;
    }, lang);
    assert.equal(coverage, 322);
  }
  await page.locator("nav").getByRole("button", { name: "Course overview" }).click();
  await page.getByRole("button", { name: "Start learning" }).click();
  await page.waitForURL("**/#1-1");
  await page.getByRole("button", { name: "Bookmark lesson" }).click();
  assert.equal(await page.getByRole("button", { name: "Bookmark lesson" }).getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "Mark as completed" }).click();
  assert.match(await page.locator("#lessonstate").innerText(), /Completed/);
  await page.fill("#notes", "یادداشت آزمایشی");
  await page.evaluate(() => flushStore());
  await page.reload();
  await page.waitForSelector("#notes");
  assert.equal(await page.inputValue("#notes"), "یادداشت آزمایشی");
  assert.equal(await page.locator(".localized").first().getAttribute("lang"), "en");

  await page.getByRole("button", { name: "Open in SQL Lab" }).click();
  await page.waitForURL("**/#lab");
  await page.waitForSelector("#tree .objectGroup");
  await page.evaluate(() => editor.view.setValue("SELECT Id FROM Orders;"));
  await page.click("#run");
  await page.waitForSelector("#output tbody");
  assert.equal(await page.locator("#output tbody tr").count(), 1);
  await page.getByRole("button", { name: "History" }).click();
  const labDialog = page.locator("#labDialog");
  await labDialog.locator(".historyLine").first().click();
  assert.equal(await labDialog.isVisible(), false);
  await page.getByRole("button", { name: "New query" }).click();
  assert.equal(await page.locator(".sheet").count(), 4);
  await page.locator(".sheet.chosen").getByRole("button", { name: "Close tab" }).click();
  assert.equal(await page.locator(".sheet").count(), 3);
  await page.getByRole("button", { name: "Challenges" }).click();
  await labDialog.locator(".historyLine").first().click();
  await page.getByRole("button", { name: "Solution", exact: true }).click();
  assert.match(await page.evaluate(() => editor.sql()), /SUM\(o.Amount\)/);
  await page.getByRole("button", { name: "Check answer" }).click();
  await page.getByText("Passed · all values match the reference query.", { exact: true }).waitFor();
  await page.evaluate(() => editor.view.setValue("SELECT slow"));
  await page.click("#run");
  await page.getByRole("button", { name: /Stop/ }).click();
  await page.getByText("Execution stopped. Session disconnected.", { exact: true }).waitFor();
  await page.evaluate(() => editor.view.setValue("SELECT Id FROM Orders;"));
  await page.selectOption("#plan", "estimated");
  await page.click("#run");
  await page.getByText("SCAN Orders", { exact: true }).waitFor();
  const id = await page.evaluate(() => active.session);
  await change("fa");
  assert.equal(await page.evaluate(() => active.session), id);
  assert.equal(await page.evaluate(() => editor.sql()), "SELECT Id FROM Orders;");
  const badge = page.locator("#labModeLabel");
  assert.equal(await badge.textContent(), "SQLite · آفلاین");
  await page.evaluate(() => editor.view.setValue("SELECT invalid_request"));
  await page.click("#run");
  const queryError = page.locator("[data-query-error]");
  await queryError.filter({ hasText: "تنظیمات اتصال یا دستور SQL را بررسی کنید." }).waitFor();
  await page.evaluate(() => { window.failSchema = true; });
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  const labAlert = page.locator("#labAlert");
  await labAlert.filter({ hasText: "تنظیمات اتصال یا دستور SQL را بررسی کنید." }).waitFor();
  const sessionAfterError = await page.evaluate(() => active.session);
  await change("en");
  assert.equal(await badge.textContent(), "SQLite · Offline");
  assert.equal(await queryError.innerText(), "Check the connection settings or SQL query.");
  assert.equal(await labAlert.innerText(), "Check the connection settings or SQL query.");
  assert.equal(await page.evaluate(() => active.session), sessionAfterError);
  assert.equal(await page.evaluate(() => editor.sql()), "SELECT invalid_request");
  await change("fa");
  assert.equal(await badge.textContent(), "SQLite · آفلاین");
  assert.equal(await queryError.innerText(), "تنظیمات اتصال یا دستور SQL را بررسی کنید.");
  await page.evaluate(() => editor.view.setValue("SELECT driver_error"));
  await page.click("#run");
  await queryError.filter({ hasText: "no such column: driver_error" }).waitFor();
  await change("en");
  assert.equal(await queryError.innerText(), "no such column: driver_error");
  await page.click("#atlasSettings");
  await page.locator("#atlasSettingsDialog[open]").waitFor();
  await page.click("#closeSettings");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  const transactions = page.locator('nav details[data-index="3"]');
  if (await transactions.getAttribute("open") === null) await transactions.locator("summary").click();
  await page.locator("nav button[data-value='4-6']").click();
  await page.waitForURL("**/#4-6");
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 390);
  assert.deepEqual(await page.evaluate(() => policyViolations), []);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.close();
}