// usage: node stills.mjs          -> out/still_1..3.jpg (1080x1920)
//        node stills.mjs preview  -> out/preview.mp4 (540x960, 30 fps, 14 s, silent draft, not the final render)
// Serves dist/ over http (ES modules) and drives Chromium.
import fs from "node:fs";
import http from "node:http";
import { execFileSync, spawn } from "node:child_process";
import path from "node:path";
import { createRequire } from "node:module";
import { DELTA, P, simulate, zeros } from "./physics.mjs";
const { chromium } = createRequire("/opt/node22/lib/node_modules/")("playwright");
const here = path.dirname(new URL(import.meta.url).pathname),
  dist = path.join(here, "dist"),
  kit = path.join(here, "../_dark");
fs.mkdirSync(path.join(dist, "fonts"), { recursive: true });
fs.mkdirSync(path.join(here, "out"), { recursive: true });
for (const n of ["Main-Regular", "Main-Bold", "Math-Italic"])
  fs.copyFileSync(`${kit}/fonts/KaTeX_${n}.woff2`, `${dist}/fonts/${n}.woff2`);
// three.js is over the 500 KB repo limit: read it from the branch that already holds it
for (const n of ["three.module.min.js", "three.core.min.js"]) {
  const src = `origin/claude/block-vs-mason:reels/magnet-pipe/assets/three/${n}`;
  fs.writeFileSync(
    `${dist}/${n}`,
    execFileSync("git", ["show", src], { cwd: here, maxBuffer: 1 << 24 }),
  );
}
for (const n of ["scene.js", "aircraft.js", "environment.js"])
  fs.copyFileSync(`${here}/${n}`, `${dist}/${n}`);
const fine = simulate(6, 1e-3),
  samples = fine.filter((_, i) => i % 10 === 0);
const min = fine.reduce((m, p) => (p.h < m.h ? p : m));
const [zp, zm] = zeros();
const face = (fam, file, extra) =>
  `@font-face{font-family:${fam};src:url(fonts/${file}.woff2);${extra}}`;
fs.writeFileSync(
  `${dist}/index.html`,
  `<!doctype html><meta charset="utf-8"><style>${face("KaTeX_Main", "Main-Regular", "")}${face("KaTeX_Main", "Main-Bold", "font-weight:700")}${face("KaTeX_Math", "Math-Italic", "font-style:italic")}
*{margin:0}canvas{position:absolute;left:0;top:0;width:1080px;height:1920px}body{width:1080px;height:1920px;overflow:hidden;background:#0A0A10}</style>
<canvas id="gl"></canvas><canvas id="ov"></canvas>
<script>window.__DATA=${JSON.stringify({ samples, zp, zm, delta: DELTA, dip: min.h, tDip: min.t, P })}</script><script type="module" src="scene.js"></script>`,
);
const types = { ".html": "text/html", ".js": "text/javascript", ".woff2": "font/woff2" };
const srv = http.createServer((req, res) => {
  const f = path.join(dist, path.basename(req.url === "/" ? "index.html" : req.url.split("?")[0]));
  const g = fs.existsSync(f) ? f : path.join(dist, "fonts", path.basename(f));
  if (!fs.existsSync(g)) return res.writeHead(404).end();
  res
    .writeHead(200, { "content-type": types[path.extname(g)] || "application/octet-stream" })
    .end(fs.readFileSync(g));
});
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const preview = process.argv[2] === "preview";
const page = await b.newPage({
  viewport: { width: 1080, height: 1920 },
  deviceScaleFactor: preview ? 0.5 : 2, // stills are 2x supersampled
});
const errs = [];
page.on("pageerror", (e) => errs.push(String(e)));
await page.goto(`http://localhost:${srv.address().port}/`);
await page.waitForFunction(() => window.__ready, null, { timeout: 120000 });
const FPS = 30,
  DUR = 14;
if (preview) {
  const out = path.join(here, "out/preview.mp4");
  const ff = spawn(
    "ffmpeg",
    `-y -v error -f image2pipe -framerate ${FPS} -i - -c:v libx264 -crf 20 -pix_fmt yuv420p -movflags +faststart`
      .split(" ")
      .concat(out),
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const track = [];
  for (let n = 0; n < FPS * DUR; n++) {
    track.push(await page.evaluate((v) => window.__seek(v), n / FPS));
    ff.stdin.write(await page.screenshot({ type: "jpeg", quality: 92 }));
  }
  fs.writeFileSync(path.join(here, "out/track.json"), JSON.stringify(track));
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
} else {
  for (const k of [0, 1, 2]) {
    await page.evaluate((k) => window.__still(k), k);
    const png = path.join(here, `out/still_${k + 1}.png`);
    await page.screenshot({ path: png });
    execFileSync("ffmpeg", [
      "-y",
      "-v",
      "error",
      "-i",
      png,
      "-vf",
      "scale=1080:1920:flags=lanczos",
      "-q:v",
      "3",
      path.join(here, `out/still_${k + 1}.jpg`),
    ]);
  }
}
console.log(
  errs.length ? errs : preview ? "preview written, no page errors" : "3 stills, no page errors",
);
await b.close();
srv.close();
