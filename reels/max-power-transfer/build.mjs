// MAXIMUM POWER TRANSFER (24.4 s).
//   node build.mjs  ->  index.html (GSAP from cdnjs) + dist/index.html (GSAP vendored, for offline render)
// A source with an internal resistance Rs feeds a load RL. The page draws the circuit, the power that reaches the load as RL changes,
// where the power goes (wasted in the source or delivered) and the efficiency, all from RL(t). The build asserts the maths: the maximum of
// P = V^2 RL / (Rs + RL)^2 is at RL = Rs, it equals V^2 / (4 Rs), the efficiency there is 50 %, the slope is positive below and negative
// above, and the power drawn from the source is the sum of what is wasted and what is delivered.
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const katexMod = require("./vendor/katex/katex.min.cjs");
const katex = katexMod.renderToString ? katexMod : katexMod.default;

const C = { red: "#FF0044", blue: "#0088FF", purple: "#B026FF", white: "#FFFFFF" };
const W = 1080,
  H = 1920,
  DUR = 24.4;

// ------------------------------------------------------------------ timeline constants (shared with anim.js and the sound)
const T = {
  rewind0: 1.6,
  st: [2.4, 4.4, 6.6, 9.0, 11.2, 13.8, 16.2, 18.2], // banners
  sw: [2.6, 4.6, 6.8, 9.2, 11.4, 14.0, 16.4, 18.4], // counters (the snap)
  pops: [2.8, 11.6, 16.6], // the power-bar labels, the slope readout, the efficiency curve
  lock: 19.8,
  banF: 20.6,
  card: 21.8,
  pulse: 23.4,
};
const V = 12,
  RS = 4; // volts, ohms
// the load resistance (ohms) as keyframes [t, RL]; the page and the sound evaluate the same monotone cubic
const DK = [
  [0, 4],
  [1.6, 4],
  [2.4, 4],
  [4.6, 4],
  [5.6, 0.5],
  [6.6, 0.5],
  [6.8, 0.5],
  [8.6, 18],
  [9.2, 18],
  [10.4, 4],
  [11.4, 4],
  [12.2, 2.5],
  [13.0, 5.5],
  [13.6, 4],
  [16.4, 4],
  [17.4, 12],
  [18.2, 4],
  [40, 4],
];

// ------------------------------------------------------------------ maths first (asserted, the build fails otherwise)
const P = (rl) => (V * V * rl) / ((RS + rl) * (RS + rl));
const ETA = (rl) => rl / (RS + rl);
const SLOPE = (rl) => (V * V * (RS - rl)) / Math.pow(RS + rl, 3);
(function assertMath() {
  const near = (x, y, tol, what) => {
    if (!(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y))))
      throw new Error(`${what}: ${x} vs ${y}`);
  };
  // 1. the maximum of the power curve is at RL = Rs, and it is V^2 / (4 Rs) = 9 W
  let best = 0,
    arg = 0;
  for (let rl = 0.001; rl <= 200; rl += 0.001) {
    const p = P(rl);
    if (p > best) {
      best = p;
      arg = rl;
    }
  }
  near(arg, RS, 1e-3, "the maximum is at RL = Rs");
  near(best, (V * V) / (4 * RS), 1e-9, "P_max = V^2 / (4 Rs)");
  near(P(RS), 9, 1e-12, "P_max = 9 W");
  // 2. the slope: dP/dRL = V^2 (Rs - RL) / (Rs + RL)^3 is positive below the peak, zero at it, negative above it (and equals the numerical derivative)
  near(SLOPE(RS), 0, 1e-12, "the slope is zero at the peak");
  if (!(SLOPE(2) > 0 && SLOPE(8) < 0)) throw new Error("the slope must change sign at the peak");
  for (const rl of [0.5, 2.5, 5.5, 12, 18]) {
    const h = 1e-6;
    near(
      SLOPE(rl),
      (P(rl + h) - P(rl - h)) / (2 * h),
      1e-6,
      "analytic slope = numerical slope at " + rl,
    );
  }
  // 3. both ends give nothing: RL -> 0 (a short) and RL -> infinity (open circuit)
  if (!(P(0.001) < 0.01 && P(1e6) < 0.01)) throw new Error("the power must vanish at both ends");
  // 4. the power drawn from the source is split into what is wasted in Rs and what is delivered to RL
  for (const rl of [0.5, 1, 4, 9, 18]) {
    const I = V / (RS + rl);
    near(V * I, I * I * RS + I * I * rl, 1e-12, "power in = wasted + delivered at " + rl);
    near(I * I * rl, P(rl), 1e-12, "I^2 RL = P at " + rl);
    near((I * I * rl) / (V * I), ETA(rl), 1e-12, "efficiency = RL / (Rs + RL) at " + rl);
  }
  near(ETA(RS), 0.5, 1e-12, "at maximum power the efficiency is 50 %");
  // 5. the curve is symmetric in the logarithm of RL about Rs: P(RL) = P(Rs^2 / RL)
  for (const rl of [0.5, 1, 2, 8, 16])
    near(P(rl), P((RS * RS) / rl), 1e-12, "P(RL) = P(Rs^2 / RL)");
  // 6. every keyframe lies inside the plot (0 .. 20 ohms)
  for (const k of DK) if (!(k[1] > 0 && k[1] <= 20)) throw new Error("a key leaves the plot: " + k);
  console.log(
    "maths ok: P = V^2 RL / (Rs + RL)^2 peaks at RL = Rs = 4 ohm with 9 W = V^2 / (4 Rs), the slope is +, 0, - around it, the power in equals the " +
      "waste plus the delivered power, the efficiency RL / (Rs + RL) is 50 % at the peak, P(RL) = P(Rs^2 / RL)",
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
function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261129);
const BOOKMARK = (s) =>
  `<svg width="${s}" height="${Math.round(s * 1.3)}" viewBox="0 0 24 32" style="margin-left:14px;flex:none"><path d="M3 2h18v28l-9-7-9 7z" fill="${C.red}"/></svg>`;
const HANDLE = (s) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" style="margin-right:14px;flex:none"><rect x="3" y="3" width="18" height="18" rx="5.5" fill="none" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="#fff" stroke-width="2"/><circle cx="17.2" cy="6.8" r="1.2" fill="#fff"/></svg>`;

// ------------------------------------------------------------------ geometry (canvas pixels)
const PC = [90, 340, 900, 290]; // the circuit
const PG = [90, 645, 900, 430]; // power and efficiency against the load
const PB = [90, 1090, 900, 160]; // where the power goes
const CIR = { xl: 230, xr: 800, yt: 415, yb: 585, rs0: 380, rs1: 520, rl0: 440, rl1: 560 };
const GRA = { x0: 150, x1: 950, y0: 1010, y1: 720, rmax: 20, pmax: 10 }; // RL 0..20 ohm, P 0..10 W
const BAR = { x0: 130, x1: 950, y0: 1165, y1: 1200, pmax: 36 };

// ------------------------------------------------------------------ header and labels
const header = `
<div id="flash0"></div>
${box({ id: "h-title", cx: 540, cy: 180, w: 1020, h: 90, size: 54, color: C.red, html: tx("\\textbf{\\textit{MAXIMUM POWER TRANSFER}}"), style: "text-shadow:0 0 22px rgba(255,0,68,.35)" })}
${box({ id: "h-sub", cx: 540, cy: 236, w: 1000, h: 50, size: 35, color: C.purple, html: tx(it("MATCH THE LOAD, GET THE MOST POWER")) })}
<div id="h-rule" style="position:absolute;left:480px;top:274px;width:120px;height:3px;border-radius:2px;background:linear-gradient(90deg,${C.red},${C.purple},${C.blue})"></div>
${box({ id: "wm", cx: 540, cy: 800, w: 1000, h: 160, size: 130, color: "rgba(255,0,68,.12)", html: tx(it("@MAE.Academy")), cls: "wm" }).replace('class="t wm"', 'class="t wm" data-layout-ignore')}`;
const lab = (id, cx, cy, w, size, tex, op = 1, color = C.white, bg = false) =>
  box({
    id,
    cx,
    cy,
    w,
    h: 40,
    size,
    color,
    html: tx(tex),
    style:
      (op === 1 ? "" : `opacity:${op};`) +
      (bg ? "background:rgba(10,10,16,.9);border-radius:10px;" : ""),
  });
const labels = [
  // the circuit
  lab("lV", 140, 497, 110, 34, `${V}\\,\\textit{V}`, 1, C.white),
  lab("lRs", 450, 365, 220, 36, `R_{s}=${RS}\\,\\Omega`, 1, C.red),
  lab("lRL", 885, 470, 80, 36, "R_{L}", 1, C.blue),
  lab("lI", 665, 365, 60, 34, "I=", 1, C.white),
  // the graph
  lab("lPG", 330, 672, 400, 24, it("POWER TO THE LOAD"), 1, C.blue),
  lab("lPy", 210, 700, 160, 30, "P_{L}\\,(W)", 1, C.blue),
  lab("lPx", 545, 1052, 200, 30, "R_{L}\\,(\\Omega)", 1, C.white),
  lab("lPk", 540, 760, 230, 36, `P_{max}=9\\,\\textit{W}`, 0, C.blue, true),
  lab("lSl", 760, 700, 130, 26, it("SLOPE"), 0, C.white),
  lab("lEta", 830, 836, 220, 26, it("EFFICIENCY"), 0, C.purple, true),
  // where the power goes
  lab("lBw", 300, 1118, 380, 24, it("WASTED IN THE BATTERY"), 1, C.red).replace(
    'style="',
    'style="opacity:0;',
  ),
  lab("lBd", 740, 1118, 380, 24, it("DELIVERED TO THE LOAD"), 1, C.blue).replace(
    'style="',
    'style="opacity:0;',
  ),
].join("");

// ------------------------------------------------------------------ counters, formulas, banners
const CY_CNT = 1305,
  CY_FM = 1390;
const mkC = (id, tex, color = C.blue, size = 50, hidden = true) =>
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
const counters = [
  mkC("c0", it("MOST POWER: LOAD = SOURCE"), C.blue, 48, false),
  mkC("c1", it("EVERY BATTERY HAS RESISTANCE"), C.blue, 44),
  mkC("c2", it("SMALL LOAD: BIG CURRENT, NO POWER"), C.red, 41),
  mkC("c3", it("BIG LOAD: NO CURRENT, NO POWER"), C.purple, 42),
  mkC("c4", it("IN BETWEEN: THE MOST POWER"), C.blue, 46),
  mkC("c5", it("AT THE PEAK THE SLOPE IS ZERO"), C.blue, 44),
  mkC("c6", it("BEST LOAD: EQUAL TO THE SOURCE"), C.blue, 44),
  mkC("c7", it("BUT HALF THE POWER IS WASTED"), C.purple, 44),
  mkC("c8", it("POWER OR EFFICIENCY: CHOOSE"), C.blue, 44),
  mkC("cfin", it("MATCH THE LOAD"), C.blue, 56),
].join("");
const mkF = (id, tex, size = 46, hidden = true) =>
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
const FORM = [
  ["fm0", "R_{L}=R_{s}", 50, false],
  ["f1", "P_{L}=I^{2}R_{L}", 50],
  ["f2", "R_{L}\\to0\\;\\Rightarrow\\;P_{L}\\to0", 46],
  ["f3", "R_{L}\\to\\infty\\;\\Rightarrow\\;P_{L}\\to0", 46],
  ["f4", "P_{L}=\\dfrac{V^{2}R_{L}}{(R_{s}+R_{L})^{2}}", 44],
  ["f5", "\\dfrac{dP_{L}}{dR_{L}}=0", 46],
  ["f6", "R_{L}=R_{s}\\;\\Rightarrow\\;P_{max}=\\dfrac{V^{2}}{4R_{s}}", 42],
  ["f7", "\\eta=\\dfrac{R_{L}}{R_{s}+R_{L}}=50\\%", 44],
  ["f8", it("RADIOS WANT POWER, GRIDS WANT EFFICIENCY"), 32],
  ["f9", "R_{L}=R_{s}", 54],
];
const formulas = FORM.map(([id, t, s, hid]) => mkF(id, t, s, hid === undefined ? true : hid)).join(
  "",
);

const BN = { x: 130, y: 1450, w: 820, h: 96 };
const bn = (id, l1, l2, op) =>
  `<div id="${id}" class="ba" style="opacity:${op}"><div class="l1">${tx(l1)}</div><div class="l2">${tx(l2)}</div></div>`;
const banners = [
  bn("bn0", it("HOW DO YOU GET THE MOST POWER OUT OF A SOURCE?"), it("MAXIMUM POWER TRANSFER"), 1),
  bn("bn1", it("A REAL BATTERY"), it("IT HAS A RESISTANCE INSIDE"), 0),
  bn("bn2", it("A TINY LOAD"), it("THE POWER IS WASTED INSIDE THE BATTERY"), 0),
  bn("bn3", it("A HUGE LOAD"), it("NOTHING FLOWS, NOTHING IS DELIVERED"), 0),
  bn("bn4", it("SOMEWHERE IN BETWEEN"), it("THE LOAD GETS THE MOST POWER"), 0),
  bn("bn5", it("THE TOP OF THE HILL"), it("THE CURVE IS FLAT: THE SLOPE IS ZERO"), 0),
  bn("bn6", it("THE RULE"), it("LOAD RESISTANCE = SOURCE RESISTANCE"), 0),
  bn("bn7", it("THE PRICE"), it("HALF THE POWER STAYS INSIDE THE SOURCE"), 0),
  bn("bn8", it("SO CHOOSE"), it("MOST POWER OR MOST EFFICIENCY"), 0),
  bn("bnF", it("MATCH THE LOAD"), "R_{L}=R_{s}", 0),
].join("\n");
const banner = `<div id="banner">${banners}</div>`;

const CARD = { x: 90, y: 1430, w: 900, h: 230 };
const card = `<div id="card" style="left:${CARD.x}px;top:${CARD.y}px;width:${CARD.w}px;height:${CARD.h}px;opacity:0">
  <div id="ctaglow" style="position:absolute;left:100px;top:80px;width:700px;height:110px;border-radius:55px;background:radial-gradient(ellipse at center,rgba(0,136,255,.45),transparent 70%);opacity:0"></div>
  <div id="ct1" class="t" style="left:0;top:12px;width:900px;height:60px;font-size:42px;color:${C.red};opacity:0">${tx(it("SAVE THIS"))}${BOOKMARK(34)}</div>
  ${box({ id: "ct2", cx: 450, cy: 100, w: 880, h: 52, size: 35, color: C.blue, html: tx(it("WHAT LOAD DOES YOUR PHONE CHARGER SEE?")), style: "opacity:0" })}
  ${box({ id: "ct2b", cx: 450, cy: 150, w: 880, h: 44, size: 32, color: C.blue, html: tx(it("COMMENT BELOW ") + "\\downarrow"), style: "opacity:0" })}
  <div id="ct3" class="t" style="left:0;top:180px;width:900px;height:44px;font-size:30px;color:rgba(255,255,255,.7);opacity:0">${HANDLE(30)}${tx(it("@MAE.ACADEMY"))}</div>
</div>`;

// ------------------------------------------------------------------ guards
const allHtml = [header, labels, counters, formulas, banner, card].join("");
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
  JSON.stringify({ ...T, dur: DUR, DK, V, RS }),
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
#flash0{position:absolute;left:0;top:0;width:${W}px;height:700px;background:radial-gradient(ellipse at 50% 22%,rgba(255,0,68,.5),transparent 65%);opacity:0}
.t{position:absolute;display:flex;align-items:center;justify-content:center;white-space:nowrap;line-height:1}
.panel{position:absolute;border-radius:28px;background:rgba(30,30,46,.55);border:1px solid rgba(255,255,255,.1)}
#cv{position:absolute;left:0;top:0;width:${W}px;height:${H}px}
#banner{position:absolute;left:${BN.x}px;top:${BN.y}px;width:${BN.w}px;height:${BN.h}px;border-radius:24px;background:rgba(255,0,68,.08);border:2px solid rgba(255,0,68,.55)}
.ba{position:absolute;left:0;top:0;width:${BN.w - 4}px;height:${BN.h - 4}px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;white-space:nowrap}
.ba .l1{font-size:26px;color:rgba(255,255,255,.88);line-height:1.15}
.ba .l2{font-size:38px;color:${C.red};line-height:1.15;margin-top:2px}
#card{position:absolute;border-radius:36px;background:rgba(30,30,46,.55);border:2px solid rgba(255,0,68,.5);overflow:hidden}
`;

const anim = fs.readFileSync(new URL("./anim.js", import.meta.url), "utf8");
const CFG = {
  T,
  PC,
  PG,
  PB,
  CIR,
  GRA,
  BAR,
  DK,
  V,
  RS,
  spark: Array.from({ length: 28 }, () => ({
    a: rnd() * Math.PI * 2,
    d: 160 + rnd() * 320,
    r: 2.5 + rnd() * 3.5,
  })),
};
function page(gsapSrc) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${W}, height=${H}">
<title>Maximum Power Transfer</title>
<style>${css}</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="${W}" data-height="${H}" data-fps="60">
${header}
<div class="panel" style="left:${PC[0]}px;top:${PC[1]}px;width:${PC[2]}px;height:${PC[3]}px"></div>
<div class="panel" style="left:${PG[0]}px;top:${PG[1]}px;width:${PG[2]}px;height:${PG[3]}px"></div>
<div class="panel" style="left:${PB[0]}px;top:${PB[1]}px;width:${PB[2]}px;height:${PB[3]}px"></div>
<div id="glow" style="position:absolute;left:90px;top:340px;width:900px;height:910px;border-radius:40px;background:radial-gradient(ellipse at center,rgba(176,38,255,.35),transparent 70%);opacity:0"></div>
<div id="rw" style="position:absolute;left:90px;top:340px;width:900px;height:910px;border-radius:40px;background:radial-gradient(ellipse at center,rgba(255,0,68,.30),transparent 75%);opacity:0"></div>
<canvas id="cv" data-layout-allow-overflow data-layout-ignore></canvas>
${labels}
${counters}
${formulas}
${banner}
${card}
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
