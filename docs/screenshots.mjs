import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  for (const [name, route, selector, expected] of [
    ["home", "Home", ".metrics", "3,459,475"],
    ["dashboard", "Dashboard", ".metrics", "3,459,475"],
    ["directory", "Companies", "tbody", "AMAZON.COM SERVICES LLC"],
    ["records", "Historical%20Records", "section h2", "3,459,475"],
    ["company", "Companies/GOOGLE%20LLC", ".metrics", "56,844"],
    ["mobile", "Companies/GOOGLE%20LLC", ".metrics", "56,844"],
  ]) {
    const page = await browser.newPage({
      viewport:
        name === "mobile"
          ? { width: 390, height: 844 }
          : { width: 1440, height: 900 },
    });
    await page.goto("https://visainsights.pages.dev/#" + route, {
      waitUntil: "networkidle",
    });
    await page
      .locator(selector)
      .filter({ hasText: expected })
      .waitFor({ timeout: 15000 });
    if (name === "dashboard" || name === "home") {
      await page.getByText("216,824", { exact: true }).waitFor();
      assert.equal(await page.locator(".trend path").count(), 5);
    }
    await page.evaluate(() => document.fonts.ready);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      page.viewportSize().width,
    );
    await page.screenshot({
      path: "docs/images/" + name + ".png",
      fullPage: true,
    });
    await page.close();
    console.log(name, expected);
  }
} finally {
  await browser.close();
}
