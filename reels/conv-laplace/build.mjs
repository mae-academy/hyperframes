// CONVOLUTION AND LAPLACE: AN INTEGRAL BECOMES A PRODUCT (18.0 s, a seamless loop).
//   node build.mjs  ->  index.html (GSAP from cdnjs) + dist/index.html (GSAP vendored, for offline render)
// x(t) = 1 on [0, 1] (a unit pulse), h(t) = e^(-t) u(t) (an RC stage). Route 1, the integral: y(t) = int x(tau) h(t - tau) d tau, the flipped kernel h(t - tau)
// slides along the pulse and the overlap area is the output. Route 2, Laplace: Y(s) = X(s) H(s) = (1 - e^(-s)) / (s (s + 1)), and its inverse
// y(t) = g(t) - g(t - 1) with g(t) = (1 - e^(-t)) u(t). The slider position is p(t) = C - R cos(2 pi (t - T_min) / DUR): it goes forward and back once in the loop
// (a sine ease, C1, no rewind of the film: the same motion read both ways), so the film is a pure periodic function of time. The build asserts the maths
// (the integral against the closed form, the transform of y against X H for random real s, the inverse against the closed form, the peak at t = 1) and the loop.
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const katexMod = require("./vendor/katex/katex.min.cjs");
const katex = katexMod.renderToString ? katexMod : katexMod.default;

const C = { red: "#FF0044", blue: "#0088FF", purple: "#B026FF", white: "#FFFFFF" };
const W = 1080,
  H = 1920,
  DUR = 18.0;

// ------------------------------------------------------------------ the slider: forward and back once in the loop, a sine ease
const P = { C0: 1.6, R: 2.5, TMIN: 16.2 }; // p(t) = C0 - R cos(2 pi (t - TMIN) / DUR): from -0.9 (t = 16.2) to 4.1 (t = 7.2)
const p = (t) => P.C0 - P.R * Math.cos((2 * Math.PI * (t - P.TMIN)) / DUR);
const ez = (x) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2; // C1 ease 0..1
// the Laplace route fades in once the slider has reached its end and fades out when it is home again
const RAMP = { up0: 7.5, up1: 8.7, dn0: 15.4, dn1: 16.4, s0: 7.4, s1: 8.2, e0: 16.0, e1: 16.8 };
const aL = (t) =>
  ez((t - RAMP.up0) / (RAMP.up1 - RAMP.up0)) - ez((t - RAMP.dn0) / (RAMP.dn1 - RAMP.dn0));
const aS = (t) => ez((t - RAMP.s0) / (RAMP.s1 - RAMP.s0)) - ez((t - RAMP.e0) / (RAMP.e1 - RAMP.e0));

// ------------------------------------------------------------------ the maths: both routes in closed form
const gStep = (t) => (t > 0 ? 1 - Math.exp(-t) : 0); // the step response of h
const yConv = (t) =>
  t <= 0 ? 0 : t <= 1 ? 1 - Math.exp(-t) : (1 - Math.exp(-1)) * Math.exp(-(t - 1)); // route 1: the overlap area
const yLap = (t) => gStep(t) - gStep(t - 1); // route 2: the inverse transform of (1 - e^-s) / (s (s + 1))

// ------------------------------------------------------------------ the stages of the captions (by time)
const SWAPS = [
  [2.0, 2],
  [7.4, 3],
  [11.4, 4],
  [16.4, 1],
]; // [time, caption id]: 2 as the slider passes t = 1 (the peak); 3 as it reaches its end; 4 on the way back; 1 when it is home

(function assertMath() {
  const fail = (m) => {
    throw new Error(m);
  };
  const near = (x, y, tol, what) => {
    if (!(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)))) fail(`${what}: ${x} vs ${y}`);
  };
  let seed = 7;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  // 1. route 1: the convolution integral, summed numerically over tau, against the closed form
  const N = 40000;
  for (let q = 0; q < 80; q++) {
    const t = -1 + rnd() * 6;
    let s = 0;
    const lo = -2,
      hi = 6,
      d = (hi - lo) / N;
    for (let i = 0; i < N; i++) {
      const tau = lo + (i + 0.5) * d;
      const xv = tau >= 0 && tau <= 1 ? 1 : 0;
      const hv = t - tau >= 0 ? Math.exp(-(t - tau)) : 0;
      s += xv * hv * d;
    }
    near(s, yConv(t), 2e-3, "the integral at t = " + t);
  }
  // 2. route 2: the Laplace transform of y, summed numerically, against X(s) H(s) for random real s
  for (let q = 0; q < 40; q++) {
    const s = 0.2 + rnd() * 6;
    const M = 200000,
      T1 = 60,
      d = T1 / M;
    let Y = 0,
      X = 0,
      Hh = 0;
    for (let i = 0; i < M; i++) {
      const t = (i + 0.5) * d;
      Y += yConv(t) * Math.exp(-s * t) * d;
      Hh += Math.exp(-t) * Math.exp(-s * t) * d;
      if (t <= 1) X += Math.exp(-s * t) * d;
    }
    near(Y, X * Hh, 2e-3, "Y(s) = X(s) H(s) at s = " + s);
    near(X, (1 - Math.exp(-s)) / s, 2e-3, "X(s) in closed form at s = " + s);
    near(Hh, 1 / (s + 1), 2e-3, "H(s) in closed form at s = " + s);
    near(Y, (1 - Math.exp(-s)) / (s * (s + 1)), 2e-3, "Y(s) in closed form at s = " + s);
  }
  // 3. the inverse transform, g(t) - g(t - 1), equals the overlap area for every t
  for (let i = -300; i <= 700; i++)
    near(yLap(i / 100), yConv(i / 100), 1e-12, "the inverse equals the area at t = " + i / 100);
  // 4. the peak: y(1) = 1 - e^-1 at t = 1, and nowhere higher
  near(yConv(1), 1 - Math.exp(-1), 1e-12, "y(1) = 1 - e^-1");
  let mx = 0,
    at = 0;
  for (let i = 0; i <= 600; i++) {
    if (yConv(i / 100) > mx) {
      mx = yConv(i / 100);
      at = i / 100;
    }
  }
  near(at, 1, 1e-9, "the peak is at t = 1");
  // 5. the loop: the slider closes with the same value and slope, and the Laplace route is off at both ends
  near(p(0), p(DUR), 1e-12, "p closes");
  near(
    (p(1e-6) - p(0)) / 1e-6,
    (p(DUR) - p(DUR - 1e-6)) / 1e-6,
    1e-4,
    "p closes with the same slope",
  );
  if (
    Math.abs(aL(0)) > 1e-12 ||
    Math.abs(aL(DUR)) > 1e-12 ||
    Math.abs(aS(0)) > 1e-12 ||
    Math.abs(aS(DUR)) > 1e-12
  )
    fail("the Laplace route must be off at both ends of the loop");
  let pmin = 1e9,
    pmax = -1e9;
  for (let i = 0; i <= DUR * 60; i++) {
    pmin = Math.min(pmin, p(i / 60));
    pmax = Math.max(pmax, p(i / 60));
  }
  near(pmin, P.C0 - P.R, 1e-4, "p reaches its minimum");
  near(pmax, P.C0 + P.R, 1e-4, "p reaches its maximum");
  if (!(pmin < -0.5 && pmax > 3.9))
    fail("the slider must run from before the pulse to well past it");
  // 6. the captions: the slider passes t = 1 as caption 2 comes (the peak); the Laplace route is not visible before caption 3 and is gone before the last swap
  if (Math.abs(p(SWAPS[0][0]) - 1) > 0.02)
    fail("caption 2 must come as the slider passes t = 1: p = " + p(SWAPS[0][0]));
  if (!(p(SWAPS[1][0]) > 4.0))
    fail("caption 3 must come as the slider reaches its end: p = " + p(SWAPS[1][0]));
  for (let t = 0; t < RAMP.up0; t += 0.01)
    if (aL(t) > 1e-12) fail("the dashed curve is visible before the Laplace caption");
  if (!(aL(SWAPS[2][0]) > 0.999)) fail("the dashed curve is fully on when the last stage begins");
  if (!(aL(SWAPS[3][0]) < 1e-9 && aS(SWAPS[3][0]) < 1e-9 + 0.5))
    fail("the Laplace route must be off by the first caption");
  for (const [sw] of SWAPS)
    if (Math.abs(sw * 10 - Math.round(sw * 10)) > 1e-9) fail("swap off the 0.1 s grid: " + sw);
  for (let s = 1; s < SWAPS.length; s++)
    if (SWAPS[s][0] - SWAPS[s - 1][0] < 1.0) fail("two swaps are less than 1.0 s apart");
  if (SWAPS[0][0] < 0.7) fail("the first swap comes too early");
  if (SWAPS[SWAPS.length - 1][0] > DUR - 0.8)
    fail("the last swap leaves no time to settle before the seam");
  // the first visible overlap (p = 0) is not on the seam
  let t0 = null;
  for (let i = 0; i < DUR * 720 && t0 === null; i++) if (p(i / 720) > 0) t0 = i / 720;
  if (!(t0 > 0.3 && t0 < 1.5)) fail("the overlap begins too early or too late: " + t0);
  console.log(
    "maths ok: the integral of x(tau) h(t - tau) against the closed form (80 times); Y(s) = X(s) H(s) = (1 - e^-s) / (s (s + 1)) for 40 random real s (numeric transform of y against the product); the inverse g(t) - g(t - 1) equals the area on a 0.01 grid; the peak y(1) = " +
      (1 - Math.exp(-1)).toFixed(4) +
      " at t = 1; the slider closes (value and slope), runs " +
      pmin.toFixed(1) +
      " to " +
      pmax.toFixed(1) +
      ", the overlap starts at " +
      t0.toFixed(2) +
      " s; swaps at " +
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
const PA = [90, 330, 900, 760]; // the two plots
const PB = [90, 1110, 900, 150]; // the Laplace strip
const G = { x0: 130, ppu: 126, y1: 660, s1: 190, y2: 1040, s2: 250, lo: -1.5, hi: 5.0 }; // x(u) = x0 + (u - lo) ppu on both plots
// ------------------------------------------------------------------ header and labels
const header = `
${box({ id: "h-title", cx: 540, cy: 180, w: 1020, h: 90, size: 54, color: C.red, html: tx("\\textbf{\\textit{CONVOLUTION VS LAPLACE}}"), style: "text-shadow:0 0 22px rgba(255,0,68,.35)" })}
${box({ id: "h-sub", cx: 540, cy: 236, w: 1000, h: 50, size: 35, color: C.purple, html: tx(it("AN INTEGRAL BECOMES A PRODUCT")) })}
<div id="h-rule" style="position:absolute;left:480px;top:274px;width:120px;height:3px;border-radius:2px;background:linear-gradient(90deg,${C.red},${C.purple},${C.blue})"></div>
${box({ id: "wm", cx: 540, cy: 780, w: 1000, h: 160, size: 130, color: "rgba(255,0,68,.12)", html: tx(it("@MAE.Academy")), cls: "wm" }).replace('class="t wm"', 'class="t wm" data-layout-ignore')}`;
const lab = (id, cx, cy, w, size, tex, color = C.white, style = "") =>
  box({ id, cx, cy, w, h: 40, size, color, html: tx(tex), style });
const labels = [
  lab("lX", 250, 372, 300, 22, it("PULSE ") + "x(\\tau)", C.blue),
  lab("lH", 540, 372, 300, 22, it("FLIPPED KERNEL ") + "h(t-\\tau)", C.red),
  lab("lP", 830, 372, 300, 22, it("AREA OF ") + "x\\,h", C.white),
  lab(
    "lY",
    540,
    712,
    760,
    24,
    it("OUTPUT ") + "y(t)" + it(" = OVERLAP AREA AT EACH ") + "t",
    C.white,
  ),
  lab("lN1", 810, 752, 240, 20, it("OVERLAP AREA"), C.white),
  lab("lN2", 810, 872, 240, 20, it("INVERSE LAPLACE"), C.white, "opacity:0"),
  lab(
    "lL",
    540,
    1134,
    820,
    20,
    it("THE LAPLACE ROUTE: A PRODUCT OF TWO FUNCTIONS OF ") + "s",
    C.white,
  ),
  box({
    id: "fS",
    cx: 540,
    cy: 1206,
    w: 860,
    h: 80,
    size: 33,
    color: C.white,
    html: tx("X(s)=\\dfrac{1-e^{-s}}{s}\\quad H(s)=\\dfrac{1}{s+1}\\quad Y(s)=X(s)H(s)"),
    m: true,
  }),
].join("\n");

// ------------------------------------------------------------------ the captions of the four stages (the first is on screen in the first frame)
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
    c: [it("SLIDE, MULTIPLY, INTEGRATE"), C.red, 42],
    f: ["y(t)=\\displaystyle\\int x(\\tau)\\,h(t-\\tau)\\,d\\tau", 44],
    b: [it("THE FLIPPED KERNEL SLIDES ALONG THE PULSE"), it("THE SHADED AREA IS THE OUTPUT")],
  },
  2: {
    c: [it("THE AREA PEAKS AT ") + "t=1" + it(", THEN DECAYS"), C.blue, 38],
    f: ["y(1)=1-e^{-1}\\approx 0.632", 48],
    b: [it("THE PULSE IS INSIDE THE KERNEL AT ") + "t=1", it("AFTER THAT THE AREA ONLY DECAYS")],
  },
  3: {
    c: [it("LAPLACE: THE INTEGRAL BECOMES A PRODUCT"), C.purple, 34],
    f: ["Y(s)=X(s)\\,H(s)", 54],
    b: [it("NO SLIDING AND NO AREA"), it("JUST MULTIPLY TWO FUNCTIONS OF ") + "s"],
  },
  4: {
    c: [it("INVERT IT: THE SAME ") + "y(t)", C.red, 42],
    f: ["y(t)=\\mathcal{L}^{-1}\\{X(s)H(s)\\}", 48],
    b: [it("THE DASHED CURVE COMES FROM THE PRODUCT"), it("IT LANDS ON THE AREA EVERY TIME")],
  },
};
const GS = [1, 2, 3, 4];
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
  JSON.stringify({ dur: DUR, P, RAMP, swaps: SWAPS, cues: CUES }),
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
const CFG = { DUR, P, SWAPS, CUES, PA, PB, G, RAMP };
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
