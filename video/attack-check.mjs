// Runs the dashboard's Break-It Arena headlessly against a vault and prints every row.
// Usage: node video/attack-check.mjs <133|177> [vault]   (dashboard served on 127.0.0.1:4317)
import { chromium } from "playwright";
const [net = "133", vault] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
await p.goto("http://127.0.0.1:4317/#break", { waitUntil: "networkidle" });
const box = p.locator("#break");
await box.scrollIntoViewIfNeeded();
await box.locator("select").selectOption(net);
if (vault) await box.locator("input[aria-label='Vault address']").fill(vault);
await box.getByRole("button", { name: /Run all/ }).click();
for (let i = 0; i < 180; i++) {
  await p.waitForTimeout(1000);
  const rows = await box.locator("ol li").allInnerTexts();
  if (rows.every((r) => !/ready|…/.test(r))) break; // every row resolved (results animate in one by one)
}
const err = await box.locator("p.text-coral").allInnerTexts();
if (err.length) console.log("error:", err.join(" "));
await p.waitForTimeout(2500);
const rows = await box.locator("ol li").allInnerTexts();
for (const r of rows) console.log(r.replace(/\s*\n\s*/g, " | "));
await b.close();
