// SADDLE CUTS: a three.js saddle sliced by glass planes; each cut curve flies down into a Liquid Glass card as a flat 2D drawing.
// Everything on screen is a pure function of t (seekable, deterministic). Geometry and timeline come from build.mjs (asserted there).
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const { T, L, K, Q0, RODS, CARD, DUR } = window.__CFG;
const V = CV({
  title: "",
  sub: "",
  titleSize: 50,
  titleY: 290,
  banner: { x: 0, y: 1000, w: 1080, h: 10 },
  stages: [{ t0: 0, l1: "", l2: "" }],
  handleY: 1481,
  handleAlpha: 0.5,
  handleSize: 32,
});
const { RED, BLUE, PURPLE, clamp, ez, seg, lerp, backOut, rrect, ctx, rec } = V;
const INK = "#14213D";
const RAD = Math.PI / 180;

// ---------------------------------------------------------------- renderer
const DPR = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
const renderer = new THREE.WebGLRenderer({
  canvas: document.getElementById("gl"),
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
});
// window.__QA (set by qa.cjs): half-size GL buffer, no decorative shadow or shockwave, so its alpha is the geometry
renderer.setPixelRatio(window.__QA ? 0.5 : DPR);
renderer.setSize(1080, 1920, false);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.localClippingEnabled = true;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(
  new RoomEnvironment(),
  0.03,
).texture;
scene.environmentIntensity = 0.8;
scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc6ff, 0.5));
const key = new THREE.DirectionalLight(0xffffff, 1.7);
key.position.set(-7, 12, 9);
scene.add(key);
const rimLight = new THREE.DirectionalLight(0x9fd0ff, 1.1);
rimLight.position.set(9, 3, -8);
scene.add(rimLight);
const pinkLight = new THREE.DirectionalLight(0xff9ccb, 0.7);
pinkLight.position.set(-10, -2, -4);
scene.add(pinkLight);
const cam = new THREE.PerspectiveCamera(28, 1080 / 1920, 0.5, 200);
cam.setViewOffset(1080, 1920, 0, 150, 1080, 1920); // nominal frame; frame() below fits the model into its window

// ---------------------------------------------------------------- the surface: Y = K (x² − z²) on |x| + |z| <= L, as a thin shell
const NS = 110,
  THICK = 0.034;
function surfaceGeometry() {
  const pos = [],
    nor = [],
    col = [],
    idx = [];
  const low = new THREE.Color("#0a5cff"),
    mid = new THREE.Color("#8f7bff"),
    high = new THREE.Color("#ff3d92");
  const top = K * L * L;
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= NS; i++)
      for (let j = 0; j <= NS; j++) {
        const u = -L + (2 * L * i) / NS,
          v = -L + (2 * L * j) / NS;
        const x = (u + v) / 2,
          z = (u - v) / 2,
          y = K * u * v;
        const n = new THREE.Vector3(-2 * K * x, 1, 2 * K * z).normalize();
        pos.push(x + side * THICK * n.x, y + side * THICK * n.y, z + side * THICK * n.z);
        nor.push(side * n.x, side * n.y, side * n.z);
        const f = clamp((y / top) * 1.15, -1, 1);
        const c = mid.clone().lerp(f < 0 ? low : high, Math.abs(f));
        col.push(c.r, c.g, c.b);
      }
    for (let i = 0; i < NS; i++)
      for (let j = 0; j < NS; j++) {
        const a = base + i * (NS + 1) + j,
          b = a + NS + 1;
        const tri = [a, b, a + 1, b, b + 1, a + 1];
        if (side < 0) tri.reverse();
        idx.push(...tri);
      }
  }
  const uv = [];
  for (let n = 0; n < pos.length; n += 3)
    uv.push(pos[n] / (2 * L) + 0.5, pos[n + 2] / (2 * L) + 0.5);
  const g = new THREE.BufferGeometry();
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
const surfGeo = surfaceGeometry();
const gridTex = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = "#fff";
  g.lineWidth = 2.4;
  for (let i = 0; i <= 12; i++) {
    const p = (i / 12) * 1024;
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, 1024);
    g.moveTo(0, p);
    g.lineTo(1024, p);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
})();
const rimGeo = [];
{
  const P = (u, v) => new THREE.Vector3((u + v) / 2, K * u * v, (u - v) / 2);
  for (const [a, b] of [
    [P(-L, -L), P(L, -L)],
    [P(L, -L), P(L, L)],
    [P(L, L), P(-L, L)],
    [P(-L, L), P(-L, -L)],
  ])
    rimGeo.push(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 2, 0.046, 10, false));
}
function surfacePiece() {
  const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100); // "no cut" = a plane far away
  const mat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.26,
    metalness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    iridescence: 0.25,
    iridescenceIOR: 1.3,
    envMapIntensity: 0.55,
    emissive: 0xffffff,
    emissiveMap: gridTex,
    emissiveIntensity: 0.2,
    side: THREE.DoubleSide,
    clippingPlanes: [plane],
    transparent: true,
  });
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.45,
    clearcoat: 1,
    clippingPlanes: [plane],
    transparent: true,
  });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(surfGeo, mat), ...rimGeo.map((g) => new THREE.Mesh(g, rimMat)));
  scene.add(group);
  return { group, plane, mat, rimMat };
}
const kept = surfacePiece(),
  removed = surfacePiece();
function setAlpha(piece, a) {
  piece.group.visible = a > 0.004;
  for (const m of [piece.mat, piece.rimMat]) {
    m.opacity = a;
    m.depthWrite = a > 0.6;
  }
}

// ---------------------------------------------------------------- soft floor shadow
{
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d"),
    r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, "rgba(70,60,150,.34)");
  r.addColorStop(0.55, "rgba(90,80,170,.14)");
  r.addColorStop(1, "rgba(90,80,170,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 8.5),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = -2.7;
  m.renderOrder = -1;
  m.visible = !window.__QA;
  m.userData.decor = true;
  scene.add(m);
}

// ---------------------------------------------------------------- the cutting plane (a glass blade with a lit frame)
function makeBlade(w, h) {
  const g = new THREE.Group();
  const sheet = new THREE.MeshBasicMaterial({
    color: "#59a8ff",
    transparent: true,
    opacity: 0.1,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const edge = new THREE.MeshBasicMaterial({
    color: "#2f95ff",
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    toneMapped: false,
  });
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), sheet));
  const C = [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ].map(([x, y]) => new THREE.Vector3(x, y, 0));
  for (let i = 0; i < 4; i++)
    g.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.LineCurve3(C[i], C[(i + 1) % 4]), 1, 0.018, 8, false),
        edge,
      ),
    );
  g.userData = { sheet, edge };
  scene.add(g);
  return g;
}
const bladeH = makeBlade(6.0, 5.8),
  bladeZ = makeBlade(5.9, 4.4),
  bladeX = makeBlade(5.9, 4.4);
bladeH.rotation.x = -Math.PI / 2;
bladeX.rotation.y = Math.PI / 2;
function setBlade(b, a) {
  b.visible = a > 0.004;
  b.userData.sheet.opacity = 0.11 * a;
  b.userData.edge.opacity = 0.75 * a;
}

// ---------------------------------------------------------------- cut curves (solid core + soft halo), rebuilt every frame from the maths
const zMax = (q) => (L * L - Math.abs(q)) / (2 * L);
const colourOfQ = (q) => (Math.abs(q) < 0.02 ? PURPLE : q > 0 ? RED : BLUE);
// horizontal cut as [x, z] polylines, clipped to |x|, |z| given by reach (3D: the diamond, card: the plot window)
function cutQ(q, reach, n = 90) {
  if (Math.abs(q) < 1e-4) {
    const r = reach === null ? L / 2 : reach;
    return [1, -1].map((s) =>
      Array.from({ length: n + 1 }, (_, i) => [-r + (2 * r * i) / n, s * (-r + (2 * r * i) / n)]),
    );
  }
  const a = Math.sqrt(Math.abs(q));
  const minorMax = reach === null ? zMax(q) : Math.sqrt(Math.max(0, reach * reach - Math.abs(q)));
  const S = Math.asinh(minorMax / a);
  return [1, -1].map((sg) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const s = -S + (2 * S * i) / n,
        major = sg * a * Math.cosh(s),
        minor = a * Math.sinh(s);
      return q > 0 ? [major, minor] : [minor, major];
    }),
  );
}
const paraUp3 = Array.from({ length: 121 }, (_, i) => {
  const s = -L + (2 * L * i) / 120;
  return new THREE.Vector3(s, K * s * s, 0);
});
const paraDn3 = Array.from({ length: 121 }, (_, i) => {
  const s = -L + (2 * L * i) / 120;
  return new THREE.Vector3(0, -K * s * s, s);
});
const lines3 = (q) => cutQ(q, null).map((pl) => pl.map(([x, z]) => new THREE.Vector3(x, K * q, z)));
function makeTube(radius, opacity) {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  m.userData.base = opacity;
  m.renderOrder = 3;
  scene.add(m);
  return m;
}
// halo: opaque towards the axis, fading to nothing at the silhouette, so it reads as light and not as a sleeve
function makeHalo(opacity) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { color: { value: new THREE.Color() }, alpha: { value: opacity } },
    vertexShader:
      "varying vec3 n; varying vec3 v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }",
    fragmentShader:
      "uniform vec3 color; uniform float alpha; varying vec3 n; varying vec3 v; void main(){ float f = abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(color, alpha * f * f * f); \n#include <colorspace_fragment>\n }",
  });
  const m = new THREE.Mesh(new THREE.BufferGeometry(), material);
  m.userData.base = opacity;
  m.renderOrder = 2;
  scene.add(m);
  return m;
}
const tubes = [0, 1].map(() => [makeTube(0.055, 1), makeHalo(0.55)]);
// rounded ends for the two curves (a tube on its own is open at both ends)
const capGeo = new THREE.SphereGeometry(0.056, 16, 12);
const caps = [0, 1].map(() =>
  [0, 1].map(() => {
    const m = new THREE.Mesh(
      capGeo,
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }),
    );
    m.renderOrder = 3;
    scene.add(m);
    return m;
  }),
);
function setCurves(curves, colour, alpha, halo = 1) {
  tubes.forEach(([core, glow], i) => {
    const pts = curves[i];
    const on = !!pts && alpha > 0.004;
    core.visible = glow.visible = on;
    caps[i].forEach((c, end) => {
      c.visible = on;
      if (!on) return;
      c.position.copy(pts[end ? pts.length - 1 : 0]);
      c.material.color.set(colour);
      c.material.opacity = alpha;
    });
    if (!on) return;
    const path = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    for (const [mesh, r] of [
      [core, 0.055],
      [glow, 0.2 * halo],
    ]) {
      mesh.geometry.dispose();
      mesh.geometry = new THREE.TubeGeometry(path, 150, r, 10, false);
      if (mesh.material.uniforms) {
        mesh.material.uniforms.color.value.set(colour);
        mesh.material.uniforms.alpha.value = mesh.userData.base * alpha;
      } else {
        mesh.material.color.set(colour);
        mesh.material.opacity = mesh.userData.base * alpha;
      }
    }
  });
}
// shockwave at the exact-middle cut
const shock = new THREE.Mesh(
  new THREE.RingGeometry(0.94, 1, 96),
  new THREE.MeshBasicMaterial({
    color: PURPLE,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  }),
);
shock.rotation.x = -Math.PI / 2;
shock.userData.decor = true;
scene.add(shock);

// ---------------------------------------------------------------- straight rods (the two rulings)
const rodGeo = new THREE.CylinderGeometry(1, 1, 1, 14);
const rodMat = (hex) =>
  new THREE.MeshPhysicalMaterial({
    color: hex,
    roughness: 0.18,
    metalness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.3,
    transparent: true,
  });
const RULER = 8; // index (fam 0) of the stick that flies in first
const order = RODS.map((r, i) => i).sort(
  (a, b) =>
    Math.abs(Math.abs(RODS[a].c) - 0) - Math.abs(Math.abs(RODS[b].c) - 0) ||
    RODS[a].fam - RODS[b].fam ||
    RODS[a].c - RODS[b].c,
);
const rank = new Array(RODS.length);
order.forEach((i, k) => (rank[i] = k));
const rodStart = (i) =>
  T.rodsStart +
  (rank[i] / (RODS.length - 1)) * (T.rodsEnd - T.rodsStart - 0.45) +
  0.04 * Math.sin(12.9898 * (i + 1));
const rodP = (i, t) => (i === RULER ? clamp((t - T.ruler) / 0.8) : clamp((t - rodStart(i)) / 0.42));
const UP = new THREE.Vector3(0, 1, 0);
const rodMeshes = RODS.map((r) => {
  const A = new THREE.Vector3(...r.A),
    B = new THREE.Vector3(...r.B);
  const mesh = new THREE.Mesh(rodGeo, rodMat(r.fam === 0 ? RED : BLUE));
  const d = B.clone().sub(A),
    len = d.length();
  mesh.userData = {
    mid: A.add(B).multiplyScalar(0.5),
    q: new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()),
    len,
  };
  scene.add(mesh);
  return mesh;
});
function setRods(t, alpha) {
  rodMeshes.forEach((m, i) => {
    const p = rodP(i, t),
      { mid, q, len } = m.userData;
    m.visible = alpha > 0.004 && p > 0.001;
    if (!m.visible) return;
    m.material.opacity = alpha;
    let radius = 0.034;
    m.quaternion.copy(q);
    m.position.copy(mid);
    m.position.y += 0.05; // a vertical shift keeps a straight stick straight: it now rests on top of the shell
    if (i === RULER) {
      const f = ez(p),
        fall = 1 - f;
      m.position.y += 1.6 * fall * fall;
      m.position.z += 1.4 * fall;
      m.quaternion.premultiply(
        new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0.35, 0.9, 0.25).normalize(),
          1.5 * fall,
        ),
      );
      const settle = seg(t, T.rodsStart + 0.2, T.rodsStart + 0.9);
      radius = lerp(0.085, 0.034, settle);
      m.material.color.set(PURPLE).lerp(new THREE.Color(RED), settle);
      const flash = t >= T.ruler + 0.8 ? Math.exp(-(t - T.ruler - 0.8) / 0.22) : 0;
      m.material.emissive.set("#ffffff").multiplyScalar(0.8 * flash);
      m.scale.set(radius, len, radius);
    } else {
      const g = backOut(p, 1.3);
      m.position.y += 0.9 * (1 - ez(p));
      m.scale.set(radius, len * Math.max(0.001, g > 1 ? 1 : g), radius);
      m.material.opacity = alpha * clamp(p * 2.5);
    }
  });
}

// ---------------------------------------------------------------- camera: monotone cubic path through keys [t, azimuth, elevation, distance]
const KEYS = [
  [0, 24, 22, 31],
  [1.3, 34, 25, 29],
  [3.9, 14, 34, 28.5],
  [4.6, 10, 38, 28],
  [4.95, 9, 38, 26.4],
  [7.4, 24, 33, 29],
  [8.7, 4, 52, 30],
  [10.6, -9, 52, 30],
  [11.55, 0, 9, 29.5],
  [13.05, 7, 9, 29],
  [13.95, 60, 13, 29.5],
  [15.05, 66, 14, 29.5],
  [16.0, 48, 28, 29],
  [17.3, 30, 24, 28.5],
  [18.45, 2, 16, 27.6],
  [19.6, -30, 18, 28.5],
  [20.6, -12, 21, 30.5],
  [DUR, 24, 22, 31],
];
function path(t, k) {
  const n = KEYS.length;
  let i = 0;
  while (i < n - 2 && t >= KEYS[i + 1][0]) i++;
  const slope = (j) => (KEYS[j + 1][k] - KEYS[j][k]) / (KEYS[j + 1][0] - KEYS[j][0]);
  const tangent = (j) => {
    if (j === 0 || j === n - 1) return k === 1 ? slope(0) : 0; // the orbit keeps turning through the loop seam
    const a = slope(j - 1),
      b = slope(j);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const h = KEYS[i + 1][0] - KEYS[i][0],
    u = clamp((t - KEYS[i][0]) / h),
    u2 = u * u,
    u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * KEYS[i][k] +
    (u3 - 2 * u2 + u) * h * tangent(i) +
    (-2 * u3 + 3 * u2) * KEYS[i + 1][k] +
    (u3 - u2) * h * tangent(i + 1)
  );
}
function applyCam(t) {
  const az = path(t, 1) * RAD,
    el = path(t, 2) * RAD,
    D = 1.09 * path(t, 3); // margin: the lifted corners stay clear of the headline
  const shake =
    t >= T.snap && t < T.snap + 0.5
      ? Math.exp(-(t - T.snap) / 0.09) * Math.sin(75 * (t - T.snap)) * 0.11
      : 0;
  cam.position.set(
    D * Math.sin(az) * Math.cos(el),
    D * Math.sin(el) + shake,
    D * Math.cos(az) * Math.cos(el),
  );
  cam.lookAt(0, shake, 0);
  cam.updateProjectionMatrix(); // drops the previous frame's fit
  cam.updateMatrixWorld();
}
const project = (v) => {
  const p = v.clone().project(cam);
  return [((p.x + 1) / 2) * 1080, ((1 - p.y) / 2) * 1920];
};

// ---------------------------------------------------------------- the story as a function of t
function qOf(t) {
  if (t >= T.blade) return Q0;
  if (t < 3.9) return lerp(Q0, 0.2, Math.sin((Math.PI / 2) * (t / 3.9))); // starts moving on frame 0, slows near the middle
  if (t < 4.45) return lerp(0.2, 0.07, ez((t - 3.9) / 0.55));
  if (t < T.snap) return 0.07 * (1 - ((t - 4.45) / (T.snap - 4.45)) ** 2);
  if (t < T.below) return 0;
  return -Q0 * ez((t - T.below) / (T.belowCut - T.below));
}
const LIFT = 0.55;
function world(t) {
  kept.group.position.set(0, 0, 0);
  removed.group.position.set(0, 0, 0);
  kept.plane.set(new THREE.Vector3(0, -1, 0), 100);
  let keptA = 1,
    removedA = 0,
    bH = 0,
    bZ = 0,
    bX = 0,
    curves = [],
    colour = RED,
    curveA = 0,
    halo = 1,
    rodsA = 0;
  const cutPair = (normal, constant, offset, ghost) => {
    kept.plane.set(normal, constant); // keeps dot(normal, p) + constant >= 0
    removed.group.position.copy(offset);
    removed.plane.set(normal.clone().negate(), -constant + normal.dot(offset)); // the removed side, carried along with the piece
    removedA = lerp(1, ghost, clamp(offset.length() / 0.35));
  };
  const horizontal = t < T.up || t >= T.blade;
  if (horizontal) {
    const q = qOf(t),
      h = K * q;
    let d = 0;
    if (t >= T.blade) d = LIFT * backOut((t - T.lift) / 0.6, 1.4) * (t >= T.lift ? 1 : 0);
    else if (t < T.snap) d = LIFT;
    else if (t < T.belowCut)
      d = (LIFT + 0.35 * backOut((t - T.snap) / 0.55, 2.2)) * (1 - seg(t, T.below - 0.3, T.below));
    else d = -LIFT * backOut((t - T.belowCut) / 0.55, 1.6) * (1 - seg(t, T.up - 0.3, T.up));
    const above = t < T.belowCut || t >= T.blade; // which side leaves: above the plane, or (below the middle) the part under it
    cutPair(
      new THREE.Vector3(0, above ? -1 : 1, 0),
      above ? h : -h,
      new THREE.Vector3(0, d, 0),
      0.36,
    );
    const slide =
      t >= T.blade ? seg(t, T.blade, T.blade + 0.65) : 1 - seg(t, T.up - 0.35, T.up - 0.05);
    bladeH.position.set(t >= T.blade ? -2 * (1 - slide) : 0, h, 0);
    bH = slide;
    curves = lines3(Math.abs(q) < 1e-4 ? 0 : q);
    colour = colourOfQ(q);
    curveA = slide;
    halo = 1 + (t >= T.snap ? 1.8 * Math.exp(-(t - T.snap) / 0.25) : 0);
  } else if (t < T.turn) {
    const q = seg(t, T.up, T.upCut),
      back = seg(t, T.turn - 0.3, T.turn),
      move = seg(t, T.upCut, T.upCut + 0.6) * (1 - back);
    cutPair(new THREE.Vector3(0, 0, -1), 0, new THREE.Vector3(0, 0, 1.4 * move), 0.07);
    bladeZ.position.set(2.2 * (1 - q), 0, 0);
    bZ = q * (1 - back);
    curves = [paraUp3];
    curveA = seg(t, T.upCut - 0.15, T.upCut + 0.1) * (1 - back);
  } else if (t < T.ruled) {
    const q = seg(t, T.turn, T.turnCut),
      back = seg(t, T.ruled - 0.3, T.ruled),
      move = seg(t, T.turnCut, T.turnCut + 0.6) * (1 - back);
    cutPair(new THREE.Vector3(-1, 0, 0), 0, new THREE.Vector3(1.4 * move, 0, 0), 0.07);
    bladeX.position.set(0, 0, 2.2 * (1 - q));
    bX = q * (1 - back);
    curves = [paraDn3];
    colour = BLUE;
    curveA = seg(t, T.turnCut - 0.15, T.turnCut + 0.1) * (1 - back);
  } else {
    keptA = 1 - seg(t, T.rodsEnd, T.bare + 0.3) + seg(t, T.fuse, T.fuse + 0.5);
    rodsA = 1 - seg(t, T.fuse + 0.3, T.blade - 0.05);
  }
  setAlpha(kept, clamp(keptA));
  setAlpha(removed, removedA);
  setBlade(bladeH, bH);
  setBlade(bladeZ, bZ);
  setBlade(bladeX, bX);
  setCurves(curves, colour, curveA, halo);
  setRods(t, rodsA);
  const u = (t - T.snap) / 0.75;
  shock.visible = !window.__QA && u >= 0 && u < 1;
  if (shock.visible) {
    shock.scale.setScalar(0.3 + 5.2 * ez(u));
    shock.material.opacity = 0.75 * (1 - u);
  }
}

// ---------------------------------------------------------------- framing: the whole model stays between headline and card
// Screen window (1080 x 1920 px) for every visible mesh. The headline ends at y = 426 and the card starts at CARD.y.
const FIT = { top: 458, bottom: CARD.y - 32, half: 506, maxScale: 1.3, cy: 790, rate: 30 };
function bounds() {
  const b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
  const v = new THREE.Vector3();
  scene.updateMatrixWorld(true);
  scene.traverseVisible((o) => {
    if (!o.isMesh || o.userData.decor) return;
    const pos = o.geometry.attributes.position,
      planes = o.material.clippingPlanes,
      stride = pos.count > 5000 ? 5 : 1; // the dense shell; its outline is also covered by the rim and curve tubes
    for (let i = 0; i < pos.count; i += stride) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      if (planes && planes.some((p) => p.distanceToPoint(v) < 0)) continue;
      const [x, y] = project(v);
      b.x0 = Math.min(b.x0, x);
      b.x1 = Math.max(b.x1, x);
      b.y0 = Math.min(b.y0, y);
      b.y1 = Math.max(b.y1, y);
    }
  });
  return b;
}
// circular filters (the video loops): pick = Math.min over +-r samples, then two box blurs that stay inside that reach
const around = (a, i, r) =>
  Array.from({ length: 2 * r + 1 }, (_, k) => a[(i + k - r + a.length) % a.length]);
const blur = (a, r) => a.map((_, i) => around(a, i, r).reduce((x, y) => x + y, 0) / (2 * r + 1));
// screen-space similarity about (540, FIT.cy): X' = 540 + s (X - 540), Y' = cy + s (Y - cy) + dy
function reframe(s, dy) {
  const k = FIT.cy - 960;
  cam.updateProjectionMatrix();
  cam.projectionMatrix.premultiply(
    new THREE.Matrix4().set(s, 0, 0, 0, 0, s, 0, (k * (s - 1) - dy) / 960, 0, 0, 1, 0, 0, 0, 0, 1),
  );
}
let FRAMING = null;
function solveFraming() {
  const n = Math.round(DUR * FIT.rate);
  const box = Array.from({ length: n }, (_, i) => {
    const t = i / FIT.rate;
    applyCam(t);
    world(t);
    return bounds();
  });
  const need = box.map((b) =>
    Math.min(
      FIT.maxScale,
      (FIT.bottom - FIT.top) / (b.y1 - b.y0),
      FIT.half / Math.max(540 - b.x0, b.x1 - 540),
    ),
  );
  const floor = need.map((_, i) => Math.min(...around(need, i, 18))); // start zooming out 0.6 s early
  const scale = blur(blur(floor, 8), 8);
  const lo = box.map((b, i) => FIT.top - (FIT.cy + scale[i] * (b.y0 - FIT.cy)));
  const hi = box.map((b, i) => FIT.bottom - (FIT.cy + scale[i] * (b.y1 - FIT.cy)));
  // start mid-window, then pull the path taut: average with the neighbours, push back inside [lo, hi], repeat
  let shift = blur(
    blur(
      lo.map((v, i) => (v + hi[i]) / 2),
      8,
    ),
    8,
  );
  for (let k = 0; k < 600; k++)
    shift = blur(shift, 1).map((v, i) => Math.min(hi[i], Math.max(lo[i], v)));
  FRAMING = { scale, shift };
  if (window.__QA) window.__FRAMING = FRAMING;
}
function frame(t) {
  const x = t * FIT.rate,
    n = FRAMING.scale.length,
    i = Math.floor(x) % n,
    j = (i + 1) % n,
    f = x - Math.floor(x);
  reframe(lerp(FRAMING.scale[i], FRAMING.scale[j], f), lerp(FRAMING.shift[i], FRAMING.shift[j], f));
}

// ---------------------------------------------------------------- 2D layer: titles
// Text and plots are swapped on one frame (never two at once, never an empty frame); the new one arrives at 60 % and settles.
const SWAP = 0.18;
const arrive = (t, a) => (a <= 0 ? 1 : 0.6 + 0.4 * ez((t - a) / SWAP));
const current = (list, t) => list.reduce((c, x) => (t >= x.a ? x : c), list[0]);
const INTER = "Inter, KaTeX_SansSerif";
function label(s, x, y, size, colour, a, weight = 800, maxW = 960) {
  if (a <= 0.003) return;
  ctx.save();
  ctx.font = `${weight} ${size}px ${INTER}`;
  const w0 = ctx.measureText(s).width;
  const sz = w0 > maxW ? Math.floor((size * maxW) / w0) : size;
  ctx.font = `${weight} ${sz}px ${INTER}`;
  ctx.globalAlpha = a;
  ctx.fillStyle = colour;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, y);
  const w = ctx.measureText(s).width;
  ctx.restore();
  rec(s, x, y, w, sz, a);
}
const HOOK = { l1: "What shape is hiding", l2: "in the exact middle?", c: RED };
const TITLES = [
  { a: 0, ...HOOK },
  { a: T.snap, l1: "Dead center:", l2: "two straight lines", c: PURPLE },
  { a: T.below + 0.12, l1: "Below it, the curves", l2: "turn by 90°", c: BLUE },
  { a: T.up, l1: "Slice it upright:", l2: "a parabola", c: RED },
  { a: T.turn, l1: "Turn the blade:", l2: "it bends the other way", c: BLUE },
  { a: T.ruled, l1: "This curved shape is", l2: "made of straight lines", c: PURPLE },
  { a: T.blade + 0.15, ...HOOK },
];
function drawTitles(t) {
  // pale veil behind the headline
  const g = ctx.createLinearGradient(0, 0, 0, 460);
  g.addColorStop(0, "rgba(250,248,255,.80)");
  g.addColorStop(0.72, "rgba(250,248,255,.60)");
  g.addColorStop(1, "rgba(250,248,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1080, 460);
  const c = current(TITLES, t),
    a = arrive(t, c.a),
    u = c.a <= 0 ? 1 : (t - c.a) / 0.4; // frame 0 is at rest, so the loop seam has no jump
  const pop = 1 + 0.04 * (1 - ez(u)),
    drop = -18 * (1 - backOut(u, 1.4));
  ctx.save();
  ctx.translate(540, 330);
  ctx.scale(pop, pop);
  ctx.translate(-540, -330 + drop);
  label(c.l1, 540, 282, 74, INK, a, 800, 940);
  label(c.l2, 540, 378, 84, c.c, a, 800, 940);
  ctx.restore();
}

// ---------------------------------------------------------------- 2D layer: the glass card
const CX = CARD.x + 205,
  CY = CARD.y + CARD.h / 2,
  HALF = 138,
  U = 48,
  TX = CARD.x + 655,
  TW = 510;
const topPx = ([x, z]) => [CX + U * x, CY + U * z]; // top view: screen up = +y = −z of the scene
const AX = 106; // height of the x axis in the two upright plots
const upPx = (s) => [CX + U * s, CY + AX - s * s * 28]; // vertical cut z = x²
const dnPx = (s) => [CX - U * s, CY - AX + s * s * 28]; // vertical cut z = −y², y = −(scene z)
const SAMPLES = Array.from({ length: 121 }, (_, i) => -L + (2 * L * i) / 120);
function stroke(pts, colour, width, a, blur = 0, dash = null) {
  V.glow(pts, colour, width, a, blur, dash);
}
function axes(a, ax = CY) {
  stroke(
    [
      [CX - HALF, ax],
      [CX + HALF, ax],
    ],
    "rgba(20,33,61,.34)",
    3,
    a,
  );
  stroke(
    [
      [CX, CY - HALF + 8],
      [CX, CY + HALF - 8],
    ],
    "rgba(20,33,61,.34)",
    3,
    a,
  );
}
function plotClip(fn) {
  ctx.save();
  rrect(CX - HALF, CY - HALF, 2 * HALF, 2 * HALF, 24);
  ctx.clip();
  fn();
  ctx.restore();
}
// equation in the maths fonts; "^2" raises the following digit
function equation(s, x, y, size, colour, a) {
  if (a <= 0.003) return;
  const parts = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "^") parts.push({ ch: s[++i], sup: true });
    else parts.push({ ch: s[i], sup: false });
  }
  const font = (p) =>
    /[xyzh]/.test(p.ch)
      ? `italic ${size}px KaTeX_Math`
      : `${p.sup ? size * 0.66 : size}px KaTeX_Main`;
  ctx.save();
  let w = 0;
  for (const p of parts) {
    ctx.font = font(p);
    p.w = ctx.measureText(p.ch).width;
    w += p.w;
  }
  ctx.globalAlpha = a;
  ctx.fillStyle = colour;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  let px = x - w / 2;
  for (const p of parts) {
    ctx.font = font(p);
    ctx.fillText(p.ch, px, p.sup ? y - size * 0.3 : y);
    px += p.w;
  }
  ctx.restore();
  rec(s, x, y, w, size, a);
}
function cardText(a, name, colour, eq, note, noteIsEq) {
  if (a <= 0.003) return;
  label(name, TX, CY - 92, 62, colour, a, 800, TW);
  equation(eq, TX, CY + 4, 60, INK, a);
  if (noteIsEq) equation(note, TX, CY + 92, 56, INK, a);
  else label(note, TX, CY + 92, 46, "rgba(20,33,61,.82)", a, 600, TW);
}
function drawHorizontalCard(t, a) {
  const q = qOf(t);
  plotClip(() => {
    axes(a);
    const dashed = "rgba(20,33,61,.30)";
    for (const sg of [1, -1])
      stroke(
        [
          [-3, -3 * sg],
          [3, 3 * sg],
        ].map(topPx),
        dashed,
        3,
        a * (Math.abs(q) < 0.02 ? 0 : 0.8),
        0,
        [12, 12],
      );
    // below the middle: the first pair stays as a ghost, so the quarter turn is visible
    const ghost = t > T.belowCut && t < T.up ? seg(t, T.belowCut + 0.1, T.belowCut + 0.5) : 0;
    if (ghost > 0) for (const pl of cutQ(Q0, 3.3)) stroke(pl.map(topPx), RED, 5, 0.3 * ghost * a);
    for (const pl of cutQ(Math.abs(q) < 1e-4 ? 0 : q, 3.3))
      stroke(pl.map(topPx), colourOfQ(q), 8, a, 14);
  });
}
// the upright cuts: a faint outline is there from the swap, the solid curve takes over when the flying one lands
function drawUprightCard(t, a, flat, colour, axisY, land) {
  plotClip(() => {
    axes(a, axisY);
    const pts = SAMPLES.map(flat);
    stroke(pts, colour, 5, 0.34 * a);
    stroke(pts, colour, 8, a * seg(t, land, land + 0.2), 14);
  });
}
function drawRuledCard(t, a) {
  plotClip(() => {
    axes(a * (1 - seg(t, T.rodsStart, T.rodsStart + 0.6)));
    RODS.forEach((r, i) => {
      const p = i === RULER ? seg(t, T.ruler + 0.7, T.ruler + 1.05) : ez(rodP(i, t));
      const A = topPx([r.A[0], r.A[2]]),
        B = topPx([r.B[0], r.B[2]]),
        M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2],
        colour = r.fam === 0 ? RED : BLUE;
      stroke([A, B], colour, 3, 0.22 * a); // where the sticks will land
      if (p <= 0.001) return;
      stroke(
        [A, B].map((P) => [M[0] + (P[0] - M[0]) * p, M[1] + (P[1] - M[1]) * p]),
        colour,
        i === RULER && t < T.rodsStart + 0.5 ? 8 : 4,
        a,
      );
    });
  });
}
const CARDS = [
  { a: 0, text: ["hyperbola", RED, "x^2 − y^2 = h", "not two parabolas"] },
  { a: T.snap, text: ["two lines", PURPLE, "x^2 − y^2 = 0", "y = ±x", true] },
  { a: T.below + 0.2, text: ["hyperbola", BLUE, "x^2 − y^2 = −h", "turned by 90°"] },
  { a: T.up, text: ["parabola", RED, "z = x^2", "cut along y = 0"] },
  { a: T.turn, text: ["parabola", BLUE, "z = −y^2", "cut along x = 0"] },
  { a: T.ruled, text: ["all straight", PURPLE, "z = (x−y)(x+y)", "doubly ruled"] },
  { a: T.blade, text: ["hyperbola", RED, "x^2 − y^2 = h", "not two parabolas"] },
];
const PLOTS = [
  { a: 0, draw: drawHorizontalCard },
  { a: T.up, draw: (t, a) => drawUprightCard(t, a, upPx, RED, CY + AX, T.upCut + 0.85) },
  { a: T.turn, draw: (t, a) => drawUprightCard(t, a, dnPx, BLUE, CY - AX, T.turnCut + 0.85) },
  { a: T.ruled, draw: drawRuledCard },
  { a: T.blade, draw: drawHorizontalCard },
];
function drawCard(t) {
  const plot = current(PLOTS, t),
    words = current(CARDS, t);
  plot.draw(t, arrive(t, plot.a));
  cardText(arrive(t, words.a), ...words.text);
}

// ---------------------------------------------------------------- 2D layer: the curve leaves the solid and lands on the card
const FLIGHTS = [
  { t0: T.snap + 0.3, kind: "q", q: 0, colour: PURPLE },
  { t0: T.belowCut + 0.45, kind: "q", q: -Q0, colour: BLUE },
  { t0: T.upCut + 0.25, kind: "up", colour: RED },
  { t0: T.turnCut + 0.25, kind: "dn", colour: BLUE },
  { t0: T.blade + 0.75, kind: "q", q: Q0, colour: RED },
];
function drawFlights(t) {
  for (const F of FLIGHTS) {
    const u = (t - F.t0) / 0.7;
    if (u <= 0 || u >= 1.25) continue;
    const f = ez(clamp(u)),
      a = u < 1 ? seg(u, 0, 0.12) : 1 - (u - 1) / 0.25;
    let pairs;
    if (F.kind === "q")
      pairs = cutQ(F.q, null).map((pl) =>
        pl.map(([x, z]) => [project(new THREE.Vector3(x, K * F.q, z)), topPx([x, z])]),
      );
    else {
      const three = F.kind === "up" ? paraUp3 : paraDn3,
        flat = F.kind === "up" ? upPx : dnPx;
      pairs = [three.map((p, i) => [project(p), flat(-L + (2 * L * i) / 120)])];
    }
    for (const pl of pairs) {
      const pts = pl.map(([s, d]) => [
        lerp(s[0], d[0], f),
        lerp(s[1], d[1], f) - 90 * Math.sin(Math.PI * f),
      ]);
      stroke(pts, "rgba(255,255,255,.9)", 17, 0.75 * a);
      stroke(pts, F.colour, 9, a, 22);
    }
  }
}

document.fonts.load("800 80px Inter");
document.fonts.load("600 50px Inter");
solveFraming();
const card = document.getElementById("card");
V.run((t) => {
  if (t >= DUR) t -= DUR;
  applyCam(t);
  frame(t);
  world(t);
  renderer.render(scene, cam);
  renderer.getContext().finish();
  card.style.opacity = "1";
  // a short white breath on the exact-middle cut
  if (t >= T.snap && t < T.snap + 0.6) {
    const g = ctx.createRadialGradient(540, 790, 0, 540, 790, 760);
    const al = 0.55 * Math.exp(-(t - T.snap) / 0.13);
    g.addColorStop(0, `rgba(255,255,255,${al})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1080, 1920);
  }
  drawTitles(t);
  drawCard(t);
  drawFlights(t);
});
document.fonts.ready.then(() =>
  window.dispatchEvent(new CustomEvent("hf-seek", { detail: { time: window.__lastSeek || 0 } })),
);
window.addEventListener("hf-seek", (e) => (window.__lastSeek = e.detail.time));
