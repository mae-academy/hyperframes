// usage: node qa.cjs [step] [--list]   layout gate on every `step`-th 60 fps frame of dist/ (step 1 = all 1320 frames)
//   geometry = non-transparent pixels of the WebGL canvas (surface, cut planes, rulings, curves)
//   checks: >= 24 px to the headline and to the card; headline present with alpha >= 0.5; card has text and a coloured graph
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const GAP = 24;
(async () => {
  const step = parseInt(process.argv[2] || "1", 10);
  const { dur } = JSON.parse(fs.readFileSync(__dirname + "/assets/sched.json"));
  const port = 8500 + Math.floor(Math.random() * 90);
  const srv = spawn(
    "/opt/node22/lib/node_modules/http-server/bin/http-server",
    [__dirname + "/dist", "-p", String(port), "-s", "-c-1"],
    { stdio: "ignore" },
  );
  await new Promise((r) => setTimeout(r, 1200));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => (window.__QA = true));
  await page.goto(`http://localhost:${port}/index.html`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2500);

  const measure = (t) =>
    page.evaluate((t) => {
      window.__timelines.main.seek(t, false);
      window.dispatchEvent(new CustomEvent("hf-seek", { detail: { time: t } }));
      const card = window.__CFG.CARD;
      const read = (source, x, y, w, h, W, H) => {
        const c = document.createElement("canvas");
        c.width = W;
        c.height = H;
        const g = c.getContext("2d", { willReadFrequently: true });
        g.drawImage(source, x, y, w, h, 0, 0, W, H);
        return g.getImageData(0, 0, W, H).data;
      };
      // geometry bounding box, in 1080 x 1920 layout pixels
      const gl = document.getElementById("gl");
      const W = 540,
        H = 960;
      const d = read(gl, 0, 0, gl.width, gl.height, W, H);
      let x0 = W,
        x1 = -1,
        y0 = H,
        y1 = -1;
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++)
          if (d[4 * (y * W + x) + 3] > 10) {
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y);
          }
      const box = x1 < 0 ? null : [2 * x0, 2 * y0, 2 * x1 + 2, 2 * y1 + 2];
      // text boxes recorded by the page
      const head = window.__TB.filter((r) => r.y1 < card.y - 400);
      const words = window.__TB.filter(
        (r) => r.y0 >= card.y && r.y1 <= card.y + card.h && r.a >= 0.5,
      );
      // coloured (not ink-grey) pixels in the plot half of the card
      const cv = document.getElementById("cv");
      const k = cv.width / 1080;
      const p = read(cv, (card.x + 55) * k, card.y * k, 300 * k, card.h * k, 300, card.h);
      let ink = 0;
      for (let i = 0; i < p.length; i += 4)
        if (
          p[i + 3] > 40 &&
          Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]) > 90
        )
          ink++;
      return {
        box,
        headBottom: head.length ? Math.max(...head.map((r) => r.y1)) : null,
        headAlpha: head.length ? Math.min(...head.map((r) => r.a)) : 0,
        words: words.length,
        ink,
        cardY: card.y,
      };
    }, t);

  const bad = { headline: [], card: [], side: [], alpha: [], empty: [] };
  const worst = { headline: 1e9, card: 1e9, side: 1e9, alpha: 1, ink: 1e9 };
  const frames = Math.round(dur * 60);
  for (let i = 0; i < frames; i += step) {
    const m = await measure(i / 60);
    const t = +(i / 60).toFixed(3);
    worst.alpha = Math.min(worst.alpha, m.headAlpha);
    worst.ink = Math.min(worst.ink, m.ink);
    if (m.headAlpha < 0.5) bad.alpha.push(t);
    if (m.words < 2 || m.ink < 150) bad.empty.push(t);
    if (!m.box) continue;
    const gaps = {
      headline: m.headBottom === null ? 1e9 : m.box[1] - m.headBottom,
      card: m.cardY - m.box[3],
      side: Math.min(m.box[0], 1080 - m.box[2]),
    };
    for (const key of ["headline", "card", "side"]) {
      worst[key] = Math.min(worst[key], gaps[key]);
      if (gaps[key] < GAP) bad[key].push(t);
    }
  }
  const ranges = (ts) => {
    const out = [];
    for (const t of ts) {
      const last = out[out.length - 1];
      if (last && t - last[1] <= (step / 60) * 1.5) last[1] = t;
      else out.push([t, t]);
    }
    return out.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(" ");
  };
  console.log(`frames checked: ${Math.ceil(frames / step)} (step ${step})`);
  for (const [key, label] of [
    ["headline", "gap to headline >= 24 px"],
    ["card", "gap to card >= 24 px"],
    ["side", "side margin >= 24 px"],
    ["alpha", "headline alpha >= 0.5"],
    ["empty", "card has text and graph"],
  ]) {
    const extra =
      key in worst
        ? `worst ${Number(worst[key]).toFixed(key === "alpha" ? 2 : 0)}`
        : `min graph px ${worst.ink}`;
    console.log(
      `${bad[key].length ? "FAIL" : "PASS"}  ${label.padEnd(26)} ${extra}; bad frames ${bad[key].length}  ${ranges(bad[key]).slice(0, 300)}`,
    );
  }
  // smoothness of the automatic framing: largest change between neighbouring 30 Hz samples, loop seam included
  const framing = await page.evaluate(() => window.__FRAMING);
  const largest = (v) => Math.max(...v.map((x, i) => Math.abs(x - v[(i + 1) % v.length])));
  const range = (v) => `${Math.min(...v).toFixed(2)}..${Math.max(...v).toFixed(2)}`;
  console.log(
    `framing: scale ${range(framing.scale)}, max step ${(100 * largest(framing.scale)).toFixed(2)} %; shift ${range(framing.shift)} px, max step ${largest(framing.shift).toFixed(1)} px`,
  );
  if (errors.length) console.log("page errors", errors.slice(0, 4));
  await browser.close();
  srv.kill();
  process.exit(Object.values(bad).some((a) => a.length) || errors.length ? 1 : 0);
})();
