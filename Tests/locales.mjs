import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
const browser = await chromium.launch(
  process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: "msedge" },
);
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(7500);
  await page.goto(process.env.ATLAS_URL || "http://127.0.0.1:5086");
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
          if (
            !block.textContent.trim() ||
            block.textContent === "undefined" ||
            block.lang !== locale ||
            /[\u0600-\u06ff]/.test(block.textContent) !== (locale === "fa")
          )
            throw Error(id + " " + block.dataset.text);
        }
      }
      return count;
    }, lang);
    assert.equal(coverage, 322);
  }
  await page.evaluate(() => go("1-1"));
  await page.fill("#notes", "یادداشت آزمایشی");
  await page.locator(".recall").first().locator("summary").click();
  const sql = await page.locator("pre").first().innerText();
  await change("fa");
  assert.equal(await page.inputValue("#notes"), "یادداشت آزمایشی");
  assert.equal(await page.locator("pre").first().innerText(), sql);
  await change("en");
  await page.reload();
  assert.equal(await page.locator(".localized").first().getAttribute("lang"), "en");
  await page.screenshot({ path: tmpdir() + "/atlas-english.png" });
  await page.evaluate(() => go("lab"));
  await page.getByText("Lab guide", { exact: true }).click();
  assert.equal(await page.locator("dialog .english").count(), 4);
  await page.click("dialog button[lang=fa]");
  assert.equal(await page.locator("dialog .fa").count(), 4);
  await page.keyboard.press("Escape");
  await page.getByText("Challenges", { exact: true }).click();
  await page.click("dialog button[lang=en]");
  assert.equal(await page.locator("dialog .english").count(), 5);
  await page.keyboard.press("Escape");
  await page.evaluate(() => editor.view.setValue("BEGIN TRAN; SELECT @@SPID AS tabId;"));
  await page.click("#run");
  await page.waitForSelector("#output tbody");
  const spid = await page.evaluate(() => active.spid);
  await change("fa");
  assert.equal(await page.evaluate(() => editor.sql()), "BEGIN TRAN; SELECT @@SPID AS tabId;");
  await page.getByText("Activity", { exact: true }).click();
  await page.waitForSelector(".sessionCard");
  await page.evaluate(() => editor.view.setValue("SELECT @@TRANCOUNT; ROLLBACK;"));
  await page.click("#run");
  await page.waitForSelector("#output tbody");
  assert.equal(await page.evaluate(() => active.spid), spid);
  assert.equal(await page.evaluate(() => active.output.results[0].rows[0][0]), 1);
  await page.evaluate(() => go("home"));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => go("4-6"));
  await change("en");
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 390);
  assert.deepEqual(errors, []);
  console.log(
    "Both locales passed across all lessons, chapter projects, guide, challenges and a live SQL transaction.",
  );
} finally {
  await browser.close();
}