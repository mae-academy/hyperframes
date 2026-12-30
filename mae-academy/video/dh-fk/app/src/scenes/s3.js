import * as THREE from "three";
import { Robot, Arc, Dim, Mover, Poly, Right } from "../rig.js";
import { fit, robotPts, pairAnnos, RECT } from "../macros.js";
import { orbitQ, tex, ptx } from "../world.js";
import { snaps, phrase, clock, cutAt } from "../sync.js";
const LOCK = `<svg width="20" height="24" viewBox="0 0 20 24" style="vertical-align:-3px;margin-right:9px"><rect x="1" y="10" width="18" height="13" rx="3" fill="#475569"/><path d="M5 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="#475569" stroke-width="3"/></svg>`;
// Scene 3 - the four parameters on the general pair {i-1},{i}, then revolute vs prismatic
export function s3({ T, world, ui, add, H }) {
  const at = clock("S3");
  const t0 = at(63.45),
    tS = at(102.75),
    tE = cutAt("03b"),
    G = add(new Robot(world, T, "s3g", "GEN3", { ax: 0.42, fat: 0.042 })),
    nm = (s) => ({ X: `X_{${s}}`, Y: `Y_{${s}}`, Z: `Z_{${s}}` });
  G.tags(0, "XZ", nm("i-1"));
  G.tags(1, "XZ", nm("i"));
  const P = pairAnnos(world, T, G, 1, {
    gen: true,
    r: 0.36,
    fx: { 1: { Bdot: { dx: 86, dy: 70 }, Adot: { dx: -96, dy: 60 } } },
  });
  P.all.forEach(add);
  // Figure 3.2.3: X_i runs along the common perpendicular from axis i to the next joint axis, so the next link and
  // Z_{i+1} are ghosted in the perspective opener; they leave with the snap to View A
  const N = 0.36,
    O2 = () => G.O(1).addScaledVector(G.A(1, "X"), G.def.rows[1].a),
    nz = (u) => O2().addScaledVector(G.A(2, "Z"), u),
    pts = [...robotPts(G, [[0, 0]], { nodes: [0, 1] }), nz(-N), nz(N)];
  T.def("s3g.f2", 0.25);
  T.def("s3g.h2", 0.88); // 0.25 x 0.88 = 22 %
  T.def("s3g.a2", 0);
  H.cut(t0, fit(pts, orbitQ(-80, 26), RECT.left), { vis: ["s3g"], gnd: -0.42, view: "" });
  const S = snaps("8:S3b")[0],
    SB = snaps("9:S3c")[0];
  add(
    new Poly(world, T, "s3.xn", {
      color: 0x2563eb,
      w: 3.5,
      dashed: true,
      pts: () => [G.O(1).addScaledVector(G.A(1, "X"), G.ax), O2()],
    }),
  );
  add(
    new Poly(world, T, "s3.zn", {
      color: 0x16a34a,
      w: 5,
      dashed: true,
      arrow: true,
      hs: 26,
      headAfter: 0.8,
      pts: () => [nz(-N), nz(N)],
    }),
  );
  add(
    new Right(world, T, "s3.rn", {
      o: O2,
      u: () => G.A(1, "X").negate(),
      v: () => G.A(2, "Z"),
      px: 26,
    }),
  );
  H.tag(
    add,
    "s3.tn",
    "$Z_{i+1}$ <span style='font-weight:500'>(next axis)</span>",
    () => nz(N),
    "color:#15803D;opacity:.8",
    0,
    -22,
  );
  for (const [i, s] of [
    [0, "i-1"],
    [1, "i"],
  ]) {
    H.tag(
      add,
      `s3.y${i}`,
      ptx(`Y_{${s}}`),
      () => G.O(i).addScaledVector(G.A(i, "Y"), G.ax * 1.02),
      "color:#DC2626",
      0,
      -4,
    );
    H.show(`s3.y${i}`, t0 + 0.4, 0.25);
  }
  const ghost = (id, t, o, d) => {
    T.to(id + ".o", t, t + 0.15, o);
    T.set(id + ".p", t - 0.01, 0);
    T.to(id + ".p", t, t + d, 1, "io");
  };
  ghost("s3.xn", t0 + 0.6, 0.75, 0.6);
  ghost("s3.zn", t0 + 1.0, 0.35, 0.6);
  T.to("s3.rn.o", t0 + 1.5, t0 + 1.8, 0.7);
  H.show("s3.tn", t0 + 1.3);
  H.clear(["s3.xn", "s3.zn", "s3.rn", "s3.tn", "s3.y0", "s3.y1"], S.t0, 0.2);
  T.to("s3g.h2", S.t0, S.t0 + 0.25, 0);
  H.orbit(t0 + 0.3, S.t0, -80, -70, 26, pts, RECT.left);
  H.labs(G, t0 + 0.4, true);
  const p = (w, n) => phrase("7:S3a", w, n);
  // {i-1} rides onto {i}
  add(new Mover(world, T, "s3.mv", { len: 0.42, row: () => G.row(1) }));
  T.def("s3.mv.p", 0);
  H.show("s3.mv", at(64.4), 0.2);
  T.to("s3.mv.p", at(64.9), at(65.8), 1);
  T.to("s3.mv.p", at(65.8), at(66.7), 2);
  T.to("s3.mv.p", at(66.7), at(67.5), 3);
  T.to("s3.mv.p", at(67.5), at(68.3), 4);
  H.hide("s3.mv", at(68.4));
  const M = (sym, txt) =>
    `<span style="display:inline-block;width:92px;font-size:30px">${tex(sym)}</span><span style="font-size:22px">${txt}</span>`;
  const z = (s) => ptx(s);
  ui.list(
    "s3.k",
    [
      M("a_{i-1}", `distance ${z("Z_{i-1}")} → ${z("Z_i")} along ${z("X_{i-1}")}`),
      M("\\alpha_{i-1}", `angle ${z("Z_{i-1}")} → ${z("Z_i")} about ${z("X_{i-1}")}`),
      M("d_i", `distance ${z("X_{i-1}")} → ${z("X_i")} along ${z("Z_i")}`),
      M("\\theta_i", `angle ${z("X_{i-1}")} → ${z("X_i")} about ${z("Z_i")}`),
    ],
    {
      x: 1316,
      y: 250,
      w: 560,
      t: 'Four parameters<em id="s3_n">0 / 4</em>',
      css: "line-height:1.7",
    },
  );
  const on = [p("a i minus one"), p("alpha i minus one"), p("d i"), p("theta i")];
  H.show("s3.k", on[0].t0 - 0.4);
  ui.text("s3.n", [[0, "0 / 4"], ...on.map((o, k) => [o.t0, `${k + 1} / 4`])]);
  on.forEach((o, k) => {
    ui.line("s3.k", k, o.t0, o.t1);
    H.draw(P.id + [".Bdim", ".Aarc", ".Adim", ".Barc"][k], o.t0, 0.7);
  });
  // View A then View B in the two marked silences
  const a = phrase("8:S3b", "alpha i minus one"),
    d = phrase("8:S3b", "d i"),
    e = phrase("8:S3b", "a i minus one"),
    th = phrase("9:S3c", "theta i"),
    ai = phrase("9:S3c", "a i minus one");
  H.pair(G, P, 1, {
    gen: true,
    A: { w: S, alphaT: a.t0, dT: d.t0, dotT: e.t0 },
    B: { w: SB, thT: th.t0, aT: ai.t0 },
  });
  T.set(P.id + ".Barc.p", th.t0 - 0.01, 0);
  T.to(P.id + ".Barc.p", th.t0, th.t0 + 0.8, 1, "io");
  ui.line("s3.k", 1, a.t0, a.t1);
  ui.line("s3.k", 2, d.t0, d.t1);
  ui.line("s3.k", 0, e.t0, e.t1);
  ui.line("s3.k", 3, th.t0, th.t1);
  ui.line("s3.k", 0, ai.t0, ai.t1);
  H.end(["s3.", P.id], tS);
  H.labs(G, tS - 0.4, false);
  // revolute | prismatic
  const L = add(new Robot(world, T, "s3r", "REVJ", { ax: 0.5, fat: 0.034 })),
    Q = add(new Robot(world, T, "s3p", "PRISJ", { ax: 0.42, fat: 0.045 }));
  L.group.position.set(-0.98, 0, 0);
  Q.group.position.set(0.98, 0, 0);
  for (const R of [L, Q]) {
    T.def(`${R.id}.a0`, 0);
    R.tags(1, "XZ", nm("i"));
  }
  const ps = [...robotPts(L, [[-0.5], [0.9]]), ...robotPts(Q, [[-0.12], [0.5]])];
  H.cut(tS, fit(ps, orbitQ(-90, 24), [80, 212, 1840, 828]), {
    vis: ["s3r", "s3p"],
    gnd: -0.45,
    view: "",
  });
  H.labs(L, tS + 0.4, true);
  H.labs(Q, tS + 0.4, true);
  const b = (w, n) => phrase("10:S3d", w, n),
    pr = b("prismatic");
  T.def("s3p.f0", 0.3);
  T.def("s3p.f1", 0.3);
  H.joint(L, 1, [
    [at(103.5), at(104.6), 50],
    [at(104.6), at(106.2), -28],
    [at(106.2), at(107.8), 50],
    [at(107.8), at(109.4), -28],
    [at(109.4), at(110.5), 25],
  ]);
  for (const k of ["f0", "f1"]) {
    T.to(`s3p.${k}`, pr.t0 - 0.35, pr.t0, 1);
    T.to(`s3r.${k}`, pr.t0 - 0.35, pr.t0, 0.3);
    T.to(`s3r.${k}`, at(116.2), at(116.6), 1);
  }
  H.joint(Q, 1, [
    [at(111.3), at(112.4), 0.48],
    [at(112.4), at(113.8), -0.1],
    [at(113.8), at(115.2), 0.48],
    [at(115.2), at(116.6), -0.1],
    [at(116.6), at(118.4), 0.3],
  ]);
  add(
    new Arc(world, T, "s3.th", {
      center: () => L.O(1).add(new THREE.Vector3(0, 0, 0.13)),
      axis: () => L.A(1, "Z"),
      from: () => new THREE.Vector3(1, 0, 0),
      ang: () => L.q[0],
      r: 0.46,
      color: 0xf59e0b,
      w: 11,
    }),
  );
  add(
    new Dim(world, T, "s3.d", {
      p0: () => Q.O(0).add(new THREE.Vector3(-0.56, 0, -0.36)),
      p1: () => Q.O(1).add(new THREE.Vector3(-0.56, 0, 0)),
      color: 0xf59e0b,
      w: 11,
      tex: "d_i",
      dx: -58,
      dy: 0,
    }),
  );
  H.show("s3.th", b("theta i").t0);
  H.hide("s3.th", pr.t0 - 0.35);
  H.show("s3.th", at(116.2));
  H.show("s3.d", b("d i", 1).t0);
  ui.el("s3.sp", "", "", "split free");
  H.show("s3.sp", tS + 0.05);
  const head = (id, x, name, v, tt) => {
    ui.el(
      id,
      `<div style="font-size:32px;font-weight:700">${name}</div><div style="display:inline-block;margin-top:10px;padding:8px 26px;border-radius:999px;background:#F59E0B;color:#0F172A;font-size:27px;font-weight:600">${ptx(v)} variable</div>`,
      `left:${x}px;top:96px;width:700px;text-align:center`,
    );
    H.show(id, tt);
  };
  head("s3.hr", 130, "Revolute joint", "\\theta_i", b("revolute").t0);
  head("s3.hp", 1090, "Prismatic joint", "d_i", pr.t0);
  const locks = (id, x, items) =>
    items.forEach(([s, tt], k) => {
      ui.card(`${id}${k}`, `${LOCK}${ptx(s)}`, {
        x: x + k * 176,
        y: 836,
        w: 160,
        css: "padding:10px 0 12px;text-align:center;font-weight:600;border-radius:999px;font-size:25px",
      });
      H.show(`${id}${k}`, tt);
    });
  locks("s3.lr", 224, [
    ["a_{i-1}", b("a i minus one").t0],
    ["\\alpha_{i-1}", b("alpha i minus one").t0],
    ["d_i", b("d i").t0],
  ]);
  locks("s3.lp", 1184, [
    ["a_{i-1}", b("a i minus one", 1).t0],
    ["\\alpha_{i-1}", b("alpha i minus one", 1).t0],
    ["\\theta_i", b("theta i", 1).t0],
  ]);
  ui.el(
    "s3.3n",
    `<span style="display:inline-block;padding:16px 38px;border-radius:999px;background:#0F172A;color:#fff;font-size:32px;font-weight:600;box-shadow:0 12px 32px rgba(15,23,42,.22)">$3n$ fixed parameters <span style="color:#38BDF8">·</span> $n$ variables</span>`,
    "left:0;top:112px;width:1920px;text-align:center",
    "free",
  );
  H.show("s3.3n", at(116.3));
  H.end(["s3."], tE);
}
