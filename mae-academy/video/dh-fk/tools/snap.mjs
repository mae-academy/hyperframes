// usage: node tools/snap.mjs out_dir t1 t2 ...   -> PNG per time (seeks window.__render(t))
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const [out, ...ts] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on("pageerror", (e) => {
  console.log("PAGEERR", e.message);
  process.exit(1);
});
p.on("console", (m) => m.type() === "error" && console.log("CONSOLE", m.text()));
await p.goto("file://" + resolve("index.html"));
await p.waitForFunction(() => window.__render, null, { timeout: 30000 });
await p.evaluate(() => document.fonts.ready);
for (const t of ts) {
  await p.evaluate((t) => window.__render(+t), t);
  await p.screenshot({ path: `${out}/t${String(t).replace(".", "_")}.png` });
}
await b.close();
