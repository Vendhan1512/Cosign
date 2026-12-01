// Serves the Owner Console on 127.0.0.1 with an allowlist: the console page and the public
// deployment records, nothing else. Never serve the repository root (it holds .env).
// Run from the repository root: node tools/owner-console/serve.mjs
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const PORT = Number(process.env.PORT || 8080);
const files = new Map([
  ["/tools/owner-console/", ["tools/owner-console/index.html", "text/html; charset=utf-8"]],
  ["/tools/owner-console/index.html", ["tools/owner-console/index.html", "text/html; charset=utf-8"]],
]);
for (const f of fs.readdirSync(path.join(ROOT, "contracts/deployments"))) {
  if (/^\d+\.json$/.test(f)) files.set(`/contracts/deployments/${f}`, [`contracts/deployments/${f}`, "application/json"]);
}

http
  .createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1").pathname;
    if (url === "/") { res.writeHead(302, { Location: "/tools/owner-console/" }); return res.end(); }
    const hit = files.get(url);
    if (!hit || req.method !== "GET") { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "Content-Type": hit[1], "Cache-Control": "no-store" });
    fs.createReadStream(path.join(ROOT, hit[0])).pipe(res);
  })
  .listen(PORT, "127.0.0.1", () => console.log(`Owner Console: http://127.0.0.1:${PORT}/tools/owner-console/`));
