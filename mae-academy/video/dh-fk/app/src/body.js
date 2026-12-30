// Procedural machined bodies. Every link mesh lives in the LOCAL space of its parent node and is generated between the
// node origin (0,0,0) and the child attachment point, so a detached limb is impossible by construction.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
const V = (x, y, z) => new THREE.Vector3(x, y, z),
  UY = V(0, 1, 0);
const STEEL = { color: 0xd3dbe6, metalness: 0.35, roughness: 0.36 },
  MID = { color: 0x9aa8bb, metalness: 0.45, roughness: 0.34 },
  DARK = { color: 0x3f4d61, metalness: 0.4, roughness: 0.42 },
  CHROME = { color: 0xe8edf4, metalness: 0.9, roughness: 0.16 };
// tapered rounded bar from x=0 (radius r0) to x=L (radius r1), thickness t, centred on z
function bar(L, r0, r1, t) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r0, Math.PI / 2, (3 * Math.PI) / 2, false);
  s.lineTo(L, -r1);
  s.absarc(L, 0, r1, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(0, r0);
  const b = Math.min(t * 0.16, 0.012),
    g = new THREE.ExtrudeGeometry(s, {
      depth: t - 2 * b,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelOffset: -b,
      bevelSegments: 3,
      curveSegments: 28,
    });
  g.translate(0, 0, -(t - 2 * b) / 2);
  return g;
}
// machined relief pocket (dark inlay) on both faces of a bar
const pocket = (L, r0, r1, t) => {
  const a = r0 * 1.5,
    l = L - a - r1 * 1.5;
  if (l < 0.05) return null;
  const g = bar(l, r0 * 0.36, r1 * 0.36, t + 0.006);
  g.translate(a, 0, 0);
  return g;
};
const cyl = (r0, r1, h, axis = "z") => {
  const c = Math.min(h * 0.12, r0 * 0.12, 0.012);
  // lathe with chamfered rims: machined edge highlight
  const g = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, -h / 2),
      new THREE.Vector2(r0 - c, -h / 2),
      new THREE.Vector2(r0, -h / 2 + c),
      new THREE.Vector2(r1, h / 2 - c),
      new THREE.Vector2(r1 - c, h / 2),
      new THREE.Vector2(0, h / 2),
    ],
    56,
  );
  g.computeVertexNormals();
  const flat = g.toNonIndexed();
  creased(flat);
  if (axis === "z") flat.rotateX(Math.PI / 2);
  if (axis === "x") flat.rotateZ(-Math.PI / 2);
  return flat;
};
// smooth around the circumference, hard at rims: recompute normals per lathe band
function creased(g) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    a = V(0, 0, 0),
    b = V(0, 0, 0),
    c = V(0, 0, 0);
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    const f = b.clone().sub(a).cross(c.clone().sub(a)).normalize(),
      rad = Math.hypot(f.x, f.z);
    [a, b, c].forEach((v, k) => {
      const r = Math.hypot(v.x, v.z);
      if (r < 1e-6 || rad < 1e-6) n.setXYZ(i + k, 0, Math.sign(f.y) || 1, 0);
      else n.setXYZ(i + k, (v.x / r) * rad, f.y, (v.z / r) * rad);
    });
  }
}
const box = (x, y, z, r = 0.01) =>
  new RoundedBoxGeometry(x, y, z, 3, Math.min(r, x / 3, y / 3, z / 3));

export class Body {
  constructor(nodes) {
    this.nodes = nodes;
    this.parts = [];
  }
  // tag: J = follows frame opacity of `node` (or `of`), L = link between node and node+1
  add(node, geo, m, o = {}) {
    if (!geo) return null;
    const mat = new THREE.MeshStandardMaterial({ ...m, transparent: false }),
      mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    if (o.at) mesh.position.set(...o.at);
    if (o.rx) mesh.rotation.x = o.rx;
    if (o.rz) mesh.rotation.z = o.rz;
    // depth pre-pass twin: ghosts show one clean translucent skin instead of their insides
    const pre = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }),
    );
    pre.renderOrder = 1;
    mesh.renderOrder = 2;
    mesh.add(pre);
    this.nodes[node].add(mesh);
    const part = {
      mesh,
      pre,
      mat,
      node,
      tag: o.tag ?? "J",
      of: o.of ?? node,
      base: mat.color.clone(),
    };
    this.parts.push(part);
    return part;
  }
  housing(node, r, h, o = {}) {
    const at = o.at ?? [0, 0, 0],
      ax = o.rx ? { rx: o.rx } : {},
      dir = V(0, 0, 1).applyEuler(new THREE.Euler(o.rx ?? 0, 0, 0)),
      off = (k) => [at[0] + dir.x * k, at[1] + dir.y * k, at[2] + dir.z * k],
      c = { of: o.of, tag: "J", ...ax };
    this.add(node, cyl(r, r, h * 0.62), MID, { ...c, at });
    for (const s of [-1, 1])
      this.add(node, cyl(r * 1.08, r * 1.08, h * 0.16), DARK, { ...c, at: off(s * h * 0.4) });
    this.add(node, cyl(r * 0.42, r * 0.42, h * 1.06), CHROME, { ...c, at });
  }
}
const GHOST = new THREE.Color(0xaab6c6);
export function setOpacity(part, op) {
  const { mesh, pre, mat, base } = part,
    solid = op > 0.985;
  mesh.visible = op > 0.004;
  if (mat.transparent === solid) {
    mat.transparent = !solid;
    mat.needsUpdate = true;
  }
  mat.opacity = solid ? 1 : op;
  mat.color.copy(base).lerp(GHOST, solid ? 0 : Math.min(1, (1 - op) * 0.8));
  pre.visible = !solid;
  mesh.castShadow = op > 0.55;
}
const LINKS = {
  planar(b, def) {
    const r = 0.095;
    b.add(0, cyl(0.24, 0.21, 0.05), DARK, { at: [0, 0, -0.35] });
    b.add(0, cyl(0.15, 0.12, 0.25), MID, { at: [0, 0, -0.2] });
    for (let i = 1; i <= def.n; i++) {
      b.housing(i, r, 0.21);
      const last = i === def.n,
        L = last ? 0.17 : def.rows[i].a,
        t = 0.1 - 0.012 * (i % 2);
      b.add(i, bar(L, 0.075, last ? 0.045 : 0.068, t), STEEL, { tag: last ? "J" : "L" });
      if (!last) b.add(i, pocket(L, 0.075, 0.068, t), DARK, { tag: "L" });
      if (last)
        for (const s of [-1, 1])
          b.add(i, box(0.1, 0.024, 0.06), DARK, { at: [0.25, s * 0.042, 0] });
    }
  },
  scara(b, def) {
    const [, r2, r3] = def.rows,
      L1 = def.rows[0].d;
    b.add(0, cyl(0.15, 0.135, 0.035), DARK, { at: [0, 0, 0.0175] });
    b.add(0, cyl(0.078, 0.068, L1 - 0.09), MID, { at: [0, 0, 0.03 + (L1 - 0.09) / 2], tag: "L" });
    b.housing(1, 0.076, 0.13);
    b.add(1, bar(r2.a, 0.062, 0.054, 0.075), STEEL, { tag: "L" });
    b.add(1, pocket(r2.a, 0.062, 0.054, 0.075), DARK, { tag: "L" });
    b.housing(2, 0.064, 0.115);
    b.add(2, bar(r3.a, 0.053, 0.046, 0.066), STEEL, { tag: "L" });
    b.add(2, pocket(r3.a, 0.053, 0.046, 0.066), DARK, { tag: "L" });
    // quill sleeve (fixed to link 2) and the sliding quill shaft (link 3, Z3 points down)
    b.add(2, cyl(0.056, 0.056, 0.13), DARK, { at: [r3.a, 0, 0.01], of: 3 });
    b.add(3, cyl(0.021, 0.021, 0.4), CHROME, { at: [0, 0, -0.14] });
    b.add(3, cyl(0.032, 0.032, 0.022), DARK, { at: [0, 0, -0.33] });
    b.add(4, cyl(0.04, 0.034, 0.03), MID, { at: [0, 0, -0.075] });
    for (const s of [-1, 1])
      b.add(4, box(0.014, 0.026, 0.05, 0.004), DARK, { at: [s * 0.022, 0, -0.112] });
  },
  puma(b, def) {
    const a2 = def.rows[2].a,
      d3 = def.rows[2].d,
      a3 = def.rows[3].a,
      d4 = def.rows[3].d,
      G = -1.3;
    // round base pedestal and vertical column up to the shoulder
    b.add(0, cyl(0.31, 0.29, 0.06), DARK, { at: [0, 0, G + 0.03] });
    b.add(0, cyl(0.24, 0.2, 0.09), MID, { at: [0, 0, G + 0.1] });
    b.add(0, cyl(0.15, 0.135, 0.98), STEEL, { at: [0, 0, G + 0.62] });
    b.add(0, cyl(0.17, 0.17, 0.04), DARK, { at: [0, 0, -0.2] });
    // node 1: turret + shoulder cylinder lying along Y0 (axis Z2)
    b.add(1, cyl(0.16, 0.155, 0.1), MID, { at: [0, 0, -0.13] });
    b.add(1, cyl(0.15, 0.15, 0.36, "y"), STEEL, { at: [0, -0.03, 0], tag: "J" });
    b.add(1, cyl(0.158, 0.158, 0.035, "y"), DARK, { at: [0, -0.2, 0] });
    // node 2: shoulder hub out to the lateral offset d3, then the upper arm a2
    b.add(2, cyl(0.125, 0.125, d3 - 0.13), DARK, { at: [0, 0, 0.15 + (d3 - 0.13) / 2] });
    b.add(2, bar(a2, 0.135, 0.095, 0.13), STEEL, { at: [0, 0, d3], tag: "L" });
    b.add(2, pocket(a2, 0.135, 0.095, 0.13), DARK, { at: [0, 0, d3], tag: "L" });
    b.add(2, cyl(0.09, 0.09, 0.17), DARK, { at: [0, 0, d3] });
    // node 3: elbow housing, elbow offset a3, forearm d4 along +Y3
    b.housing(3, 0.1, 0.21);
    b.add(3, bar(a3, 0.085, 0.078, 0.12), STEEL, { tag: "L" });
    b.add(3, cyl(0.078, 0.052, d4 - 0.1, "y"), STEEL, { at: [a3, (d4 - 0.1) / 2, 0], tag: "L" });
    b.add(3, cyl(0.084, 0.084, 0.035, "y"), DARK, { at: [a3, 0.1, 0], tag: "L" });
    // nodes 4-6: 3-axis spherical wrist, all origins at the wrist centre
    b.add(4, cyl(0.056, 0.056, 0.06), DARK, { at: [0, 0, -0.1] });
    for (const s of [-1, 1])
      b.add(4, box(0.075, 0.022, 0.12, 0.008), MID, { at: [0, s * 0.052, -0.02] });
    b.add(5, cyl(0.04, 0.04, 0.09), CHROME);
    b.add(6, cyl(0.03, 0.034, 0.07), MID, { at: [0, 0, 0.055] });
    b.add(6, cyl(0.05, 0.05, 0.022), DARK, { at: [0, 0, 0.1] });
    b.add(6, box(0.018, 0.02, 0.05, 0.004), DARK, { at: [0.022, 0, 0.133] });
    b.add(6, box(0.018, 0.02, 0.05, 0.004), DARK, { at: [-0.022, 0, 0.133] });
  },
  gen(b, def) {
    // generic link: housings on skew axes, bar along the common perpendicular a_{i-1}, shaft d_i along Z_i
    b.housing(0, 0.1, 0.27);
    for (let i = 1; i <= def.n; i++) {
      const r = def.rows[i - 1];
      b.add(i - 1, bar(r.a, 0.075, 0.075, 0.09), STEEL, { tag: "L" });
      b.add(i - 1, pocket(r.a, 0.075, 0.075, 0.09), DARK, { tag: "L" });
      b.housing(i - 1, 0.1, 0.27, { at: [r.a, 0, 0], rx: r.al, of: i });
      const c = V(0, 0, 1)
        .applyEuler(new THREE.Euler(r.al, 0, 0))
        .multiplyScalar(r.d / 2);
      if (r.d > 0)
        b.add(i - 1, cyl(0.04, 0.04, r.d), CHROME, {
          at: [r.a + c.x, c.y, c.z],
          rx: r.al,
          tag: "L",
        });
      if (i === (def.stub ?? def.n)) {
        b.add(i, cyl(0.075, 0.075, 0.1), MID);
        b.add(i, bar(0.3, 0.05, 0.035, 0.055), STEEL);
      }
    }
  },
  revj(b) {
    b.add(0, cyl(0.36, 0.34, 0.06), DARK, { at: [0, 0, -0.42] });
    b.add(0, cyl(0.22, 0.2, 0.33), MID, { at: [0, 0, -0.225] });
    b.add(1, cyl(0.225, 0.225, 0.05), DARK, { at: [0, 0, -0.025] });
    b.add(1, cyl(0.19, 0.19, 0.1), STEEL, { at: [0, 0, 0.04] });
    b.add(1, bar(0.56, 0.14, 0.085, 0.085), STEEL, { at: [0, 0, 0.06] });
    b.add(1, pocket(0.56, 0.14, 0.085, 0.085), DARK, { at: [0, 0, 0.06] });
    b.add(1, cyl(0.07, 0.07, 0.17), CHROME, { at: [0, 0, 0.05] });
  },
  prisj(b) {
    b.add(0, box(0.86, 0.46, 0.07, 0.02), DARK, { at: [0, 0, -0.415] });
    b.add(0, box(0.66, 0.3, 0.05, 0.015), MID, { at: [0, 0, -0.36] });
    for (const s of [-1, 1]) b.add(0, cyl(0.036, 0.036, 1.28), CHROME, { at: [s * 0.2, 0, 0.28] });
    b.add(0, box(0.62, 0.2, 0.07, 0.02), DARK, { at: [0, 0, 0.93] });
    b.add(1, box(0.62, 0.32, 0.2, 0.02), STEEL);
    for (const s of [-1, 1]) b.add(1, cyl(0.066, 0.066, 0.25), DARK, { at: [s * 0.2, 0, 0] });
    b.add(1, box(0.18, 0.345, 0.11, 0.01), DARK);
  },
};
export function buildBody(def, nodes) {
  const b = new Body(nodes);
  LINKS[def.skin](b, def);
  return b;
}
export { cyl, box, bar, STEEL, MID, DARK, CHROME, UY };
