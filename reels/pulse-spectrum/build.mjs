// PULSE AND SPECTRUM: TIME AND FREQUENCY TRADE WIDTH (18.0 s, a seamless loop).
//   node build.mjs  ->  index.html (GSAP from cdnjs) + dist/index.html (GSAP vendored, for offline render)
// A rectangular pulse x(t) = 1 for |t| < tau/2 has the Fourier transform X(f) = tau sin(pi f tau) / (pi f tau). The width tau(t) breathes once per loop
// (a smooth ease of ln tau, with holds): squeezed to 0.3 s, stretched to 2 s, back to 1 s. Squeeze the pulse and the spectrum spreads (first null at 1/tau, main
// lobe 2/tau wide) and gets lower; stretch it and the spectrum narrows and grows. The film shows the invariants: width times first null = 1 for every tau, the area under
// X(f) is x(0) = 1 (the peak tau falls as the lobe widens), and the energy is the same on both sides (Parseval, tau). The build asserts all of it numerically,
// together with the scaling law X_(a tau)(f) = a X_tau(a f). The camera moves between three poses by sine and exponential eases and never stands still.
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const katexMod = require("./vendor/katex/katex.min.cjs");
const katex = katexMod.renderToString ? katexMod : katexMod.default;

const C = { red: "#FF0044", blue: "#0088FF", purple: "#B026FF", white: "#FFFFFF" };
const W = 1080,
  H = 1920,
  DUR = 18.0;
const SPS = 720;
const TAU2 = 2 * Math.PI;
const ez = (x) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2; // C1 ease 0..1

// ------------------------------------------------------------------ the width knob: 1 s, squeezed to 0.3 s, stretched to 2 s, back to 1 s (ln tau eased, holds between)
const TA = 1.0,
  TN = 0.3,
  TW = 2.0;
const TSEG = [
  [2.0, 4.0, TA, TN],
  [6.0, 9.0, TN, TW],
  [11.4, 14.4, TW, TA],
]; // [t0, t1, from, to]
const tauOf = (t) => {
  const x = ((t % DUR) + DUR) % DUR;
  let level = TA;
  for (const [t0, t1, a, b] of TSEG) {
    if (x >= t1) level = b;
    else if (x > t0)
      return Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * ez((x - t0) / (t1 - t0)));
  }
  return level;
};

// ------------------------------------------------------------------ the maths: the transform of the pulse, closed form against numerical integration
const sinc = (x) => (Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)); // sin(pi x) / (pi x)
const Xf = (tau, f) => tau * sinc(tau * f);
const XnumRe = (tau, f, n = 4000) => {
  // the real part of the integral of e^(-j 2 pi f t) over |t| < tau/2 (midpoint rule); the imaginary part vanishes by symmetry
  let s = 0;
  for (let i = 0; i < n; i++) s += Math.cos(TAU2 * f * (-tau / 2 + ((i + 0.5) * tau) / n));
  return (s * tau) / n;
};
const XnumIm = (tau, f, n = 4000) => {
  let s = 0;
  for (let i = 0; i < n; i++) s += Math.sin(TAU2 * f * (-tau / 2 + ((i + 0.5) * tau) / n));
  return (s * tau) / n;
};

// ------------------------------------------------------------------ the camera: three poses, never still
const POSES = {
  wide: [540, 650, 1.05], // [centre x, centre y (canvas px), zoom]: the pulse above, its spectrum below, both in view
  time: [480, 540, 1.25], // the pulse and the top of the spectrum
  freq: [480, 760, 1.25], // the spectrum
};
const HOLDS = [
  ["wide", 0, 1.2],
  ["time", 2.4, 4.2],
  ["freq", 5.4, 8.4],
  ["wide", 9.6, 11.4],
  ["time", 12.6, 14.8],
  ["wide", 16.2, 18.0],
];
const ezE = (x) => {
  // exponential in-out, renormalised to run exactly 0..1
  const g = (u) => (u < 0.5 ? Math.pow(2, 12 * u - 6) / 2 : 1 - Math.pow(2, -12 * u + 6) / 2);
  const u = Math.min(1, Math.max(0, x));
  return (g(u) - g(0)) / (g(1) - g(0));
};
const EASE = { ez, ezE };
const MOVES = [
  ["wide", "time", 1.2, 2.4, "ez"],
  ["time", "freq", 4.2, 5.4, "ezE"],
  ["freq", "wide", 8.4, 9.6, "ez"],
  ["wide", "time", 11.4, 12.6, "ezE"],
  ["time", "wide", 14.8, 16.2, "ez"],
];
const baseCam = (t) => {
  const x = ((t % DUR) + DUR) % DUR;
  for (const [a, b, t0, t1, f] of MOVES)
    if (x >= t0 && x < t1) {
      const e = EASE[f]((x - t0) / (t1 - t0));
      return POSES[a].map((v, i) => v + (POSES[b][i] - v) * e);
    }
  for (const [p, t0, t1] of HOLDS) if (x >= t0 && x <= t1) return POSES[p].slice();
  throw new Error("no camera state at " + x);
};
const DRIFT = { ax: 14, fx: 2, px: 0.6, ay: 10, fy: 3, py: 1.9, az: 0.03, fz: 2, pz: 2.6 };
const cam = (t) => {
  const b = baseCam(t);
  return [
    b[0] + DRIFT.ax * Math.sin((TAU2 * DRIFT.fx * t) / DUR + DRIFT.px),
    b[1] + DRIFT.ay * Math.sin((TAU2 * DRIFT.fy * t) / DUR + DRIFT.py),
    b[2] * (1 + DRIFT.az * Math.sin((TAU2 * DRIFT.fz * t) / DUR + DRIFT.pz)),
  ];
};

// ------------------------------------------------------------------ the stages of the captions (by time)
const SWAPS = [
  [2.1, 2],
  [4.3, 3],
  [7.6, 4],
  [13.4, 5],
  [16.4, 1],
]; // [time, caption id]: 2 while the pulse is squeezed, 3 at the narrowest, 4 while it is stretched, 5 on the way back, 1 once it is home

(function assertMath() {
  const fail = (m) => {
    throw new Error(m);
  };
  const near = (x, y, tol, what) => {
    if (!(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)))) fail(`${what}: ${x} vs ${y}`);
  };
  let seed = 5;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  // 1. the transform: closed form against numerical integration (real and imaginary parts), at random widths and frequencies
  for (let q = 0; q < 200; q++) {
    const tau = 0.25 + rnd() * 1.75,
      f = (rnd() - 0.5) * 10;
    near(
      Xf(tau, f),
      XnumRe(tau, f),
      1e-6,
      `X(f) closed form against the integral at tau = ${tau}, f = ${f}`,
    );
    near(XnumIm(tau, f), 0, 1e-9, "the imaginary part vanishes (even pulse)");
  }
  // 2. the nulls sit at k / tau, the main lobe is positive on |f| < 1 / tau and 2 / tau wide, the peak is X(0) = tau and nothing is higher
  for (let q = 0; q < 100; q++) {
    const tau = 0.25 + rnd() * 1.75;
    for (let k = 1; k <= 6; k++)
      near(Xf(tau, k / tau), 0, 1e-12, `null at ${k}/tau for tau = ${tau}`);
    for (let i = -99; i <= 99; i++)
      if (!(Xf(tau, i / 100 / tau) > 0)) fail("the main lobe is not positive for tau = " + tau);
    near(Xf(tau, 0), tau, 1e-12, "X(0) = tau");
    for (let i = 1; i < 2000; i++)
      if (!(Math.abs(Xf(tau, (i * 5) / 2000)) <= tau + 1e-12)) fail("the peak is X(0)");
    near(tau * (1 / tau), 1, 1e-12, "width times first null is 1");
  }
  // 3. the invariants: the area under X(f) is x(0) = 1 and the energy is tau (Parseval), both by integration over a very wide band
  for (const tau of [0.3, 1.0, 2.0]) {
    const F = 3000,
      h = 0.004;
    let area = 0,
      energy = 0;
    for (let f = -F + h / 2; f < F; f += h) {
      const x = Xf(tau, f);
      area += x * h;
      energy += x * x * h;
    }
    near(area, 1, 2e-3, "the area under X(f) is 1, tau = " + tau);
    near(energy, tau, 1e-3, "Parseval: the energy of X(f) is tau, tau = " + tau);
  }
  // 4. the scaling law: squeezing time by a stretches frequency by a and scales the height by a
  for (let q = 0; q < 200; q++) {
    const tau = 0.3 + rnd() * 1.5,
      a = 0.4 + rnd() * 1.6,
      f = (rnd() - 0.5) * 8;
    near(Xf(a * tau, f), a * Xf(tau, a * f), 1e-12, "X_(a tau)(f) = a X_tau(a f)");
  }
  // 5. the knob: closes with value and slope, holds are flat, the regime at every caption instant
  near(tauOf(0), tauOf(DUR), 1e-12, "tau closes");
  const eps = 1e-6;
  near(
    (tauOf(eps) - tauOf(0)) / eps,
    (tauOf(DUR) - tauOf(DUR - eps)) / eps,
    1e-3,
    "tau has the same slope at both ends",
  );
  near(tauOf(5), TN, 1e-12, "the narrow hold");
  near(tauOf(10), TW, 1e-12, "the wide hold");
  const regime = {
    1: (T) => Math.abs(T - TA) < 0.12,
    2: (T) => T < 0.95,
    3: (T) => T < 0.95,
    4: (T) => T > 1.1,
    5: (T) => T < 1.3,
  };
  for (const [t, g] of SWAPS)
    if (!regime[g](tauOf(t + 0.4)))
      fail(`caption ${g} (settled, ${t + 0.4} s) does not match tau = ${tauOf(t + 0.4)}`);
  for (let t = 0; t < DUR; t += 0.05) {
    if (SWAPS.some(([ts]) => t >= ts && t <= ts + 0.5)) continue; // inside a crossfade
    const g = SWAPS.reduce((k, [ts, gg]) => (t >= ts + 0.4 ? gg : k), 1);
    const T = tauOf(t);
    if (g === 1 && !(Math.abs(T - TA) < 0.12 || (t < 2.0 + 0.1 && T <= TA + 1e-9)))
      fail(`caption 1 on screen at ${t} s with tau = ${T}`);
    if ((g === 2 || g === 3) && !(T < 1 + 1e-9))
      fail(`caption ${g} on screen at ${t} s with tau = ${T}`);
    if (g === 3 && t > 4.9 && t < 5.9 && !(T < TN + 1e-6)) fail("caption 3 at the narrow hold");
    if (g === 4 && !(T > 1.1)) fail(`caption 4 on screen at ${t} s with tau = ${T}`);
    if (g === 5 && !(T < 1.3)) fail(`caption 5 on screen at ${t} s with tau = ${T}`);
  }
  // 6. the camera
  const c0 = cam(0),
    c1 = cam(DUR);
  c0.forEach((v, i) => near(v, c1[i], 1e-9, "the camera closes (" + i + ")"));
  for (let i = 0; i < 3; i++)
    near(
      (cam(eps)[i] - cam(0)[i]) / eps,
      (cam(DUR)[i] - cam(DUR - eps)[i]) / eps,
      1e-3,
      "same slope",
    );
  for (const [p, t0, t1] of HOLDS) {
    if (t1 - t0 < 1.5 && !(t0 === 0 || t1 === DUR))
      fail(`the hold at ${p} lasts only ${t1 - t0} s`);
    for (let t = t0; t <= t1 - 1e-9; t += 0.05)
      baseCam(t).forEach((v, i) =>
        near(v, POSES[p][i], 1e-12, `the base camera is flat in the hold at ${p}`),
      );
  }
  let vmin = 1e9,
    vmax = 0;
  for (let i = 0; i < DUR * 60; i++) {
    const a = cam(i / 60),
      b = cam((i + 1) / 60);
    const v = Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] / a[2] - 1) * 300);
    vmin = Math.min(vmin, v);
    vmax = Math.max(vmax, v);
  }
  if (!(vmin > 0.05)) fail("the camera is nearly still somewhere: " + vmin + " px per frame");
  if (!(vmax < 30)) fail("the camera moves too fast: " + vmax + " px per frame");
  // 7. the caption schedule
  for (const [sw] of SWAPS)
    if (Math.abs(sw * 10 - Math.round(sw * 10)) > 1e-9) fail("swap off the 0.1 s grid: " + sw);
  for (let s = 1; s < SWAPS.length; s++)
    if (SWAPS[s][0] - SWAPS[s - 1][0] < 1.0) fail("two swaps are less than 1.0 s apart");
  if (SWAPS[0][0] < 0.7) fail("the first swap comes too early");
  if (SWAPS[SWAPS.length - 1][1] !== 1) fail("the last swap must return to the first caption");
  if (SWAPS[SWAPS.length - 1][0] > DUR - 0.8)
    fail("the last swap leaves no time to settle before the seam");
  console.log(
    "maths ok: X(f) = tau sinc(pi f tau) equals the integral of the pulse (real and imaginary part, 200 random cases); nulls at k/tau (600 cases), main lobe positive and 2/tau wide, peak X(0) = tau; area under X(f) = 1 = x(0) and energy = tau (Parseval) at tau = 0.3, 1, 2; scaling X_(a tau)(f) = a X_tau(a f) (200 cases); the width knob closes (value and slope), the caption in force matches tau at every instant; the camera closes, flat holds, never slower than " +
      vmin.toFixed(2) +
      " px per frame nor faster than " +
      vmax.toFixed(1) +
      "; swaps at " +
      SWAPS.map((x) => x[0].toFixed(1)).join(", ") +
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
const PA = [90, 330, 900, 760]; // the camera window (clipped)
const PB = [90, 1110, 900, 150]; // the three readouts
const TIME = { x0: 170, w: 760, y0: 520, sc: 130, per: 152, top: 372 }; // the pulse: t in -2.5 .. 2.5 s (152 px a second), height 1 = 130 px
const FREQ = { x0: 170, w: 760, y0: 850, sc: 75, per: 76, top: 690 }; // the spectrum: f in -5 .. 5 Hz (76 px a hertz), X = 1 is 75 px
const BN = { x: 130, y: 1450, w: 820, h: 96 };

// ------------------------------------------------------------------ header and labels
const header = `
${box({ id: "h-title", cx: 540, cy: 180, w: 1020, h: 90, size: 54, color: C.red, html: tx("\\textbf{\\textit{TIME VS FREQUENCY}}"), style: "text-shadow:0 0 22px rgba(255,0,68,.35)" })}
${box({ id: "h-sub", cx: 540, cy: 236, w: 1000, h: 50, size: 35, color: C.purple, html: tx(it("A PULSE AND ITS SPECTRUM")) })}
<div id="h-rule" style="position:absolute;left:480px;top:274px;width:120px;height:3px;border-radius:2px;background:linear-gradient(90deg,${C.red},${C.purple},${C.blue})"></div>
${box({ id: "wm", cx: 540, cy: 780, w: 1000, h: 160, size: 130, color: "rgba(255,0,68,.12)", html: tx(it("@MAE.Academy")), cls: "wm" }).replace('class="t wm"', 'class="t wm" data-layout-ignore')}`;
const lab = (id, cx, cy, w, size, tex, color = C.white, style = "") =>
  box({ id, cx, cy, w, h: 40, size, color, html: tx(tex), style });
const labels = [
  lab("lK", 240, 1138, 290, 24, it("PULSE WIDTH ") + "\\tau", C.white),
  lab("lSg", 540, 1138, 290, 24, it("FIRST NULL ") + "1/\\tau", C.white),
  lab("lMg", 840, 1138, 290, 24, it("WIDTH ") + "\\times" + it(" NULL"), C.white),
].join("\n");

// ------------------------------------------------------------------ the captions of the five stages (the first is on screen in the first frame)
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
    c: [it("A PULSE AND ITS SPECTRUM"), C.red, 40],
    f: ["X(f)=\\int x(t)\\,e^{-j2\\pi ft}\\,dt", 50],
    b: [it("THE FOURIER TRANSFORM OF A PULSE"), it("A MAIN LOBE AND SIDE LOBES")],
  },
  2: {
    c: [it("SQUEEZE IT: THE SPECTRUM SPREADS"), C.blue, 40],
    f: ["\\tau\\downarrow\\ \\Rightarrow\\ \\tfrac{1}{\\tau}\\uparrow", 52],
    b: [it("THE PULSE GETS NARROWER IN TIME"), it("THE MAIN LOBE GETS WIDER")],
  },
  3: {
    c: [it("NARROW IN TIME, WIDE IN FREQUENCY"), C.purple, 40],
    f: ["\\tau=0.3\\ \\Rightarrow\\ \\tfrac{1}{\\tau}\\approx3.3", 50],
    b: [it("THE SPECTRUM IS WIDE AND LOW"), it("BUT ITS AREA STAYS EXACTLY 1")],
  },
  4: {
    c: [it("STRETCH IT: THE SPECTRUM SHRINKS"), C.red, 40],
    f: ["\\tau\\uparrow\\ \\Rightarrow\\ \\tfrac{1}{\\tau}\\downarrow", 52],
    b: [it("THE PULSE LASTS LONGER"), it("A TALLER, NARROWER SPECTRUM")],
  },
  5: {
    c: [it("ALWAYS: WIDTH TIMES NULL IS 1"), C.blue, 40],
    f: ["\\tau\\cdot\\tfrac{1}{\\tau}=1", 54],
    b: [it("NARROW ONE AND THE OTHER WIDENS"), it("YOU CANNOT SQUEEZE BOTH")],
  },
};
const GS = [1, 2, 3, 4, 5];
const counters = GS.map((g) => mkC("c" + g, CAP[g].c[0], CAP[g].c[1], CAP[g].c[2], g !== 1)).join(
  "",
);
const formulas = GS.map((g) => mkF("f" + g, CAP[g].f[0], CAP[g].f[1], g !== 1)).join("");
const banners = GS.map((g) => bn("bn" + g, CAP[g].b[0], CAP[g].b[1], g === 1 ? 1 : 0)).join("\n");
const banner = `<div id="banner">${banners}</div>`;

// ------------------------------------------------------------------ the cues: a banner and a counter at every swap
const CUES = [];
for (const [t, g] of SWAPS) {
  CUES.push([t, "click", "#bn" + g]);
  CUES.push([Math.round((t + 0.2) * 10) / 10, "snap", "#c" + g]);
}

// ------------------------------------------------------------------ the music-box notes: when the width crosses 0.55 s (low note) and 1.5 s (high note)
const EDGES = [];
{
  const N = Math.round(DUR * SPS);
  const all = [];
  for (const kc of [0.55, 1.5]) {
    let prev = null;
    for (let i = 0; i <= N; i++) {
      const v = tauOf(i / SPS) - kc;
      if (prev !== null && prev * v < 0) {
        const r = prev / (prev - v);
        all.push([(i - 1 + r) / SPS, kc === 1.5 ? 1 : 0]);
      }
      prev = v;
    }
  }
  const bells = CUES.map((c) => c[0]);
  for (const [te, k] of all.sort((a, b) => a[0] - b[0])) {
    if (te < 0.25 || te > DUR - 0.25) continue;
    if (bells.some((b) => Math.abs(b - te) < 0.25)) continue;
    EDGES.push([Math.round(te * 1000) / 1000, k]);
  }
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
console.log("music-box notes at the width crossings: " + EDGES.length);

fs.mkdirSync(new URL("./assets/", import.meta.url), { recursive: true });
fs.writeFileSync(
  new URL("./assets/sched.json", import.meta.url),
  JSON.stringify({ dur: DUR, TA, TSEG, EDGES, swaps: SWAPS, cues: CUES }),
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
.ba .l1{font-size:30px;color:rgba(255,255,255,.88);line-height:1.15}
.ba .l2{font-size:38px;color:${C.red};line-height:1.15;margin-top:2px}
`;

const anim = fs.readFileSync(new URL("./anim.js", import.meta.url), "utf8");
const CFG = { DUR, TA, TSEG, TIME, FREQ, POSES, HOLDS, MOVES, DRIFT, SWAPS, CUES, PA, PB };
function page(gsapSrc) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${W}, height=${H}">
<title>Pulse Spectrum</title>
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
