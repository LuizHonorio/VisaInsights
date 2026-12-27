import { preview } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const server = await preview({ preview: { port: 4185, host: "127.0.0.1" } });
const b = await chromium.launch({ channel: "msedge" });
const url = server.resolvedUrls.local[0];
try {
  const p = await b.newPage();
  p.setDefaultTimeout(7500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  async function open(hash, name) {
    await p.goto(url + "#" + hash);
    await p.waitForFunction((t) => document.title.startsWith(t + " |"), name);
  }
  const check = async (selector, text) => {
    await p.locator(selector).filter({ hasText: text }).first().waitFor();
    console.log("OK", text);
  };
  await open("Home", "Home");
  await p.locator("form input").fill("Data Analyst");
  await p.locator("form input").press("Enter");
  await check("section h2", "26,433");
  await p.getByRole("button", { name: "Annual offer" }).click();
  await p.waitForSelector("tbody");
  const values = await p
    .locator('td[data-label="Annual offer"]')
    .allTextContents();
  assert.ok(values.every((v) => v !== "—"));
  await p.getByPlaceholder("Employer or job title").fill("no-company-99999999");
  await check("section", "No matching filings");
  await open("Dashboard", "Dashboard");
  const sel = async (i, value) =>
    p.locator("select").nth(i).selectOption(value);
  for (const [fy, type, n] of [
    ["2024", "H-1B1", "3,675"],
    ["2022", "E-3", "11,135"],
  ]) {
    await sel(0, fy);
    await sel(1, type);
    await check(".metrics", n);
  }
  await p.getByText("Reset", { exact: true }).click();
  await sel(4, "Master's");
  await sel(3, "Certified");
  for (const [label, value] of [
    ["Minimum annual offer", 100000],
    ["Maximum annual offer", 150000],
  ]) {
    await p.getByLabel(label).evaluate((el, value) => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      ).set.call(el, value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  }
  await check(".metrics", "26,306");
  await check(".metrics", "$122,699");
  await open("Companies/GOOGLE%20LLC", "GOOGLE LLC");
  await p.locator(".mix button").filter({ hasText: "PERM" }).click();
  await check(".metrics", "7,869");
  await check(".metrics", "$123,614");
  for (const tab of ["Job titles", "Locations", "Historical records"]) {
    await p.locator(".tabs").getByText(tab).click();
    await p.waitForSelector(
      tab === "Historical records" ? "tbody" : ".ranking",
    );
  }
  await open("About", "About");
  await p.locator("summary").first().click();
  await check("details[open]", "September");
  await open("Historical%20Records", "Historical Records");
  await p.getByRole("button", { name: "432,435" }).click();
  await check("footer", "432,435 /");
  assert.equal(await p.locator("tbody tr").count(), 3);
  assert.ok(await p.getByRole("button", { name: "Next" }).isDisabled());
  await open("unknown%zz", "Home");
  await check(".metrics", "3,459,475");
  await p.route("**/fy26-v2/index.json", (r) => r.abort());
  await p.reload();
  await check("main", "Data could not load");
  await p.unroute("**/fy26-v2/index.json");
  await p.getByText("Retry").click();
  await check(".metrics", "3,459,475");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  server.httpServer.close();
}
