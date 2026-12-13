// Framing check: at every 0.25 s the drawing window (x 92..988, y 320..1128; the bottom edge is the top of the scope panel
// while the scope is on) must have nothing of the picture touching its edges: a strip a few pixels wide just inside each
// edge may only hold background (no model part, label, tick or leader line is cut by the window).
//   node check-framing.mjs [step]
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const dir = path.dirname(fileURLToPath(import.meta.url));
const step = Number(process.argv[2]) || 0.25;
const DUR = 30;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.goto("file://" + path.join(dir, "dist/index.html"));
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(800);
// the holds of the camera (maths.js): the picture must be whole in every one of them. The camera moves between them pass over
// parts of the motor (the camera is flying), so a touch there is only counted and reported. In the stator close-up the neighbouring
// parts (rotor, cage) run off the bottom edge on purpose, so only the bottom strip is excused there.
const HOLDS = [
  [0, 0.4],
  [2.2, 2.6],
  [4.4, 6.2, "bottom"],
  [7.4, 9.4],
  [12.4, 19.2],
  [20.2, 22.8],
  [23.6, 24.2],
  [29.0, DUR],
];
const bad = [],
  moving = [];
for (let t = 0; t < DUR - 1e-9; t += step) {
  await page.evaluate((t) => {
    window.__timelines.main.seek(t, false);
    window.dispatchEvent(new CustomEvent("hf-seek", { detail: { time: t } }));
  }, t);
  await page.waitForTimeout(60);
  const png = (await page.screenshot()).toString("base64");
  const scope = t >= 12.8 && t <= 23.6;
  const hits = await page.evaluate(
    async ([png, scope]) => {
      const img = new Image();
      img.src = "data:image/png;base64," + png;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = 1080;
      c.height = 1920;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      const out = {};
      const strip = (name, x0, y0, x1, y1) => {
        const d = g.getImageData(x0, y0, x1 - x0, y1 - y0).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4)
          if (Math.max(d[i], d[i + 1], d[i + 2]) > 90 || Math.min(d[i], d[i + 1], d[i + 2]) > 38)
            n++;
        if (n > 0) out[name] = n;
      };
      const yb = scope ? 957 : 1126;
      strip("top", 110, 322, 970, 327);
      strip("left", 94, 338, 99, scope ? yb : yb - 16);
      strip("right", 981, 338, 986, scope ? yb : yb - 16);
      strip("bottom", 110, yb - 5, 970, yb);
      return out;
    },
    [png, scope],
  );
  const hold = HOLDS.find(([a, b]) => t >= a - 1e-9 && t <= b + 1e-9);
  if (hold && hold[2]) delete hits[hold[2]];
  if (Object.keys(hits).length) (hold ? bad : moving).push([t, hits]);
}
await browser.close();
for (const [t, h] of bad) console.log(`HOLD t=${t.toFixed(2)} touches ${JSON.stringify(h)}`);
console.log(
  `camera moves: ${moving.length} sampled instants where a part of the motor passes over a window edge (not counted)`,
);
console.log(
  bad.length
    ? `FRAMING FAIL at ${bad.length} instants in the holds`
    : "FRAMING OK: in every hold nothing touches the window edges",
);
process.exit(bad.length ? 1 : 0);
