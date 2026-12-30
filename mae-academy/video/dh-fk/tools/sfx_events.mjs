// Exports every visual event that earns a sound, straight from the film's own tracks -> qa/sfx_events.json
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto(pathToFileURL(resolve("index.html")).href);
await p.waitForFunction(() => window.__render);
const ev = await p.evaluate(() => {
  const m = window.__T.m,
    out = {
      cuts: window.__cuts.map((c) => c.t).filter((t) => t > 0),
      glides: [],
      cards: [],
      locks: [],
      right: [],
      servo: [],
    };
  const on = (k, f) => {
    const ks = m.get(k) ?? [];
    for (let i = 1; i < ks.length; i++)
      if (ks[i][1] > 0.5 && ks[i - 1][1] <= 0.5) f(ks[i - 1][0] < -1e8 ? ks[i][0] : ks[i - 1][0]);
  };
  // camera snaps: eased moves shorter than 2 s
  const q = m.get("cam.q");
  for (let i = 1; i < q.length; i++)
    if (q[i][2] === "io" && q[i][0] - q[i - 1][0] < 2.2) out.glides.push([q[i - 1][0], q[i][0]]);
  for (const k of m.keys()) {
    if (/\.row\d+$|\.l\d+$/.test(k)) on(k, (t) => out.locks.push([t, k]));
    if (/^s2\.r[01]\.o$|^s7\.r[12]\.o$/.test(k)) on(k, (t) => out.right.push([t, k]));
    if (
      /^s\d+\.[a-z0-9_]+\.o$/.test(k) &&
      document.querySelector(`#${k.slice(0, -2).replace(/[^\w-]/g, "_")}.card`)
    )
      on(k, (t) => out.cards.push([t, k]));
  }
  // close-up joint demonstrations only: Scene 3 split screen, Scene 9 docking
  for (const [k, lo, hi] of [
    ["s3r.q1", 103 - 11.75, 119 - 11.75],
    ["s3p.q1", 111 - 11.75, 119 - 11.75],
    ["s9c.q1", 353, 360],
    ["s9c.q3", 353, 360],
  ]) {
    const ks = m.get(k) ?? [];
    for (let i = 1; i < ks.length; i++)
      if (ks[i][1] !== ks[i - 1][1] && ks[i - 1][0] >= lo && ks[i][0] <= hi)
        out.servo.push([ks[i - 1][0], ks[i][0], k]);
  }
  return out;
});
writeFileSync("qa/sfx_events.json", JSON.stringify(ev, null, 1));
for (const k in ev) console.log(k, ev[k].length);
await b.close();
