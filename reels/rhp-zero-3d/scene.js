// Three still frames of the RHP-zero reel (hook, mechanism, payoff). Data comes from physics.mjs via window.__DATA.
import * as THREE from "./three.module.min.js";
const W = 1080,
  H = 1920;
const { samples, zp, zm, delta, dip, tDip } = window.__DATA;
const C = {
  bg: 0x0a0a10,
  blue: "#0088FF",
  red: "#FF0044",
  purple: "#B026FF",
  white: "#FFFFFF",
  dim: "#9AA0B4",
};
const gl = new THREE.WebGLRenderer({
  canvas: document.getElementById("gl"),
  antialias: true,
  preserveDrawingBuffer: true,
});
gl.setPixelRatio(window.devicePixelRatio);
gl.setSize(W, H, false);
const ov = document.getElementById("ov"),
  ctx = ov.getContext("2d"),
  dpr = window.devicePixelRatio;
ov.width = W * dpr;
ov.height = H * dpr;
const at = (t) => samples[Math.min(samples.length - 1, Math.round(t * 100))]; // 100 Hz table
const VS = 9; // scene units per metre of altitude (vertical motion exaggerated, stated on screen)
const HS = 7.5; // scene units per second along the path
const pos = (t) => new THREE.Vector3((t - 1) * HS, at(t).h * VS, 0);

// ---------- aircraft (nose +x, built from primitives)
function aircraft() {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({
    color: 0xe8ecf6,
    metalness: 0.35,
    roughness: 0.38,
  });
  const blue = new THREE.MeshStandardMaterial({ color: 0x0088ff, metalness: 0.3, roughness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b2440, metalness: 0.5, roughness: 0.3 });
  const hot = new THREE.MeshStandardMaterial({
    color: 0xff0044,
    emissive: 0xff0044,
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });
  const prof = [
    [0.02, -4],
    [0.14, -3.6],
    [0.34, -2.4],
    [0.5, -0.8],
    [0.52, 1.8],
    [0.46, 2.8],
    [0.3, 3.45],
    [0.02, 3.8],
  ].map(([r, x]) => new THREE.Vector2(r, x));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), skin);
  body.rotation.z = -Math.PI / 2;
  g.add(body);
  const glass = new THREE.MeshBasicMaterial({ color: 0x7fc4ff });
  for (const s of [1, -1]) {
    for (let x = -1.9; x <= 2.3; x += 0.28) {
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), glass);
      w.scale.set(1, 1.3, 0.5);
      w.position.set(x, 0.16, 0.49 * s);
      g.add(w);
    }
    const line = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.07, 0.03), blue);
    line.position.set(0.2, -0.04, 0.515 * s);
    g.add(line);
    const pane = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 10), dark);
    pane.scale.set(1.5, 0.7, 0.6);
    pane.position.set(2.95, 0.2, 0.27 * s);
    g.add(pane);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.035, 10, 32), skin);
    lip.rotation.y = Math.PI / 2;
    lip.position.set(0.9, -0.5, 1.7 * s);
    g.add(lip);
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 12, 8),
      new THREE.MeshBasicMaterial({ color: s > 0 ? 0x00ff99 : 0xff0044 }),
    );
    lamp.position.set(-1.05, -0.08, 4.62 * s);
    g.add(lamp);
  }
  const slab = (pts, th, mat) => {
    const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }), mat);
    m.rotation.x = Math.PI / 2; // shape (x, z) -> horizontal plane
    m.position.y = th / 2;
    return m;
  };
  for (const s of [1, -1]) {
    const wing = slab(
      [
        [0.9, 0.3 * s],
        [-0.7, 4.6 * s],
        [-1.35, 4.6 * s],
        [-0.8, 0.3 * s],
      ],
      0.09,
      skin,
    );
    wing.position.y = -0.12;
    g.add(wing);
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 1.1, 24), dark);
    eng.rotation.z = -Math.PI / 2;
    eng.position.set(0.35, -0.5, 1.7 * s);
    g.add(eng);
    g.add(
      slab(
        [
          [-2.7, 0.15 * s],
          [-3.45, 1.9 * s],
          [-3.75, 1.9 * s],
          [-3.45, 0.15 * s],
        ],
        0.07,
        skin,
      ),
    );
  }
  const fin = new THREE.Shape(
    [
      [-2.3, 0.3],
      [-3.6, 1.9],
      [-4.1, 1.9],
      [-3.7, 0.2],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  );
  const finM = new THREE.Mesh(
    new THREE.ExtrudeGeometry(fin, { depth: 0.08, bevelEnabled: false }),
    blue,
  );
  finM.position.z = -0.04;
  g.add(finM);
  // elevator: hinged at the trailing edge of the tailplane, trailing edge UP for delta < 0
  const elev = new THREE.Group();
  elev.position.set(-3.45, 0.02, 0);
  for (const s of [1, -1]) {
    const e = slab(
      [
        [0, 0.15 * s],
        [-0.3, 1.9 * s],
        [-0.72, 1.9 * s],
        [-0.55, 0.15 * s],
      ],
      0.07,
      hot,
    );
    elev.add(e);
  }
  g.add(elev);
  g.userData.elev = elev;
  return g;
}

const scene = new THREE.Scene();
const sky = document.createElement("canvas");
sky.width = 8;
sky.height = 1024;
const sg = sky.getContext("2d"),
  grd = sg.createLinearGradient(0, 0, 0, 1024);
[
  [0, "#07070D"],
  [0.4, "#0C1030"],
  [0.64, "#2A1C5C"],
  [0.69, "#4B2472"],
  [0.73, "#120C26"],
  [1, "#07070D"],
].forEach(([o, c]) => grd.addColorStop(o, c));
sg.fillStyle = grd;
sg.fillRect(0, 0, 8, 1024);
scene.background = new THREE.CanvasTexture(sky);
scene.background.colorSpace = THREE.SRGBColorSpace;
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x241a3a, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(6, 10, 8);
scene.add(sun);
const rim = new THREE.DirectionalLight(0xb026ff, 2.0);
rim.position.set(-8, 2, -6);
scene.add(rim);
const grid = new THREE.GridHelper(240, 96, 0x4a3f8f, 0x2a2456);
grid.position.y = -11;
scene.fog = new THREE.Fog(0x0c0a1e, 45, 130);
scene.add(grid);
const plane = aircraft();
plane.scale.setScalar(1.12);
scene.add(plane);
const extras = new THREE.Group();
scene.add(extras);

const tube = (pts, color, r, opacity = 1) => {
  const m = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, r, 12),
    new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity }),
  );
  extras.add(m);
  return m;
};
const dashLine = (a, b) => {
  const n = 46;
  for (let i = 0; i < n; i += 2)
    tube([a.clone().lerp(b, i / n), a.clone().lerp(b, (i + 1) / n)], 0xffffff, 0.035, 0.75);
};
const path = (t0, t1) => Array.from({ length: 61 }, (_, i) => pos(t0 + ((t1 - t0) * i) / 60));
const arrow = (from, dir, len, color, r = 0.13) => {
  const d = dir.clone().normalize(),
    mat = new THREE.MeshBasicMaterial({ color });
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len - 0.7, 16), mat);
  shaft.position.copy(from).addScaledVector(d, (len - 0.7) / 2);
  shaft.quaternion.copy(q);
  const head = new THREE.Mesh(new THREE.ConeGeometry(r * 2.8, 0.7, 24), mat);
  head.position.copy(from).addScaledVector(d, len - 0.35);
  head.quaternion.copy(q);
  extras.add(shaft, head);
};

// ---------- 2D overlay: text stays inside x 40..918, y 269..1498
const font = (size, st) =>
  `${st === "i" ? "italic " : ""}${st === "b" ? "bold " : ""}${size}px ${st === "i" ? "KaTeX_Math" : "KaTeX_Main"}`;
function text(run, x, y, size, color, align = "center") {
  const parts = typeof run === "string" ? [[run, ""]] : run;
  const w = parts.map(
    ([s, st]) => (
      (ctx.font = font(st?.startsWith("sub") ? size * 0.68 : size, st)), ctx.measureText(s).width
    ),
  );
  let px =
    x -
    (align === "center"
      ? w.reduce((a, b) => a + b, 0) / 2
      : align === "right"
        ? w.reduce((a, b) => a + b, 0)
        : 0);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = color;
  const left = px;
  parts.forEach(([s, st], i) => {
    ctx.font = font(st === "sub" ? size * 0.68 : size, st === "sub" ? "i" : st);
    ctx.fillText(s, px, y + (st === "sub" ? size * 0.22 : 0));
    px += w[i];
  });
  return left;
}
const panel = (x, y, w, h) => {
  ctx.fillStyle = "rgba(10,10,16,0.88)";
  ctx.strokeStyle = "#2C2C44";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 24);
  ctx.fill();
  ctx.stroke();
};
const cam = new THREE.PerspectiveCamera(34, W / H, 0.1, 400);
const project = (v) => {
  const p = v.clone().project(cam);
  return [((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H];
};
const pose = (t, elevOn = true) => {
  plane.position.copy(pos(t));
  plane.rotation.z = at(t).alpha + at(t).gamma; // pitch attitude theta = alpha + gamma (true angle, not exaggerated)
  plane.userData.elev.rotation.z = elevOn ? delta : 0; // true angle; on a part pointing -x a negative z-rotation lifts the trailing edge
};

window.__still = (k) => {
  extras.clear();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const hinge = new THREE.Vector3(-3.6, 0, 0);
  if (k === 0) {
    // HOOK: plane at the bottom of the dip, the start altitude as a dashed line
    pose(tDip);
    dashLine(new THREE.Vector3(-12, 0, 0), new THREE.Vector3(12, 0, 0));
    tube(
      path(0, tDip).map((v) => v.setZ(-0.8)),
      0xff0044,
      0.11,
    );
    tube(path(tDip, 1.9), 0x0088ff, 0.06, 0.45);
    for (const z of [4.9, -4.9])
      tube(
        path(0, tDip).map((v) => v.clone().add(new THREE.Vector3(-1.2, -0.1, z))),
        0x8fbfff,
        0.022,
        0.4,
      );
    cam.position.set(9, 4.5, 33);
    cam.lookAt(0.15, -3.0, 0);
    cam.updateMatrixWorld();
    gl.render(scene, cam);
    text([["Pull up. It drops first.", "b"]], 480, 380, 74, C.white);
    const [, yRef] = project(new THREE.Vector3(5, 0, 0));
    text("start altitude", 900, yRef - 44, 44, C.dim, "right");
    text(
      [
        ["Δ", ""],
        ["h", "i"],
        [` = −${Math.round(-dip * 100)} cm`, ""],
      ],
      480,
      1240,
      80,
      C.red,
    );
    text("vertical motion ×9", 480, 1340, 44, C.dim);
  } else if (k === 1) {
    // MECHANISM: close on the tail, the down-force that starts the rotation
    pose(0.25);
    const p = pos(0.25);
    const tail = p
      .clone()
      .add(hinge.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), plane.rotation.z));
    cam.position.set(tail.x - 6, tail.y + 3.6, 19);
    cam.lookAt(tail.x + 1.4, tail.y - 1.0, 0);
    cam.updateMatrixWorld();
    arrow(
      tail.clone().add(new THREE.Vector3(0, -0.15, 1.2)),
      new THREE.Vector3(0, -1, 0),
      2.3,
      0xff0044,
      0.14,
    );
    const nose = p.clone().add(new THREE.Vector3(3.9, 0.3, 0));
    arrow(nose, new THREE.Vector3(0.1, 1, 0), 2.0, 0xffffff, 0.09);
    gl.render(scene, cam);
    text([["To point up,", "b"]], 480, 350, 72, C.white);
    text([["the tail pushes down.", "b"]], 480, 440, 72, C.white);
    const [ex, ey] = project(tail.clone().add(new THREE.Vector3(-0.3, 0.25, 0)));
    text("elevator up", Math.max(60, ex - 170), ey + 120, 46, C.red, "left");
    panel(60, 1250, 840, 200);
    text("first instant: total lift drops", 480, 1300, 46, C.dim);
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
      1390,
      70,
      C.red,
    );
    ctx.beginPath();
    ctx.arc(left + 22, 1355, 6, 0, 2 * Math.PI);
    ctx.fillStyle = C.red;
    ctx.fill();
  } else {
    // PAYOFF: the exact response and the zero that causes it
    pose(1.6);
    dashLine(new THREE.Vector3(-8, 0, 0), new THREE.Vector3(14, 0, 0));
    tube(path(0, 1.6), 0x0088ff, 0.11);
    cam.position.set(6, 2, 57);
    cam.lookAt(1.9, -4.2, 0);
    cam.updateMatrixWorld();
    gl.render(scene, cam);
    text([["That dip is a", "b"]], 480, 340, 72, C.white);
    text([["right-half-plane zero.", "b"]], 480, 430, 72, C.white);
    // h(t), 0..1.8 s
    panel(60, 990, 500, 460);
    const X = (t) => 100 + (430 * t) / 1.8,
      hMax = at(1.8).h,
      Y = (h) => 1305 - (h / hMax) * 220;
    ctx.strokeStyle = C.dim;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(X(0), Y(0));
    ctx.lineTo(X(1.8), Y(0));
    ctx.stroke();
    ctx.setLineDash([]);
    const draw = (a, b, col) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 8;
      ctx.beginPath();
      for (let t = a; t <= b + 1e-9; t += 0.01) ctx.lineTo(X(t), Y(at(t).h));
      ctx.stroke();
    };
    const back = samples.findIndex((s, i) => i > 50 && s.h >= 0) / 100;
    draw(0, back, C.red);
    draw(back, 1.8, C.blue);
    text(
      [
        ["h", "i"],
        ["(", ""],
        ["t", "i"],
        [")", ""],
      ],
      100,
      1040,
      52,
      C.white,
      "left",
    );
    text(`−${Math.round(-dip * 100)} cm`, X(tDip), 1415, 46, C.red);
    // s-plane
    panel(590, 990, 310, 460);
    ctx.lineWidth = 3;
    ctx.strokeStyle = C.dim;
    ctx.beginPath();
    ctx.moveTo(610, 1240);
    ctx.lineTo(880, 1240);
    ctx.moveTo(745, 1090);
    ctx.lineTo(745, 1390);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,0,68,0.14)";
    ctx.fillRect(746, 1090, 134, 300);
    const SX = (s) => 745 + s * 38;
    ctx.lineWidth = 7;
    for (const [z, col] of [
      [zp, C.red],
      [zm, C.blue],
    ]) {
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.arc(SX(z), 1240, 17, 0, 2 * Math.PI);
      ctx.stroke();
    }
    text(
      [
        ["s", "i"],
        ["-plane", ""],
      ],
      620,
      1040,
      46,
      C.white,
      "left",
    );
    text(`+${zp.toFixed(2)}`, SX(zp), 1300, 46, C.red);
    text("Can a controller remove it?", 480, 935, 56, C.purple);
  }
  text("@MAE.Academy", 480, 1482, 34, C.dim);
};
Promise.all(
  ["40px KaTeX_Main", "bold 40px KaTeX_Main", "italic 40px KaTeX_Math"].map((f) =>
    document.fonts.load(f),
  ),
).then(() => (window.__ready = true));
