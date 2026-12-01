// Captures real screenshots of the Cosign dashboard (ui/dist served on 127.0.0.1:4317) for the film.
// Usage: node video/capture.mjs
import { chromium } from "playwright";
import fs from "node:fs";
const OUT = "video/assets/shots";
fs.mkdirSync(OUT, { recursive: true });
const BASE = "http://127.0.0.1:4317/";
const TRADE = "0x6e02064a32009d8636bd60c002d9c7ee0fe4b4b88235cda6b7b8c8b769d74584";
const V22 = "0x6Cc7232846F6A85d596d2406D95b1b1325Da7F76";

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2, colorScheme: "dark" });
const p = await ctx.newPage();
await p.goto(BASE, { waitUntil: "networkidle" });
await p.waitForTimeout(2500);
await p.screenshot({ path: `${OUT}/hero.png` });
console.log("hero");

for (const id of ["how", "allocation", "markets", "decisions", "mission", "record", "evidence"]) {
  const el = p.locator(`#${id}`);
  await el.scrollIntoViewIfNeeded();
  await p.waitForTimeout(1800);
  await el.screenshot({ path: `${OUT}/${id}.png` });
  console.log(id);
}

// Break-It Arena: all 18 attacks against the v2.2 vault (testnet), wait until every row resolved
const box = p.locator("#break");
await box.scrollIntoViewIfNeeded();
await box.locator("select").selectOption("133");
await box.locator("input[aria-label='Vault address']").fill(V22);
await box.getByRole("button", { name: /Run all/ }).click();
for (let i = 0; i < 300; i++) {
  await p.waitForTimeout(1000);
  await box.scrollIntoViewIfNeeded();
  const rows = await box.locator("ol li").allInnerTexts();
  const pending = rows.filter((r) => /\bready\b|…/.test(r)).length;
  if (i % 15 === 0) console.log("break pending", pending);
  if (pending === 0) break;
}
await p.waitForTimeout(3000);
await box.screenshot({ path: `${OUT}/break.png` });
console.log("break");

// Verify the real mainnet trade in the browser (14 checks)
const pv = await ctx.newPage();
await pv.goto(`${BASE}?verify=${TRADE}#verify`, { waitUntil: "networkidle" });
const vbox = pv.locator("#verify");
for (let i = 0; i < 90; i++) {
  await pv.waitForTimeout(1000);
  await vbox.scrollIntoViewIfNeeded();
  if (/14\s*\/\s*14|VERIFIED/i.test(await vbox.innerText())) break;
}
await pv.waitForTimeout(1500);
await vbox.screenshot({ path: `${OUT}/verify.png` });
console.log("verify");
await b.close();
