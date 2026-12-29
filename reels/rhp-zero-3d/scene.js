// RHP-zero reel: window.__still(k) draws the three approved stills, window.__seek(v) the 14 s animation (pure function of v).
// Data comes from physics.mjs via window.__DATA.
import * as THREE from "./three.module.min.js";
import { UNITS_PER_METRE, buildAircraft } from "./aircraft.js";
import { buildEnvironment } from "./environment.js";

const W = 1080,
  H = 1920;
const { samples, zp, zm, delta, dip, tDip, P } = window.__DATA;
const C = { red: "#FF0044", blue: "#0088FF", purple: "#B026FF", white: "#FFFFFF", dim: "#B4BAD0" };
const at = (t) => samples[Math.max(0, Math.min(samples.length - 1, Math.round(t * 100)))]; // 100 Hz table, t<0 = level flight
const EXAGGERATION = 40; // altitude change relative to the aircraft's own scale (printed on screen)
const VS = EXAGGERATION * UNITS_PER_METRE; // scene units per metre of altitude change
const HS = 13; // scene units per second along the path
const pos = (t) => new THREE.Vector3((t - 1) * HS, at(t).h * VS, 0);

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
function glowPath(t0, t1, color, r) {
  const curve = new THREE.CatmullRomCurve3(
    Array.from({ length: 90 }, (_, i) => pos(t0 + ((t1 - t0) * i) / 89)),
  );
  // crisp core + two soft halos; the halos use few segments so a short, thick tube does not fold into rings
  extras.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(curve, 300, r, 16),
      new THREE.MeshBasicMaterial({ color, toneMapped: false }),
    ),
  );
  for (const [k, o] of [
    [1.7, 0.16],
    [2.8, 0.06],
  ])
    extras.add(
      new THREE.Mesh(new THREE.TubeGeometry(curve, 24, r * k, 24, false), glowMat(color, o)),
    );
}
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
function downArrow(from, len, r) {
  const head = r * 6;
  for (const [k, mat] of [
    [1, new THREE.MeshBasicMaterial({ color: 0xff0044, toneMapped: false })],
    [1.9, glowMat(0xff0044, 0.14)],
  ]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * k, r * k, len - head, 24), mat);
    shaft.position.copy(from).y -= (len - head) / 2;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(r * 3 * (k > 1 ? 1.25 : 1), head, 32), mat);
    tip.rotation.x = Math.PI;
    tip.position.copy(from).y -= len - head / 2;
    extras.add(shaft, tip);
  }
}

// ---------- 2D overlay: text stays inside x 40..918, y 269..1498
const font = (size, st) =>
  `${st === "i" ? "italic " : ""}${st === "b" ? "bold " : ""}${size}px ${st === "i" ? "KaTeX_Math" : "KaTeX_Main"}`;
function text(run, x, y, size, color, align = "center") {
  const parts = typeof run === "string" ? [[run, ""]] : run;
  const w = parts.map(
    ([s, st]) => (
      (ctx.font = font(st === "sub" ? size * 0.68 : size, st === "sub" ? "i" : st)),
      ctx.measureText(s).width
    ),
  );
  const total = w.reduce((a, b) => a + b, 0);
  let px = x - (align === "center" ? total / 2 : align === "right" ? total : 0);
  const left = px;
  ctx.save();
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = color;
  ctx.shadowColor = "rgba(0,0,0,0.85)";
  ctx.shadowBlur = 18 * dpr;
  parts.forEach(([s, st, c], i) => {
    ctx.font = font(st === "sub" ? size * 0.68 : size, st === "sub" ? "i" : st);
    ctx.fillStyle = c || color;
    ctx.fillText(s, px, y + (st === "sub" ? size * 0.22 : 0));
    px += w[i];
  });
  ctx.restore();
  return left;
}
function panel(x, y, w, h) {
  ctx.fillStyle = "rgba(9,9,20,0.82)";
  ctx.strokeStyle = "rgba(150,160,220,0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 28);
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

// red dimension arrow with the centre-of-mass symbol at its foot
function dimension(x, y0, y1) {
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = C.red;
  ctx.shadowColor = "rgba(0,0,0,0.9)";
  ctx.shadowBlur = 10 * dpr;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x, y1 - 26);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y1 - 18);
  ctx.lineTo(x - 17, y1 - 48);
  ctx.lineTo(x + 17, y1 - 48);
  ctx.fill();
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

// ---------- the three frames
function hook() {
  plane.position.copy(pos(tDip));
  plane.rotation.z = at(tDip).alpha + at(tDip).gamma; // true pitch attitude theta = alpha + gamma
  plane.userData.setElevator(delta);
  dashLine(-30, 16);
  glowPath(0, tDip - 6.3 / HS, 0xff0044, 0.1); // the path stops just behind the tail
  const target = plane.position.clone().add(new THREE.Vector3(-0.35, 0.35, 0));
  // camera level with the start altitude, so that reference line stays truly horizontal
  shoot(target, 48, THREE.MathUtils.radToDeg(Math.asin(-target.y / 43)), 43, 484, 930);
  gl.render(scene, cam);
  scrim(1100, H, 0, 0.82);
  text([["Pull up. It drops first.", "b"]], 480, 370, 76, C.white);
  // dimension: start altitude -> centre of mass
  const [cx, cy] = project(plane.position);
  const [, ry] = project(new THREE.Vector3(plane.position.x, 0, 0));
  dimension(cx, ry, cy);
  text([["\u2212" + Math.round(-dip * 100) + " cm", ""]], cx + 34, ry + 58, 72, C.red, "left");
  const [, yRef] = project(new THREE.Vector3(pos(tDip).x + 4, 0, 0));
  text("start altitude", 905, yRef - 46, 46, C.white, "right");
  text(`flight-path height ×${EXAGGERATION}`, 480, 1290, 44, C.dim);
}

function mechanism() {
  const t = 0.25;
  plane.position.copy(pos(t));
  plane.rotation.z = at(t).alpha + at(t).gamma;
  plane.userData.setElevator(delta, true); // white edges = neutral position
  const tail = plane.localToWorld(new THREE.Vector3(-4.9, 0.3, 0));
  shoot(tail, -38, 17, 26, 390, 850);
  downArrow(plane.localToWorld(new THREE.Vector3(-5.35, -0.05, 1.3)), 2.0, 0.085);
  gl.render(scene, cam);
  scrim(1100, H, 0, 0.7);
  text([["To point up,", "b"]], 480, 345, 74, C.white);
  text([["the tail pushes down.", "b"]], 480, 440, 74, C.white);
  // leader line from the label to the trailing edge
  const [ex, ey] = project(plane.localToWorld(new THREE.Vector3(-5.55, 0.42, 1.7)));
  const lx = 70,
    ly = ey + 190;
  ctx.strokeStyle = C.red;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lx + 100, ly - 36);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  text("elevator up 10°", lx, ly, 46, C.red, "left");
  panel(60, 1225, 840, 230);
  text("first instant: total lift drops", 480, 1282, 46, C.dim);
  const left = text(
    [
      ["γ", "i"],
      [" = ", ""],
      ["Z", "i"],
      ["δ", "sub"],
      ["δ", "i"],
      [" < 0", ""],
    ],
    480,
    1385,
    76,
    C.red,
  );
  ctx.fillStyle = C.red;
  ctx.beginPath();
  ctx.arc(left + 24, 1346, 6.5, 0, 2 * Math.PI);
  ctx.fill();
}

function payoff() {
  const t = 1.6;
  plane.position.copy(pos(t));
  plane.rotation.z = at(t).alpha + at(t).gamma;
  plane.userData.setElevator(delta);
  dashLine(-30, 26, 0.065);
  glowPath(0, t, 0x0088ff, 0.15);
  shoot(new THREE.Vector3(-2.5, 0.4, 0), 16, 4, 114, 408, 745);
  gl.render(scene, cam);
  scrim(880, 1100, 0, 0.75);
  scrim(1100, H, 0.75, 0.88);
  text([["That dip is a", "b"]], 480, 340, 74, C.white);
  text([["right-half-plane zero.", "b"]], 480, 435, 74, C.white);
  text("Can a controller remove it?", 480, 935, 58, "#D08CFF");

  plots(1.8, 1);
}

// h(t) traced up to sHi, and the s-plane (zeros pop in with `z` from 0 to 1)
function plots(sHi, z) {
  panel(60, 990, 500, 465);
  const X = (s) => 100 + (430 * s) / 1.8,
    hMax = at(1.8).h,
    Y = (h) => 1308 - (h / hMax) * 220;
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
  if (sHi > 0) curve(0, Math.min(back, sHi), C.red);
  if (sHi > back) curve(back, sHi, C.blue);
  text(
    [
      ["h", "i"],
      ["(", ""],
      ["t", "i"],
      [")", ""],
    ],
    100,
    1043,
    54,
    C.white,
    "left",
  );
  if (sHi >= tDip) text(`−${Math.round(-dip * 100)} cm`, X(tDip), 1418, 46, C.red);

  panel(590, 990, 310, 465);
  ctx.fillStyle = "rgba(255,0,68,0.18)";
  ctx.fillRect(746, 1090, 134, 300);
  ctx.lineWidth = 3;
  ctx.strokeStyle = C.dim;
  ctx.beginPath();
  ctx.moveTo(610, 1240);
  ctx.lineTo(880, 1240);
  ctx.moveTo(745, 1090);
  ctx.lineTo(745, 1390);
  ctx.stroke();
  const SX = (s) => 745 + s * 38;
  ctx.lineWidth = 7;
  if (z <= 0) return;
  for (const [root, color] of [
    [zp, C.red],
    [zm, C.blue],
  ]) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(SX(root), 1240, 17 * (1 + 0.8 * (1 - z)), 0, 2 * Math.PI);
    ctx.stroke();
  }
  text(
    [
      ["s", "i"],
      ["-plane", ""],
    ],
    620,
    1043,
    46,
    C.white,
    "left",
  );
  text(`+${zp.toFixed(2)}`, SX(zp), 1302, 46, C.red);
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
// video time -> simulation time (end slope = start slope, so the loop has no jerk)
const SIM = [
  [0, 0.5],
  [2.0, 0.97], // bottom of the dip
  [3.0, 1.2],
  [3.8, 0], // rewind to the command instant
  [4.1, 0],
  [6.8, 0.25],
  [7.2, 0.3],
  [8.3, 0.53], // Z_alpha*alpha = -Z_delta*delta
  [9.0, 0.97],
  [9.9, 1.42], // back at the start altitude
  [10.4, 1.6],
  [12.6, 1.6],
  [13.3, 0.335],
  [14, 0.5],
];
const simTime = (v) => {
  const [a, b, u] = keyed(v, SIM);
  return lerp(a, b, u);
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CAM = {
  hook: () => {
    const target = plane.position.clone().add(V(-0.35, 0.35, 0));
    const el = THREE.MathUtils.radToDeg(Math.asin(-target.y / 43));
    return { target, az: 48, el, d: 43, px: 484, py: 930 };
  },
  tail: () => ({
    target: plane.localToWorld(V(-4.9, 0.3, 0)),
    az: -38,
    el: 17,
    d: 26,
    px: 390,
    py: 850,
  }),
  proof: () => ({
    target: plane.position.clone().add(V(-0.5, 0.6, 0)),
    az: 14,
    el: 6,
    d: 52,
    px: 480,
    py: 900,
  }),
  payoffA: () => ({ target: V(-2.5, 0.4, 0), az: 15, el: 4, d: 114, px: 408, py: 745 }),
  payoffB: () => ({ target: V(-2.5, 0.4, 0), az: 6, el: 4, d: 110, px: 408, py: 745 }),
};
const SHOTS = [
  [0, "hook"],
  [2.8, "hook"],
  [3.9, "tail"],
  [6.7, "tail"],
  [7.4, "proof"],
  [9.7, "proof"],
  [10.5, "payoffA"],
  [12.5, "payoffB"],
  [13.4, "hook"],
  [14, "hook"],
];
function camera(v) {
  const [ka, kb, u] = keyed(v, SHOTS),
    a = CAM[ka](),
    b = CAM[kb](),
    s = smooth(u),
    m = (k) => lerp(a[k], b[k], s);
  shoot(a.target.lerp(b.target, s), m("az"), m("el"), m("d"), m("px"), m("py"));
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
const alpha = (a, draw) => {
  if (a <= 0.001) return;
  ctx.save();
  ctx.globalAlpha = a;
  draw();
  ctx.restore();
};
const title = (a, b, size = 74) => {
  text([[a, "b"]], 480, 345, size, C.white);
  if (b) text([[b, "b"]], 480, 440, size, C.white);
};
const dotOver = (x, y, color) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, 2 * Math.PI);
  ctx.fill();
};
const heightNote = (y) => text(`flight-path height ×${EXAGGERATION}`, 480, y, 40, C.dim);

function hookOverlay(t) {
  text([["Pull up. It drops first.", "b"]], 480, 370, 76, C.white);
  const h = at(t).h;
  const [cx, cy] = project(plane.position);
  const [, ry] = project(V(plane.position.x, 0, 0));
  dimension(cx, ry, cy);
  const label = "\u2212" + Math.max(0, Math.round(-h * 100)) + " cm";
  ctx.font = font(72, "");
  const wide = ctx.measureText(label).width;
  panel(cx - 44 - wide, ry - 104, wide + 36, 96); // dark chip: red text on the pink sky is unreadable
  text(label, cx - 26, ry - 54, 72, C.red, "right");
  const [, yRef] = project(V(pos(t).x + 4, 0, 0));
  text("start altitude", 905, yRef - 46, 46, C.white, "right");
  heightNote(1290);
}

function tailOverlay() {
  title("To point up,", "the tail pushes down.");
  const [ex, ey] = project(plane.localToWorld(V(-5.55, 0.42, 1.7)));
  ctx.strokeStyle = C.red;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(170, ey + 154);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  text("elevator up 10°", 70, ey + 190, 46, C.red, "left");
  panel(60, 1225, 840, 230);
  text("first instant: total lift drops", 480, 1282, 46, C.dim);
  const left = text(
    [
      ["γ", "i"],
      [" = ", ""],
      ["Z", "i"],
      ["δ", "sub"],
      ["δ", "i"],
      [" < 0", ""],
    ],
    480,
    1385,
    76,
    C.red,
  );
  dotOver(left + 24, 1346, C.red);
}

function proofOverlay(t) {
  title("Nose rises.", "Then the wing wins.");
  const wing = P.Za * at(t).alpha,
    tail = P.Zd * delta, // < 0
    up = wing + tail > 0;
  panel(60, 1215, 840, 232);
  const left = text(
    [
      ["γ", "i"],
      [" = ", ""],
      ["Z", "i", C.blue],
      ["α", "sub", C.blue],
      ["α", "i", C.blue],
      [" + ", ""],
      ["Z", "i", C.red],
      ["δ", "sub", C.red],
      ["δ", "i", C.red],
    ],
    480,
    1268,
    62,
    C.white,
  );
  dotOver(left + 20, 1236, C.white);
  const K = 300 / (P.Za * at(1.42).alpha); // px per rad/s, same scale for both bars
  ctx.fillStyle = C.red;
  ctx.fillRect(480 + tail * K, 1325, -tail * K, 34);
  ctx.fillStyle = C.blue;
  ctx.fillRect(480, 1325, wing * K, 34);
  ctx.fillStyle = C.white;
  ctx.fillRect(478, 1315, 4, 54);
  text("tail", 480 + tail * K - 18, 1342, 40, C.red, "right");
  text("wing", 838, 1342, 40, C.blue);
  text(up ? "path now curves up" : "path still curves down", 480, 1412, 46, up ? C.blue : C.red);
  heightNote(1170);
}

function payoffOverlay(v) {
  title("That dip is a", "right-half-plane zero.");
  heightNote(530);
  alpha(smooth((v - 11.5) / 0.2), () =>
    text("Can a controller remove it?", 480, 935, 58, "#D08CFF"),
  );
  plots(1.8 * smooth((v - 10.3) / 1.0), smooth((v - 11.0) / 0.3));
}

window.__seek = (v) => {
  extras.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  extras.clear();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const t = simTime(v);
  plane.position.copy(pos(t));
  plane.rotation.z = at(t).alpha + at(t).gamma;
  // elevator: neutral during the rewind, then the 10 deg step
  const defl = v < 3.0 ? 1 : v < 3.9 ? 1 - smooth((v - 3.4) / 0.4) : smooth((v - 3.9) / 0.2);
  plane.userData.setElevator(delta * defl, v > 3.5 && v < 7.0);
  plane.updateMatrixWorld();

  const late = v > 10.0 && v < 13.0; // payoff shot: longer lines, blue path
  dashLine(-45, 40, late ? 0.065 : 0.04);
  if (late) glowPath(-1.5, t, 0x0088ff, 0.15);
  else if (v < 3.0 || v > 7.0) glowPath(-2, t - 6.3 / HS, 0xff0044, 0.1);

  // forces, drawn to one scale: tail = |Z_delta*delta|, wing = Z_alpha*alpha
  const tailLen = lerp(2.0, 1.2, smooth((v - 6.8) / 0.5)) * smooth((v - 4.2) / 0.5);
  if (v > 4.2 && v < 10.0)
    arrow(plane.localToWorld(V(-5.35, -0.05, 1.3)), -1, tailLen, 0.085, 0xff0044);
  if (v > 7.0 && v < 10.0) {
    const ratio = (P.Za * at(t).alpha) / -(P.Zd * delta);
    arrow(
      plane.localToWorld(V(0.1, 0.55, 0)),
      1,
      1.2 * ratio * smooth((v - 7.0) / 0.3),
      0.085,
      0x0088ff,
    );
  }
  camera(v);
  gl.render(scene, cam);

  const hookA = v < 7 ? vis(v, -1, 2.9) : smooth((v - 13.1) / 0.3),
    payA = vis(v, 10.1, 12.7);
  scrim(1100, H, 0, 0.8);
  alpha(payA, () => scrim(880, 1100, 0, 0.6));
  alpha(hookA, () => hookOverlay(t));
  alpha(vis(v, 3.0, 3.9), () => text("rewind to t = 0", 480, 370, 66, C.dim));
  alpha(vis(v, 4.1, 6.8), tailOverlay);
  alpha(vis(v, 7.2, 10.0), () => proofOverlay(t));
  alpha(payA, () => payoffOverlay(v));
  text("@MAE.Academy", 480, 1482, 34, C.dim);
};

window.__still = (k) => {
  extras.clear();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  [hook, mechanism, payoff][k]();
  text("@MAE.Academy", 480, 1482, 34, C.dim);
};

// the fonts must be ready before the livery is painted
Promise.all(
  ["40px KaTeX_Main", "bold 40px KaTeX_Main", "italic 40px KaTeX_Math"].map((f) =>
    document.fonts.load(f),
  ),
).then(() => {
  setup();
  window.__ready = true;
});
