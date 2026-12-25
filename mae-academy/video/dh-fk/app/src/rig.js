import * as THREE from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { ROBOTS, worldFrames, rowAt } from "./kin.js";
import { COL, HEX, ptx, VW, VH } from "./world.js";
import { buildBody, setOpacity } from "./body.js";
const M4 = (A) => new THREE.Matrix4().set(...A[0], ...A[1], ...A[2], ...A[3]);
const Y = new THREE.Vector3(0, 1, 0);
const hex = (c) => "#" + c.toString(16).padStart(6, "0");
// sculpted axis arrow (thick shaft, crisp cone)
export function arrow(color, len, rad) {
  const g = new THREE.Group(),
    mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.42,
      metalness: 0,
      roughness: 0.55,
    });
  const hl = Math.min(len * 0.27, rad * 7),
    sh = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len - hl, 20), mat),
    hd = new THREE.Mesh(new THREE.ConeGeometry(rad * 2.7, hl, 28), mat);
  sh.position.y = (len - hl) / 2;
  hd.position.y = len - hl / 2;
  g.add(sh, hd);
  sh.layers.set(1);
  hd.layers.set(1);
  g.userData = { mat, set: (op) => arrowOp(g, mat, op) };
  return g;
}
function arrowOp(g, mat, op) {
  const solid = op > 0.985;
  g.visible = op > 0.004;
  if (mat.transparent === solid) {
    mat.transparent = !solid;
    mat.needsUpdate = true;
  }
  mat.opacity = solid ? 1 : op;
  mat.depthWrite = solid;
}
export function triad(len, rad) {
  const g = new THREE.Group(),
    a = {};
  for (const k of "XYZ") {
    const m = arrow(COL[k], len, rad);
    if (k === "X") m.rotation.z = -Math.PI / 2;
    if (k === "Z") m.rotation.x = Math.PI / 2;
    g.add(m);
    a[k] = m;
  }
  const set = (op, per) => {
    for (const k of "XYZ") a[k].userData.set(op * (per ? per(k) : 1));
  };
  return { g, a, set };
}
export class Robot {
  constructor(world, T, id, key, o = {}) {
    Object.assign(this, { w: world, T, id, key, def: ROBOTS[key], ax: o.ax ?? 0.35, o });
    this.n = this.def.n;
    this.q = Array(this.n).fill(0);
    this.lbl = [];
    this.group = new THREE.Group();
    world.scene.add(this.group);
    // strict parent-child chain: node[i] is a child of node[i-1]; its local matrix is ^{i-1}_iT
    this.nodes = [];
    let parent = this.group;
    for (let i = 0; i <= this.n; i++) {
      const nd = new THREE.Group();
      nd.matrixAutoUpdate = false;
      parent.add(nd);
      this.nodes.push(nd);
      parent = nd;
    }
    this.body = buildBody(this.def, this.nodes);
    // axis triads (world-aligned with their node, optional callout displacement)
    this.frames = [];
    const nF = this.n + 1 + (o.ghost ? 1 : 0);
    this.disp = {};
    for (let i = 0; i < nF; i++) {
      const tr = triad(this.ax, this.ax * (o.fat ?? 0.036));
      tr.g.matrixAutoUpdate = false;
      this.group.add(tr.g);
      this.frames.push(tr);
      T.def(`${id}.f${i}`, 1);
      T.def(`${id}.h${i}`, 1);
      T.def(`${id}.a${i}`, 1);
    }
    T.def(`${id}.vis`, 0);
    this.leads = {};
    this.update(0);
  }
  // draw frame i displaced by v (world) while track df{i} > 0, with a red leader line to its true origin
  callout(i, v) {
    this.disp[i] = new THREE.Vector3(...v);
    this.T.def(`${this.id}.df${i}`, 0);
    const l = new Line2(new LineGeometry(), lineMat(0xdc2626, 3, true));
    l.geometry.setPositions([0, 0, 0, 0, 0, 0.001]);
    l.layers.set(1);
    this.group.add(l);
    this.leads[i] = l;
  }
  solve(q) {
    return this.o.drive ? this.o.drive(q) : worldFrames(this.def, q);
  }
  Ol(i) {
    return new THREE.Vector3(this.W[i][0][3], this.W[i][1][3], this.W[i][2][3]);
  }
  O(i) {
    return this.Ol(i).add(this.group.position);
  }
  A(i, k) {
    const c = { X: 0, Y: 1, Z: 2 }[k];
    return new THREE.Vector3(this.W[i][0][c], this.W[i][1][c], this.W[i][2][c]);
  }
  // foot of the common perpendicular X_{i-1} on Z_i
  P(i) {
    return this.O(i - 1).addScaledVector(this.A(i - 1, "X"), this.row(i).a);
  }
  row(i) {
    return rowAt(this.def, i, this.q);
  }
  frameOp(i) {
    const g = (k, d) => this.T.get(`${this.id}.${k}`, this.t, d);
    return g(`f${i}`, 1) * g("vis", 1) * g(`h${i}`, 1);
  }
  update(t) {
    const T = this.T,
      id = this.id;
    this.t = t;
    this.q = Array.from({ length: this.n }, (_, i) => T.get(`${id}.q${i + 1}`, t, 0));
    this.W = this.solve(this.q);
    const vis = T.get(`${id}.vis`, t, 0);
    this.group.visible = vis > 0.003;
    const wm = this.W.map(M4);
    for (let i = 0; i <= this.n; i++) {
      const nd = this.nodes[i];
      if (i === 0) nd.matrix.copy(wm[0]);
      else
        nd.matrix
          .copy(wm[i - 1])
          .invert()
          .multiply(wm[i]);
      nd.matrixWorldNeedsUpdate = true;
    }
    for (let i = 0; i < this.frames.length; i++) {
      const fr = this.frames[i],
        ghost = i > this.n;
      const m = ghost
        ? wm[this.n]
            .clone()
            .multiply(new THREE.Matrix4().makeTranslation(this.o.ghostA ?? 0.6, 0, 0))
        : wm[i].clone();
      const op = ghost
        ? T.get(`${id}.fg`, t, 0) * vis
        : this.frameOp(i) * T.get(`${id}.a${i}`, t, 1);
      const k = this.disp[i] ? T.get(`${id}.df${i}`, t, 0) : 0;
      if (this.leads[i]) this.leads[i].visible = k > 0.01 && op > 0.02;
      if (k > 0.01) {
        const o0 = new THREE.Vector3().setFromMatrixPosition(m),
          d = this.disp[i].clone().multiplyScalar(k),
          o1 = o0.clone().add(d);
        m.setPosition(o1);
        this.leads[i].geometry.setPositions([...o0.toArray(), ...o1.toArray()]);
        dashFit(this.leads[i], this.w.info.wpp);
        this.leads[i].material.opacity = op;
      }
      fr.g.matrix.copy(m);
      fr.g.matrixWorldNeedsUpdate = true;
      fr.set(op, (c) => T.get(`${id}.a${i}${c}`, t, 1));
    }
    for (const p of this.body.parts) {
      const h =
        T.get(`${id}.h${Math.max(p.of, p.node)}`, t, 1) *
        (p.tag === "L" && p.node < this.n ? T.get(`${id}.h${p.node + 1}`, t, 1) : 1);
      const f =
        p.tag === "L"
          ? Math.min(T.get(`${id}.f${p.node}`, t, 1), T.get(`${id}.f${p.node + 1}`, t, 1))
          : T.get(`${id}.f${p.of}`, t, 1);
      setOpacity(p, Math.max(f, 0.25) * vis * h * T.get(`${id}.body`, t, 1));
    }
    this.group.updateMatrixWorld(true);
    if (this.group.visible)
      for (let i = 0; i <= this.n; i++) if (this.frameOp(i) > 0.3) this.w.obstacle(this.O(i), 20);
    for (const l of this.lbl) l(t);
  }
  // connectivity assertion: scene-graph node vs kinematics, link endpoint vs child joint, no hidden limb
  check() {
    if (!this.group.visible) return { err: 0, hidden: 0 };
    let err = 0,
      hidden = 0;
    const K = worldFrames(this.def, this.q);
    for (let i = 0; i <= this.n; i++) {
      const p = new THREE.Vector3().setFromMatrixPosition(this.nodes[i].matrixWorld);
      const e = new THREE.Vector3(K[i][0][3], K[i][1][3], K[i][2][3]).add(this.group.position);
      err = Math.max(err, p.distanceTo(e));
      if (i > 0) {
        // distal endpoint of link i-1, expressed in its own node, against the child joint position
        const r = this.row(i),
          tip = new THREE.Vector3(r.a, -Math.sin(r.al) * r.d, Math.cos(r.al) * r.d);
        tip.applyMatrix4(this.nodes[i - 1].matrixWorld);
        err = Math.max(err, tip.distanceTo(p));
      }
    }
    const v = this.T.get(`${this.id}.vis`, this.t, 0);
    if (v > 0.99)
      for (const p of this.body.parts) {
        // same visibility track as update(): a link body follows its distal joint
        const k = p.tag === "L" && p.node < this.n ? p.node + 1 : Math.max(p.of, p.node),
          h = Math.min(
            this.T.get(`${this.id}.h${k}`, this.t, 1),
            this.T.get(`${this.id}.h${Math.max(p.of, p.node)}`, this.t, 1),
          );
        if (h > 0.99 && (!p.mesh.visible || p.mat.opacity < 0.24)) hidden++;
      }
    return { err, hidden };
  }
  addLabel(i, local, txt, css = "", dx = 0, dy = 0) {
    const el = this.w.label(ptx(txt), css, { mk: /^[XYZ]_\{\d+\}$/.test(txt) ? txt[0] : null }),
      v = new THREE.Vector3();
    this.T.def(`${this.id}.lb${i}`, 0);
    this.lbl.push((t) => {
      v.set(...local)
        .applyMatrix4(this.frames[i].g.matrix)
        .add(this.group.position);
      this.w.place(el, v, this.frameOp(i) * this.T.get(`${this.id}.lb${i}`, t, 0), dx, dy);
    });
    return el;
  }
  // axis tip tags X_i / Y_i / Z_i
  tags(i, which = "XYZ", names = null) {
    const s = this.ax * 1.02,
      nm = names ?? { X: `X_{${i}}`, Y: `Y_{${i}}`, Z: `Z_{${i}}` },
      tip = { X: [s, 0, 0], Y: [0, s, 0], Z: [0, 0, s] };
    for (const k of which)
      this.addLabel(i, tip[k], nm[k], `color:${HEX[k + "t"] ?? HEX[k]}`, 0, -4);
  }
}
// ---------- annotations: always drawn on top of the bodies, sized in screen pixels ----------
export const lineMat = (color, w, dashed = false) => {
  const m = new LineMaterial({
    color,
    linewidth: w,
    transparent: true,
    dashed,
    dashSize: 0.06,
    gapSize: 0.04,
    depthTest: false,
  });
  m.resolution.set(VW, VH);
  return m;
};
function dashFit(l, wpp) {
  l.material.dashSize = 15 * wpp;
  l.material.gapSize = 10 * wpp;
  l.computeLineDistances();
}
function setLine(line, pts, wpp) {
  const a = [];
  for (const p of pts) a.push(p.x, p.y, p.z);
  line.geometry.setPositions(a);
  if (line.material.dashed) dashFit(line, wpp);
}
export class Anno {
  constructor(world, T, id) {
    Object.assign(this, { w: world, T, id, g: new THREE.Group(), els: [], lines: [], heads: [] });
    world.scene.add(this.g);
  }
  line(color, w = 5, dashed = false) {
    const l = new Line2(new LineGeometry(), lineMat(color, w, dashed));
    l.geometry.setPositions([0, 0, 0, 0, 0, 0.001]);
    l.renderOrder = 10;
    l.frustumCulled = false;
    l.layers.set(1);
    this.g.add(l);
    this.lines.push(l);
    return l;
  }
  head(color) {
    const h = new THREE.Mesh(
      new THREE.ConeGeometry(0.4, 1, 24),
      new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false }),
    );
    h.renderOrder = 11;
    h.layers.set(1);
    this.g.add(h);
    this.heads.push(h);
    return h;
  }
  // cone whose tip sits at p, pointing along d, `px` pixels long
  setHead(h, p, d, px) {
    const s = px * this.w.info.wpp;
    h.scale.setScalar(s);
    h.position.copy(p).addScaledVector(d, -s / 2);
    h.quaternion.setFromUnitVectors(Y, d);
  }
  lab(txt, color) {
    this.el = this.w.label(ptx(txt), `color:${color === 0x0891b2 ? "#0e7490" : hex(color)}`, {
      cls: "an",
    });
    return this.el;
  }
  op(t) {
    return this.T.get(this.id + ".o", t, 0);
  }
  p(t) {
    return this.T.get(this.id + ".p", t, 1);
  }
  begin(t) {
    const o = this.op(t);
    this.g.visible = o > 0.003;
    if (this.el) this.el.style.opacity = 0;
    for (const l of this.lines) l.material.opacity = o;
    for (const h of this.heads) h.material.opacity = o;
    return o;
  }
}
// thick swept ribbon: angle from `from` about `axis` (CCW positive), filled sector + bold arc + arrowhead
export class Arc extends Anno {
  constructor(world, T, id, c) {
    super(world, T, id);
    this.c = c;
    this.N = 48;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.N * 9), 3));
    this.fill = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        color: c.color,
        transparent: true,
        depthTest: false,
        side: THREE.DoubleSide,
      }),
    );
    this.fill.renderOrder = 9;
    this.fill.frustumCulled = false;
    this.fill.layers.set(1);
    this.g.add(this.fill);
    this.ln = this.line(c.color, c.w ?? 8);
    this.hd = this.head(c.color);
    if (c.tex) this.lab(c.tex, c.lc ?? 0xb45309);
  }
  update(t) {
    const o = this.begin(t),
      c = this.c;
    if (o < 0.003) return;
    const ctr = c.center(),
      ax = c.axis().normalize(),
      fr = c.from().normalize(),
      ang = c.ang() * this.p(t),
      r = c.r ?? 0.3,
      N = this.N,
      q = new THREE.Quaternion();
    if (Math.abs(ang) < 0.02) {
      this.g.visible = false;
      return;
    }
    const at = (u, k = 1) =>
      fr
        .clone()
        .applyQuaternion(q.setFromAxisAngle(ax, ang * u))
        .multiplyScalar(r * k)
        .add(ctr);
    const hs = Math.min(26, (Math.abs(ang) * r * 0.45) / this.w.info.wpp),
      cut = 1 - Math.min(0.9, (hs * 0.8 * this.w.info.wpp) / (Math.abs(ang) * r)),
      pts = [];
    for (let k = 0; k <= N; k++) pts.push(at((k / N) * cut));
    setLine(this.ln, pts);
    const pa = this.fill.geometry.attributes.position;
    for (let k = 0; k < N; k++) {
      const a = at(k / N),
        b = at((k + 1) / N);
      pa.setXYZ(k * 3, ctr.x, ctr.y, ctr.z);
      pa.setXYZ(k * 3 + 1, a.x, a.y, a.z);
      pa.setXYZ(k * 3 + 2, b.x, b.y, b.z);
    }
    pa.needsUpdate = true;
    this.fill.material.opacity = 0.2 * o;
    const tip = at(1),
      d = tip.clone().sub(at(cut)).normalize();
    this.setHead(this.hd, tip, d, hs);
    if (this.el) this.w.place(this.el, at(0.5, c.lr ?? 1.22), o, c.dx ?? 0, c.dy ?? 0);
  }
}
// bold architectural dimension: ticks, two arrowheads, optional extension offset
export class Dim extends Anno {
  constructor(world, T, id, c) {
    super(world, T, id);
    this.c = c;
    this.ln = this.line(c.color, c.w ?? 5);
    this.k0 = this.line(c.color, 4);
    this.k1 = this.line(c.color, 4);
    this.h0 = this.head(c.color);
    this.h1 = this.head(c.color);
    this.lab(c.tex, c.color);
  }
  update(t) {
    const o = this.begin(t),
      c = this.c;
    if (o < 0.003) return;
    const off = c.off ? c.off() : new THREE.Vector3(),
      a = c.p0(),
      b = c.p1(),
      d = b.clone().sub(a);
    if (d.length() < 1e-4) {
      this.g.visible = false;
      return;
    }
    const wpp = this.w.info.wpp,
      e = a.clone().lerp(b, this.p(t)),
      dn = d.clone().normalize(),
      A = a.clone().add(off),
      E = e.clone().add(off);
    let tick = off.clone();
    if (tick.length() < 1e-6) tick = new THREE.Vector3().crossVectors(dn, this.w.info.fwd);
    if (tick.length() < 1e-3) tick.set(0, 0, 1);
    tick.normalize().multiplyScalar(15 * wpp);
    const L = E.distanceTo(A) / wpp,
      hs = Math.min(24, L * 0.4);
    const oneWay = c.oneWay;
    setLine(this.ln, [
      A.clone().addScaledVector(dn, oneWay ? 0 : hs * 0.7 * wpp),
      E.clone().addScaledVector(dn, -hs * 0.7 * wpp),
    ]);
    setLine(this.k0, [off.lengthSq() > 1e-9 ? a : A.clone().sub(tick), A.clone().add(tick)]);
    setLine(this.k1, [off.lengthSq() > 1e-9 ? e : E.clone().sub(tick), E.clone().add(tick)]);
    this.setHead(this.h1, E, dn, hs);
    this.setHead(this.h0, A, dn.clone().negate(), hs);
    this.h0.visible = !oneWay;
    this.w.place(this.el, A.lerp(E, 0.5), this.p(t) > 0.5 ? o : 0, c.dx ?? 0, c.dy ?? -38);
  }
}
// bold right-angle square, fixed pixel size
export class Right extends Anno {
  constructor(world, T, id, c) {
    super(world, T, id);
    this.c = c;
    this.ln = this.line(c.color ?? 0xd97706, 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(18), 3));
    this.fill = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        depthTest: false,
        side: THREE.DoubleSide,
      }),
    );
    this.fill.renderOrder = 9;
    this.fill.frustumCulled = false;
    this.fill.layers.set(1);
    this.g.add(this.fill);
    if (c.tex) this.lab(c.tex, 0xb45309);
  }
  update(t) {
    const o = this.begin(t),
      c = this.c;
    if (o < 0.003) return;
    const s = (c.px ?? 52) * this.w.info.wpp * (0.6 + 0.4 * o),
      O = c.o(),
      u = c.u().normalize().multiplyScalar(s),
      v = c.v().normalize().multiplyScalar(s),
      a = O.clone().add(u),
      b = a.clone().add(v),
      d = O.clone().add(v);
    setLine(this.ln, [a, b, d]);
    const pa = this.fill.geometry.attributes.position;
    [O, a, b, O, b, d].forEach((p, k) => pa.setXYZ(k, p.x, p.y, p.z));
    pa.needsUpdate = true;
    this.fill.material.opacity = 0.28 * o;
    if (this.el) this.w.place(this.el, b, o, c.dx ?? 40, c.dy ?? -30);
  }
}
// quantity collapsed along the line of sight
export class Dot extends Anno {
  constructor(world, T, id, c) {
    super(world, T, id);
    this.c = c;
    this.lab(`\\odot\\ ${c.tex}`, c.color);
  }
  update(t) {
    const o = this.begin(t);
    if (o > 0.003) this.w.place(this.el, this.c.at(), o, this.c.dx ?? 74, this.c.dy ?? 62);
  }
}
// polyline / dashed guide with draw-on (.p track) and optional arrowhead
export class Poly extends Anno {
  constructor(world, T, id, c) {
    super(world, T, id);
    this.c = c;
    this.ln = this.line(c.color, c.w ?? 4, c.dashed);
    if (c.arrow) this.hd = this.head(c.color);
    if (c.tex) this.lab(c.tex, c.lc ?? c.color);
  }
  update(t) {
    const o = this.begin(t);
    if (o < 0.003) return;
    let pts = this.c.pts();
    const p = this.p(t),
      wpp = this.w.info.wpp;
    if (p < 1) {
      const L = pts.slice(1).map((v, i) => v.distanceTo(pts[i]));
      let rem = L.reduce((s, x) => s + x, 0) * p;
      const out = [pts[0]];
      for (let i = 0; i < L.length && rem > 0; i++) {
        out.push(L[i] <= rem ? pts[i + 1] : pts[i].clone().lerp(pts[i + 1], rem / L[i]));
        rem -= L[i];
      }
      if (out.length < 2) out.push(pts[0].clone());
      pts = out;
    }
    const e = pts[pts.length - 1],
      f = pts[pts.length - 2],
      d = e.clone().sub(f),
      len = d.length();
    this.g.visible = len > 1e-5 || pts.length > 2;
    if (this.hd && len > 1e-5) {
      d.normalize();
      const hs = Math.min(this.c.hs ?? 30, (len / wpp) * 0.6);
      this.setHead(this.hd, e, d, hs);
      // headAfter: a dashed axis shows its head only once enough of the line is drawn to carry it
      if (this.c.headAfter)
        this.hd.material.opacity = o * Math.min(1, Math.max(0, (p - this.c.headAfter) / 0.2));
      pts = [...pts.slice(0, -1), e.clone().addScaledVector(d, -hs * 0.7 * wpp)];
    }
    setLine(this.ln, pts, wpp);
    if (this.el) {
      const m = pts[0].clone().lerp(e, this.c.lu ?? 0.5);
      this.w.place(this.el, m, p > 0.4 ? o : 0, this.c.dx ?? 0, this.c.dy ?? -36);
    }
  }
}
// luminous end-effector ribbon: fades from the backdrop colour to amber toward the tip
export class Trail extends Anno {
  constructor(world, T, id, c) {
    super(world, T, id);
    this.c = c;
    this.gl = this.line(0xfbbf24, 20);
    this.ln = this.line(0xffffff, 9);
    this.ln.material.vertexColors = true;
  }
  update(t) {
    const o = this.begin(t);
    if (o < 0.003) return;
    const pts = this.c.pts();
    setLine(this.ln, pts);
    setLine(this.gl, pts.slice(Math.floor(pts.length * 0.55)));
    this.gl.material.opacity = 0.28 * o;
    const a = new THREE.Color(0xfde9c3),
      b = new THREE.Color(0xf59e0b),
      col = [];
    pts.forEach((_, i) =>
      col.push(
        ...a
          .clone()
          .lerp(b, i / (pts.length - 1))
          .toArray(),
      ),
    );
    this.ln.geometry.setColors(col);
  }
}

// free frame that rides the four elementary motions RX(alpha) DX(a) RZ(theta) DZ(d); track .p runs 0..4
export class Mover extends Anno {
  constructor(world, T, id, c) {
    super(world, T, id);
    this.c = c;
    this.tr = triad(c.len, c.rad ?? c.len * 0.045);
    this.tr.g.matrixAutoUpdate = false;
    this.g.add(this.tr.g);
    this.m = new THREE.Matrix4();
  }
  update(t) {
    const o = this.begin(t),
      r = this.c.row(),
      p = this.T.get(this.id + ".p", t, 0),
      k = (i) => Math.min(1, Math.max(0, p - i)),
      R = (ax, a) => new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(...ax), a),
      D = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
    this.m
      .makeTranslation(...(this.c.at ?? [0, 0, 0]))
      .multiply(R([1, 0, 0], r.al * k(0)))
      .multiply(D(r.a * k(1), 0, 0))
      .multiply(R([0, 0, 1], r.th * k(2)))
      .multiply(D(0, 0, r.d * k(3)));
    this.tr.g.matrix.copy(this.m);
    this.tr.g.matrixWorldNeedsUpdate = true;
    this.tr.set(o);
  }
  tip(ax, s = 1.04) {
    const v = { X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1], O: [0, 0, 0] }[ax];
    return new THREE.Vector3(...v).multiplyScalar(this.c.len * s).applyMatrix4(this.m);
  }
}
