// Procedural narrow-body airliner (A320-sized proportions), nose +x, up +y, CG at the origin.
// Fuselage: lofted cross-sections with a painted livery. Wings / tail: lofted NACA sections. 12 units = 37.6 m.
import * as THREE from "./three.module.min.js";

export const UNITS_PER_METRE = 12 / 37.6;
const R = 0.63; // cabin radius
const NOSE = 6,
  NOSE0 = 4.1,
  TAIL0 = -2.4,
  TAIL = -6;
const lerp = (a, b, f) => a + (b - a) * f;
const DEG = Math.PI / 180;

// ---------- fuselage cross-section at station x: radius and centre height
function section(x) {
  if (x > NOSE0) {
    const s = (x - NOSE0) / (NOSE - NOSE0);
    return { r: R * Math.pow(Math.max(0, 1 - Math.pow(s, 2.1)), 0.62), cy: -0.14 * s * s };
  }
  if (x < TAIL0) {
    const s = (TAIL0 - x) / (TAIL0 - TAIL);
    return { r: R * (1 - 0.9 * Math.pow(s, 1.55)), cy: 0.43 * Math.pow(s, 1.6) };
  }
  return { r: R, cy: 0 };
}

// theta is measured from the belly: 0 bottom, PI/2 the +z side, PI top
function fuselageGeometry() {
  const NX = 200,
    NT = 96,
    pos = [],
    uv = [],
    idx = [];
  for (let i = 0; i <= NX; i++) {
    const x = lerp(TAIL, NOSE, (1 - Math.cos((Math.PI * i) / NX)) / 2);
    const { r, cy } = section(x);
    for (let j = 0; j <= NT; j++) {
      const th = (2 * Math.PI * j) / NT;
      pos.push(x, cy - r * Math.cos(th), r * Math.sin(th));
      uv.push((x - TAIL) / (NOSE - TAIL), j / NT);
    }
  }
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < NT; j++) {
      const a = i * (NT + 1) + j,
        b = a + NT + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------- livery painted in (x, theta) space
function liveryTexture() {
  const W = 4096,
    H = 1024;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const k = c.getContext("2d");
  const X = (x) => ((x - TAIL) / (NOSE - TAIL)) * W;
  const Y = (th) => (1 - th / (2 * Math.PI)) * H;
  const PXU = W / (NOSE - TAIL),
    PYU = H / (2 * Math.PI * R); // pixels per unit along / around
  k.fillStyle = "#EEF1F8";
  k.fillRect(0, 0, W, H);
  // both sides: side = +1 (+z) or -1 (mirrored about the top)
  for (const side of [1, -1]) {
    const T = (th) => Y(side > 0 ? th : 2 * Math.PI - th);
    const band = (fill, pts) => {
      k.fillStyle = fill;
      k.beginPath();
      pts.forEach(([x, th], i) => (i ? k.lineTo(X(x), T(th)) : k.moveTo(X(x), T(th))));
      k.closePath();
      k.fill();
    };
    const curve = (fn, x0, x1) =>
      Array.from({ length: 61 }, (_, i) => {
        const x = lerp(x0, x1, i / 60);
        return [x, fn(x)];
      });
    // navy belly
    band("#111A3A", [...curve(() => 0.3 * Math.PI, TAIL, 4.6), [5.5, 0], [TAIL, 0]]);
    // blue-to-purple sweep that climbs into the tail
    const sweepLo = (x) =>
      0.33 * Math.PI + 0.62 * Math.PI * Math.pow(Math.max(0, (-1.2 - x) / 4.8), 1.7);
    const grad = k.createLinearGradient(X(TAIL), 0, X(4.8), 0);
    grad.addColorStop(0, "#B026FF");
    grad.addColorStop(0.55, "#4A5BFF");
    grad.addColorStop(1, "#0088FF");
    band(grad, [
      ...curve((x) => sweepLo(x) + 0.055 * Math.PI, TAIL, 4.8),
      ...curve(sweepLo, TAIL, 4.8).reverse(),
    ]);
    band("#111A3A", [
      ...curve((x) => sweepLo(x) - 0.012 * Math.PI, TAIL, -1.4),
      ...curve(() => 0, TAIL, -1.4).reverse(),
    ]);
    // cabin windows
    for (let x = -2.85; x <= 3.7; x += 0.215) {
      if (Math.abs(x - 0.15) < 0.12) continue; // over-wing exit
      const cx = X(x),
        cy = T(0.5 * Math.PI + 0.19);
      k.fillStyle = "#8C97AE";
      k.beginPath();
      k.roundRect(cx - 0.064 * PXU, cy - 0.09 * PYU, 0.128 * PXU, 0.18 * PYU, 0.05 * PXU);
      k.fill();
      k.fillStyle = "#0B1430";
      k.beginPath();
      k.roundRect(cx - 0.048 * PXU, cy - 0.072 * PYU, 0.096 * PXU, 0.144 * PYU, 0.042 * PXU);
      k.fill();
    }
    // doors
    k.strokeStyle = "#7C879F";
    k.lineWidth = 5;
    for (const x of [-3.25, 3.98]) {
      k.beginPath();
      k.roundRect(
        X(x) - 0.17 * PXU,
        T(0.5 * Math.PI + 0.05) - 0.34 * PYU,
        0.34 * PXU,
        0.68 * PYU,
        26,
      );
      k.stroke();
    }
    // flight-deck glazing
    band("#1C2440", [
      [4.62, 0.66 * Math.PI],
      [4.72, 0.745 * Math.PI],
      [5.18, 0.8 * Math.PI],
      [5.44, 0.7 * Math.PI],
      [5.3, 0.63 * Math.PI],
    ]);
    band("#070B1C", [
      [5.24, 0.82 * Math.PI],
      [5.3, 0.999 * Math.PI],
      [5.56, 0.999 * Math.PI],
      [5.52, 0.73 * Math.PI],
    ]);
    band("#070B1C", [
      [4.7, 0.67 * Math.PI],
      [4.79, 0.736 * Math.PI],
      [5.15, 0.782 * Math.PI],
      [5.36, 0.702 * Math.PI],
      [5.26, 0.648 * Math.PI],
    ]);
    // lettering (rotated on the -z side so it reads from outside)
    k.save();
    k.translate(X(2.65), T(0.5 * Math.PI + 0.68));
    if (side < 0) k.rotate(Math.PI);
    k.fillStyle = "#111A3A";
    k.font = `bold ${Math.round(0.36 * PYU)}px KaTeX_Main`;
    k.textAlign = "center";
    k.textBaseline = "middle";
    k.fillText("MAE ACADEMY", 0, 0);
    k.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------- lifting surfaces: loft of NACA sections
// station: { le: Vector3, chord, t (thickness ratio), up: unit Vector3 }, chord runs toward -x
function loft(stations, from = 0, to = 1) {
  const N = 28,
    pos = [],
    uv = [],
    idx = [];
  const half = (t, x) =>
    5 *
    t *
    (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const xs = Array.from({ length: N + 1 }, (_, i) =>
    lerp(from, to, (1 - Math.cos((Math.PI * i) / N)) / 2),
  );
  const loop = [...xs.map((x) => [x, 1]).reverse(), ...xs.map((x) => [x, -1])];
  const M = loop.length;
  stations.forEach((s, i) => {
    for (const [x, sgn] of loop) {
      const p = s.le
        .clone()
        .add(new THREE.Vector3(-x * s.chord, 0, 0))
        .addScaledVector(s.up, sgn * half(s.t, x) * s.chord);
      pos.push(p.x, p.y, p.z);
      uv.push(x, i / (stations.length - 1));
    }
  });
  for (let i = 0; i < stations.length - 1; i++)
    for (let j = 0; j < M; j++) {
      const a = i * M + j,
        b = i * M + ((j + 1) % M),
        c = a + M,
        d = b + M;
      idx.push(a, c, b, b, c, d);
    }
  const last = (stations.length - 1) * M;
  for (let j = 1; j < M - 1; j++) idx.push(last, last + j, last + j + 1); // tip cap
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// main wing of one side with a blended winglet; returns { body, winglet } station lists
function wingStations(side) {
  const body = [],
    winglet = [];
  const dih = 5.2 * DEG,
    sweep = Math.tan(27 * DEG);
  const chordAt = (z) =>
    z < 2 ? lerp(2.45, 1.38, (z - 0.3) / 1.7) : lerp(1.38, 0.56, (z - 2) / 3.45);
  const up = (phi) => new THREE.Vector3(0, Math.cos(phi), -side * Math.sin(phi));
  let y = -0.36,
    z = 0.3;
  for (let i = 0; i <= 24; i++) {
    const zz = lerp(0.3, 5.45, i / 24);
    y = -0.36 + (zz - 0.3) * Math.tan(dih);
    z = zz;
    body.push({
      le: new THREE.Vector3(1.35 - (zz - 0.3) * sweep, y, side * zz),
      chord: chordAt(zz),
      t: lerp(0.13, 0.095, i / 24),
      up: up(dih),
    });
  }
  winglet.push(body[body.length - 1]);
  let x = body[body.length - 1].le.x;
  for (let i = 1; i <= 14; i++) {
    const f = i / 14,
      phi = lerp(dih, 80 * DEG, Math.min(1, f * 1.7)),
      ds = 0.075;
    y += ds * Math.sin(phi);
    z += ds * Math.cos(phi);
    x -= ds * lerp(0.6, 1.15, f);
    winglet.push({
      le: new THREE.Vector3(x, y, side * z),
      chord: lerp(0.56, 0.2, f),
      t: 0.085,
      up: up(phi),
    });
  }
  return { body, winglet };
}

const chrome = () =>
  new THREE.MeshPhysicalMaterial({ color: 0xdfe6f5, metalness: 1, roughness: 0.16 });
const paint = (color, extra = {}) =>
  new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.2,
    roughness: 0.28,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    side: THREE.DoubleSide,
    ...extra,
  });
const tubeAlong = (pts, r, mat) =>
  new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, r, 10), mat);

function engine() {
  const g = new THREE.Group();
  const axis = (pts, mat) => {
    const m = new THREE.Mesh(
      new THREE.LatheGeometry(
        pts.map(([r, x]) => new THREE.Vector2(r, x)),
        72,
      ),
      mat,
    );
    m.rotation.z = -Math.PI / 2; // lathe axis -> +x
    g.add(m);
    return m;
  };
  const shell = paint(0x172452, { metalness: 0.45, roughness: 0.22 });
  axis(
    [
      [0.27, -0.62],
      [0.33, -0.45],
      [0.41, 0],
      [0.435, 0.4],
      [0.42, 0.66],
      [0.39, 0.77],
    ],
    shell,
  );
  axis(
    [
      [0.39, 0.77],
      [0.368, 0.825],
      [0.34, 0.835],
      [0.318, 0.8],
      [0.312, 0.74],
    ],
    chrome(),
  );
  axis(
    [
      [0.312, 0.74],
      [0.3, 0.5],
      [0.3, 0.38],
    ],
    paint(0x1b2138, { metalness: 0.6 }),
  );
  axis(
    [
      [0.3, -0.62],
      [0.2, -0.98],
      [0.17, -1.0],
    ],
    paint(0x8b93a8, { metalness: 0.9, roughness: 0.35 }),
  );
  axis(
    [
      [0.14, -0.95],
      [0.001, -1.38],
    ],
    paint(0x555d72, { metalness: 0.9, roughness: 0.4 }),
  );
  const back = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, 48),
    new THREE.MeshBasicMaterial({ color: 0x03040a, side: THREE.DoubleSide }),
  );
  back.rotation.y = Math.PI / 2;
  back.position.x = 0.38;
  g.add(back);
  const blade = paint(0x9aa6c4, { metalness: 1, roughness: 0.3 });
  for (let i = 0; i < 22; i++) {
    const arm = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.22, 0.052), blade);
    b.position.y = 0.185;
    b.rotation.y = 0.6;
    arm.add(b);
    arm.rotation.x = (2 * Math.PI * i) / 22;
    arm.position.x = 0.56;
    g.add(arm);
  }
  axis(
    [
      [0.095, 0.55],
      [0.07, 0.68],
      [0.001, 0.8],
    ],
    chrome(),
  );
  return g;
}

// returns the aircraft; userData.setElevator(angle) deflects both elevators (negative = trailing edge up)
export function buildAircraft() {
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(
      fuselageGeometry(),
      paint(0xffffff, { map: liveryTexture(), side: THREE.FrontSide }),
    ),
  );
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 32),
    paint(0x111a3a, { metalness: 0.4 }),
  );
  belly.scale.set(1.75, 0.3, 0.58);
  belly.position.set(0.15, -0.44, 0);
  g.add(belly);

  const silver = paint(0xb9c2d8, { metalness: 0.65, roughness: 0.26 });
  const accent = paint(0x0088ff, { metalness: 0.35 });
  const lamp = (color, x, y, z, r = 0.045) => {
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(r, 16, 12),
      new THREE.MeshBasicMaterial({ color }),
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(r * 3.2, 16, 12),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    core.position.set(x, y, z);
    halo.position.set(x, y, z);
    g.add(core, halo);
  };
  for (const side of [1, -1]) {
    const { body, winglet } = wingStations(side);
    g.add(new THREE.Mesh(loft(body), silver), new THREE.Mesh(loft(winglet), accent));
    g.add(
      tubeAlong(
        [...body, ...winglet.slice(1)].map((s) => s.le),
        0.022,
        chrome(),
      ),
    );
    for (const z of [1.25, 2.85, 4.1]) {
      const s = body[Math.round(((z - 0.3) / 5.15) * 24)];
      const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.75, 8, 20), silver);
      pod.rotation.z = Math.PI / 2;
      pod.position.set(s.le.x - 0.92 * s.chord, s.le.y - 0.13, s.le.z);
      g.add(pod);
    }
    const e = engine();
    e.position.set(1.15, -0.77, side * 1.95);
    g.add(e);
    const pylon = new THREE.Shape(
      [
        [1.45, -0.38],
        [0.5, -0.2],
        [-0.25, -0.25],
        [0.55, -0.42],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    );
    const p = new THREE.Mesh(
      new THREE.ExtrudeGeometry(pylon, {
        depth: 0.07,
        bevelEnabled: true,
        bevelSize: 0.02,
        bevelThickness: 0.02,
      }),
      silver,
    );
    p.position.z = side * 1.95 - 0.035;
    g.add(p);
    const tip = winglet[winglet.length - 1].le;
    lamp(side > 0 ? 0x00ff99 : 0xff0044, tip.x, tip.y, tip.z);
  }

  // tailplane: fixed part (0..68 % chord) + elevator (68..100 %) hinged on the swept line
  const elevators = [];
  const red = paint(0xff0044, { emissive: 0xff0044, emissiveIntensity: 0.5 });
  const ghostMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.55,
    wireframe: false,
  });
  for (const side of [1, -1]) {
    const st = Array.from({ length: 11 }, (_, i) => {
      const f = i / 10,
        z = lerp(0.12, 2.2, f);
      return {
        le: new THREE.Vector3(
          -4.15 - (z - 0.12) * Math.tan(32 * DEG),
          0.22 + (z - 0.12) * Math.tan(6 * DEG),
          side * z,
        ),
        chord: lerp(1.3, 0.46, f),
        t: 0.095,
        up: new THREE.Vector3(0, 1, 0),
      };
    });
    g.add(new THREE.Mesh(loft(st, 0, 0.66), silver));
    g.add(
      tubeAlong(
        st.map((s) => s.le),
        0.018,
        chrome(),
      ),
    );
    const hingeAt = (s) => s.le.clone().add(new THREE.Vector3(-0.67 * s.chord, 0, 0));
    const h0 = hingeAt(st[0]),
      h1 = hingeAt(st[10]),
      axis = h1.clone().sub(h0).normalize();
    const geo = loft(st, 0.675, 1).translate(-h0.x, -h0.y, -h0.z);
    const elev = new THREE.Mesh(geo, red);
    elev.position.copy(h0);
    g.add(elev);
    const ghost = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo, 25),
      new THREE.LineBasicMaterial(ghostMat),
    );
    ghost.position.copy(h0);
    ghost.visible = false;
    g.add(ghost);
    elevators.push({ elev, ghost, axis, side });
  }

  // fin with its own gradient
  const fin = Array.from({ length: 13 }, (_, i) => {
    const f = i / 12,
      y = lerp(0.3, 2.65, f);
    return {
      le: new THREE.Vector3(-3.35 - (y - 0.3) * Math.tan(40 * DEG), y, 0),
      chord: lerp(2.2, 0.72, f),
      t: 0.09,
      up: new THREE.Vector3(0, 0, 1),
    };
  });
  const fc = document.createElement("canvas");
  fc.width = fc.height = 512;
  const fk = fc.getContext("2d"),
    fg = fk.createLinearGradient(0, 512, 512, 0);
  fg.addColorStop(0, "#111A3A");
  fg.addColorStop(0.42, "#0A55C8");
  fg.addColorStop(0.68, "#0088FF");
  fg.addColorStop(1, "#B026FF");
  fk.fillStyle = fg;
  fk.fillRect(0, 0, 512, 512);
  fk.strokeStyle = "#FFFFFF";
  fk.lineWidth = 20;
  fk.lineCap = "round";
  fk.beginPath();
  fk.moveTo(20, 420);
  fk.bezierCurveTo(200, 380, 300, 280, 500, 90);
  fk.stroke();
  const finTex = new THREE.CanvasTexture(fc);
  finTex.colorSpace = THREE.SRGBColorSpace;
  g.add(new THREE.Mesh(loft(fin), paint(0xffffff, { map: finTex, metalness: 0.3 })));
  g.add(
    tubeAlong(
      fin.map((s) => s.le),
      0.022,
      chrome(),
    ),
  );

  lamp(0xff0044, 0.2, 0.68, 0, 0.05);
  lamp(0xffffff, -6.02, 0.43, 0, 0.035);

  g.userData.setElevator = (angle, showNeutral = false) => {
    for (const e of elevators) {
      e.elev.quaternion.setFromAxisAngle(e.axis, angle * e.side);
      e.ghost.visible = showNeutral;
    }
  };
  return g;
}
