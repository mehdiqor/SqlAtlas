import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
const browser = await chromium.launch(
  process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: "msedge" },
);
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  const snap = async (n) => await page.screenshot({ path: tmpdir() + "/atlas-" + n + ".png" });
  await page.goto(process.env.ATLAS_URL || "http://127.0.0.1:5086");
  await page.evaluate(() => document.fonts.ready);
  await snap("home");
  await page.locator(".hero button").last().click();
  await page.waitForSelector("#tree .objectGroup");
  await page.click("#plan");
  await page.click("#stats");
  await page.click("#run");
  await page.waitForSelector("#output tbody");
  await snap("lab");
  assert.equal(await page.locator("#output tbody tr").count(), 10);
  await page.locator("#output").getByText("Plan", { exact: true }).click();
  await page.waitForSelector(".planTree b");
  await snap("plan");
  await page.locator("#output").getByText("Messages", { exact: true }).click();
  assert.match(await page.locator(".messages").innerText(), /logical reads/);
  await page.getByText("Challenges", { exact: true }).click();
  await page.locator(".historyLine").first().click();
  await page.getByText("Solution", { exact: true }).click();
  await page.getByText("Check answer", { exact: true }).click();
  await page.waitForSelector("#output .notice");
  assert.match(await page.locator("#output .notice").innerText(), /Passed/);
  await page.setViewportSize({ width: 390, height: 844 });
  await snap("mobile");
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 390);
  await page.evaluate(() => go("1-1"));
  await page.getByText("Open in SQL Lab", { exact: false }).click();
  await page.click("#run");
  await page.waitForSelector("#output tbody");
  assert.equal(await page.locator("#output tbody tr").count(), 2);
  await page.evaluate(() => editor.view.setValue("SELEC error"));
  await page.click("#run");
  await page.waitForSelector(".errorBox");
  await page.evaluate(() => editor.view.setValue("WAITFOR DELAY '00:00:08'"));
  await page.click("#run");
  await page.click("#run");
  await page.waitForSelector(".errorBox");
  assert.deepEqual(errors, []);
  console.log("Browser smoke tests passed");
} finally {
  await browser.close();
}