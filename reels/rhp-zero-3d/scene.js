// RHP-zero reel: window.__still(k) draws the three approved stills, window.__seek(v) the 14 s animation (pure function of v).
// Data comes from physics.mjs via window.__DATA.
import * as THREE from "./three.module.min.js";
import { UNITS_PER_METRE, buildAircraft } from "./aircraft.js";
import { buildEnvironment, seed } from "./environment.js";

const W = 1080,
  H = 1920;
const { samples, zp, zm, delta, dip, tDip, P } = window.__DATA;
const C = {
  red: "#FF6B7A", // tail, L_delta
  blue: "#5CE1FF", // wing, L_alpha
  ribbon: "#FF5C77",
  gold: "#FFD166",
  white: "#FFFFFF",
  dim: "#E2E8F0",
};
// 100 Hz table, interpolated: nearest-sample lookup made slow motion jump every few frames. t<0 = level flight
const at = (t) => {
  const x = Math.max(0, Math.min(samples.length - 1.001, t * 100)),
    k = Math.floor(x),
    f = x - k,
    mix = (key) => samples[k][key] + (samples[k + 1][key] - samples[k][key]) * f;
  return { alpha: mix("alpha"), gamma: mix("gamma"), h: mix("h") };
};
const EXAGGERATION = 50; // altitude change relative to the aircraft's own scale (printed on screen)
const VS = EXAGGERATION * UNITS_PER_METRE; // scene units per metre of altitude change
const HS = 8.5; // scene units per second along the path (horizontal scale only frames the shot)
const theta = (t) => at(t).alpha + at(t).gamma; // pitch
const pos = (t) => new THREE.Vector3((t - 1) * HS, at(t).h * VS, 0);

const tCross = samples.findIndex((s) => P.Za * s.alpha + P.Zd * delta > 0) / 100;
let gl, scene, plane, extras, cam;
const ov = document.getElementById("ov"),
  ctx = ov.getContext("2d"),
  dpr = window.devicePixelRatio;

function setup() {
  gl = new THREE.WebGLRenderer({
    canvas: document.getElementById("gl"),
    antialias: true,
    preserveDrawingBuffer: true,
  });
  gl.setPixelRatio(dpr);
  gl.setSize(W, H, false);
  ov.width = W * dpr;
  ov.height = H * dpr;
  scene = new THREE.Scene();
  buildEnvironment(gl, scene);
  plane = buildAircraft();
  extras = new THREE.Group();
  scene.add(plane, extras);
  cam = new THREE.PerspectiveCamera(28, W / H, 0.1, 4000);
}

// orbit camera: azimuth 0 = pure side view, positive = toward the nose; the target lands on screen pixel (px, py)
function shoot(target, azimuth, elevation, distance, px, py) {
  const a = THREE.MathUtils.degToRad(azimuth),
    e = THREE.MathUtils.degToRad(elevation);
  cam.position
    .set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
    .multiplyScalar(distance)
    .add(target);
  cam.lookAt(target);
  cam.setViewOffset(W, H, W / 2 - px, H / 2 - py, W, H);
  cam.updateMatrixWorld();
}
const project = (v) => {
  const p = v.clone().project(cam);
  return [((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H];
};

// ---------- 3D annotations
const glowMat = (color, opacity) =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
function dashLine(x0, x1, r = 0.04) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.8,
    toneMapped: false,
  });
  for (let x = x0; x < x1; x += 1.15) {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.62, 8), mat);
    d.rotation.z = Math.PI / 2;
    d.position.set(x, 0, 0);
    extras.add(d);
  }
}
function arrow(from, dir, len, r, color) {
  if (len < 0.15) return;
  const head = Math.min(r * 6, len * 0.6);
  for (const [k, mat] of [
    [1, new THREE.MeshBasicMaterial({ color, toneMapped: false })],
    [1.9, glowMat(color, 0.14)],
  ]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * k, r * k, len - head, 24), mat);
    shaft.position.copy(from).y += (dir * (len - head)) / 2;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(r * 3 * (k > 1 ? 1.25 : 1), head, 32), mat);
    if (dir < 0) tip.rotation.x = Math.PI;
    tip.position.copy(from).y += dir * (len - head / 2);
    extras.add(shaft, tip);
  }
}

// ---------- 2D overlay. Safe area: x 70..920, y 240..1480
const CX = 495;
const font = (size, st) =>
  `${st === "i" ? "italic " : ""}${st === "b" ? "bold " : ""}${size}px ${st === "i" ? "KaTeX_Math" : "KaTeX_Main"}`;
const runFont = (size, st) => font(st === "sub" ? size * 0.68 : size, st === "sub" ? "i" : st);
function text(run, x, y, size, color, align = "center") {
  const parts = typeof run === "string" ? [[run, ""]] : run;
  const w = parts.map(([s, st]) => ((ctx.font = runFont(size, st)), ctx.measureText(s).width));
  const total = w.reduce((a, b) => a + b, 0);
  let px = x - (align === "center" ? total / 2 : align === "right" ? total : 0);
  const left = px;
  ctx.save();
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.shadowColor = "rgba(0,0,0,0.85)";
  ctx.shadowBlur = 14 * dpr;
  ctx.shadowOffsetY = 2 * dpr;
  parts.forEach(([s, st, c], i) => {
    ctx.font = runFont(size, st);
    ctx.fillStyle = c || color;
    ctx.fillText(s, px, y + (st === "sub" ? size * 0.22 : 0));
    px += w[i];
  });
  ctx.restore();
  return left;
}
function panel(
  x,
  y,
  w,
  h,
  fill = "rgba(9,9,20,0.84)",
  stroke = "rgba(150,160,220,0.3)",
  r = 28,
  lw = 2,
) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}
function scrim(y0, y1, a0, a1) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, `rgba(6,6,14,${a0})`);
  g.addColorStop(1, `rgba(6,6,14,${a1})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, W, y1 - y0);
}
// soft dark ellipse behind a title that sits on the sunset
function halo(x, y, rx, ry, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx / ry, 1);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
  g.addColorStop(0, `rgba(10,6,22,${a})`);
  g.addColorStop(0.6, `rgba(10,6,22,${a * 0.8})`);
  g.addColorStop(1, "rgba(10,6,22,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-ry, -ry, 2 * ry, 2 * ry);
  ctx.restore();
}

// flight path of the centre of mass from the command instant to sim time t, projected to the screen.
// It fades out before the left edge, so it is never cut off by the frame.
function ribbon(t, a) {
  if (t < 0.02 || a <= 0) return;
  const back = samples.findIndex((s, i) => i > 50 && s.h >= 0) / 100;
  const pts = Array.from({ length: 121 }, (_, i) => {
    const s = (t * i) / 120;
    return [...project(pos(s)), s];
  });
  ctx.save();
  ctx.lineCap = "round";
  for (const [width, o] of [
    [30, 0.1],
    [18, 0.22],
    [9, 1],
  ]) {
    ctx.lineWidth = width;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1],
        [x1, y1, s] = pts[i];
      ctx.globalAlpha = a * o * smooth((x1 - 60) / 160);
      ctx.strokeStyle = s > back ? C.blue : C.ribbon;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// red dimension arrow with the centre-of-mass symbol at its foot
function dimension(x, y0, y1) {
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = C.red;
  ctx.shadowColor = "rgba(0,0,0,0.9)";
  ctx.shadowBlur = 10 * dpr;
  ctx.lineWidth = 7;
  if (y1 - y0 > 30) {
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y1 - 26);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y1 - 18);
    ctx.lineTo(x - 17, y1 - 48);
    ctx.lineTo(x + 17, y1 - 48);
    ctx.fill();
  }
  const R = 18;
  for (let q = 0; q < 4; q++) {
    ctx.fillStyle = q % 2 ? "#101020" : "#FFFFFF";
    ctx.beginPath();
    ctx.moveTo(x, y1);
    ctx.arc(x, y1, R, (q * Math.PI) / 2, ((q + 1) * Math.PI) / 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y1, R, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

// h(t) traced up to sHi, and the s-plane (zeros pop in with `z` from 0 to 1, the RHP zero then pulses)
function plots(sHi, z, v) {
  panel(70, 965, 505, 425);
  const X = (s) => 112 + (425 * s) / 1.8,
    hMax = at(1.8).h,
    Y = (h) => 1262 - (h / hMax) * 205;
  ctx.strokeStyle = C.dim;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(X(0), Y(0));
  ctx.lineTo(X(1.8), Y(0));
  ctx.stroke();
  ctx.setLineDash([]);
  const curve = (a, b, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let s = a; s <= b + 1e-9; s += 0.01) ctx.lineTo(X(s), Y(at(s).h));
    ctx.stroke();
  };
  const back = samples.findIndex((s, i) => i > 50 && s.h >= 0) / 100;
  if (sHi > 0) curve(0, Math.min(back, sHi), C.ribbon);
  if (sHi > back) curve(back, sHi, C.blue);
  text(
    [
      ["h", "i"],
      ["(", ""],
      ["t", "i"],
      [")", ""],
    ],
    112,
    1022,
    54,
    C.white,
    "left",
  );
  if (sHi >= tDip) text(`−${(-dip).toFixed(2)} m`, X(tDip), 1350, 46, "#FF7A8A");

  panel(595, 965, 325, 425);
  const SX = (s) => 757 + s * 38,
    Y0 = 1215;
  ctx.fillStyle = "rgba(255,92,119,0.22)";
  ctx.fillRect(SX(0), 1075, 145, 280);
  ctx.lineWidth = 3;
  ctx.strokeStyle = C.dim;
  ctx.beginPath();
  ctx.moveTo(615, Y0);
  ctx.lineTo(902, Y0);
  ctx.moveTo(SX(0), 1075);
  ctx.lineTo(SX(0), 1355);
  ctx.stroke();
  text(
    [
      ["s", "i"],
      ["-plane", ""],
    ],
    625,
    1022,
    46,
    C.white,
    "left",
  );
  if (z <= 0) return;
  const pulse = z < 1 ? 0 : 0.5 - 0.5 * Math.cos((v - 9.9) * 2 * Math.PI * 1.1);
  for (const [root, color, k] of [
    [zp, C.ribbon, pulse],
    [zm, C.blue, 0],
  ]) {
    ctx.save();
    ctx.strokeStyle = ctx.shadowColor = color;
    ctx.lineWidth = 2.5;
    ctx.shadowBlur = (6 + 16 * k) * dpr;
    ctx.beginPath();
    ctx.arc(SX(root), Y0, 17 * (1 + 0.8 * (1 - z) + 0.2 * k), 0, 2 * Math.PI);
    ctx.stroke();
    ctx.stroke();
    ctx.restore();
  }
  text(`+${zp.toFixed(2)}`, SX(zp), 1285, 46, "#FF7A8A");
}

// ---------- the 14 s timeline
const smooth = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};
const lerp = (a, b, u) => a + (b - a) * u;
// visibility window [from, to) with 0.2 s fades
const vis = (v, from, to) => smooth((v - from) / 0.2) * smooth((to - v) / 0.2);
function keyed(v, keys) {
  let i = 0;
  while (i < keys.length - 2 && v >= keys[i + 1][0]) i++;
  const [v0, a] = keys[i],
    [v1, b] = keys[i + 1];
  return [a, b, Math.min(1, Math.max(0, (v - v0) / (v1 - v0)))];
}
// video time -> simulation time
const SIM = [
  [0, 0],
  [0.05, 0], // command
  [1.35, tDip], // bottom of the dip
  [2.6, 1.2],
  [3.4, 0], // rewind to the command instant
  [4.0, 0],
  [5.2, 0.22],
  [6.9, tCross], // wing term overtakes the tail term
  [8.6, tDip],
  [10.3, 1.45],
  [14, 1.68],
];
const PRE = tDip / 1.3; // sim seconds per video second in the hook, also flown level before the command
const rawSim = (v) => {
  if (v < 0.05) return (v - 0.05) * PRE;
  const [a, b, u] = keyed(v, SIM);
  return lerp(a, b, u);
};
// triangular window: rounds every keyframe corner, leaves straight runs exactly as keyed
const WINDOW = Array.from({ length: 13 }, (_, i) => [(i - 6) * 0.025, (7 - Math.abs(i - 6)) / 49]);
const simTime = (v) => WINDOW.reduce((sum, [dv, w]) => sum + w * rawSim(v + dv), 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const onPlane = (x, y, z) => plane.position.clone().add(V(x, y, z));
// hook: vertically fixed on the world, not on the aircraft, so the line stays put and the aircraft sinks
const CAM = {
  hook: () => ({
    target: V(plane.position.x, -1.1, 0),
    az: 40,
    el: THREE.MathUtils.radToDeg(Math.asin(1.1 / 48)), // camera level with the start altitude
    d: 48,
    px: 583,
    py: 930,
  }),
  tail: () => ({ target: onPlane(-4.9, 0.3, 0), az: -42, el: 18, d: 28, px: 410, py: 790 }),
  tail2: () => ({ target: onPlane(-4.9, 0.3, 0), az: -28, el: 13, d: 25, px: 420, py: 800 }),
  proof: () => ({ target: onPlane(-0.5, 0.6, 0), az: 18, el: 7, d: 56, px: 510, py: 880 }),
  proof2: () => ({ target: onPlane(-0.5, 0.6, 0), az: 8, el: 4, d: 49, px: 505, py: 870 }),
  payoffA: () => ({ target: V(-1.5, 0.4, 0), az: 17, el: 4, d: 100, px: 420, py: 695 }),
  payoffB: () => ({ target: V(-1.5, 0.4, 0), az: 4, el: 4, d: 94, px: 420, py: 695 }),
};
const SHOTS = [
  [0, "hook"],
  [2.6, "hook"],
  [3.4, "tail"],
  [5.2, "tail2"],
  [5.8, "proof"],
  [8.6, "proof2"],
  [9.2, "payoffA"],
  [14, "payoffB"],
];
// each preset's weight over the same window, so the camera never stops dead or kinks at a key
function camera(v) {
  const weight = {};
  for (const [dv, w] of WINDOW) {
    const [ka, kb, u] = keyed(v + dv, SHOTS),
      // the long drifts inside one beat run at constant speed so no stretch of the video stands still
      s = ka.replace(/2|A|B/, "") === kb.replace(/2|A|B/, "") ? u : smooth(u);
    weight[ka] = (weight[ka] || 0) + w * (1 - s);
    weight[kb] = (weight[kb] || 0) + w * s;
  }
  const target = V(0, 0, 0),
    out = { az: 0, el: 0, d: 0, px: 0, py: 0 };
  for (const [name, w] of Object.entries(weight)) {
    const c = CAM[name]();
    target.addScaledVector(c.target, w);
    for (const k in out) out[k] += w * c[k];
  }
  shoot(target, out.az, out.el, out.d, out.px, out.py);
  return { az: out.az, d: out.d };
}
const alpha = (a, draw) => {
  if (a <= 0.001) return;
  ctx.save();
  ctx.globalAlpha = a;
  draw();
  ctx.restore();
};
const title = (a, b, size = 74) => {
  text([[a, "b"]], CX, 345, size, C.white);
  if (b) text([[b, "b"]], CX, 440, size, C.white);
};
const dotOver = (x, y, color) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, 2 * Math.PI);
  ctx.fill();
};
const heightNote = (y) => text(`flight-path height ×${EXAGGERATION}`, CX, y, 40, C.dim);

function hookOverlay(v, h, chip) {
  const [cx, cy] = project(plane.position);
  const [, ry] = project(V(plane.position.x, 0, 0));
  text("start altitude", cx + 112, ry - 126, 40, C.white, "right"); // clear of the chip and of "you pull"
  heightNote(1290);
  dimension(cx, ry, cy);
  alpha(chip * smooth(-h / 0.012), () => {
    const label = "\u2212" + Math.max(0, -h).toFixed(2) + " m";
    ctx.font = font(58, "");
    const wide = ctx.measureText(label).width;
    panel(cx - 44 - wide, ry - 94, wide + 36, 80, "rgba(150,20,40,0.85)", C.red, 40, 1);
    text(label, cx - 26, ry - 53, 58, C.white, "right");
  });
}

function tailOverlay(v) {
  title("To point up,", "the tail pushes down.");
  alpha(vis(v, 3.4, 5.2), () => {
    const [ex, ey] = project(plane.localToWorld(V(-5.55, 0.42, 1.7)));
    const ly = Math.min(ey + 190, 1095);
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(180, ly - 30);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    halo(235, ly, 240, 60, 0.6);
    text("elevator up 10°", 75, ly, 48, "#FF8593", "left");
  });
  alpha(smooth((v - 4.1) / 0.3), () => {
    const y = 1160 + 30 * (1 - smooth((v - 4.1) / 0.4));
    panel(70, y, 850, 230);
    text("first instant: total lift drops", CX, y + 56, 46, C.dim);
    const left = text(
      [
        ["γ", "i"],
        [" = ", ""],
        ["L", "i"],
        ["δ", "sub"],
        ["δ", "i"],
        [" < 0", ""],
      ],
      CX,
      y + 157,
      76,
      C.red,
    );
    dotOver(left + 24, y + 118, C.red);
  });
}

function proofOverlay(t) {
  title("Nose rises.", "Then the wing wins.");
  const wing = P.Za * at(t).alpha,
    tail = P.Zd * delta, // < 0
    up = t >= tCross - 1e-6;
  panel(70, 1158, 850, 232);
  const left = text(
    [
      ["γ", "i"],
      [" = ", ""],
      ["L", "i", C.blue],
      ["α", "sub", C.blue],
      ["α", "i", C.blue],
      [" + ", ""],
      ["L", "i", C.red],
      ["δ", "sub", C.red],
      ["δ", "i", C.red],
    ],
    CX,
    1211,
    62,
    C.white,
  );
  dotOver(left + 20, 1179, C.white);
  const K = 260 / (P.Za * at(tDip).alpha); // px per rad/s, same scale for both bars
  ctx.fillStyle = C.red;
  ctx.fillRect(CX + tail * K, 1268, -tail * K, 34);
  ctx.fillStyle = C.blue;
  ctx.fillRect(CX, 1268, wing * K, 34);
  ctx.fillStyle = C.white;
  ctx.fillRect(CX - 2, 1258, 4, 54);
  text("tail", CX + tail * K - 18, 1285, 44, C.red, "right");
  text("wing", 800, 1285, 44, C.blue, "left");
  text(up ? "path now curves up" : "path still curves down", CX, 1353, 48, up ? C.blue : C.red);
  heightNote(1115);
}

function payoffOverlay(v) {
  title("That dip is a", "right-half-plane zero.");
  heightNote(858);
  alpha(smooth((v - 10.3) / 0.2), () => {
    halo(CX, 920, 440, 55, 0.6);
    text([["Can a controller remove it?", "b"]], CX, 920, 60, C.gold);
  });
  plots(1.8 * smooth((v - 9.2) / 1.1), smooth((v - 9.6) / 0.3), v);
}

// one frame at video time v. v<0 is the run-up to the command (the tail of the loop)
function draw(v) {
  extras.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  extras.clear();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const t = simTime(v);
  plane.position.copy(pos(t));
  // nose-up emphasis while the tail force builds (same sense as the model, larger than life)
  const rock = THREE.MathUtils.degToRad(1.5) * smooth((v - 3.9) / 0.8) * smooth((6.9 - v) / 1.3);
  plane.rotation.z = theta(t) + rock;
  // elevator: 10 deg step at the command, neutral while rewinding, then deflected again in slow motion
  const defl =
    v < 2.6
      ? smooth((v - 0.05) / 0.15)
      : v < 3.4
        ? 1 - smooth((v - 2.6) / 0.4)
        : smooth((v - 3.4) / 0.6);
  plane.userData.setElevator(delta * defl, v > 3.4 && v < 8.6);
  plane.updateMatrixWorld();
  const h = at(t).h;

  dashLine(-70, 60, lerp(0.04, 0.065, smooth((v - 8.8) / 0.5)));

  // forces, drawn to one scale: tail = |L_delta*delta|, wing = L_alpha*alpha
  const gone = smooth((8.9 - v) / 0.3),
    press = 1 + 0.07 * Math.sin((v - 3.8) * 2 * Math.PI * 2);
  const tailLen = lerp(1.5, 1.2, smooth((v - 5.2) / 0.8)) * smooth((v - 3.8) / 0.9) * press * gone;
  if (tailLen > 0) arrow(plane.localToWorld(V(-5.35, -0.05, 1.3)), -1, tailLen, 0.085, 0xff6b7a);
  if (v > 5.4 && gone > 0) {
    const ratio = (P.Za * at(t).alpha) / -(P.Zd * delta);
    arrow(
      plane.localToWorld(V(0.1, 0.55, 0)),
      1,
      1.2 * ratio * smooth((v - 5.4) / 0.3) * gone,
      0.085,
      0x4fd1ff,
    );
  }
  const pull = v < 7 ? smooth((v - 0.05) / 0.25) * smooth((2.7 - v) / 0.2) : 0;
  const nose = plane.localToWorld(V(4.6, 0.75, 0));
  arrow(nose, 1, 2.4 * pull, 0.11, 0x5ce1ff);
  const view = camera(v);
  gl.render(scene, cam);

  // (at the loop dissolve the old words leave before the new ones arrive)
  const hookA = (1 - smooth((v - 2.5) / 0.2)) * (v < -0.05 ? smooth((v + 0.65) / 0.3) : 1),
    payA = smooth((v - 8.6) / 0.2) * smooth((13.35 - v) / 0.25);
  scrim(1100, H, 0, 0.8);
  alpha(payA, () => scrim(860, 1100, 0, 0.6));
  ribbon(t, v < 5.4 ? smooth((3.4 - v) / 0.4) : smooth((v - 5.4) / 0.5)); // hidden in the tail close-up
  alpha(hookA, () => {
    text([["Pull up. It drops first.", "b"]], CX, 370, 74, C.white);
    hookOverlay(v, h, 1);
  });
  alpha(pull, () => {
    const [ux, uy] = project(nose.clone().add(V(0, 2.4 * pull, 0)));
    halo(Math.min(ux, 820), uy - 46, 150, 50, 0.55);
    text("you pull", Math.min(ux + 90, 915), uy - 46, 54, C.blue, "right");
  });
  alpha(vis(v, 2.6, 3.45), () => {
    halo(CX, 345, 520, 120, 0.55);
    title("Why? Watch the tail.");
    panel(CX - 190, 1255, 380, 72, "rgba(12,10,30,0.8)", "rgba(226,232,240,0.4)", 36);
    text("rewind to t = 0", CX, 1291, 44, C.dim);
  });
  alpha(vis(v, 3.4, 5.4), () => tailOverlay(v));
  alpha(vis(v, 5.4, 8.6), () => proofOverlay(t));
  alpha(payA, () => payoffOverlay(v));
  alpha(0.65, () => text("@MAE.Academy", CX, 1445, 34, C.dim));
  return { h, ...view }; // the sound pass follows altitude and camera (out/track.json)
}

// 13.1-13.7: cross-dissolve from the payoff (still flying) to the run-up of the next loop. Frame 420 is frame 0.
const hold = document.createElement("canvas").getContext("2d");
window.__seek = (v) => {
  const frame = Math.round(v * 30) % 420;
  seed.value = [(frame * 37) % 101, (frame * 59) % 103, dpr]; // grain moves, and repeats with the loop
  if (v < 13.1) return draw(v);
  if (v >= 13.7) return draw(v - 14);
  const out = draw(v);
  hold.canvas.width = W * dpr;
  hold.canvas.height = H * dpr;
  hold.drawImage(gl.domElement, 0, 0, W * dpr, H * dpr);
  hold.drawImage(ov, 0, 0);
  const next = draw(v - 14),
    u = smooth((v - 13.1) / 0.6);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1 - u;
  ctx.drawImage(hold.canvas, 0, 0);
  ctx.restore();
  return u < 0.5 ? out : next;
};

// hook, mechanism, payoff: the three review stills are frames of the animation
window.__still = (k) => window.__seek([1.3, 7.2, 11.5][k]);

// the fonts must be ready before the livery is painted
Promise.all(
  ["40px KaTeX_Main", "bold 40px KaTeX_Main", "italic 40px KaTeX_Math"].map((f) =>
    document.fonts.load(f),
  ),
).then(() => {
  setup();
  window.__ready = true;
});
