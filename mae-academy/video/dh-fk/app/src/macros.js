// Scene helpers: exact-rect camera framing, wipes, snaps, pair sequences. All times come from the audio manifest.
import * as THREE from "three";
import { worldFrames, rowAt } from "./kin.js";
import { vq, viewQ, orbitQ, FOV0, VW, VH, ptx } from "./world.js";
import { Arc, Dim, Dot } from "./rig.js";
export const D = Math.PI / 180;
const v3 = (a) => new THREE.Vector3(...a);
// screen rectangles [x0, y0, x1, y1] the subject must fill; the caption bar owns everything below y = 925
export const RECT = {
  full: [250, 105, 1670, 905],
  left: [70, 110, 1270, 905],
  right: [760, 105, 1850, 905],
};
// every body corner + axis tip of a robot over the listed joint poses
export function robotPts(R, poses = [Array(R.n).fill(0)], o = {}) {
  const out = [],
    off = R.group.position,
    kids = o.nodes ?? [...Array(R.n + 1).keys()];
  for (const q of poses) {
    const W = worldFrames(R.def, q).map((A) =>
      new THREE.Matrix4().set(...A[0], ...A[1], ...A[2], ...A[3]),
    );
    for (const p of R.body.parts) {
      if (!kids.includes(p.node)) continue;
      p.mesh.updateMatrix();
      if (!p.mesh.geometry.boundingBox) p.mesh.geometry.computeBoundingBox();
      const { min: a, max: b } = p.mesh.geometry.boundingBox,
        m = W[p.node].clone().multiply(p.mesh.matrix);
      for (const x of [a.x, b.x])
        for (const y of [a.y, b.y])
          for (const z of [a.z, b.z]) out.push(new THREE.Vector3(x, y, z).applyMatrix4(m).add(off));
    }
    if (o.axes !== false)
      for (const i of kids)
        for (const e of [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ])
          out.push(v3(e).multiplyScalar(R.ax).applyMatrix4(W[i]).add(off));
  }
  return out;
}
// camera spec that fits the points exactly inside a pixel rectangle (perspective solved iteratively)
export function fit(pts, q, rect = RECT.full, p = 1, o = {}) {
  const Q = new THREE.Quaternion(...q),
    rt = new THREE.Vector3(1, 0, 0).applyQuaternion(Q),
    up = new THREE.Vector3(0, 1, 0).applyQuaternion(Q),
    fw = new THREE.Vector3(0, 0, -1).applyQuaternion(Q),
    c = pts
      .map((v) => (Array.isArray(v) ? v3(v) : v))
      .map((v) => [v.dot(rt), v.dot(up), v.dot(fw)]);
  const mid = (k) => (Math.min(...c.map((x) => x[k])) + Math.max(...c.map((x) => x[k]))) / 2;
  let cx = mid(0),
    cy = mid(1),
    h = 1;
  const cz = mid(2),
    D0 = 1 / Math.tan((FOV0 * D) / 2);
  const [x0, y0, x1, y1] = rect;
  for (let it = 0; it < 40; it++) {
    let a = 1e9,
      b = -1e9,
      e = 1e9,
      f = -1e9;
    for (const v of c) {
      const s = p > 0.004 ? (D0 * h) / (D0 * h + (v[2] - cz) * p) : 1,
        X = VW / 2 + (((v[0] - cx) * s) / h) * (VH / 2),
        Yp = VH / 2 - (((v[1] - cy) * s) / h) * (VH / 2);
      a = Math.min(a, X);
      b = Math.max(b, X);
      e = Math.min(e, Yp);
      f = Math.max(f, Yp);
    }
    const k = Math.max((b - a) / (x1 - x0), (f - e) / (y1 - y0));
    cx += (((a + b) / 2 - (x0 + x1) / 2) * h) / (VH / 2);
    cy -= (((e + f) / 2 - (y0 + y1) / 2) * h) / (VH / 2);
    h = Math.max(h * (1 + (k - 1) * 0.8), 0.05);
  }
  h = Math.max(h, o.minH ?? 0);
  const tgt = new THREE.Vector3()
    .addScaledVector(rt, cx)
    .addScaledVector(up, cy)
    .addScaledVector(fw, cz);
  return { q, tgt: tgt.toArray(), h, p };
}
export const allOf = (...a) => a.flat();
export function helpers({ T, world, cuts, views }) {
  const cam = (t, c) => {
    T.set("cam.q", t, c.q);
    T.set("cam.tgt", t, c.tgt);
    T.set("cam.h", t, c.h);
    T.set("cam.p", t, c.p ?? 1);
  };
  const H = {
    // 3D-anchored text badge; track `${id}.o`
    tag(add, id, txt, at, css = "", dx = 0, dy = 0, cls = "") {
      const el = world.label(txt, css, { cls });
      T.def(id + ".o", 0);
      add({ update: (t) => world.place(el, at(), T.get(id + ".o", t, 0), dx, dy) });
      return id;
    },
    // scene / robot change: two time states joined by an eased wipe, never a blank or double-exposed frame
    cut(t, c, o = {}) {
      cam(t, c);
      if (o.gnd !== undefined) T.set("gnd.z", t, o.gnd);
      // only the listed robots survive a cut
      for (const k of [...T.m.keys()])
        if (k.endsWith(".vis")) {
          const v = (o.vis ?? []).includes(k.slice(0, -4)) ? 1 : 0;
          if (T.last(k) !== v) T.set(k, t, v);
        }
      if (o.wipe !== false) cuts.push({ t, d: o.d ?? 0.5 });
      if (o.view !== undefined) views.push([t, o.view]);
    },
    glide(t0, t1, c, o = {}) {
      T.to("cam.q", t0, t1, c.q, o.e ?? "io");
      T.to("cam.tgt", t0, t1, c.tgt, o.e ?? "io");
      T.to("cam.h", t0, t1, c.h, o.e ?? "io");
      const p = c.p ?? 1;
      if (o.bump) {
        const m = (t0 + t1) / 2;
        T.to("cam.p", t0, m, o.bump, "out");
        T.to("cam.p", m, t1, p, "in");
      } else T.to("cam.p", t0, t1, p, "io");
      if (o.view !== undefined) views.push([(t0 + t1) / 2, o.view]);
    },
    // slow orbit with exact framing re-solved every few degrees
    orbit(t0, t1, az0, az1, el, pts, rect, o = {}) {
      const n = Math.max(2, Math.ceil(Math.abs(az1 - az0) / 4)),
        fs = [...Array(n + 1).keys()].map((k) =>
          fit(pts, orbitQ(az0 + ((az1 - az0) * k) / n, el), rect),
        );
      const h = Math.max(...fs.map((f) => f.h));
      fs.forEach((f, k) => {
        if (!k) return;
        const inv = (y) => (o.settle ? 1 - Math.cbrt(1 - y) : y),
          a = t0 + (t1 - t0) * inv((k - 1) / n),
          b = t0 + (t1 - t0) * inv(k / n);
        T.to("cam.q", a, b, f.q, "lin");
        T.to("cam.tgt", a, b, f.tgt, "lin");
      });
      return { ...fs[0], h };
    },
    show: (id, t, d = 0.35) => T.to(id + ".o", t, t + d, 1, "cb"),
    hide: (id, t, d = 0.25) => T.to(id + ".o", t, t + d, 0, "io"),
    // annotation on with draw-on
    draw(id, t, d = 0.6) {
      T.to(id + ".o", t, t + 0.15, 1);
      T.set(id + ".p", Math.max(t - 0.01, T.lastT(id + ".p")), 0);
      T.to(id + ".p", t, t + d, 1, "io");
    },
    labs(R, t, on, d = 0.25) {
      for (let i = 0; i <= R.n; i++) {
        const k = `${R.id}.lb${i}`,
          v = on === true || (Array.isArray(on) && on.includes(i)) ? 1 : 0;
        if (T.last(k) !== v) T.to(k, t, t + d, v);
      }
    },
    isolate(R, keep, t0, t1) {
      for (let i = 0; i <= R.n; i++) {
        const v = !keep || keep.includes(i) ? 1 : 0.25;
        if (T.last(`${R.id}.f${i}`) !== v) T.to(`${R.id}.f${i}`, t0, t1, v);
      }
    },
    // triads that sit on the active pair's origins but do not belong to it are removed (no stacked arrows)
    solo(R, keep, t) {
      const W = worldFrames(R.def, Array(R.n).fill(0)),
        O = (i) => new THREE.Vector3(W[i][0][3], W[i][1][3], W[i][2][3]);
      for (let i = 0; i <= R.n; i++) {
        const v =
            keep && !keep.includes(i) && keep.some((k) => O(k).distanceTo(O(i)) < R.ax * 0.5)
              ? 0
              : 1,
          k = `${R.id}.a${i}`;
        if (T.last(k) !== v) T.to(k, Math.max(t, T.lastT(k)), Math.max(t, T.lastT(k)) + 0.2, v);
      }
    },
    // smooth joint profile: list of [t0, t1, degrees or metres]
    joint(R, k, keys) {
      for (const [a, b, v] of keys)
        T.to(`${R.id}.q${k}`, a, b, R.def.rows[k - 1].v === "d" ? v : v * D, "io");
    },
    // clear everything listed that is still visible
    clear(ids, t, d = 0.25) {
      for (const id of ids)
        if (T.last(id + ".o") > 0.003)
          T.to(id + ".o", Math.max(t, T.lastT(id + ".o")), Math.max(t, T.lastT(id + ".o")) + d, 0);
    },
    home(R, t0, t1) {
      for (let k = 1; k <= R.n; k++)
        if (Math.abs(T.last(`${R.id}.q${k}`)) > 1e-6) T.to(`${R.id}.q${k}`, t0, t1, 0);
    },
    // Views of pair {i-1},{i}
    pairView(R, i, kind, rect, o = {}) {
      const W = worldFrames(R.def, Array(R.n).fill(0)),
        off = R.group.position,
        O = (k) => new THREE.Vector3(W[k][0][3], W[k][1][3], W[k][2][3]).add(off),
        ax = (k, c) => new THREE.Vector3(W[k][0][c], W[k][1][c], W[k][2][c]),
        Pf = O(i - 1).addScaledVector(ax(i - 1, 0), rowAt(R.def, i, Array(R.n).fill(0)).a),
        L = R.ax * 1.12,
        pts = [Pf, ...(o.extra ?? [])];
      for (const k of [i - 1, i]) {
        pts.push(O(k));
        for (const c of [0, 1, 2]) pts.push(O(k).addScaledVector(ax(k, c), L));
        for (const c of [0, 1, 2]) pts.push(O(k).addScaledVector(ax(k, c), -L * (o.back ?? 0.35)));
      }
      if (kind === "A")
        for (const s of [-1, 1]) pts.push(Pf.clone().addScaledVector(ax(i - 1, 1), s * L * 0.55));
      let q;
      if (R.key.startsWith("GEN")) {
        const f = kind === "A" ? ax(i - 1, 0) : ax(i, 2),
          u =
            kind === "A" ? ax(i - 1, 2) : new THREE.Vector3().crossVectors(ax(i, 2), ax(i - 1, 0));
        q = viewQ(f.negate().toArray(), u.toArray());
      } else q = vq(kind);
      return fit(pts, q, rect, 0);
    },
    // one pair: View A then View B, parameters drawn at their spoken onsets
    pair(R, ann, i, P) {
      const id = ann.id,
        rect = P.rect ?? RECT.left,
        sub = P.gen ? ["i-1", "i"] : [i - 1, i];
      R._pairs = R._pairs || new Map();
      R._pairs.set(i, ann);
      const others = (t) => {
        for (const [k, a] of R._pairs)
          if (k !== i)
            H.clear(
              a.all.map((x) => x.id),
              t,
              0.2,
            );
      };
      if (P.A?.w) {
        const w = P.A.w;
        others(w.t0);
        H.clear(
          ann.all.map((x) => x.id),
          w.t0,
          0.2,
        );
        H.home(R, w.t0, w.t1);
        H.glide(w.t0, w.t1, H.pairView(R, i, "A", rect, P.A), {
          bump: T.last("cam.p") < 0.01 ? 0.35 : 0,
          view: `VIEW A <b>·</b> DOWN ${ptx(`X_{${sub[0]}}`)}`,
        });
        H.isolate(R, [i - 1, i], w.t0, w.t1);
        H.solo(R, [i - 1, i], w.t0);
        H.labs(R, w.t1 - 0.1, [i - 1, i]);
        H.show(id + ".Adot", P.A.dotT ?? w.t1);
        if (P.A.alphaT !== undefined) H.draw(id + ".Aarc", P.A.alphaT, 0.75);
        if (P.A.dT !== undefined) H.draw(id + ".Adim", P.A.dT);
      }
      if (P.B?.w) {
        const w = P.B.w,
          v = { Btop: "TOP", Bbot: "BOTTOM", Bleft: "LEFT (+Y<sub>0</sub>)" }[P.B.view];
        others(w.t0);
        H.clear(
          [".Aarc", ".Adim", ".Adot"].map((k) => id + k),
          w.t0,
          0.2,
        );
        H.home(R, w.t0, w.t1);
        H.glide(w.t0, w.t1, H.pairView(R, i, P.B.view, rect, P.B), {
          bump: T.last("cam.p") < 0.01 ? 0.35 : 0,
          view: `VIEW B <b>·</b> ${v ? v + " <b>·</b> " : ""}DOWN ${ptx(`Z_{${sub[1]}}`)}`,
        });
        H.isolate(R, [i - 1, i], w.t0, w.t1);
        H.solo(R, [i - 1, i], w.t0);
        H.labs(R, w.t1 - 0.1, [i - 1, i]);
        H.show(id + ".Bdot", P.B.dotT ?? w.t1);
        if (P.B.aT !== undefined) H.draw(id + ".Bdim", P.B.aT);
        if (P.B.thT !== undefined) {
          if (P.B.sweep) T.to(`${R.id}.q${i}`, P.B.thT, P.B.thT + (P.B.dur ?? 1.0), P.B.sweep * D);
          H.show(id + ".Barc", P.B.thT + 0.05, 0.2);
        }
      }
    },
    // close a scene: every card / annotation with the prefix is gone 0.05 s before the wipe reaches it
    end(prefixes, t) {
      for (const k of [...T.m.keys()]) {
        if (!k.endsWith(".o") || !prefixes.some((p) => k.startsWith(p)) || T.last(k) < 0.003)
          continue;
        const a = Math.max(t - 0.45, T.lastT(k));
        if (a > t) throw new Error(`end: ${k} keyed at ${T.lastT(k)} after ${t}`);
        T.to(k, a, Math.max(a + 0.02, Math.min(a + 0.25, t)), 0);
      }
    },
  };
  return H;
}
// annotation set for Views A and B of pair {i-1},{i} (modified DH: alpha_{i-1}, a_{i-1}, d_i, theta_i)
export function pairAnnos(world, T, R, i, o = {}) {
  const id = `${R.id}.p${i}`,
    r = o.r ?? R.ax * 0.78,
    AM = 0xf59e0b,
    CY = 0x0891b2,
    lab = (s, k) => (o.gen ? `${s}_{${k === i - 1 ? "i-1" : "i"}}` : `${s}_{${k}}`),
    fx = o.fx?.[i] ?? {};
  const A = [
    new Arc(world, T, id + ".Aarc", {
      center: () => R.P(i),
      axis: () => R.A(i - 1, "X"),
      from: () => R.A(i - 1, "Z"),
      ang: () => R.row(i).al,
      r,
      color: AM,
      tex: lab("\\alpha", i - 1),
      ...fx.Aarc,
    }),
    new Dim(world, T, id + ".Adim", {
      p0: () => R.P(i),
      p1: () => R.O(i),
      color: CY,
      tex: lab("d", i),
      // offset in the View A plane, on the far side of the alpha arc
      off: () =>
        new THREE.Vector3()
          .crossVectors(R.A(i - 1, "X"), R.A(i, "Z"))
          .multiplyScalar((R.row(i).al < 0 ? -1 : 1) * R.ax * 0.5),
      dx: 0,
      dy: 0,
      ...fx.Adim,
    }),
    new Dot(world, T, id + ".Adot", {
      at: () => R.O(i - 1),
      tex: lab("a", i - 1),
      color: CY,
      ...fx.Adot,
    }),
  ];
  const B = [
    new Arc(world, T, id + ".Barc", {
      center: () => R.P(i),
      axis: () => R.A(i, "Z"),
      from: () => R.A(i - 1, "X"),
      ang: () => R.row(i).th,
      r,
      color: AM,
      tex: lab("\\theta", i),
      ...fx.Barc,
    }),
    new Dim(world, T, id + ".Bdim", {
      p0: () => R.O(i - 1),
      p1: () => R.P(i),
      color: CY,
      tex: lab("a", i - 1),
      // offset in the View B plane, opposite to positive theta
      off: () =>
        new THREE.Vector3().crossVectors(R.A(i, "Z"), R.A(i - 1, "X")).multiplyScalar(-R.ax * 0.5),
      dx: 0,
      dy: 0,
      ...fx.Bdim,
    }),
    new Dot(world, T, id + ".Bdot", { at: () => R.O(i), tex: lab("d", i), color: CY, ...fx.Bdot }),
  ];
  return { id, all: [...A, ...B] };
}
