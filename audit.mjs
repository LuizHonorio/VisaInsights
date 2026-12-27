import { preview } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4196 } });
const browser = await chromium.launch({ channel: "msedge" });
const url = server.resolvedUrls.local[0];
const issues = [];
try {
  const p = await browser.newPage();
  p.on("pageerror", (e) => issues.push(String(e)));
  await p.addInitScript({ path: "node_modules/axe-core/axe.min.js" });
  const start = Date.now();
  await p.goto(url);
  await p.waitForSelector(".metrics");
  console.log(
    "Home ms",
    Date.now() - start,
    "asset bytes",
    await p.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .reduce((n, e) => n + e.encodedBodySize, 0),
    ),
  );
  for (const [route, ready] of [
    ["Home", ".metrics"],
    ["About", ".story"],
    ["Dashboard", ".mix"],
    ["Companies", "tbody"],
    ["Companies/GOOGLE%20LLC", ".mix"],
    ["Historical%20Records", "tbody"],
  ]) {
    await p.goto(url + "#" + route);
    await p.waitForFunction(
      (name) => document.title.startsWith(name),
      decodeURIComponent(route.split("/").pop()),
    );
    await p.waitForSelector(ready);
    const violations = await p.evaluate(async () =>
      (await window.axe.run()).violations.map((v) => [
        v.id,
        v.nodes.length,
        v.nodes[0].target,
      ]),
    );
    console.log(route, JSON.stringify(violations));
    issues.push(...violations);
  }
  for (const page of ["Next", "Previous", "Next"]) {
    const t = Date.now();
    await p.getByRole("button", { name: page, exact: true }).click();
    await p.waitForSelector("tbody");
    console.log(page, Date.now() - t);
  }
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
  server.httpServer.close();
}
