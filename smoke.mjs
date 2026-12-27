import { preview } from "vite";
import { chromium, firefox, webkit } from "playwright-core";
import assert from "node:assert/strict";
const server = await preview({ preview: { port: 4191, host: "127.0.0.1" } });
const browser = await (process.argv[2] === "firefox"
  ? firefox.launch()
  : process.argv[2] === "webkit"
    ? webkit.launch()
    : chromium.launch({ channel: "msedge" }));
const errors = [];
console.log(browser.browserType().name(), browser.version());
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  const nav = async (name) => {
    await p.locator("nav").getByText(name, { exact: true }).click();
    await p.waitForFunction((n) => document.title.startsWith(n + " |"), name);
  };
  let t = Date.now();
  async function check(selector, pattern) {
    await p.locator(selector).filter({ hasText: pattern }).first().waitFor();
    console.log(selector, pattern, Date.now() - t);
    t = Date.now();
  }
  await p.goto(server.resolvedUrls.local[0]);
  await check(".metrics", "3,459,475");
  await p.getByText("GOOGLE LLC", { exact: true }).first().click();
  await check(".metrics", "56,844");
  await p.locator(".tabs button").last().click();
  await check("tbody", "GOOGLE LLC");
  await p.getByText("Details", { exact: true }).first().click();
  await check("dialog", /I-|A-/);
  await p.keyboard.press("Escape");
  await nav("Dashboard");
  await p.locator("select").first().selectOption("2026");
  await check(".metrics", "724,938");
  await p.locator("select").nth(1).selectOption("H-1B");
  await p.locator("select").nth(2).selectOption("TX");
  await p.getByPlaceholder("City contains…").fill("Austin");
  console.log(await p.locator(".metrics").innerText());
  await check(".metrics", "13,919");
  await check(".metrics", "$135,000");
  await p.getByRole("button", { name: "Reset", exact: true }).click();
  await check(".metrics", "3,459,475");
  await p.locator(".mix button").filter({ hasText: "PERM" }).click();
  await check(".metrics", "653,070");
  await p.getByLabel("Minimum annual offer").press("End");
  await check(".range", "$295,000");
  await p.getByRole("button", { name: "Reset", exact: true }).click();
  await check(".metrics", "3,459,475");
  await nav("Companies");
  await check("tbody", "AMAZON.COM SERVICES LLC");
  await p.locator(".filters input").first().fill("GOOGLE LLC");
  await check("tbody", "56,844");
  await nav("Historical Records");
  await check("section h2", "3,459,475");
  await p.getByRole("button", { name: "Next" }).click();
  await check("footer", "2 /");
  await p.locator("select").nth(1).selectOption("PERM");
  await check("section h2", "653,070");
  for (const width of [360, 390, 768, 1024]) {
    await p.setViewportSize({ width, height: 840 });
    for (const name of [
      "Dashboard",
      "Companies",
      "Historical Records",
      "About",
      "Home",
    ]) {
      await nav(name);
      await p.locator("nav a.active").filter({ hasText: name }).waitFor();
      await p.waitForSelector("main section:not([role])");
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
        name,
      );
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.httpServer.close();
}
