// Captures real screenshots of the Cosign dashboard (served from ui/dist on 127.0.0.1) for the film.
import { chromium } from "playwright";
import fs from "node:fs";
const OUT = "video/assets/shots";
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2, colorScheme: "dark" });
await p.goto("http://127.0.0.1:4317/", { waitUntil: "networkidle" });
await p.waitForTimeout(2500);
await p.screenshot({ path: `${OUT}/hero.png` });
for (const id of ["how", "break", "markets", "decisions", "mission", "record", "verify", "evidence"]) {
  const el = p.locator(`#${id}`);
  await el.scrollIntoViewIfNeeded();
  await p.waitForTimeout(1500);
  await el.screenshot({ path: `${OUT}/${id}.png` });
  console.log("shot", id);
}
// Run all attacks live against mainnet (read-only eth_call)
const run = p.getByRole("button", { name: /run all/i }).first();
if (await run.count()) {
  await p.locator("#break").scrollIntoViewIfNeeded();
  await run.click();
  for (let i = 0; i < 60; i++) {
    await p.waitForTimeout(1000);
    const txt = await p.locator("#break").innerText();
    const m = txt.match(/(\d+)\s*\/\s*15/);
    if (i % 5 === 0) console.log("attacks", m?.[0]);
    if (m && m[1] === "15") break;
  }
  await p.waitForTimeout(1500);
  await p.locator("#break").screenshot({ path: `${OUT}/break_done.png` });
  console.log("shot break_done");
}
// Countersign stage: play first scenario
const how = p.locator("#how");
await how.scrollIntoViewIfNeeded();
const btns = how.getByRole("button");
console.log("how buttons:", await btns.allInnerTexts());
await b.close();
