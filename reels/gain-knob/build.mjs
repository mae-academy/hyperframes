// THE GAIN KNOB: MORE GAIN, FASTER, BUT IT STARTS TO RING (18.0 s, a seamless loop).
//   node build.mjs  ->  index.html (GSAP from cdnjs) + dist/index.html (GSAP vendored, for offline render)
// A unity-feedback loop around the plant G(s) = 1 / (s (s + 2)) with a gain K: the closed loop is T(s) = K / (s^2 + 2 s + K), so
// wn = sqrt(K) and zeta = 1 / sqrt(K). The gain knob goes up and down once per loop (K between 0.2 and 12, slowly where the picture changes
// character: at K = 1, the critical damping, and at K = 2, zeta = 0.707). The page draws, from K(t) alone, the two closed-loop poles on the root
// locus, the readouts and the unit-step response with a cursor that runs along it. The build asserts the physics: the step formula against a
// numerical integration of y'' + 2 y' + K y = K, the overshoot law exp(-pi zeta / sqrt(1 - zeta^2)), the peak time, the poles and the damping
// ratio on the locus, the closure of the loop, the regime of every caption, how long the dwells hold, and the placement of every note.
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const katexMod = require("./vendor/katex/katex.min.cjs");
const katex = katexMod.renderToString ? katexMod : katexMod.default;

const C = { red: "#FF0044", blue: "#0088FF", purple: "#B026FF", white: "#FFFFFF" };
const W = 1080,
  H = 1920,
  DUR = 18.0;
const TWO_PI = 2 * Math.PI;
const SPS = 720;
const NN = Math.round(DUR * SPS);
const KMIN = 0.2,
  KMAX = 12;
const LK0 = Math.log(KMIN),
  LK1 = Math.log(KMAX);
const TAU = 8; // seconds of the step response on the plot
const P = 2.0; // seconds the cursor takes to run along the response
const lnK = (q) => LK0 + ((LK1 - LK0) * (1 - Math.cos(TWO_PI * q))) / 2; // q in [0, 1]: the knob phase, K is lowest at 0 and highest at 1/2
const Kof = (q) => Math.exp(lnK(q));
/** the knob phase at which K reaches k on the way up */
const qUp = (k) => Math.acos(1 - (2 * (Math.log(k) - LK0)) / (LK1 - LK0)) / TWO_PI;
const slope = (q) => ((LK1 - LK0) * Math.PI * Math.sin(TWO_PI * q)) / 1; // d ln K / dq

// ------------------------------------------------------------------ the clock q(t): slow where K = 1 and K = 2, on the way up and on the way down
const LOCK = 0.1; // a dwell holds while |ln K - ln K*| <= LOCK
const KT = [1, 2];
const TG = [];
for (const k of KT) {
  const q = qUp(k);
  TG.push({ c: q, w: LOCK / slope(q), k });
  TG.push({ c: 1 - q, w: LOCK / slope(q), k });
}
const DW0 = 0.16,
  RAMP = 0.03;
const sm3 = (e) => e * e * (3 - 2 * e);
const rho = (q) => {
  let d = 9;
  for (const g of TG) d = Math.min(d, Math.abs(q - g.c) - g.w);
  return DW0 + (1 - DW0) * sm3(Math.min(1, Math.max(0, d / RAMP)));
};
const SG = new Array(NN + 1);
{
  const M = 400000;
  const cum = new Float64Array(M + 1);
  for (let i = 1; i <= M; i++) cum[i] = cum[i - 1] + 1 / rho((i - 0.5) / M) / M;
  const tot = cum[M];
  let j = 0;
  SG[0] = 0;
  for (let i = 1; i < NN; i++) {
    const target = (i / NN) * tot;
    while (cum[j + 1] < target) j++;
    SG[i] = Math.round(((j + (target - cum[j]) / (cum[j + 1] - cum[j])) / M) * 1e12) / 1e12;
  }
  SG[NN] = 1;
}
const qAt = (t) => {
  const f = (((t % DUR) + DUR) % DUR) * SPS,
    i = Math.min(NN - 1, Math.floor(f));
  return SG[i] + (SG[i + 1] - SG[i]) * (f - i);
};
const Kt = (t) => Kof(qAt(t));

// ------------------------------------------------------------------ the physics: the unit-step response of T(s) = K / (s^2 + 2 s + K)
function step(K, t) {
  if (Math.abs(K - 1) < 1e-6) return 1 - (1 + t) * Math.exp(-t);
  if (K < 1) {
    const r = Math.sqrt(1 - K),
      p1 = -1 + r,
      p2 = -1 - r;
    return 1 + (p2 * Math.exp(p1 * t) - p1 * Math.exp(p2 * t)) / (p1 - p2);
  }
  const wd = Math.sqrt(K - 1);
  return 1 - Math.exp(-t) * (Math.cos(wd * t) + Math.sin(wd * t) / wd);
}
const overshoot = (K) => {
  if (K <= 1) return 0;
  const z = 1 / Math.sqrt(K);
  return Math.exp((-Math.PI * z) / Math.sqrt(1 - z * z));
};

// ------------------------------------------------------------------ the regimes of the captions (by K and by the leg of the knob)
const KB = [0.8, 1.3, 3.5];
const regimeOf = (q) => {
  const K = Kof(q);
  const L = KB.filter((b) => K >= b).length; // 0..3
  return q < 0.5 ? L : [0, 5, 4, 3][L];
};
const SWAPS = [];
const EV = [];
let T0 = 0;
const lapU = (t) => {
  const f = ((((t - T0) / P) % 1) + 1) % 1;
  return f * TAU;
};
const evOf = (t0) => {
  const ev = [];
  const save = T0;
  T0 = t0;
  let prevY = null,
    prevU = null;
  for (let i = 0; i <= NN; i++) {
    const t = i / SPS,
      u = lapU(t),
      K = Kt(t),
      y = step(K, u) - 1;
    if (
      prevY !== null &&
      u > prevU &&
      u > 0.4 &&
      prevU > 0.4 &&
      Math.sign(y) !== Math.sign(prevY) &&
      Math.abs(y - prevY) < 0.5
    ) {
      const f = prevY / (prevY - y);
      ev.push([(i - 1 + f) / SPS, regimeOf(qAt(t))]);
    }
    prevY = y;
    prevU = u;
  }
  T0 = save;
  return ev;
};
{
  let best = -1;
  for (let q = 0; q < 60; q++) {
    const t0 = (q * P) / 60;
    const ev = evOf(t0);
    if (ev.length < 12) continue;
    let md = 9;
    for (const e of ev) md = Math.min(md, e[0], DUR - e[0]);
    let gap = 9;
    for (let i = 1; i < ev.length; i++) gap = Math.min(gap, ev[i][0] - ev[i - 1][0]);
    const score = Math.min(md, gap * 4);
    if (score > best) {
      best = score;
      T0 = t0;
    }
  }
  for (const e of evOf(T0)) EV.push([Math.round(e[0] * 1e6) / 1e6, e[1]]);
}

(function assertMath() {
  const fail = (m) => {
    throw new Error(m);
  };
  const near = (x, y, tol, what) => {
    if (!(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)))) fail(`${what}: ${x} vs ${y}`);
  };
  // 1. the clock and the loop
  if (SG[0] !== 0 || SG[NN] !== 1) fail("the clock must run from 0 to 1");
  for (let i = 0; i < NN; i++)
    if (!(SG[i + 1] > SG[i])) fail("the clock must be strictly increasing at " + i);
  let mir = 0;
  for (let i = 0; i <= NN; i++) mir = Math.max(mir, Math.abs(SG[NN - i] - (1 - SG[i])));
  if (mir > 1e-6) fail("the clock is not mirror symmetric: " + mir);
  near(DUR / P, Math.round(DUR / P), 1e-12, "a whole number of cursor laps in the loop");
  near(Kt(0), KMIN, 1e-9, "K is lowest at the loop point");
  near(Kt(DUR / 2), KMAX, 1e-9, "K is highest in the middle");
  near(Kt(0), Kt(DUR), 1e-12, "K is continuous across the seam");
  const r0 = (SG[1] - SG[0]) * SPS,
    r1 = (SG[NN] - SG[NN - 1]) * SPS;
  near(r0, r1, 2e-3, "the clock rate is the same at both ends");
  // 2. the step formula against a numerical integration of y'' + 2 y' + K y = K (RK4), at random gains
  let seed = 3;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const rk4 = (K, tEnd) => {
    const h = 1e-3,
      out = [];
    let y = 0,
      v = 0;
    const f = (yy, vv) => [vv, K - 2 * vv - K * yy];
    for (let i = 0; i * h <= tEnd + 1e-9; i++) {
      out.push(y);
      const k1 = f(y, v),
        k2 = f(y + (h / 2) * k1[0], v + (h / 2) * k1[1]),
        k3 = f(y + (h / 2) * k2[0], v + (h / 2) * k2[1]),
        k4 = f(y + h * k3[0], v + h * k3[1]);
      y += (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
      v += (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    }
    return out;
  };
  for (let q = 0; q < 60; q++) {
    const K = Math.exp(LK0 + rnd() * (LK1 - LK0));
    const num = rk4(K, TAU);
    for (let i = 0; i < num.length; i += 250)
      if (Math.abs(num[i] - step(K, i * 1e-3)) > 1e-6)
        fail(`step(K = ${K}) at ${i * 1e-3}: ${step(K, i * 1e-3)} vs integration ${num[i]}`);
  }
  for (const d of [1e-3, 1e-4, 1e-5])
    for (const s of [-1, 1])
      near(
        step(1 + s * d, 3),
        step(1, 3),
        2e-3,
        "the response is continuous through critical damping",
      );
  // 3. the overshoot law and the peak time (K > 1); no overshoot for K <= 1
  for (let q = 0; q < 80; q++) {
    const K = 1.02 + rnd() * (KMAX - 1.02);
    const z = 1 / Math.sqrt(K),
      wd = Math.sqrt(K - 1);
    let mx = 0,
      at = 0;
    for (let i = 0; i <= 200000; i++) {
      const t = i * 1e-4,
        y = step(K, t);
      if (y > mx) {
        mx = y;
        at = t;
      }
    }
    near(mx - 1, overshoot(K), 2e-4, `overshoot at K = ${K}`);
    near(at, Math.PI / wd, 2e-3, `peak time at K = ${K}`);
    near(z, 1 / Math.sqrt(K), 1e-12, "zeta = 1 / sqrt(K)");
  }
  for (let q = 0; q < 40; q++) {
    const K = KMIN + rnd() * (1 - KMIN);
    for (let i = 0; i <= 2000; i++)
      if (step(K, i * 0.01) > 1 + 1e-9) fail(`overshoot at K = ${K} <= 1`);
  }
  // 4. the poles: roots of s^2 + 2 s + K; on the vertical line Re = -1 for K > 1, with cos(angle from the negative real axis) = zeta
  for (let q = 0; q < 200; q++) {
    const K = Math.exp(LK0 + rnd() * (LK1 - LK0));
    if (K > 1) {
      const re = -1,
        im = Math.sqrt(K - 1);
      near(re * re - im * im + 2 * re + K, 0, 1e-12, "the pole is a root (real part)");
      near(2 * re * im + 2 * im, 0, 1e-12, "the pole is a root (imaginary part)");
      near(Math.cos(Math.atan2(im, -re)), 1 / Math.sqrt(K), 1e-12, "cos(angle) = zeta");
    } else {
      for (const s of [-1, 1]) {
        const p = -1 + s * Math.sqrt(1 - K);
        near(p * p + 2 * p + K, 0, 1e-12, "the real pole is a root");
      }
    }
  }
  // 5. the regimes: in order 0 1 2 3 4 5 0, swaps on the 0.1 s grid near a regime boundary, dwells that hold long enough
  const seq = [];
  let prev = null;
  for (let i = 0; i <= NN; i++) {
    const g = regimeOf(SG[i]);
    if (g !== prev) {
      seq.push([i / SPS, g]);
      prev = g;
    }
  }
  const order = seq.map((x) => x[1]).join("");
  if (order !== "0123450") fail("the regimes must go 0 1 2 3 4 5 0, got " + order);
  for (let s = 1; s < seq.length; s++) {
    const tt = Math.round(seq[s][0] * 10) / 10;
    const K = Kt(tt);
    const nearest = Math.min(...KB.map((b) => Math.abs(Math.log(K / b))));
    if (nearest > 0.1) fail(`the rounded swap time ${tt} is off its boundary (K = ${K})`);
    SWAPS.push([tt, seq[s][1] + 1]);
  }
  for (let s = 1; s < SWAPS.length; s++)
    if (SWAPS[s][0] - SWAPS[s - 1][0] < 1.2) fail("two swaps are less than 1.2 s apart");
  if (SWAPS[0][0] < 0.7) fail("the first swap comes too early");
  if (SWAPS[SWAPS.length - 1][0] > DUR - 0.8)
    fail("the last swap leaves no time to settle before the seam");
  const holds = TG.map((g) => {
    let acc = 0;
    for (let i = 0; i < NN; i++) {
      const q = (SG[i] + SG[i + 1]) / 2;
      if (Math.abs(Math.log(Kof(q) / g.k)) <= LOCK && g.c < 0.5 === q < 0.5) acc += 1 / SPS;
    }
    return acc;
  });
  holds.forEach((h, i) => {
    if (h < 0.45)
      fail(
        `the dwell at K = ${TG[i].k} (${TG[i].c < 0.5 ? "up" : "down"}) holds only ${h.toFixed(2)} s`,
      );
  });
  // 6. the notes (the cursor crosses the final value): none near the loop point, none on top of another
  let seam = 9,
    gap = 9;
  EV.forEach((e, i) => {
    seam = Math.min(seam, e[0], DUR - e[0]);
    if (i) gap = Math.min(gap, e[0] - EV[i - 1][0]);
  });
  if (EV.length < 12) fail("too few notes: " + EV.length);
  if (seam < 0.36) fail("a note sits " + seam + " s from the loop point");
  if (gap < 0.08) fail("two notes are only " + gap + " s apart");
  for (const [t] of EV) {
    const u = lapU(t),
      K = Kt(t);
    near(step(K, u), 1, 2e-4, "the cursor is on the final value when the note sounds");
  }
  console.log(
    "maths ok: the loop closes (K from " +
      KMIN +
      " to " +
      KMAX +
      " and back, 9 cursor laps, same rate at both ends); " +
      "step response = integration of y'' + 2y' + Ky = K (60 gains); overshoot exp(-pi z / sqrt(1 - z^2)) and peak time pi / wd (80 gains); " +
      "poles on the locus; regimes at t = " +
      SWAPS.map((x) => x[0].toFixed(1)).join(", ") +
      " s; dwells held " +
      holds.map((h) => h.toFixed(2)).join(" / ") +
      " s; " +
      EV.length +
      " notes (closest to the seam " +
      seam.toFixed(2) +
      " s, closest pair " +
      (gap * 1000).toFixed(0) +
      " ms), cursor phase " +
      T0.toFixed(2),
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
const PA = [90, 330, 900, 520]; // the s-plane and the readouts
const PB = [90, 872, 900, 388]; // the step response
const SP = { ox: 290, oy: 610, s: 60 }; // the s-plane: origin and pixels a unit
const PL = { x0: 190, x1: 860, y0: 1215, ys: 150, tmax: TAU }; // the plot: time 0 at x0, y = 0 at y0

// ------------------------------------------------------------------ header and labels
const header = `
${box({ id: "h-title", cx: 540, cy: 180, w: 1020, h: 90, size: 54, color: C.red, html: tx("\\textbf{\\textit{THE GAIN KNOB}}"), style: "text-shadow:0 0 22px rgba(255,0,68,.35)" })}
${box({ id: "h-sub", cx: 540, cy: 236, w: 1000, h: 50, size: 35, color: C.purple, html: tx(it("MORE GAIN: FASTER, BUT IT STARTS TO RING")) })}
<div id="h-rule" style="position:absolute;left:480px;top:274px;width:120px;height:3px;border-radius:2px;background:linear-gradient(90deg,${C.red},${C.purple},${C.blue})"></div>
${box({ id: "wm", cx: 540, cy: 780, w: 1000, h: 160, size: 130, color: "rgba(255,0,68,.12)", html: tx(it("@MAE.Academy")), cls: "wm" }).replace('class="t wm"', 'class="t wm" data-layout-ignore')}`;
const lab = (id, cx, cy, w, size, tex, color = C.white) =>
  box({ id, cx, cy, w, h: 40, size, color, html: tx(tex) });
const labels = [
  lab("lPlane", 290, 366, 360, 24, it("THE CLOSED-LOOP POLES"), C.blue),
  lab("lK", 650, 400, 300, 22, it("GAIN ") + "K", C.white),
  lab("lZ", 650, 520, 300, 22, it("DAMPING RATIO ") + "\\zeta", C.white),
  lab("lM", 650, 640, 300, 22, it("OVERSHOOT"), C.white),
  lab(
    "lStep",
    540,
    904,
    700,
    24,
    it("THE STEP RESPONSE: THE OUTPUT AFTER A JUMP IN THE INPUT"),
    C.purple,
  ),
  lab("lT", 560, 1240, 300, 22, it("TIME"), C.white),
].join("\n");

// ------------------------------------------------------------------ the captions of the six regimes (the first is on screen in the first frame)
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
    c: [it("LOW GAIN: SLOW, BUT NO OVERSHOOT"), C.blue, 40],
    f: ["K<1\\;\\Rightarrow\\;\\zeta>1", 50],
    b: [it("TWO REAL POLES, THE OUTPUT CREEPS UP"), it("IT NEVER PASSES THE TARGET")],
  },
  2: {
    c: [it("K = 1: THE POLES MEET, CRITICAL"), C.purple, 40],
    f: ["K=1\\;\\Rightarrow\\;\\zeta=1", 50],
    b: [it("THE FASTEST RESPONSE WITHOUT OVERSHOOT"), it("MORE GAIN LEAVES THE REAL AXIS")],
  },
  3: {
    c: [it("MORE GAIN: FASTER, A LITTLE OVERSHOOT"), C.red, 38],
    f: ["\\zeta=\\dfrac{1}{\\sqrt{K}}", 50],
    b: [it("THE POLES BECOME COMPLEX"), it("THEY RUN UP A VERTICAL LINE")],
  },
  4: {
    c: [it("TOO MUCH GAIN: IT KEEPS RINGING"), C.blue, 40],
    f: ["M_{p}=e^{-\\pi\\zeta/\\sqrt{1-\\zeta^{2}}}", 46],
    b: [it("THE POLES CLIMB TOWARDS THE IMAGINARY AXIS"), it("LESS DAMPING, MORE OVERSHOOT")],
  },
  5: {
    c: [it("LESS GAIN: THE RINGING FADES"), C.purple, 42],
    f: ["K\\downarrow\\;\\Rightarrow\\;\\zeta\\uparrow", 50],
    b: [it("THE POLES SLIDE BACK DOWN THE LINE"), it("THE OVERSHOOT SHRINKS")],
  },
  6: {
    c: [it("ALMOST CRITICAL AGAIN: SMOOTH"), C.red, 42],
    f: ["\\zeta\\to1", 50],
    b: [it("THE POLES ARE ABOUT TO MEET ON THE REAL AXIS"), it("AND THE LOOP STARTS AGAIN")],
  },
};
const GS = [1, 2, 3, 4, 5, 6];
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
  JSON.stringify({ dur: DUR, SPS, P, T0, KMIN, KMAX, SG, EV, swaps: SWAPS, cues: CUES }),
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
const CFG = {
  DUR,
  SPS,
  P,
  T0,
  KMIN,
  KMAX,
  SG,
  EV,
  SWAPS,
  CUES,
  PA,
  PB,
  SP,
  PL,
  TAU,
  LK0,
  LK1,
  LOCK,
};
function page(gsapSrc) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${W}, height=${H}">
<title>The Gain Knob</title>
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
