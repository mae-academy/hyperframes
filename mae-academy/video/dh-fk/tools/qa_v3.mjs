// usage: node tools/qa_v3.mjs conn|layout [fps]   (3 parallel browsers; exit 1 on any failure)
//  conn   : every frame - scene-graph joint positions vs kinematics and link endpoints (< 1e-4 m), no hidden limb
//  layout : caption centring/font/width, card clipping and overlaps, labels, subject size and clipping
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const [mode = "conn", fpsArg] = process.argv.slice(2),
  fps = +(fpsArg ?? (mode === "conn" ? 60 : 4)),
  TOTAL = JSON.parse(readFileSync("assets/audio/timeline_sync.json", "utf8")).total_sec,
  N = 3;
const args = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
];
const conn = ([a, b, fps]) => {
  let max = 0,
    n = 0;
  const bad = [];
  for (let k = a; k < b; k++) {
    for (const r of window.__probe(k / fps)) {
      n++;
      if (r.err > max) max = r.err;
      if (!(r.err < 1e-4) || r.hidden) bad.push([+(k / fps).toFixed(3), r.id, r.err, r.hidden]);
    }
  }
  return { max, n, bad };
};
const layout = ([a, b, fps]) => {
  const bad = [],
    size = [],
    W = window.__world;
  const R = (e) => e.getBoundingClientRect(),
    vis = (e) => +getComputedStyle(e).opacity > 0.6 && getComputedStyle(e).visibility !== "hidden",
    hit = (A, B, p = 2) =>
      A.left < B.right - p && B.left < A.right - p && A.top < B.bottom - p && B.top < A.bottom - p;
  window.__noDraw = true;
  let caps = 0;
  for (let k = a; k < b; k++) {
    const t = k / fps;
    window.__render(t);
    const F = (...x) => bad.push([+t.toFixed(2), ...x]);
    const cap = document.getElementById("cap"),
      cr = R(cap),
      on = +cap.style.opacity > 0.5;
    if (on) {
      caps++;
      if (Math.abs(cr.left + cr.width / 2 - 960) > 1)
        F("caption-off-centre", cr.left + cr.width / 2);
      if (cr.width > 1281) F("caption-too-wide", cr.width);
      if (Math.abs(1080 - cr.bottom - 28) > 1) F("caption-bottom", cr.bottom);
      if (!getComputedStyle(cap).fontFamily.startsWith("Poppins")) F("caption-font");
    }
    const cards = [...document.querySelectorAll("#ov > div")].filter(vis),
      lb = [...document.querySelectorAll(".lb")].filter(vis);
    for (const c of cards) {
      const q = R(c);
      if (q.left < 0 || q.right > 1921 || q.top < 0 || q.bottom > 1081) F("card-clipped", c.id);
      if (on && hit(q, cr, 0))
        F("card-under-caption", c.id, Math.round(q.bottom), Math.round(cr.top));
      if (c.classList.contains("card"))
        for (const e of c.querySelectorAll("span,td,div,svg")) {
          if (
            e.closest(".katex-mathml") ||
            +(e.closest(".ln")?.style.opacity ?? 1) < 1 ||
            +(e.closest("tr")?.style.opacity || 1) < 1
          )
            continue;
          const z = R(e);
          if (
            z.width > 1 &&
            (z.right > q.right + 1 || z.left < q.left - 1 || z.bottom > q.bottom + 1)
          ) {
            F(
              "card-overflow",
              c.id,
              Math.round(z.right - q.right),
              Math.round(z.bottom - q.bottom),
            );
            break;
          }
        }
    }
    // Gate D: nothing may enter the logo badge or its clearance
    const wm = document.getElementById("wm"),
      wr = wm.getBoundingClientRect();
    if (+getComputedStyle(wm).opacity > 0.05)
      for (const c of [
        ...cards.filter((c) => !c.classList.contains("split")),
        ...document.querySelectorAll("#lbl .lb"),
      ])
        if (+c.style.opacity > 0.05 && hit(R(c), wr, 0))
          F("logo-overlap", c.id || c.textContent.slice(0, 20));
    const solid = cards
      .filter((c) => !c.classList.contains("split"))
      .filter((c) => c.classList.contains("card") || c.classList.contains("free"));
    for (let i = 0; i < solid.length; i++)
      for (let j = i + 1; j < solid.length; j++)
        if (hit(R(solid[i]), R(solid[j]))) F("card-overlap", solid[i].id, solid[j].id);
    for (let i = 0; i < lb.length; i++) {
      const q = R(lb[i]);
      if (q.left < 0 || q.right > 1920 || q.top < 0 || q.bottom > 1080)
        F("label-clipped", lb[i].textContent);
      if (on && hit(q, cr, 0)) F("label-under-caption", lb[i].textContent);
      for (const c of solid) if (hit(q, R(c), 3)) F("label-under-card", lb[i].textContent, c.id);
      for (let j = i + 1; j < lb.length; j++)
        if (hit(q, R(lb[j]))) F("label-overlap", lb[i].textContent, lb[j].textContent);
    }
    if (window.__cuts.some((c) => Math.abs(t - c.t) < c.d / 2 + 0.05)) continue;
    // subject = fully opaque bodies and triads
    let x0 = 1e9,
      x1 = -1e9,
      y0 = 1e9,
      y1 = -1e9,
      tot = 0,
      under = 0,
      seen = 0;
    const cz = solid.map(R),
      take = (o, faint = false) => {
        const g = o.geometry?.attributes?.position;
        if (!g || o.isLine2) return;
        const st = Math.max(1, Math.floor(g.count / 40));
        for (let i = 0; i < g.count; i += st) {
          const v = o.position.clone().fromBufferAttribute(g, i).applyMatrix4(o.matrixWorld),
            s = W.project(v);
          x0 = Math.min(x0, s.x);
          x1 = Math.max(x1, s.x);
          y0 = Math.min(y0, s.y);
          y1 = Math.max(y1, s.y);
          if (faint) continue;
          tot++;
          if (cz.some((q) => s.x > q.left && s.x < q.right && s.y > q.top && s.y < q.bottom))
            under++;
          if (s.x > 0 && s.x < 1920 && s.y > 0 && s.y < 1080) seen++;
        }
      };
    for (const r of window.__robots) {
      if (!r.group.visible) continue;
      for (const p of r.body.parts)
        if (p.mat.opacity > 0.2 && p.mesh.visible) take(p.mesh, p.mat.opacity < 0.9);
      for (const f of r.frames)
        for (const c of "XYZ")
          if (f.a[c].visible && f.a[c].userData.mat.opacity > 0.9)
            f.a[c].children.forEach((o) => take(o));
    }
    if (W.props?.visible) W.props.children.forEach((o) => take(o, true));
    for (const c of "XYZ")
      if (W.mover?.a[c].visible && W.mover.g.parent.visible)
        W.mover.a[c].children.forEach((o) => take(o, true));
    if (!tot) continue;
    const ids =
      window.__robots
        .filter((r) => r.group.visible)
        .map((r) => r.id)
        .join("+") + (W.info.ortho ? " ortho" : " persp");
    const fr = Math.max(
      // Scene 10 is a 50/50 split: its viewport is the right-hand 960 px pane
      (Math.min(x1, 1920) - Math.max(x0, 0)) / (/^s10/.test(ids) ? 960 : 1920),
      (Math.min(y1, 1080) - Math.max(y0, 0)) / 1080,
    );
    size.push([+t.toFixed(2), +fr.toFixed(3)]);
    // size is judged on holds; a zooming camera is mid-transition
    const dh = Math.abs(W.info.h - (window.__h ?? W.info.h)) / W.info.h;
    window.__h = W.info.h;
    if (dh < 0.03 && fr < 0.55) F("subject-small " + fr.toFixed(2), ids);
    // detail framings crop neighbouring metal on purpose: orthographic pair views and the spherical-wrist close-up
    const detail = W.info.p < 0.9 || (t > 289.66 && t < 294.96) || (t > 354.46 && t < 358.46);
    if (!detail && seen / tot < 0.97) F("subject-clipped", ids, +(seen / tot).toFixed(3));
    if (under / tot > 0.02) F("card-over-subject", ids, +(under / tot).toFixed(3));
  }
  return { bad, caps, size };
};
const F = Math.ceil(TOTAL * fps);
const res = await Promise.all(
  [...Array(N).keys()].map(async (w) => {
    const b = await chromium.launch({ args }),
      p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    p.on("pageerror", (e) => {
      console.log("PAGEERR", e.message);
      process.exit(1);
    });
    await p.goto("file://" + resolve("index.html"));
    await p.waitForFunction(() => window.__render, null, { timeout: 30000 });
    await p.evaluate(() => document.fonts.ready);
    const out = [];
    // interleaved chunks balance heavy and light scenes
    const C = mode === "conn" ? 600 : 20;
    for (let k = w * C; k < F; k += N * C)
      out.push(await p.evaluate(mode === "conn" ? conn : layout, [k, Math.min(k + C, F), fps]));
    await b.close();
    return out;
  }),
);
const all = res.flat(),
  bad = all.flatMap((r) => r.bad).sort((a, b) => a[0] - b[0]);
mkdirSync("qa", { recursive: true });
if (mode === "conn") {
  const max = Math.max(...all.map((r) => r.max)),
    n = all.reduce((s, r) => s + r.n, 0);
  writeFileSync(
    "qa/connectivity_v3.json",
    JSON.stringify(
      {
        fps,
        frames: F,
        robot_poses: n,
        max_error_m: max,
        failures: bad.length,
        sample: bad.slice(0, 40),
      },
      null,
      1,
    ),
  );
  console.log(
    `connectivity: ${F} frames, ${n} robot poses, max error ${max.toExponential(2)} m, failures ${bad.length}`,
    bad.slice(0, 5),
  );
} else {
  const sz = all
    .flatMap((r) => r.size)
    .map((x) => x[1])
    .sort((a, b) => a - b);
  writeFileSync(
    "qa/layout_v3.json",
    JSON.stringify(
      {
        fps,
        frames: F,
        captions: all.reduce((s, r) => s + r.caps, 0),
        subject_min: sz[0],
        subject_median: sz[sz.length >> 1],
        failures: bad.length,
        findings: bad,
      },
      null,
      1,
    ),
  );
  const by = {};
  for (const x of bad) {
    const k = x
      .slice(1)
      .filter((v) => typeof v !== "number")
      .join(" ");
    (by[k] ??= []).push(x[0]);
  }
  for (const k in by) {
    const run = [];
    for (const t of by[k])
      if (run.length && t - run.at(-1)[1] <= 2.1 / fps) run.at(-1)[1] = t;
      else run.push([t, t]);
    console.log(
      k,
      by[k].length,
      run
        .slice(0, 8)
        .map((r) => r.join("-"))
        .join(" "),
    );
  }
  console.log(
    `layout: ${F} frames, subject min ${sz[0]} median ${sz[sz.length >> 1]}, findings ${bad.length}`,
  );
}
process.exit(bad.length ? 1 : 0);
