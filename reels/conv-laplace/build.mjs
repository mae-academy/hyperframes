// CONVOLUTION AND LAPLACE: ONE RED KERNEL WALKS THROUGH FIVE BLUE SHAPES (18.0 s, a seamless loop).
//   node build.mjs  ->  index.html (GSAP from cdnjs) + dist/index.html (GSAP vendored, for offline render)
// h(t) = e^(-t) u(t) (the red kernel, flipped: h(p - tau)) walks to the right at a constant speed through a ring of five blue inputs (an impulse, a narrow
// pulse, a wide pulse, a triangle and a double pulse) laid out on a circle of length P = 11 (the window wraps round: the picture is the periodic
// steady state). The purple area is x(tau) h(p - tau) and the output y(p) is its integral; the same output is computed again from the Laplace side,
// Y(s) = X(s) H(s), by inverting the products (steps g and ramps r of the kernel, shifted and added), and drawn dashed white on top of the purple trace.
// The build asserts the maths (the exact area against a numeric integral, the superposition against the exact area, the transform of each shape's
// response against X(s) H(s) for random real s, the periodicity) and the loop (one trip round the ring in the loop, every caption comes before its shape).
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const katexMod = require("./vendor/katex/katex.min.cjs");
const katex = katexMod.renderToString ? katexMod : katexMod.default;

const C = { red: "#FF0044", blue: "#0088FF", purple: "#B026FF", white: "#FFFFFF" };
const W = 1080,
  H = 1920,
  DUR = 18.0;

// ------------------------------------------------------------------ the ring and the walker
const PER = 11; // the circumference of the ring: the window of tau
const BOUND = [0, 2.2, 4.4, 6.4, 8.8, 11]; // the five shapes own a slot each (where its caption holds)
const slotOf = (p) => BOUND.findIndex((b, i) => i < 5 && p >= b && p < BOUND[i + 1]);
const P0 = 1.0; // the position of the kernel at t = 0 (between the impulse and the narrow pulse)
const V = PER / DUR; // one trip round the ring in the loop
const pos = (t) => (((P0 + V * t) % PER) + PER) % PER;
// piecewise-linear inputs: x(tau) = alpha + beta tau on [a, b]; deltas [tau0, area]
const SHAPES = [
  { name: "impulse", deltas: [[1.7, 1]], pieces: [] },
  { name: "narrow pulse", deltas: [], pieces: [[2.8, 3.4, 1, 0]] },
  { name: "wide pulse", deltas: [], pieces: [[4.8, 6.3, 1, 0]] },
  {
    name: "triangle",
    deltas: [],
    pieces: [
      [6.7, 7.7, -6.7, 1],
      [7.7, 8.7, 8.7, -1],
    ],
  },
  {
    name: "double pulse",
    deltas: [],
    pieces: [
      [9.1, 9.5, 1, 0],
      [10.0, 10.4, 1, 0],
    ],
  },
];
// the edges the walker meets (for the sound): [tau, shape index]
const EDGE_TAUS = [];
SHAPES.forEach((s, k) => {
  for (const [t0] of s.deltas) EDGE_TAUS.push([t0, k]);
  const set = new Set();
  for (const [a, b] of s.pieces) {
    set.add(a);
    set.add(b);
  }
  for (const e of [...set].sort((x, y) => x - y)) EDGE_TAUS.push([e, k]);
});
const edgeTime = (tau) => {
  const d = (((tau - P0) % PER) + PER) % PER; // distance the walker still has to cover
  return d / V;
};
const EDGES = EDGE_TAUS.map(([tau, k]) => [Math.round(edgeTime(tau) * 1000) / 1000, k]).sort(
  (a, b) => a[0] - b[0],
);

// ------------------------------------------------------------------ route 1: the convolution integral, exactly (piecewise linear x times e^-(p - tau))
const areaRaw = (sh, u) => {
  // the integral of x(tau) h(u - tau) over the (absolute) tau of one copy of the shape
  let s = 0;
  for (const [t0, A] of sh.deltas) if (u > t0) s += A * Math.exp(-(u - t0));
  for (const [a, b, al, be] of sh.pieces) {
    if (u <= a) continue;
    const c = Math.min(b, u);
    const F = (tau) => Math.exp(tau) * (al + be * tau - be);
    s += Math.exp(-u) * (F(c) - F(a));
  }
  return s;
};
const yConv = (u) => {
  // the periodic steady state: the copies of the ring one, two, three... periods earlier contribute their tails
  let s = 0;
  for (const sh of SHAPES) for (let k = 0; k <= 3; k++) s += areaRaw(sh, u + k * PER);
  return s;
};
// ------------------------------------------------------------------ route 2: Laplace. X(s) H(s) inverted: shifted steps g and ramps r of the kernel
const gS = (t) => (t > 0 ? 1 - Math.exp(-t) : 0); // response to a unit step
const rR = (t) => (t > 0 ? t - 1 + Math.exp(-t) : 0); // response to a unit ramp
const resp = [
  (t, o) => (t > o ? Math.exp(-(t - o)) : 0), // impulse at o: X = 1 (delay o)
  (t, o) => gS(t - o) - gS(t - o - 0.6), // narrow pulse of width 0.6
  (t, o) => gS(t - o) - gS(t - o - 1.5), // wide pulse of width 1.5
  (t, o) => rR(t - o) - 2 * rR(t - o - 1) + rR(t - o - 2), // triangle of base 2: X = (1 - e^-s)^2 / s^2
  (t, o) => gS(t - o) - gS(t - o - 0.4) + gS(t - o - 0.9) - gS(t - o - 1.3), // double pulse: X = (1 - e^-0.4s)(1 + e^-0.9s) / s
];
const ORIG = [1.7, 2.8, 4.8, 6.7, 9.1]; // where each shape starts
const yLap = (u) => {
  let s = 0;
  for (let k = 0; k <= 3; k++) for (let i = 0; i < 5; i++) s += resp[i](u + k * PER, ORIG[i]);
  return s;
};
// X(s) of each shape starting at 0 (what the strip shows), and the pieces of the same shape starting at 0 for a numeric transform
const XS = [
  () => 1,
  (s) => (1 - Math.exp(-0.6 * s)) / s,
  (s) => (1 - Math.exp(-1.5 * s)) / s,
  (s) => (1 - Math.exp(-s)) ** 2 / (s * s),
  (s) => ((1 - Math.exp(-0.4 * s)) * (1 + Math.exp(-0.9 * s))) / s,
];

// ------------------------------------------------------------------ the stages of the captions (by time)
const SWAPS = [
  [2.0, 2],
  [5.6, 3],
  [8.9, 4],
  [12.8, 5],
  [16.4, 1],
]; // [time, caption id]: the shape the walker is about to meet; caption id k belongs to shape k - 1 (slot k - 1 of the ring)

(function assertMath() {
  const fail = (m) => {
    throw new Error(m);
  };
  const near = (x, y, tol, what) => {
    if (!(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)))) fail(`${what}: ${x} vs ${y}`);
  };
  let seed = 3;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  // 1. the exact area against a numeric integral of the periodic input times the kernel
  const xAt = (tau) => {
    // the periodic input, pieces only
    const q = ((tau % PER) + PER) % PER;
    let v = 0;
    for (const sh of SHAPES)
      for (const [a, b, al, be] of sh.pieces) if (q >= a && q < b) v += al + be * q;
    return v;
  };
  for (let n = 0; n < 40; n++) {
    const u = rnd() * PER;
    let s = 0;
    const d = 0.001;
    for (let tau = u - 14; tau < u; tau += d)
      s += xAt(tau + d / 2) * Math.exp(-(u - tau - d / 2)) * d;
    for (const sh of SHAPES)
      for (const [t0, A] of sh.deltas)
        for (let k = -3; k <= 3; k++) {
          const tt = t0 + k * PER;
          if (tt <= u && tt > u - 14) s += A * Math.exp(-(u - tt));
        }
    near(s, yConv(u), 2e-3, "the exact area against the numeric integral at u = " + u);
  }
  // 2. the superposition (Laplace route) equals the area for every u, and the output is periodic
  for (let i = 0; i <= 2000; i++) {
    const u = (i / 2000) * PER;
    near(yLap(u), yConv(u), 1e-9, "the inverse transform equals the area at u = " + u);
  }
  near(yConv(0), yConv(PER - 1e-9), 2e-3, "the output is continuous round the ring");
  // 3. the transform of every shape's response against X(s) H(s), for random real s; and X(s) against the numeric transform of the shape
  for (let i = 0; i < 5; i++) {
    for (let n = 0; n < 25; n++) {
      const s = 0.3 + rnd() * 5;
      const M = 120000,
        T1 = 45,
        d = T1 / M;
      let Y = 0;
      for (let j = 0; j < M; j++) {
        const t = (j + 0.5) * d;
        Y += resp[i](t, 0) * Math.exp(-s * t) * d;
      }
      near(Y, XS[i](s) / (s + 1), 2e-3, `shape ${i}: Y(s) = X(s) H(s) at s = ${s}`);
      // X(s) numeric from the pieces (moved to start at 0)
      const sh = SHAPES[i];
      let X = 0;
      for (const [, A] of sh.deltas) X += A;
      for (const [a, b, al, be] of sh.pieces) {
        const N2 = 4000,
          dd = (b - a) / N2;
        for (let j = 0; j < N2; j++) {
          const tau = a + (j + 0.5) * dd;
          X += (al + be * tau) * Math.exp(-s * (tau - ORIG[i])) * dd;
        }
      }
      near(X, XS[i](s), 2e-3, `shape ${i}: X(s) in closed form at s = ${s}`);
    }
  }
  // 4. the ring: five slots, every shape inside its slot with room before it, no overlap between neighbouring responses beyond the tails
  SHAPES.forEach((sh, k) => {
    const lo = BOUND[k],
      hi = BOUND[k + 1];
    for (const [t0] of sh.deltas)
      if (!(t0 >= lo + 0.3 - 1e-9 && t0 <= hi - 0.1 + 1e-9))
        fail("a delta is outside its slot " + k);
    for (const [a, b] of sh.pieces)
      if (!(a >= lo + 0.3 - 1e-9 && b <= hi - 0.1 + 1e-9)) fail("a piece is outside its slot " + k);
  });
  // 5. the loop: one trip round the ring, the position closes, the edges are off the seam
  near(pos(0), pos(DUR), 1e-9, "the walker closes the ring in the loop");
  near(V * DUR, PER, 1e-12, "one trip round the ring in the loop");
  for (const [te] of EDGES)
    if (Math.min(te, DUR - te) < 0.2) fail("an edge sits too close to the seam: " + te);
  // 6. the captions: caption k + 1 comes while the walker is in slot k, before the shape is touched, and the last one returns to the first
  for (const [sw, id] of SWAPS) {
    const p = pos(sw),
      k = id - 1;
    if (slotOf(p) !== k)
      fail(`caption ${id} at ${sw} s: the walker is at ${p.toFixed(2)}, slot ${slotOf(p)}`);
    const first = Math.min(
      ...SHAPES[k].deltas.map((d) => d[0]),
      ...SHAPES[k].pieces.map((q) => q[0]),
    );
    if (!(first - p > 0.2))
      fail(`caption ${id} comes only ${(first - p).toFixed(2)} units before its shape`);
    if (Math.abs(sw * 10 - Math.round(sw * 10)) > 1e-9) fail("swap off the 0.1 s grid: " + sw);
  }
  if (SWAPS[SWAPS.length - 1][1] !== 1) fail("the last swap must return to the first caption");
  for (let s = 1; s < SWAPS.length; s++)
    if (SWAPS[s][0] - SWAPS[s - 1][0] < 1.0) fail("two swaps are less than 1.0 s apart");
  if (SWAPS[0][0] < 0.7) fail("the first swap comes too early");
  if (SWAPS[SWAPS.length - 1][0] > DUR - 0.8)
    fail("the last swap leaves no time to settle before the seam");
  // the first frame: the next contact comes within a second or two
  const t1 = Math.min(...EDGES.map((e) => e[0]).filter((x) => x > 0));
  if (!(t1 > 0.5 && t1 < 2.0)) fail("the first contact comes at " + t1);
  console.log(
    "maths ok: the exact overlap area against a numeric integral (40 points); the inverse transform (steps and ramps of the kernel) equals the area on 2000 points round the ring; the output is periodic; for each of the 5 shapes Y(s) = X(s) H(s) with H(s) = 1/(s + 1) at 25 random real s (and X(s) against the numeric transform of the shape); one trip round the ring in the loop; swaps at " +
      SWAPS.map((x) => x[0].toFixed(1)).join(", ") +
      " s; " +
      EDGES.length +
      " edges, first contact at " +
      t1.toFixed(2) +
      " s",
  );
})();

// ------------------------------------------------------------------ helpers
const tx = (s) => {
  try {
    return katex.renderToString(s, { throwOnError: true, output: "html", strict: "error" });
  } catch (err) {
    throw new Error("KaTeX failed on: " + s + " -> " + String(err.message).slice(0, 200));
  }
};
const it = (s) => `\\textit{${s}}`;
let L = {};
try {
  L = JSON.parse(fs.readFileSync(new URL("./layout.json", import.meta.url), "utf8"));
} catch {
  L = {};
}
function box({ id, cx, cy, w, h, size, color, html, cls = "", m = false, style = "" }) {
  return `<div ${id ? `id="${id}"` : ""} class="t ${cls}" ${m ? `data-m="${id}"` : ""} style="left:${cx - w / 2}px;top:${cy - h / 2}px;width:${w}px;height:${h}px;font-size:${size}px;color:${color};${style}">${html}</div>`;
}

// ------------------------------------------------------------------ geometry (canvas pixels)
const PA = [90, 330, 900, 760]; // the two plots
const PB = [90, 1110, 900, 150]; // the Laplace strip
const G = { x0: 130, ppu: 74.5, y1: 640, s1: 190, y2: 1040, s2: 200 }; // x(u) = x0 + u ppu on both plots (u in [0, PER))
// ------------------------------------------------------------------ header and labels
const header = `
${box({ id: "h-title", cx: 540, cy: 180, w: 1020, h: 90, size: 54, color: C.red, html: tx("\\textbf{\\textit{CONVOLUTION VS LAPLACE}}"), style: "text-shadow:0 0 22px rgba(255,0,68,.35)" })}
${box({ id: "h-sub", cx: 540, cy: 236, w: 1000, h: 50, size: 35, color: C.purple, html: tx(it("ONE RED KERNEL, FIVE BLUE SHAPES")) })}
<div id="h-rule" style="position:absolute;left:480px;top:274px;width:120px;height:3px;border-radius:2px;background:linear-gradient(90deg,${C.red},${C.purple},${C.blue})"></div>
${box({ id: "wm", cx: 540, cy: 780, w: 1000, h: 160, size: 130, color: "rgba(255,0,68,.12)", html: tx(it("@MAE.Academy")), cls: "wm" }).replace('class="t wm"', 'class="t wm" data-layout-ignore')}`;
const lab = (id, cx, cy, w, size, tex, color = C.white, style = "") =>
  box({ id, cx, cy, w, h: 40, size, color, html: tx(tex), style });
const SL = [
  "X(s)=1\\;\\Rightarrow\\;Y(s)=\\dfrac{1}{s+1}",
  "Y(s)=\\dfrac{1-e^{-0.6s}}{s}\\cdot\\dfrac{1}{s+1}",
  "Y(s)=\\dfrac{1-e^{-1.5s}}{s}\\cdot\\dfrac{1}{s+1}",
  "Y(s)=\\dfrac{(1-e^{-s})^{2}}{s^{2}}\\cdot\\dfrac{1}{s+1}",
  "Y(s)=\\dfrac{(1-e^{-0.4s})(1+e^{-0.9s})}{s}\\cdot\\dfrac{1}{s+1}",
];
const strips = SL.map((f, i) =>
  box({
    id: "lS" + (i + 1),
    cx: 540,
    cy: 1208,
    w: 860,
    h: 80,
    size: i === 4 ? 29 : 32,
    color: C.white,
    html: tx(f),
    m: true,
    style: i === 0 ? "" : "opacity:0",
  }),
).join("\n");
const labels = [
  lab("lX", 250, 372, 300, 22, it("BLUE: INPUT ") + "x(\\tau)", C.blue),
  lab("lH", 540, 372, 300, 22, it("RED: KERNEL ") + "h(t-\\tau)", C.red),
  lab("lP", 830, 372, 300, 22, it("PURPLE: AREA OF ") + "x\\,h", C.white),
  lab("lN1", 270, 712, 300, 21, it("CONVOLUTION: AREA"), C.white),
  lab("lN2", 810, 712, 300, 21, it("INVERSE LAPLACE"), C.white),
  lab(
    "lL",
    540,
    1134,
    840,
    20,
    it("THE LAPLACE ROUTE: ") + "H(s)=\\dfrac{1}{s+1}" + it(", A DELAY ONLY ADDS ") + "e^{-sT}",
    C.white,
  ),
  strips,
].join("\n");

// ------------------------------------------------------------------ the captions of the five shapes (the first is on screen in the first frame)
const CY_CNT = 1305,
  CY_FM = 1390;
const mkC = (id, tex, color, size, hidden) =>
  box({
    id,
    cx: 540,
    cy: CY_CNT,
    w: 860,
    h: 90,
    size,
    color,
    html: tx(tex),
    m: true,
    style: hidden ? "opacity:0" : "",
  });
const mkF = (id, tex, size, hidden) =>
  box({
    id,
    cx: 540,
    cy: CY_FM,
    w: 880,
    h: 100,
    size,
    color: C.blue,
    html: tx(tex),
    m: true,
    style: hidden ? "opacity:0" : "",
  });
const bn = (id, l1, l2, op) =>
  `<div id="${id}" class="ba" style="opacity:${op}"><div class="l1">${tx(l1)}</div><div class="l2">${tx(l2)}</div></div>`;
const CAP = {
  1: {
    c: [it("IMPULSE: THE OUTPUT IS THE KERNEL"), C.red, 40],
    f: ["X(s)=1", 54],
    b: [it("A SPIKE OF AREA 1 ONLY LEAVES ITS MARK"), it("THE DECAYING KERNEL ") + "e^{-t}"],
  },
  2: {
    c: [it("NARROW PULSE: A SMALL QUICK BUMP"), C.blue, 40],
    f: ["X(s)=\\dfrac{1-e^{-0.6s}}{s}", 48],
    b: [it("A SHORT PULSE BARELY CHARGES IT"), it("THE AREA STAYS SMALL")],
  },
  3: {
    c: [it("WIDE PULSE: IT CHARGES LONGER"), C.purple, 40],
    f: ["X(s)=\\dfrac{1-e^{-1.5s}}{s}", 48],
    b: [it("THE OVERLAP GROWS WHILE THE PULSE LASTS"), it("THEN THE KERNEL DECAYS ALONE")],
  },
  4: {
    c: [it("TRIANGLE: A SMOOTH, DELAYED HUMP"), C.red, 40],
    f: ["X(s)=\\dfrac{(1-e^{-s})^{2}}{s^{2}}", 48],
    b: [it("THE OUTPUT PEAKS AFTER THE TRIANGLE"), it("EVERY EDGE IS ROUNDED")],
  },
  5: {
    c: [it("TWO PULSES: TWO BUMPS ADD UP"), C.blue, 40],
    f: ["X(s)=\\dfrac{(1-e^{-0.4s})(1+e^{-0.9s})}{s}", 40],
    b: [it("THE SECOND BUMP RIDES THE FIRST TAIL"), it("A DELAY IS A FACTOR ") + "e^{-0.9s}"],
  },
};
const GS = [1, 2, 3, 4, 5];
const counters = GS.map((g) => mkC("c" + g, CAP[g].c[0], CAP[g].c[1], CAP[g].c[2], g !== 1)).join(
  "",
);
const formulas = GS.map((g) => mkF("f" + g, CAP[g].f[0], CAP[g].f[1], g !== 1)).join("");
const banners = GS.map((g) => bn("bn" + g, CAP[g].b[0], CAP[g].b[1], g === 1 ? 1 : 0)).join("\n");
const BN = { x: 130, y: 1450, w: 820, h: 96 };
const banner = `<div id="banner">${banners}</div>`;

// ------------------------------------------------------------------ the cues: a banner and a counter at every swap
const CUES = [];
for (const [t, g] of SWAPS) {
  CUES.push([t, "click", "#bn" + g]);
  CUES.push([Math.round((t + 0.2) * 10) / 10, "snap", "#c" + g]);
}

// ------------------------------------------------------------------ guards
const allHtml = [header, labels, counters, formulas, banner].join("");
if (/class="[^"]*\b(mathbf|mathrm|mathbb|mathsf|mathtt|textrm|textsf|texttt)\b/.test(allHtml))
  throw new Error("upright / bold math style found");
const boldCount = (allHtml.match(/class="[^"]*\btextbf\b/g) || []).length;
if (boldCount !== 1)
  throw new Error("expected exactly one \\textbf (the header title), found " + boldCount);
if (Object.keys(L).length) {
  for (const [k, v] of Object.entries(L))
    if (v.w > 860) throw new Error(`${k} is ${v.w}px wide, limit 860`);
  console.log("layout ok: every measured formula fits");
}
console.log("typography ok: no \\mathbf / \\mathrm / upright math; one \\textbf (title only)");

fs.mkdirSync(new URL("./assets/", import.meta.url), { recursive: true });
fs.writeFileSync(
  new URL("./assets/sched.json", import.meta.url),
  JSON.stringify({ dur: DUR, PER, P0, V, SHAPES, ORIG, EDGES, swaps: SWAPS, cues: CUES }),
);

// ------------------------------------------------------------------ css
let kcss = fs.readFileSync(new URL("./vendor/katex/katex.min.css", import.meta.url), "utf8");
kcss = kcss.replace(
  /url\(fonts\/([^)]+?)\.woff2\) format\("woff2"\),url\(fonts\/[^)]+?\.woff\) format\("woff"\),url\(fonts\/[^)]+?\.ttf\) format\("truetype"\)/g,
  'url(assets/fonts/$1.woff2) format("woff2")',
);
const css = `
${kcss}
.katex{font-size:1em !important;text-rendering:geometricPrecision}
*{margin:0;padding:0;box-sizing:border-box}
html,body{background:#0A0A10;width:${W}px;height:${H}px;overflow:hidden}
#root{position:absolute;left:0;top:0;width:${W}px;height:${H}px;background:#0A0A10;overflow:hidden;
  background-image:linear-gradient(#161622 2px,transparent 2px),linear-gradient(90deg,#161622 2px,transparent 2px);background-size:60px 60px}
.t{position:absolute;display:flex;align-items:center;justify-content:center;white-space:nowrap;line-height:1}
.panel{position:absolute;border-radius:28px;background:rgba(30,30,46,.55);border:1px solid rgba(255,255,255,.1)}
#cv{position:absolute;left:0;top:0;width:${W}px;height:${H}px}
#banner{position:absolute;left:${BN.x}px;top:${BN.y}px;width:${BN.w}px;height:${BN.h}px;border-radius:24px;background:rgba(255,0,68,.08);border:2px solid rgba(255,0,68,.55)}
.ba{position:absolute;left:0;top:0;width:${BN.w - 4}px;height:${BN.h - 4}px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;white-space:nowrap}
.ba .l1{font-size:26px;color:rgba(255,255,255,.88);line-height:1.15}
.ba .l2{font-size:38px;color:${C.red};line-height:1.15;margin-top:2px}
`;

const anim = fs.readFileSync(new URL("./anim.js", import.meta.url), "utf8");
const CFG = { DUR, PER, P0, V, SHAPES, ORIG, SWAPS, CUES, PA, PB, G };
function page(gsapSrc) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${W}, height=${H}">
<title>Convolution vs Laplace</title>
<style>${css}</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="${W}" data-height="${H}" data-fps="60">
${header}
<div class="panel" style="left:${PA[0]}px;top:${PA[1]}px;width:${PA[2]}px;height:${PA[3]}px"></div>
<div class="panel" style="left:${PB[0]}px;top:${PB[1]}px;width:${PB[2]}px;height:${PB[3]}px"></div>
<canvas id="cv" data-layout-allow-overflow data-layout-ignore></canvas>
${labels}
${counters}
${formulas}
${banner}
<audio id="sfx" class="clip" src="assets/sfx.wav" data-start="0" data-duration="${DUR}" data-track-index="2" data-volume="1"></audio>
</div>
<script src="${gsapSrc}"></script>
<script>
window.__CFG = ${JSON.stringify(CFG)};
${anim}
</script>
</body>
</html>
`;
}
fs.writeFileSync(
  new URL("./index.html", import.meta.url),
  page("https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"),
);
fs.mkdirSync(new URL("./dist/", import.meta.url), { recursive: true });
fs.writeFileSync(new URL("./dist/index.html", import.meta.url), page("vendor/gsap/gsap.min.js"));
fs.cpSync(
  new URL("./vendor/gsap/", import.meta.url),
  new URL("./dist/vendor/gsap/", import.meta.url),
  { recursive: true },
);
fs.cpSync(new URL("./assets/", import.meta.url), new URL("./dist/assets/", import.meta.url), {
  recursive: true,
});
console.log("built index.html + dist/ (vendored GSAP, fonts, assets)");
