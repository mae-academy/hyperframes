// WINDUP: WHY A PI CONTROLLER RECOVERS SO SLOWLY AFTER SATURATION (12.0 s, a seamless loop).
//   node build.mjs  ->  index.html (GSAP from cdnjs) + dist/ (GSAP vendored, for offline render)
// Plant: y' = (sat(u) - y) / tau, sat(u) = clip(u, 0, 1), tau = 0.4 s. PI: u = Kp e + I, e = r - y, I' = Ki e (plain, red).
// The blue copy stops integrating while the actuator is saturated and the error pushes further into saturation (clamping anti-windup).
// The setpoint r is 0.5, rises to 2 (out of reach: y <= 1) at t = 1.0 and returns to 0.5 at t = 2.8. The plain integral keeps adding up while u is stuck
// at 1 and has to unwind afterwards; the clamped one does not. Both start and end at the same rest state (y = 0.5, I = 0.5): a table of the two RK4
// solutions (240 per second, linear read) is blended to the rest state after t = 9.8 (the tail is below 1e-3 there, asserted), so the film closes.
// The build checks the RK4 against the closed form of the saturated first-order plant and of the integral of the error, the two stories of the captions
// (saturated, unwinding, clamped), the camera and the closure.
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const katexMod = require("./vendor/katex/katex.min.cjs");
const katex = katexMod.renderToString ? katexMod : katexMod.default;

const C = { red: "#FF0044", blue: "#0088FF", purple: "#B026FF", white: "#FFFFFF" };
const W = 1080,
  H = 1920,
  DUR = 12.0;
const TAU2 = 2 * Math.PI;
const ez = (x) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2; // C1 ease 0..1
const wrap = (t) => ((t % DUR) + DUR) % DUR;

// ------------------------------------------------------------------ the loop: plant, PI, setpoint
const TAU = 0.4,
  KP = 3,
  KI = 8,
  R0 = 0.5,
  R1 = 2.0,
  UP = [1.0, 1.2],
  DN = [2.8, 3.0];
const rOf = (t) => {
  const x = wrap(t);
  return R0 + (R1 - R0) * (ez((x - UP[0]) / (UP[1] - UP[0])) - ez((x - DN[0]) / (DN[1] - DN[0])));
};
const sat = (u) => Math.min(1, Math.max(0, u));
const FS = 240; // table rate
const rk4 = (aw) => {
  const dt = 1 / 2400;
  let y = R0,
    I = R0;
  const out = [[y, I]];
  const f = (t, y_, I_) => {
    const e = rOf(t) - y_,
      u = KP * e + I_;
    const frozen = aw && ((u > 1 && e > 0) || (u < 0 && e < 0));
    return [(sat(u) - y_) / TAU, frozen ? 0 : KI * e];
  };
  for (let i = 0; i < DUR * 2400; i++) {
    const t = i * dt;
    const a = f(t, y, I),
      b = f(t + dt / 2, y + (dt / 2) * a[0], I + (dt / 2) * a[1]),
      c = f(t + dt / 2, y + (dt / 2) * b[0], I + (dt / 2) * b[1]),
      d = f(t + dt, y + dt * c[0], I + dt * c[1]);
    y += (dt / 6) * (a[0] + 2 * b[0] + 2 * c[0] + d[0]);
    I += (dt / 6) * (a[1] + 2 * b[1] + 2 * c[1] + d[1]);
    if ((i + 1) % (2400 / FS) === 0) out.push([y, I]);
  }
  return out;
};
const BLEND = [9.8, 11.6];
const ss = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};
let tailDev = 0;
const table = (aw) => {
  const raw = rk4(aw);
  const q = (v) => Math.round(v * 1e6) / 1e6;
  const ys = [],
    Is = [];
  raw.forEach(([y, I], k) => {
    const t = k / FS;
    const w = 1 - ss((t - BLEND[0]) / (BLEND[1] - BLEND[0]));
    if (t >= BLEND[0]) tailDev = Math.max(tailDev, Math.abs(y - R0), Math.abs(I - R0));
    ys.push(q(R0 + (y - R0) * w));
    Is.push(q(R0 + (I - R0) * w));
  });
  return [ys, Is];
};
const [yP, IP] = table(false),
  [yA, IA] = table(true);
const rd = (arr, t) => {
  const x = wrap(t) * FS,
    i = Math.min(Math.floor(x), arr.length - 2),
    f = x - i;
  return arr[i] * (1 - f) + arr[i + 1] * f;
};
const uRaw = (y, I, t) => KP * (rOf(t) - y) + I;

(function assertMaths() {
  const fail = (m) => {
    throw new Error(m);
  };
  const near = (x, y, tol, what) => {
    if (!(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)))) fail(`${what}: ${x} vs ${y}`);
  };
  // 1. the loop closes (table ends equal their starts, the blend only touches a tail below 1e-3)
  for (const a of [yP, IP, yA, IA]) near(a[a.length - 1], a[0], 1e-12, "the table closes");
  if (!(tailDev < 1e-3)) fail("the tail before the blend is not at rest: " + tailDev);
  // 2. RK4 against the closed form: with u saturated at 1 and r = 2 constant between t = 1.6 and 2.6,
  //    y(t) = 1 + (y0 - 1) exp(-(t - t0) / tau) and the integral of the error rises by  (r - 1) d - (y0 - 1) tau (1 - exp(-d / tau))
  const t0 = 1.6,
    t1 = 2.6,
    d = t1 - t0;
  for (let t = t0; t <= t1 + 1e-9; t += 0.05) {
    if (!(uRaw(rd(yP, t), rd(IP, t), t) > 1)) fail("u must stay saturated in the check window");
  }
  const y0 = rd(yP, t0);
  near(rd(yP, t1), 1 + (y0 - 1) * Math.exp(-d / TAU), 2e-5, "saturated plant: closed form");
  const dI = rd(IP, t1) - rd(IP, t0);
  near(
    dI,
    KI * ((R1 - 1) * d - (y0 - 1) * TAU * (1 - Math.exp(-d / TAU))),
    5e-4,
    "integral of the error: closed form",
  );
  // 3. the clamped copy holds its integral while saturated and the plain one adds it up
  for (let t = 1.3; t <= 2.7; t += 0.05)
    near(rd(IA, t), rd(IA, 1.3), 5e-3, "clamped integral stays flat");
  const Ipk = Math.max(...IP);
  if (!(Ipk > 12)) fail("the plain integral should wind up far: " + Ipk);
  if (!(Math.max(...IA) < 0.6)) fail("the clamped integral stays small");
  // 4. the recovery: when the plain loop leaves saturation and when each output is back within 0.03 of r
  const first = (f, a, b) => {
    for (let t = a; t < b; t += 0.005) if (f(t)) return Math.round(t * 1000) / 1000;
    fail("event not found");
  };
  const tFall = first((t) => rd(yP, t) < 0.98, 4, 11);
  const tBackP = first((t) => Math.abs(rd(yP, t) - R0) < 0.03, tFall, 11.5);
  const tBackA = first((t) => Math.abs(rd(yA, t) - R0) < 0.03 && rOf(t) === R0, DN[1], 11.5);
  console.log(
    `maths ok: ${t0}..${t1} s saturated: y and the integral of the error follow the closed forms; plain integral peaks at ${Ipk.toFixed(1)}, clamped stays below ${Math.max(...IA).toFixed(2)}; blue is back within 0.03 of r at ${tBackA.toFixed(2)} s, red only at ${tBackP.toFixed(2)} s (leaves saturation at ${tFall.toFixed(2)} s); rest tail ${tailDev.toExponential(1)}`,
  );
  globalThis.__EV = { tFall, tBackP, tBackA };
})();
const { tFall, tBackP, tBackA } = globalThis.__EV;

// ------------------------------------------------------------------ the camera: four poses, never still
const POSES = {
  wide: [540, 690, 1.0], // [centre x, centre y (canvas px), zoom]: both scopes and gauges
  g: [690, 690, 1.15], // the gauges on the right
  a: [520, 540, 1.15], // the plain loop
  b: [520, 830, 1.15], // the clamped loop
};
const HOLDS = [
  ["wide", 0, 0.8],
  ["g", 1.6, 3.0],
  ["wide", 3.8, 4.6],
  ["a", 5.4, 7.4],
  ["b", 8.4, 8.8],
  ["wide", 9.8, 12.0],
];
const ezE = (x) => {
  const g = (u) => (u < 0.5 ? Math.pow(2, 12 * u - 6) / 2 : 1 - Math.pow(2, -12 * u + 6) / 2);
  const u = Math.min(1, Math.max(0, x));
  return (g(u) - g(0)) / (g(1) - g(0));
};
const EASE = { ez, ezE };
const MOVES = [
  ["wide", "g", 0.8, 1.6, "ez"],
  ["g", "wide", 3.0, 3.8, "ez"],
  ["wide", "a", 4.6, 5.4, "ez"],
  ["a", "b", 7.4, 8.4, "ez"],
  ["b", "wide", 8.8, 9.8, "ez"],
];
const baseCam = (t) => {
  const x = wrap(t);
  for (const [a, b, t0, t1, f] of MOVES)
    if (x >= t0 && x < t1) {
      const e = EASE[f]((x - t0) / (t1 - t0));
      return POSES[a].map((v, i) => v + (POSES[b][i] - v) * e);
    }
  for (const [p, t0, t1] of HOLDS) if (x >= t0 && x <= t1) return POSES[p].slice();
  throw new Error("no camera state at " + x);
};
const DRIFT = { ax: 20, fx: 3, px: 0.6, ay: 14, fy: 4, py: 1.9, az: 0.04, fz: 3, pz: 2.6 };
const cam = (t) => {
  const b = baseCam(t);
  return [
    b[0] + DRIFT.ax * Math.sin((TAU2 * DRIFT.fx * t) / DUR + DRIFT.px),
    b[1] + DRIFT.ay * Math.sin((TAU2 * DRIFT.fy * t) / DUR + DRIFT.py),
    b[2] * (1 + DRIFT.az * Math.sin((TAU2 * DRIFT.fz * t) / DUR + DRIFT.pz)),
  ];
};

// ------------------------------------------------------------------ the stages: caption ids by time
const SWAPS = [
  [1.4, 2],
  [3.2, 3],
  [7.0, 4],
  [9.4, 1],
]; // [time, caption id]; the last one returns to the first caption

(function assertFilm() {
  const fail = (m) => {
    throw new Error(m);
  };
  const near = (x, y, tol, what) => {
    if (!(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)))) fail(`${what}: ${x} vs ${y}`);
  };
  const c0 = cam(0),
    c1 = cam(DUR);
  c0.forEach((v, i) => near(v, c1[i], 1e-9, "the camera closes (" + i + ")"));
  const eps = 1e-6;
  for (let i = 0; i < 3; i++)
    near(
      (cam(eps)[i] - cam(0)[i]) / eps,
      (cam(DUR)[i] - cam(DUR - eps)[i]) / eps,
      1e-3,
      "same slope",
    );
  for (const [p, t0, t1] of HOLDS) {
    if (t1 - t0 < 0.25 && !(t0 === 0 || t1 === DUR)) fail(`the hold at ${p} is too short`);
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
  for (const z of Object.values(POSES)) if (z[2] > 1.16) fail("zoom above 1.16");
  for (const [sw] of SWAPS)
    if (Math.abs(sw * 10 - Math.round(sw * 10)) > 1e-9) fail("swap off the 0.1 s grid: " + sw);
  for (let s = 1; s < SWAPS.length; s++)
    if (SWAPS[s][0] - SWAPS[s - 1][0] < 1.0) fail("two swaps are less than 1.0 s apart");
  if (SWAPS[SWAPS.length - 1][1] !== 1) fail("the last swap must return to the first caption");
  if (SWAPS[SWAPS.length - 1][0] > DUR - 0.8) fail("the last swap leaves no time to settle");
  // the captions tell the truth about what is on screen (settled 0.4 s after each swap)
  const sw = Object.fromEntries(SWAPS.map(([t, g]) => [g, t]));
  // caption 2 (saturated, the integral keeps counting): the plain actuator is saturated and its integral rises
  for (let t = sw[2] + 0.4; t < DN[0]; t += 0.05) {
    if (!(uRaw(rd(yP, t), rd(IP, t), t) > 1)) fail("caption 2: plain u not saturated at " + t);
    if (!(rd(IP, t + 0.05) > rd(IP, t)))
      fail("caption 2: the plain integral is not rising at " + t);
  }
  // caption 3 (the setpoint dropped, red must unwind first, blue is already back): red is still saturated and above r, blue is within 0.03 of r
  for (let t = sw[3] + 0.4; t < sw[4]; t += 0.05) {
    if (t < tFall - 0.3) {
      if (!(uRaw(rd(yP, t), rd(IP, t), t) > 1))
        fail("caption 3: red must still be saturated at " + t);
      if (!(rd(yP, t) > rOf(t) + 0.4)) fail("caption 3: red must still be far above r at " + t);
    }
    if (t >= tBackA && !(Math.abs(rd(yA, t) - R0) < 0.05))
      fail("caption 3: blue should be back at " + t);
  }
  if (!(tBackA < sw[3] + 0.4 + 0.3)) fail("blue should be back soon after the drop");
  if (!(tFall > sw[3] + 2)) fail("red must stay stuck for a while under caption 3: " + tFall);
  // caption 4 (anti-windup): the clamped integral stays flat while saturated: asserted above; red is back by the time caption 4 has settled
  if (!(tBackP < sw[4] + 1.0)) fail("red should be back soon after caption 4 appears");
  if (!(sw[4] > tFall)) fail("caption 4 must follow red leaving saturation");
  console.log(
    "film ok: camera closes and is never still (" +
      vmin.toFixed(2) +
      " .. " +
      vmax.toFixed(1) +
      " px per frame, zoom <= 1.15); swaps at " +
      SWAPS.map((x) => x[0].toFixed(1)).join(", ") +
      " s; saturation, unwinding and the clamp each under the caption that names them",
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
const BN = { x: 130, y: 1450, w: 820, h: 96 };

// ------------------------------------------------------------------ header and labels
const header = `
${box({ id: "h-title", cx: 540, cy: 180, w: 1020, h: 90, size: 54, color: C.red, html: tx("\\textbf{\\textit{INTEGRAL WINDUP}}"), style: "text-shadow:0 0 22px rgba(255,0,68,.35)" })}
${box({ id: "h-sub", cx: 540, cy: 236, w: 1000, h: 50, size: 35, color: C.purple, html: tx(it("WHY A SATURATED PI RECOVERS SO SLOWLY")) })}
<div id="h-rule" style="position:absolute;left:480px;top:274px;width:120px;height:3px;border-radius:2px;background:linear-gradient(90deg,${C.red},${C.purple},${C.blue})"></div>
${box({ id: "wm", cx: 540, cy: 780, w: 1000, h: 160, size: 130, color: "rgba(255,0,68,.12)", html: tx(it("@MAE.Academy")), cls: "wm" }).replace('class="t wm"', 'class="t wm" data-layout-ignore')}`;
const lab = (id, cx, cy, w, size, tex, color = C.white, style = "") =>
  box({ id, cx, cy, w, h: 40, size, color, html: tx(tex), style });
const labels = [
  lab("lK", 240, 1138, 290, 24, it("SETPOINT ") + "r", C.white),
  lab("lSg", 540, 1138, 290, 24, it("I, PLAIN (RED)"), C.white),
  lab("lMg", 840, 1138, 290, 24, it("I, CLAMPED (BLUE)"), C.white),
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
    c: [it("SAME FAULT: WHY IS RED SO SLOW?"), C.red, 36],
    f: ["u=K_p\\,e+I,\\ \\ \\dot I=K_i\\,e", 52],
    b: [it("TWO COPIES OF THE SAME PI LOOP"), it("WATCH WHICH ONE RECOVERS FIRST")],
  },
  2: {
    c: [it("SATURATED: THE INTEGRAL KEEPS GROWING"), C.blue, 34],
    f: ["u_s=\\min(u,1),\\ \\ y\\le 1<r", 52],
    b: [it("THE ACTUATOR IS AT ITS LIMIT"), it("BUT RED KEEPS ADDING UP THE ERROR")],
  },
  3: {
    c: [it("THE SETPOINT DROPS: RED UNWINDS FIRST"), C.purple, 36],
    f: ["e<0\\ \\Rightarrow\\ \\dot I=K_i\\,e<0", 52],
    b: [it("THE STORED INTEGRAL MUST BE EMPTIED"), it("BEFORE THE OUTPUT CAN COME DOWN")],
  },
  4: {
    c: [it("ANTI-WINDUP: FREEZE WHEN SATURATED"), C.red, 36],
    f: ["u>1\\ \\wedge\\ e>0\\ \\Rightarrow\\ \\dot I=0", 50],
    b: [it("BLUE FREEZES ITS INTEGRAL AT THE LIMIT"), it("SO IT HAS NOTHING TO UNWIND")],
  },
};
const GS = [1, 2, 3, 4];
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
// the notes of the sound, each tied to something visible: the line reaching c = 4.25 and 4.5 (and the way back), the camera reaching each end of the
// window (the jump), and the taper at half way
const r05 = (x) => Math.round(x * 20) / 20;
const NOTES = [
  [1.0, 0], // the setpoint starts to rise
  [2.8, 1], // and starts to fall
  [r05(tFall), 2], // red leaves saturation
  [r05(tBackP), 3], // red is back
];
{
  const bells = CUES.map((c) => c[0]);
  for (const [te] of NOTES) {
    if (te < 0.25 || te > DUR - 0.25) throw new Error("a note on the seam: " + te);
    if (bells.some((b) => Math.abs(b - te) < 0.25))
      throw new Error("a note too close to a bell: " + te);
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

fs.mkdirSync(new URL("./assets/", import.meta.url), { recursive: true });
fs.writeFileSync(
  new URL("./assets/sched.json", import.meta.url),
  JSON.stringify({ dur: DUR, NOTES, swaps: SWAPS, cues: CUES }),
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
const CFG = {
  DUR,
  FS,
  TAU,
  KP,
  KI,
  R0,
  R1,
  UP,
  DN,
  yP,
  IP,
  yA,
  IA,
  POSES,
  HOLDS,
  MOVES,
  DRIFT,
  SWAPS,
  CUES,
  PA,
  PB,
};
function page(gsapSrc) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${W}, height=${H}">
<title>Integral Windup</title>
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
