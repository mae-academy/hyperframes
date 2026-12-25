// Direct frame capture: seeks the registered root timeline and pipes screenshots to ffmpeg in frame order.
// usage: [SCALE=2] node tools/capture.mjs <start s> <end s> <fps> <out.mp4> [browsers=3]
// SCALE=2 renders the page and the WebGL stage at device pixel ratio 2: native 3840 x 2160.
// Frames sit on the global grid k/fps, so consecutive scene files join without a gap or a repeated frame.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";

const { chromium } = createRequire(import.meta.url)("playwright");
const [a, b, f, out, w = "3"] = process.argv.slice(2);
const S = +(process.env.SCALE ?? 1);
const fps = +f,
  k0 = Math.ceil(+a * fps - 1e-6),
  k1 = Math.ceil(+b * fps - 1e-6),
  N = +w;
const ff = spawn(
  "ffmpeg",
  [
    ..."-v error -y -f image2pipe -c:v mjpeg -framerate".split(" "),
    String(fps),
    ..."-i - -vf scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p -c:v libx264 -profile:v high -preset fast -crf 16 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -threads 2".split(
      " ",
    ),
    "-level",
    S === 2 ? "5.2" : "4.2",
    out,
  ],
  { stdio: ["pipe", "inherit", "inherit"] },
);
const done = once(ff, "close");
// exact repeats found by tools/framesig.mjs (REPS=1) are encoded again without being drawn again
const R =
  process.env.REPS && existsSync("qa/frame_reps.json")
    ? JSON.parse(readFileSync("qa/frame_reps.json"))
    : null;
const same = (k) => R?.fps === fps && k > k0 && R.rep[k] === R.rep[k - 1];
let last = null;
const ready = new Map();
let next = k0,
  want = k0;
const errors = [];
const launch = {
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
};
const t0 = Date.now();
async function flush() {
  while (ready.has(want)) {
    const buf = ready.get(want) ?? last;
    last = buf;
    ready.delete(want++);
    if (!ff.stdin.write(buf)) await once(ff.stdin, "drain");
  }
}
let chain = Promise.resolve();
async function worker() {
  const br = await chromium.launch(launch);
  const p = await br.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: S });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(pathToFileURL(resolve("index.html")).href);
  await p.waitForFunction(() => window.__timelines?.main && window.__render);
  await p.evaluate(() => document.fonts.ready);
  const cdp = await p.context().newCDPSession(p);
  while (next < k1 && !errors.length) {
    const k = next++;
    if (same(k)) {
      ready.set(k, null);
      chain = chain.then(flush);
      continue;
    }
    await p.evaluate((t) => {
      window.__timelines.main.seek(t, false);
      window.__render(t); // no-op when the seek already drew this instant
    }, k / fps);
    const { data } = await cdp.send("Page.captureScreenshot", {
      format: "jpeg",
      quality: 96,
      optimizeForSpeed: true,
      ...(S > 1 && { clip: { x: 0, y: 0, width: 1920, height: 1080, scale: S } }),
    });
    ready.set(k, Buffer.from(data, "base64"));
    chain = chain.then(flush);
    while (ready.size > 24) await new Promise((r) => setTimeout(r, 20));
  }
  await br.close();
}
await Promise.all(Array.from({ length: N }, worker));
await chain;
ff.stdin.end();
const [code] = await done;
const n = k1 - k0;
console.log(
  `${out}: ${n} frames, ${((Date.now() - t0) / n).toFixed(0)} ms/frame, errors ${errors.length} ${errors[0] ?? ""}`,
);
process.exit(code || errors.length || want !== k1 ? 1 : 0);
