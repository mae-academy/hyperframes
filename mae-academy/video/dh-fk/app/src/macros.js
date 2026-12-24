import { vq, VIEWS } from "./world.js";
import { Arc, Dim, Dot } from "./rig.js";
// camera keyframes: window [t0,t1]. bump>0 adds a perspective swell mid-move (ortho->ortho snaps)
export function camMove(T, t0, t1, c) {
  if (c.q) T.to("cam.q", t0, t1, c.q, "io");
  if (c.tgt) T.to("cam.tgt", t0, t1, c.tgt, "io");
  if (c.h !== undefined) T.to("cam.h", t0, t1, c.h, "io");
  const p = c.p ?? 0,
    bump = c.bump ?? 0;
  const tm = (t0 + t1) / 2;
  if (bump > 0) {
    T.to("cam.p", t0, tm, bump, "out");
    T.to("cam.p", tm, t1, p, "in");
  } else T.to("cam.p", t0, t1, p, "io");
}
export const camSet = (T, c) => {
  T.def("cam.q", c.q, true);
  T.def("cam.tgt", c.tgt);
  T.def("cam.h", c.h);
  T.def("cam.p", c.p ?? 1);
};
export const fade = (T, id, t0, t1, to = 1) => T.to(id + ".o", t0, t1, to, "io");
export const show = (T, id, t, d = 0.25, to = 1) => T.to(id + ".o", t, t + d, to, "io");
export const hide = (T, id, t, d = 0.25) => T.to(id + ".o", t, t + d, 0, "io");
// frame isolation: pair {i-1},{i} at 100%, others 15%, over [t0,t1]
export function isolate(T, rid, n, keep, t0, t1) {
  for (let i = 0; i <= n; i++) T.to(`${rid}.f${i}`, t0, t1, keep.includes(i) ? 1 : 0.15, "io");
}
export const q2deg = (r) => (r * 180) / Math.PI;
// Per-(robot,i) annotation set for Views A and B (modified DH: alpha_{i-1}, a_{i-1}, d_i, theta_i)
export function pairAnnos(world, T, R, i, o = {}) {
  const id = `${R.id}.p${i}`,
    r = o.r ?? R.ax * 0.9;
  const lab = (sym, sub) => `${sym}_{${sub}}`;
  const A = {
    arc: new Arc(world, T, id + ".Aarc", {
      center: () => R.P(i),
      axis: () => R.A(i - 1, "X"),
      from: () => R.A(i - 1, "Z"),
      ang: () => R.row(i).al,
      r,
      color: 0xf5b83d,
      tex: lab("\\alpha", i - 1),
      dx: o.adx ?? 0,
      dy: o.ady ?? 0,
    }),
    dim: new Dim(world, T, id + ".Adim", {
      p0: () => R.P(i),
      p1: () => R.O(i),
      color: 0x38bdf8,
      tex: lab("d", i),
      tick: () => R.A(i - 1, "X"),
      dx: o.ddx ?? 36,
      dy: o.ddy ?? 0,
    }),
    dot: new Dot(world, T, id + ".Adot", {
      at: () => R.O(i - 1),
      tex: lab("a", i - 1),
      color: 0x38bdf8,
      dx: o.adotx ?? 36,
      dy: o.adoty ?? -30,
    }),
  };
  const B = {
    arc: new Arc(world, T, id + ".Barc", {
      center: () => R.P(i),
      axis: () => R.A(i, "Z"),
      from: () => R.A(i - 1, "X"),
      ang: () => R.row(i).th,
      r,
      color: 0xf5b83d,
      tex: lab("\\theta", i),
      dx: o.bdx ?? 0,
      dy: o.bdy ?? 0,
    }),
    dim: new Dim(world, T, id + ".Bdim", {
      p0: () => R.O(i - 1),
      p1: () => R.P(i),
      color: 0x38bdf8,
      tex: lab("a", i - 1),
      tick: () => R.A(i, "Z"),
      dx: o.bddx ?? 0,
      dy: o.bddy ?? -28,
    }),
    dot: new Dot(world, T, id + ".Bdot", {
      at: () => R.O(i),
      tex: lab("d", i),
      color: 0x38bdf8,
      dx: o.bdotx ?? 36,
      dy: o.bdoty ?? -30,
    }),
  };
  return { id, A, B, all: [...Object.values(A), ...Object.values(B)] };
}
import { tex } from "./world.js";
import { rowLedger } from "./tables.js";
// ledger card in the panel: 4 lines (alpha, a, d, theta); each line fades in at its parameter onset
export function ledger(ui, T, id, key, i, css) {
  const L = rowLedger(key, i);
  ui.pel(
    id,
    `<div class="ptitle" style="margin-bottom:8px">Pair {${i - 1}}, {${i}}</div>` +
      L.map(
        (x, k) =>
          `<div id="${id}_l${k}" style="opacity:0;font-size:32px;padding:3px 0">${tex(x)}</div>`,
      ).join(""),
    css,
    "card",
  );
  ui.led = ui.led || [];
  ui.led.push({ id, n: 4 });
  return id;
}
import * as THREE from "three";
import { worldFrames, rowAt } from "./kin.js";
// auto-frame an orthographic view of pair {i-1},{i} at the zero pose
export function viewFor(R, i, kind, pad = 1.0) {
  const W = worldFrames(R.def, Array(R.n).fill(0)),
    O = (k) => new THREE.Vector3(W[k][0][3], W[k][1][3], W[k][2][3]),
    ax = (k, c) => new THREE.Vector3(W[k][0][c], W[k][1][c], W[k][2][c]);
  const r = rowAt(R.def, i, Array(R.n).fill(0)),
    Pf = O(i - 1).addScaledVector(ax(i - 1, 0), r.a),
    L = R.ax;
  const pts = [
    O(i - 1),
    Pf,
    O(i),
    O(i - 1).addScaledVector(ax(i - 1, 2), L * 1.5),
    O(i).addScaledVector(ax(i, 2), L * 1.5),
    O(i - 1).addScaledVector(ax(i - 1, 0), L * 1.4),
    O(i).addScaledVector(ax(i, 0), L * 1.5),
    O(i).addScaledVector(ax(i, 1), L * 1.2),
  ];
  const V = VIEWS[kind],
    f = new THREE.Vector3(...V.fwd),
    u = new THREE.Vector3(...V.up),
    rt = new THREE.Vector3().crossVectors(f, u).normalize(),
    up = new THREE.Vector3().crossVectors(rt, f).normalize();
  const co = pts.map((p) => [p.dot(rt), p.dot(up), p.dot(f)]);
  const mn = [0, 1, 2].map((k) => Math.min(...co.map((c) => c[k]))),
    mx = [0, 1, 2].map((k) => Math.max(...co.map((c) => c[k])));
  const cr = (mn[0] + mx[0]) / 2,
    cu = (mn[1] + mx[1]) / 2,
    cf = (mn[2] + mx[2]) / 2;
  const tgt = new THREE.Vector3()
    .addScaledVector(rt, cr)
    .addScaledVector(up, cu)
    .addScaledVector(f, cf);
  const h =
    Math.max(
      0.55,
      ((mx[1] - mn[1]) / 2) * 1.35 + L * 0.9,
      (((mx[0] - mn[0]) / 2) * 1.35 + L * 0.9) / (1300 / 1080),
    ) * pad;
  return { q: vq(kind), tgt: tgt.toArray(), h, p: 0 };
}
const SYM = { alpha: 0, a: 1, d: 2, theta: 3 };
export const symOf = (p) => SYM[p.spoken.split(" ")[0]];
// ledger lines + table cells fire at the onset of each spoken parameter
export function ledAuto(T, ledId, plist) {
  for (const p of plist) {
    const k = symOf(p);
    if (k === undefined) continue;
    const key = `${ledId}.l${k}`;
    if (T.lastT(key) > p.start_sec - 0.05) continue;
    T.to(key, p.start_sec - 0.03, p.start_sec + 0.1, 1, "lin");
  }
}
export function tblRows(T, tid, n, plist) {
  for (let i = 1; i <= n; i++) T.def(`${tid}.row${i}`, 0);
  const seen = new Set();
  for (const p of plist) {
    const m = p.spoken.match(/^(alpha|a) (zero|one|two|three|four|five|six)$/);
    if (!m) continue;
    const i = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 }[m[2]] + 1;
    if (seen.has(i)) continue;
    seen.add(i);
    T.to(`${tid}.row${i}`, p.start_sec - 0.25, p.start_sec + 0.1, 1);
  }
}
// one pair {i-1},{i}: A.w = camera window into View A (or null if already there); B likewise; times drive the annotations
export function pairSeq(T, R, ann, i, P) {
  const D = Math.PI / 180,
    id = ann.id;
  R._pairs = R._pairs || new Map();
  R._pairs.set(i, ann);
  const clearOthers = (w) => {
    for (const [k, a] of R._pairs)
      if (k !== i)
        for (const x of a.all)
          if (T.last(x.id + ".o") > 0.003 && T.lastT(x.id + ".o") <= w.t0)
            T.to(x.id + ".o", w.t0, w.t0 + 0.2, 0);
  };
  const reset = (w) => {
    for (const a of ann.all) T.to(a.id + ".o", w.t0, w.t0 + 0.2, 0);
    for (let k = 1; k <= R.n; k++)
      if (Math.abs(T.last(`${R.id}.q${k}`)) > 1e-6) T.to(`${R.id}.q${k}`, w.t0, w.t1, 0);
  };
  if (P.A?.w) {
    const w = P.A.w;
    clearOthers(w);
    reset(w);
    camMove(T, w.t0, w.t1, { ...viewFor(R, i, "A"), bump: P.bump ?? 0.25 });
    isolate(T, R.id, R.n, [i - 1, i], w.t0, w.t1);
    T.to(`${id}.Adot.o`, P.A.dotT ?? w.t1, (P.A.dotT ?? w.t1) + 0.3, 1);
  }
  if (P.A?.alphaT !== undefined) {
    T.to(`${id}.Aarc.o`, P.A.alphaT, P.A.alphaT + 0.2, 1);
    T.to(`${id}.Aarc.p`, P.A.alphaT, P.A.alphaT + 0.7, 1);
  }
  if (P.A?.dT !== undefined) {
    T.to(`${id}.Adim.o`, P.A.dT, P.A.dT + 0.2, 1);
    T.to(`${id}.Adim.p`, P.A.dT, P.A.dT + 0.6, 1);
  }
  if (P.B?.w) {
    const w = P.B.w;
    if (!P.A?.w) clearOthers(w);
    if (P.A?.w || P.A)
      for (const k of ["Aarc", "Adim", "Adot"]) T.to(`${id}.${k}.o`, w.t0, w.t0 + 0.2, 0);
    camMove(T, w.t0, w.t1, { ...viewFor(R, i, P.B.view), bump: P.bump ?? 0.25 });
    T.to(`${id}.Bdot.o`, w.t1, w.t1 + 0.3, 1);
  }
  if (P.B?.aT !== undefined) {
    T.to(`${id}.Bdim.o`, P.B.aT, P.B.aT + 0.2, 1);
    T.to(`${id}.Bdim.p`, P.B.aT, P.B.aT + 0.6, 1);
  }
  if (P.B?.thT !== undefined && P.B.sweep) {
    T.to(`${R.id}.q${i}`, P.B.thT, P.B.thT + 0.9, P.B.sweep * D);
    T.to(`${id}.Barc.o`, P.B.thT, P.B.thT + 0.2, 1);
  }
  return id;
}
// fade every panel element / annotation of a scene out over the last 0.5 s
export function closeScene(T, ui, prefix, annos, extra, t1) {
  const ids = [
    ...[...ui.els.keys()].filter((k) => k.startsWith(prefix)),
    ...annos.map((a) => a.id),
    ...extra,
  ];
  for (const id of ids) {
    const k = id + ".o";
    if (T.lastT(k) <= t1 - 0.5 && T.last(k) > 0.003) T.to(k, t1 - 0.5, t1, 0);
    else if (T.lastT(k) > t1 - 0.5 && T.last(k) > 0.003)
      console.warn("closeScene: late key", k, T.lastT(k), t1);
  }
}
