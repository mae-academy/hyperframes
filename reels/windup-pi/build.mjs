// INTEGRAL WINDUP, EXPLAINED ON A MOTOR SPEED LOOP (18.0 s, a seamless loop).
//   node build.mjs  ->  index.html (GSAP from cdnjs) + dist/ (GSAP vendored, for offline render)
// The block diagram of a PI speed loop is drawn in full: SETPOINT r -> (+/-) -> ERROR e = r - y -> [P: Kp e] + [I: Ki integral of e] -> CONTROL VARIABLE u ->
// [supply limit sat] -> MOTOR -> PROCESS VARIABLE y (the speed, fed back). Plant: y' = (sat(u) - y) / tau, sat(u) = clip(u, 0, 1), tau = 0.4 s.
// Scenario: a small step of the setpoint (0.5 -> 0.8, the loop copes), then a step to 2 (out of reach: y <= 1): u saturates, the integral keeps growing
// (windup, red), the setpoint returns to 0.5 and the red integral has to empty before the speed can fall. The blue copy freezes the integral while saturated.
// Both start and end at rest (y = 0.5, I = 0.5); the RK4 table (240/s, linear read) is blended to rest after t = 16.2 (tail < 2e-3 there, asserted).
// The motor mark turns by ROT * integral of y, with ROT chosen so the whole film turns an exact whole number of revolutions.
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const katexMod = require("./vendor/katex/katex.min.cjs");
const katex = katexMod.renderToString ? katexMod : katexMod.default;

const C = { red: "#FF0044", blue: "#0088FF", purple: "#B026FF", white: "#FFFFFF" };
const W = 1080,
  H = 1920,
  DUR = 18.0;
const TAU2 = 2 * Math.PI;
const ez = (x) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2; // C1 ease 0..1
const wrap = (t) => ((t % DUR) + DUR) % DUR;

// ------------------------------------------------------------------ the loop: plant, PI, setpoint
const TAU = 0.4,
  KP = 2,
  KI = 8,
  R0 = 0.4;
const EV = [
  [0.4, 0.6, 0.2], // small step up (0.4 -> 0.6): the loop copes, already in the first second
  [2.4, 2.6, -0.2], // and back
  [4.6, 4.8, 0.2], // again, under the P and I caption
  [5.4, 5.6, -0.2], // and back
  [6.8, 7.0, 1.6], // big step (0.4 -> 2): out of reach
  [9.0, 9.2, -1.6], // and back
];
const rOf = (t) => {
  const x = wrap(t);
  return R0 + EV.reduce((a, [s, e, d]) => a + d * ez((x - s) / (e - s)), 0);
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
const BLEND = [16.2, 17.4];
const ss = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};
let tailDev = 0;
const q6 = (v) => Math.round(v * 1e6) / 1e6;
const table = (aw) => {
  const raw = rk4(aw);
  const ys = [],
    Is = [];
  raw.forEach(([y, I], k) => {
    const t = k / FS;
    const w = 1 - ss((t - BLEND[0]) / (BLEND[1] - BLEND[0]));
    if (t >= BLEND[0]) tailDev = Math.max(tailDev, Math.abs(y - R0), Math.abs(I - R0));
    ys.push(q6(R0 + (y - R0) * w));
    Is.push(q6(R0 + (I - R0) * w));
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
// the motor mark: angle = ROT * integral of y, a whole number of turns in the film
const NTURN = 12;
const cum = [0];
for (let k = 1; k < yP.length; k++) cum.push(cum[k - 1] + (yP[k - 1] + yP[k]) / 2 / FS);
const ROT = (TAU2 * NTURN) / cum[cum.length - 1];
const CUM = cum.map(q6);
const ROTq = Math.round(ROT * 1e9) / 1e9;

(function assertMaths() {
  const fail = (m) => {
    throw new Error(m);
  };
  const near = (x, y, tol, what) => {
    if (!(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)))) fail(`${what}: ${x} vs ${y}`);
  };
  for (const a of [yP, IP, yA, IA]) near(a[a.length - 1], a[0], 1e-12, "the table closes");
  if (!(tailDev < 2e-3)) fail("the tail before the blend is not at rest: " + tailDev);
  near(ROTq * CUM[CUM.length - 1], TAU2 * NTURN, 1e-6, "whole turns of the motor mark");
  // RK4 against the closed form: u saturated at 1 and r = 2 between t = 7.6 and 8.6
  const t0 = 7.6,
    t1 = 8.6,
    d = t1 - t0;
  for (let t = t0; t <= t1 + 1e-9; t += 0.05)
    if (!(uRaw(rd(yP, t), rd(IP, t), t) > 1)) fail("u must stay saturated in the check window");
  const y0 = rd(yP, t0);
  near(rd(yP, t1), 1 + (y0 - 1) * Math.exp(-d / TAU), 2e-5, "saturated plant: closed form");
  near(
    rd(IP, t1) - rd(IP, t0),
    KI * ((2 - 1) * d - (y0 - 1) * TAU * (1 - Math.exp(-d / TAU))),
    5e-4,
    "integral of the error: closed form",
  );
  // the clamped copy holds its integral while saturated, the plain one adds it up
  for (let t = 7.2; t <= 9.0; t += 0.05)
    near(rd(IA, t), rd(IA, 7.2), 5e-3, "clamped integral stays flat");
  const Ipk = Math.max(...IP);
  if (!(Ipk > 12)) fail("the plain integral should wind up far: " + Ipk);
  if (!(Math.max(...IA) < 0.9)) fail("the clamped integral stays small: " + Math.max(...IA));
  // the small step (0.5 -> 0.8) is not saturated: both copies behave alike and settle
  for (let t = 0; t < 6.5; t += 0.05) {
    if (uRaw(rd(yP, t), rd(IP, t), t) > 1) fail("the small step must not saturate: " + t);
    near(rd(yP, t), rd(yA, t), 1e-9, "copies agree before saturation");
  }
  near(rd(yP, 4.4), 0.4, 2e-3, "small step settles");
  near(rd(yP, 6.7), 0.4, 8e-3, "second small step settles");
  const first = (f, a, b) => {
    for (let t = a; t < b; t += 0.005) if (f(t)) return Math.round(t * 1000) / 1000;
    fail("event not found");
  };
  const tFall = first((t) => rd(yP, t) < 0.98, 10, 17);
  const tBackP = first((t) => Math.abs(rd(yP, t) - R0) < 0.03, tFall, 17.5);
  const tBackA = first((t) => Math.abs(rd(yA, t) - R0) < 0.03, 9.2, 17.5);
  console.log(
    `maths ok: saturated 7.6..8.6 s follows the closed forms; plain integral peaks at ${Ipk.toFixed(1)}, clamped stays below ${Math.max(...IA).toFixed(2)}; the small step never saturates; blue is back within 0.03 of r at ${tBackA.toFixed(2)} s, red leaves saturation at ${tFall.toFixed(2)} s and is back at ${tBackP.toFixed(2)} s; rest tail ${tailDev.toExponential(1)}; ${NTURN} turns of the motor mark`,
  );
  globalThis.__EV = { tFall, tBackP, tBackA };
})();
const { tFall, tBackP, tBackA } = globalThis.__EV;

// ------------------------------------------------------------------ the camera: five poses, never still
const POSES = {
  ov: [540, 850, 0.82], // [centre x, centre y (canvas px), zoom]: the whole diagram and the three plots
  r1: [380, 480, 1.15], // row 1 of the diagram: setpoint, error, P and I
  r2: [660, 700, 1.15], // row 2: the supply limit and the motor
  p: [540, 1110, 1.1], // the three plots
};
const HOLDS = [
  ["ov", 0, 1.2],
  ["r1", 2.0, 5.2],
  ["r2", 6.0, 7.4],
  ["r1", 8.2, 10.4],
  ["p", 11.2, 13.0],
  ["r1", 13.8, 15.2],
  ["ov", 16.2, 18.0],
];
const ezE = (x) => {
  const g = (u) => (u < 0.5 ? Math.pow(2, 12 * u - 6) / 2 : 1 - Math.pow(2, -12 * u + 6) / 2);
  const u = Math.min(1, Math.max(0, x));
  return (g(u) - g(0)) / (g(1) - g(0));
};
const EASE = { ez, ezE };
const MOVES = [
  ["ov", "r1", 1.2, 2.0, "ez"],
  ["r1", "r2", 5.2, 6.0, "ez"],
  ["r2", "r1", 7.4, 8.2, "ez"],
  ["r1", "p", 10.4, 11.2, "ez"],
  ["p", "r1", 13.0, 13.8, "ez"],
  ["r1", "ov", 15.2, 16.2, "ez"],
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
const DRIFT = { ax: 18, fx: 4, px: 0.6, ay: 12, fy: 5, py: 1.9, az: 0.035, fz: 4, pz: 2.6 };
const cam = (t) => {
  const b = baseCam(t);
  return [
    b[0] + DRIFT.ax * Math.sin((TAU2 * DRIFT.fx * t) / DUR + DRIFT.px),
    b[1] + DRIFT.ay * Math.sin((TAU2 * DRIFT.fy * t) / DUR + DRIFT.py),
    b[2] * (1 + DRIFT.az * Math.sin((TAU2 * DRIFT.fz * t) / DUR + DRIFT.pz)),
  ];
};

// ------------------------------------------------------------------ the stages: caption ids by time, and what is highlighted under each
const SWAPS = [
  [1.2, 2],
  [4.0, 3],
  [6.0, 4],
  [7.8, 5],
  [9.4, 6],
  [11.0, 7],
  [16.4, 1],
]; // [time, caption id]; the last one returns to the first caption
const HL = {
  err: [1.4, 3.8], // setpoint box, junction, error wire
  pi: [4.2, 5.4], // the P lane and the I tank
  sat: [6.2, 7.2], // the supply limit
  tank: [8.2, 10.8], // the red tank
  frz: [13.9, 15.2], // the freeze switch and the blue tank
};
const BLUEON = [11.2, 16.2]; // the blue traces are on screen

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
  const sw = Object.fromEntries(SWAPS.map(([t, g]) => [g, t]));
  const settle = 0.4;
  // each highlight sits inside the caption that names it
  const inside = (h, g, g2, what) => {
    if (!(h[0] >= sw[g] + 0.2 - 1e-9 && h[1] <= (g2 === 1 ? SWAPS[SWAPS.length - 1][0] : sw[g2])))
      fail("the highlight of " + what + " is outside its caption");
  };
  inside(HL.err, 2, 3, "the error");
  inside(HL.pi, 3, 4, "P and I");
  inside(HL.sat, 4, 5, "the limit");
  inside(HL.tank, 5, 7, "the tank");
  inside(HL.frz, 7, 1, "the freeze");
  // caption 2 (error = r - y): the setpoint steps and the error is visible inside it
  let emax = 0;
  for (let t = sw[2] + settle; t < sw[3]; t += 0.05)
    emax = Math.max(emax, Math.abs(rOf(t) - rd(yP, t)));
  if (!(emax > 0.1)) fail("caption 2: no visible error: " + emax);
  // caption 3 (P and I): both terms are non-zero inside it
  let pmax = 0;
  for (let t = sw[3] + settle; t < sw[4]; t += 0.05)
    pmax = Math.max(pmax, Math.abs(KP * (rOf(t) - rd(yP, t))));
  if (!(pmax > 0.2)) fail("caption 3: the P term is not visible");
  // caption 4 (the limit): the big step arrives inside it and u saturates
  if (!(EV[4][1] > sw[4] + settle && EV[4][1] < sw[5]))
    fail("caption 4: the big step must come inside it");
  // caption 5 (windup): u stuck and I growing while it is on screen
  for (let t = sw[5] + settle; t < EV[5][0]; t += 0.05) {
    if (!(uRaw(rd(yP, t), rd(IP, t), t) > 1)) fail("caption 5: u not saturated at " + t);
    if (!(rd(IP, t + 0.05) > rd(IP, t))) fail("caption 5: I is not growing at " + t);
  }
  // caption 6 (the setpoint dropped, red must empty first)
  for (let t = sw[6] + settle; t < sw[7]; t += 0.05) {
    if (!(uRaw(rd(yP, t), rd(IP, t), t) > 1)) fail("caption 6: red u not saturated at " + t);
    if (!(rd(yP, t) > rOf(t) + 0.4)) fail("caption 6: red still far above r at " + t);
    if (!(rd(IP, t + 0.05) < rd(IP, t))) fail("caption 6: red I is not emptying at " + t);
  }
  if (!(sw[7] < tFall)) fail("caption 7 must start before red leaves saturation");
  // caption 7 (the freeze): the blue integral stays small and blue is back on target while red is still stuck
  for (let t = sw[7] + settle; t < tFall - 0.3; t += 0.05) {
    if (!(rd(IA, t) < 0.9)) fail("caption 7: blue I grew at " + t);
    if (!(Math.abs(rd(yA, t) - R0) < 0.03)) fail("caption 7: blue not on target at " + t);
  }
  if (!(tBackA < sw[6] + 1.0)) fail("blue should be back soon after the drop");
  if (!(tBackP < SWAPS[SWAPS.length - 1][0])) fail("red should be back before the last swap");
  if (!(BLUEON[0] >= sw[7] + 0.2 - 1e-9 && BLUEON[1] <= SWAPS[SWAPS.length - 1][0]))
    fail("blue traces outside caption 7");
  console.log(
    "film ok: camera closes and is never still (" +
      vmin.toFixed(2) +
      " .. " +
      vmax.toFixed(1) +
      " px per frame, zoom <= 1.15); swaps at " +
      SWAPS.map((x) => x[0].toFixed(1)).join(", ") +
      " s; error, P and I, limit, windup, emptying and freeze each under the caption that names them",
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
${box({ id: "h-sub", cx: 540, cy: 236, w: 1000, h: 50, size: 35, color: C.purple, html: tx(it("A PI CONTROLLER THAT CANNOT KEEP UP")) })}
<div id="h-rule" style="position:absolute;left:480px;top:274px;width:120px;height:3px;border-radius:2px;background:linear-gradient(90deg,${C.red},${C.purple},${C.blue})"></div>
${box({ id: "wm", cx: 540, cy: 780, w: 1000, h: 160, size: 130, color: "rgba(255,0,68,.12)", html: tx(it("@MAE.Academy")), cls: "wm" }).replace('class="t wm"', 'class="t wm" data-layout-ignore')}`;
const lab = (id, cx, cy, w, size, tex, color = C.white, style = "") =>
  box({ id, cx, cy, w, h: 40, size, color, html: tx(tex), style });
const labels = [
  lab("lK", 240, 1138, 290, 24, it("SETPOINT ") + "r", C.white),
  lab("lSg", 540, 1138, 290, 24, it("SPEED ") + "y", C.red),
  lab("lMg", 840, 1138, 290, 24, it("STORED ") + "I", C.red),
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
    c: [it("A PI LOOP HOLDS A MOTOR AT ITS TARGET SPEED"), C.red, 33],
    f: ["u=K_p\\,e+K_i\\!\\int e\\,dt", 52],
    b: [it("PI = PROPORTIONAL + INTEGRAL"), it("IT ACTS ON THE ERROR SIGNAL")],
  },
  2: {
    c: [it("ERROR ") + "e" + it(" = SETPOINT ") + "r" + it(" MINUS SPEED ") + "y", C.blue, 34],
    f: ["e=r-y", 56],
    b: [it("THE SETPOINT STEPS, THE MOTOR FOLLOWS"), it("THE ERROR IS THE GAP BETWEEN THEM")],
  },
  3: {
    c: [it("P PUSHES BY ") + "e" + it(", I ADDS ") + "e" + it(" UP OVER TIME"), C.purple, 34],
    f: ["u=K_p\\,e+I,\\ \\ \\dot I=K_i\\,e", 52],
    b: [it("P ACTS NOW, I REMEMBERS THE PAST"), it("THEIR SUM IS THE CONTROL VARIABLE ") + "u"],
  },
  4: {
    c: [it("THE VOLTAGE HAS A LIMIT: 2 IS OUT OF REACH"), C.red, 33],
    f: ["u_s=\\min(u,1),\\ \\ y\\le 1<r", 52],
    b: [it("THE MOTOR CANNOT GO ABOVE 1"), it("BUT THE SETPOINT ASKS FOR 2")],
  },
  5: {
    c: [it("WINDUP: ") + "I" + it(" KEEPS FILLING WHILE ") + "u" + it(" IS STUCK"), C.blue, 33],
    f: ["u>1,\\ e>0\\ \\Rightarrow\\ \\dot I=K_i\\,e>0", 48],
    b: [
      it("THE ERROR STAYS BIG, ") + "I" + it(" KEEPS GROWING"),
      it("THE TANK FILLS UP FOR NOTHING"),
    ],
  },
  6: {
    c: [it("THE TARGET DROPS: ") + "I" + it(" MUST EMPTY FIRST"), C.purple, 34],
    f: ["e<0\\ \\Rightarrow\\ \\dot I=K_i\\,e<0", 50],
    b: [
      it("STORED ") + "I" + it(" STILL DEMANDS FULL VOLTAGE"),
      it("THE SPEED STAYS HIGH UNTIL IT EMPTIES"),
    ],
  },
  7: {
    c: [it("THE FIX: FREEZE ") + "I" + it(" WHILE SATURATED (BLUE)"), C.red, 33],
    f: ["u>1\\ \\wedge\\ e>0\\ \\Rightarrow\\ \\dot I=0", 48],
    b: [it("BLUE STOPS ADDING UP AT THE LIMIT"), it("NOTHING TO EMPTY: BACK AT ONCE")],
  },
};
const GS = [1, 2, 3, 4, 5, 6, 7];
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
  [0.4, 0], // the small step: the loop copes
  [2.4, 1],
  [4.6, 0],
  [5.4, 1],
  [6.8, 0], // the big step
  [9.0, 1], // the drop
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
  EV,
  HL,
  BLUEON,
  ROT: ROTq,
  yP,
  IP,
  yA,
  IA,
  CUM,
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
