import * as THREE from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { ROBOTS, worldFrames, rowAt } from "./kin.js";
import { COL, HEX, tex, VW, VH } from "./world.js";
const M4 = (A) => new THREE.Matrix4().set(...A[0], ...A[1], ...A[2], ...A[3]);
const AXC = { X: COL.X, Y: COL.Y, Z: COL.Z };
function arrow(color, len, rad) {
  const g = new THREE.Group(),
    mat = new THREE.MeshBasicMaterial({ color, transparent: true });
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len * 0.82, 10), mat);
  sh.position.y = len * 0.41;
  const hd = new THREE.Mesh(new THREE.ConeGeometry(rad * 3.2, len * 0.18, 14), mat);
  hd.position.y = len * 0.91;
  g.add(sh, hd);
  g.userData.mat = mat;
  return g;
}
const Y = new THREE.Vector3(0, 1, 0);
function seg(mesh, p0, p1) {
  const d = new THREE.Vector3().subVectors(p1, p0),
    L = d.length();
  if (L < 1e-6) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  mesh.position.copy(p0).addScaledVector(d, 0.5);
  mesh.scale.set(1, L, 1);
  mesh.quaternion.setFromUnitVectors(Y, d.normalize());
}
export class Robot {
  constructor(world, T, id, key, o = {}) {
    this.w = world;
    this.T = T;
    this.id = id;
    this.def = ROBOTS[key];
    this.n = this.def.n;
    this.ax = o.ax ?? 0.35;
    this.q = Array(this.n).fill(0);
    this.group = new THREE.Group();
    world.scene.add(this.group);
    this.frames = [];
    this.links = [];
    this.joints = [];
    this.W = null;
    this.lbl = [];
    const ax = this.ax,
      rad = ax * 0.028;
    const nF = this.n + 1 + (o.ghost ? 1 : 0);
    this.nF = nF;
    this.ghostA = o.ghostA ?? ax * 1.2;
    for (let i = 0; i < nF; i++) {
      const fg = new THREE.Group();
      fg.matrixAutoUpdate = false;
      const a = {};
      for (const k of "XYZ") {
        const m = arrow(AXC[k], ax, rad);
        if (k === "X") m.rotation.z = -Math.PI / 2;
        if (k === "Z") m.rotation.x = Math.PI / 2;
        fg.add(m);
        a[k] = m;
      }
      this.group.add(fg);
      this.frames.push({ g: fg, a });
    }
    const lm = () => new THREE.MeshLambertMaterial({ color: 0x8aa0c0, transparent: true });
    for (let i = 1; i <= this.n; i++) {
      const s1 = new THREE.Mesh(new THREE.CylinderGeometry(ax * 0.07, ax * 0.07, 1, 14), lm()),
        s2 = new THREE.Mesh(new THREE.CylinderGeometry(ax * 0.07, ax * 0.07, 1, 14), lm());
      this.group.add(s1, s2);
      this.links.push([s1, s2]);
      const rev = this.def.rows[i - 1].v === "th";
      const jb = new THREE.Mesh(
        rev
          ? new THREE.CylinderGeometry(ax * 0.13, ax * 0.13, ax * 0.36, 28)
          : new THREE.BoxGeometry(ax * 0.2, ax * 0.2, ax * 0.5),
        new THREE.MeshLambertMaterial({ color: rev ? 0x4f6b99 : 0xb8863b, transparent: true }),
      );
      if (rev) jb.rotation.x = Math.PI / 2;
      const jg = new THREE.Group();
      jg.add(jb);
      jg.matrixAutoUpdate = false;
      this.group.add(jg);
      this.joints.push({ g: jg, m: jb });
    }
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(ax * 0.4, ax * 0.48, ax * 0.1, 40),
      new THREE.MeshLambertMaterial({ color: 0x33415c, transparent: true }),
    );
    base.rotation.x = Math.PI / 2;
    base.position.z = -ax * 0.06;
    this.group.add(base);
    this.base = base;
    this.tool = new THREE.Mesh(
      new THREE.SphereGeometry(ax * 0.09, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xf5b83d, transparent: true }),
    );
    this.group.add(this.tool);
    for (let i = 0; i < nF; i++) T.def(`${id}.f${i}`, 1);
    T.def(`${id}.vis`, 0);
    this.update(0);
  }
  O(i) {
    return new THREE.Vector3(this.W[i][0][3], this.W[i][1][3], this.W[i][2][3]);
  }
  A(i, k) {
    const c = { X: 0, Y: 1, Z: 2 }[k];
    return new THREE.Vector3(this.W[i][0][c], this.W[i][1][c], this.W[i][2][c]);
  }
  P(i) {
    const r = rowAt(this.def, i, this.q);
    return this.O(i - 1).addScaledVector(this.A(i - 1, "X"), r.a);
  } // foot of the common perpendicular on Z_i
  row(i) {
    return rowAt(this.def, i, this.q);
  }
  frameOp(i) {
    return this.T.get(`${this.id}.f${i}`, this.t, 1) * this.T.get(`${this.id}.vis`, this.t, 1);
  }
  update(t) {
    const T = this.T,
      id = this.id;
    this.t = t;
    this.q = Array.from({ length: this.n }, (_, i) => T.get(`${id}.q${i + 1}`, t, 0));
    this.W = worldFrames(this.def, this.q);
    const vis = T.get(`${id}.vis`, t, 1);
    this.group.visible = vis > 0.003;
    for (let i = 0; i <= this.n; i++) {
      const fg = this.frames[i];
      fg.g.matrix.copy(M4(this.W[i]));
      fg.g.matrixWorldNeedsUpdate = true;
      const op = this.frameOp(i);
      for (const k of "XYZ") {
        const m = fg.a[k].userData.mat;
        m.opacity = op;
        m.depthWrite = op > 0.95;
      }
    }
    if (this.nF > this.n + 1) {
      const g = this.frames[this.n + 1];
      const W = this.W[this.n];
      const A = [
        [1, 0, 0, this.ghostA],
        [0, 1, 0, 0],
        [0, 0, 1, 0],
        [0, 0, 0, 1],
      ];
      const m = M4(W).multiply(M4(A));
      g.g.matrix.copy(m);
      g.g.matrixWorldNeedsUpdate = true;
      const op = T.get(`${id}.fg`, t, 0);
      for (const k of "XYZ") {
        const mm = g.a[k].userData.mat;
        mm.opacity = op;
        mm.depthWrite = false;
      }
      g.g.visible = op > 0.003;
    }
    for (let i = 1; i <= this.n; i++) {
      const O0 = this.O(i - 1),
        O1 = this.O(i),
        Pf = this.P(i),
        op = Math.max(Math.min(this.frameOp(i - 1), this.frameOp(i)), 0.15 * vis);
      seg(this.links[i - 1][0], O0, Pf);
      seg(this.links[i - 1][1], Pf, O1);
      for (const s of this.links[i - 1]) {
        s.material.opacity = op;
        s.material.depthWrite = op > 0.95;
      }
      const j = this.joints[i - 1],
        op2 = Math.max(this.frameOp(i), 0.15 * vis);
      j.g.matrix.copy(M4(this.W[i]));
      j.g.matrixWorldNeedsUpdate = true;
      j.m.material.opacity = op2;
      j.m.material.depthWrite = op2 > 0.95;
      if (this.def.rows[i - 1].v === "d") {
        j.g.matrix.copy(new THREE.Matrix4().makeTranslation(...Pf.toArray()));
        j.g.matrixWorldNeedsUpdate = true;
      }
    }
    this.tool.position.copy(this.O(this.n));
    const topx = this.frameOp(this.n);
    this.tool.material.opacity = Math.max(topx, 0.15 * vis);
    this.base.material.opacity = Math.max(this.frameOp(0), 0.15 * vis);
    this.group.updateMatrixWorld(true);
    for (const l of this.lbl) l.upd();
  }
  // HTML label anchored on frame i at local point (x,y,z)
  addLabel(i, local, htmlTex, css = "", dx = 0, dy = 0) {
    const el = this.w.label(tex(htmlTex), css);
    const v = new THREE.Vector3();
    this.lbl.push({
      el,
      upd: () => {
        v.set(...local).applyMatrix4(this.frames[i].g.matrix);
        this.w.place(el, v, this.frameOp(i) * this.T.get(`${this.id}.lb${i}`, this.t, 1), dx, dy);
      },
    });
    return el;
  }
  // standard frame tags {i}, X_i / Y_i / Z_i tips
  tags(i, which = "XYZ", names = null, dx = 0) {
    const ax = this.ax;
    const nm = names ?? { X: `X_{${i}}`, Y: `Y_{${i}}`, Z: `Z_{${i}}` };
    if (which.includes("X")) this.addLabel(i, [ax * 1.2, 0, 0], nm.X, `color:${HEX.X}`, dx, 0);
    if (which.includes("Y")) this.addLabel(i, [0, ax * 1.2, 0], nm.Y, `color:${HEX.Y}`, dx, 0);
    if (which.includes("Z")) this.addLabel(i, [0, 0, ax * 1.2], nm.Z, `color:${HEX.Z}`, dx, 0);
  }
}
// ---------- annotations (true-length dimensions, arcs, right-angle marks, circled dots) ----------
const lineMat = (color, w, dashed = false) => {
  const m = new LineMaterial({
    color,
    linewidth: w,
    transparent: true,
    dashed,
    dashSize: 0.06,
    gapSize: 0.045,
  });
  m.resolution.set(VW, VH);
  return m;
};
function setLine(line, pts) {
  const a = [];
  for (const p of pts) a.push(p.x, p.y, p.z);
  line.geometry.setPositions(a);
  if (line.material.dashed) line.computeLineDistances();
}
export class Anno {
  constructor(world, T, id) {
    this.w = world;
    this.T = T;
    this.id = id;
    this.g = new THREE.Group();
    world.scene.add(this.g);
    this.els = [];
    this.lines = [];
    this.heads = [];
  }
  line(color, w = 3.2, dashed = false) {
    const l = new Line2(new LineGeometry(), lineMat(color, w, dashed));
    l.geometry.setPositions([0, 0, 0, 0, 0, 0.001]);
    this.g.add(l);
    this.lines.push(l);
    return l;
  }
  head(color, r) {
    const h = new THREE.Mesh(
      new THREE.ConeGeometry(r, r * 3, 14),
      new THREE.MeshBasicMaterial({ color, transparent: true }),
    );
    this.g.add(h);
    this.heads.push(h);
    return h;
  }
  lab(html, css) {
    const el = this.w.label(html, css);
    this.els.push(el);
    return el;
  }
  op(t) {
    return this.T.get(this.id + ".o", t, 0);
  }
  fade(o) {
    this.g.visible = o > 0.003;
    for (const l of this.lines) l.material.opacity = o;
    for (const h of this.heads) h.material.opacity = o;
  }
}
// arc about `axis` through `center`, from direction `from`, by angle `ang()` radians (CCW positive about axis), radius r, optional label
export class Arc extends Anno {
  constructor(world, T, id, c) {
    super(world, T, id);
    this.c = c;
    this.ln = this.line(c.color, c.w ?? 3.6);
    this.hd = this.head(c.color, (c.r ?? 0.3) * 0.07);
    if (c.tex) this.el = this.lab(tex(c.tex), `color:#${c.color.toString(16).padStart(6, "0")}`);
    this.last = 0;
  }
  update(t) {
    const o = this.op(t),
      c = this.c;
    this.fade(o);
    if (o < 0.003) {
      if (this.el) this.el.style.opacity = 0;
      return;
    }
    const ctr = c.center(),
      ax = c.axis().normalize(),
      fr = c.from().normalize(),
      ang = c.ang() * this.T.get(this.id + ".p", t, 1),
      r = c.r ?? 0.3,
      N = 56,
      pts = [];
    const q = new THREE.Quaternion();
    for (let k = 0; k <= N; k++) {
      q.setFromAxisAngle(ax, (ang * k) / N);
      pts.push(fr.clone().applyQuaternion(q).multiplyScalar(r).add(ctr));
    }
    if (Math.abs(ang) < 1e-3) {
      this.g.visible = false;
      if (this.el) this.el.style.opacity = 0;
      return;
    }
    setLine(this.ln, pts);
    const e = pts[N],
      tg = new THREE.Vector3().subVectors(pts[N], pts[N - 1]).normalize();
    this.hd.position.copy(e);
    this.hd.quaternion.setFromUnitVectors(Y, tg);
    if (this.el) {
      q.setFromAxisAngle(ax, ang * 0.5);
      const m = fr
        .clone()
        .applyQuaternion(q)
        .multiplyScalar(r * 1.35)
        .add(ctr);
      this.w.place(this.el, m, o, c.dx ?? 0, c.dy ?? 0);
    }
  }
}
export class Dim extends Anno {
  constructor(world, T, id, c) {
    super(world, T, id);
    this.c = c;
    this.ln = this.line(c.color, c.w ?? 3.6, c.dashed);
    this.t0 = this.line(c.color, 2.4);
    this.t1 = this.line(c.color, 2.4);
    this.el = this.lab(tex(c.tex), `color:#${c.color.toString(16).padStart(6, "0")}`);
  }
  update(t) {
    const o = this.op(t),
      c = this.c;
    this.fade(o);
    if (o < 0.003) {
      this.el.style.opacity = 0;
      return;
    }
    const p0 = c.p0(),
      p1 = c.p1(),
      p = this.T.get(this.id + ".p", t, 1),
      e = p0.clone().lerp(p1, p),
      d = new THREE.Vector3().subVectors(p1, p0);
    if (d.length() < 1e-5) {
      this.g.visible = false;
      this.el.style.opacity = 0;
      return;
    }
    const dn = d.clone().normalize();
    let tick = new THREE.Vector3().crossVectors(dn, this.w.info.fwd);
    if (tick.length() < 1e-3) tick.set(0, 0, 1);
    tick.normalize().multiplyScalar(c.ts ?? 0.07);
    setLine(this.ln, [p0, e]);
    setLine(this.t0, [p0.clone().sub(tick), p0.clone().add(tick)]);
    setLine(this.t1, [e.clone().sub(tick), e.clone().add(tick)]);
    this.w.place(this.el, p0.clone().lerp(p1, 0.5), o * (p > 0.6 ? 1 : 0), c.dx ?? 0, c.dy ?? -26);
  }
}
export class Right extends Anno {
  constructor(world, T, id, c) {
    super(world, T, id);
    this.c = c;
    this.ln = this.line(c.color ?? 0xf5b83d, 3);
  }
  update(t) {
    const o = this.op(t),
      c = this.c;
    this.fade(o);
    if (o < 0.003) return;
    const O = c.o(),
      u = c
        .u()
        .normalize()
        .multiplyScalar(c.s ?? 0.12),
      v = c
        .v()
        .normalize()
        .multiplyScalar(c.s ?? 0.12);
    setLine(this.ln, [O.clone().add(u), O.clone().add(u).add(v), O.clone().add(v)]);
  }
}
// circled dot: quantity collapsed along the line of sight
export class Dot extends Anno {
  constructor(world, T, id, c) {
    super(world, T, id);
    this.c = c;
    this.el = this.lab(
      `<span class="dot">&#8857;</span><span class="dotl">${tex(c.tex)}</span>`,
      `color:#${c.color.toString(16).padStart(6, "0")}`,
    );
  }
  update(t) {
    const o = this.op(t);
    if (o < 0.003) {
      this.el.style.opacity = 0;
      return;
    }
    this.w.place(this.el, this.c.at(), o, this.c.dx ?? 34, this.c.dy ?? -30);
  }
}
export class Poly extends Anno {
  constructor(world, T, id, c) {
    super(world, T, id);
    this.c = c;
    this.ln = this.line(c.color, c.w ?? 2.4, c.dashed);
  }
  update(t) {
    const o = this.op(t);
    this.fade(o);
    if (o < 0.003) return;
    setLine(this.ln, this.c.pts());
  }
}
