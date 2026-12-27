import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";
const server = await preview({ preview: { host: "127.0.0.1", port: 4198 } });
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 0.5,
  });
  const url = process.argv[2] || server.resolvedUrls.local[0];
  await page.goto(url + "#Dashboard");
  await page.waitForSelector(".metricHelp");
  await page.locator(".brand").hover();
  assert.equal(
    await page
      .locator(".brand")
      .evaluate((el) => getComputedStyle(el).textDecorationLine),
    "none",
  );
  assert.equal(
    await page.locator("select").nth(2).locator("option").last().textContent(),
    "Unknown",
  );
  assert.ok((await page.locator(".trend").textContent()).includes("700K"));
  await page.locator(".metricHelp summary").click();
  await page.getByText(/83.8% for your current filters/).waitFor();
  await page.locator(".metricHelp summary").click();
  await page.getByPlaceholder("Search employers").fill("Amazon");
  await page.locator(".ranking").getByText("22,511", { exact: true }).waitFor();
  await page.locator(".ranking").getByText("5,508", { exact: true }).waitFor();
  await page.screenshot({ path: ".deps/amazon.png", fullPage: true });
  await page
    .getByPlaceholder("Search employers")
    .fill("Amazon Web Services, Inc.");
  await page.locator(".metrics").getByText("22,511", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await page.locator("select").last().selectOption("Bachelor's");
  await page
    .locator(".metrics")
    .getByText("114,442", { exact: true })
    .waitFor();
  await page.locator(".coverage").waitFor();
  await page.locator(".year").selectOption("2026");
  await page.getByText(/Education data is unavailable/).waitFor();
  await page.getByText("Show available years").click();
  await page.locator(".coverage").waitFor();
  await page.goto(url + "#Companies/AMAZON%20WEB%20SERVICES%2C%20INC.");
  await page.locator(".metrics").getByText("22,511", { exact: true }).waitFor();
  console.log("All six dashboard corrections passed");
} finally {
  await browser.close();
  server.httpServer.close();
}
