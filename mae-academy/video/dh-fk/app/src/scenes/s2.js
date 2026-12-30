import { Vector3 } from "three";
import { Robot, Poly, Right, Arc } from "../rig.js";
import { fit, robotPts, RECT, D } from "../macros.js";
import { orbitQ, tex, ptx } from "../world.js";
import { snaps, phrase, cutAt } from "../sync.js";
// Figure 3.2.1 drawn from true 3D geometry (oblique projection), so every perpendicular is a real one
const pr = ([x, y, z]) => [250 + 150 * x - 78 * y, 236 - 128 * z - 46 * y - 10 * x];
const ln = (a, b, c, w, x = "") => {
  const [p, q] = [pr(a), pr(b)];
  return `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${x}/>`;
};
// translucent plane patch through o, spanned by u and v: shows the depth of each axis at a glance
const plane = (o, u, v, su, sv, fill, st) =>
  `<polygon points="${[
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]
    .map(([a, b]) => pr(o.map((x, i) => x + a * su * u[i] + b * sv * v[i])))
    .map((p) => p.map((x) => x.toFixed(1)).join(","))
    .join(" ")}" fill="${fill}" stroke="${st}" stroke-width="2"/>`;
const EX = [1, 0, 0],
  EY = [0, 1, 0];
const axis = (o, d, s = 1.35, w = 8, c = "#16A34A") => {
  const e = (k) => o.map((v, i) => v + k * d[i]);
  return ln(e(-s), e(s), "#fff", w + 7) + ln(e(-s), e(s), c, w);
};
const sq = (o, u, v, s = 0.17) => {
  const m = (a, b) => o.map((x, i) => x + s * (a * u[i] + b * v[i])),
    P = [o, m(1, 0), m(1, 1), m(0, 1)].map(pr);
  return `<polygon points="${P.map((p) => p.map((x) => x.toFixed(1)).join(",")).join(" ")}" fill="#F59E0B55" stroke="#D97706" stroke-width="4"/>`;
};
const U = [0.97, 0.24, 0],
  W = [-0.3, 0.954, 0],
  Z = [0, 0, 1],
  N = [0, 0, -1];
const perp = (a, b, id) =>
  ln(a, b, "#D97706", 7, `class="${id}" pathLength="1" stroke-dasharray="1"`);
const FIG = {
  skew: () =>
    plane([0, 0, 0], EX, EY, 1.14, 0.82, "rgba(100,116,139,.13)", "rgba(100,116,139,.35)") +
    axis([0, 0, 0], U, 1.35, 6, "#5BBF82") +
    plane([0, 0, 1.25], EX, EY, 1.14, 0.82, "rgba(14,165,233,.13)", "rgba(14,165,233,.45)") +
    axis([0, 0, 1.25], W, 1.15, 11) +
    perp([0, 0, 0], [0, 0, 1.25], "d_skew") +
    `<g class="m_skew">${sq([0, 0, 0], U, Z)}${sq([0, 0, 1.25], W, N)}</g>`,
  cross: () =>
    perp([0, 0, 0.45], [0, 0, -0.42], "d_cross") +
    plane([0, 0, 0.45], EX, EY, 1.14, 0.82, "rgba(14,165,233,.13)", "rgba(14,165,233,.45)") +
    axis([0, 0, 0.45], U, 1.3, 9) +
    axis([0, 0, 0.45], W, 1.15, 9) +
    perp([0, 0, 0.45], [0, 0, 1.4], "d_cross") +
    `<g class="m_cross" fill="#D97706">${[
      [1.4, -1],
      [-0.42, 1],
    ]
      .map(([z, s]) => {
        const p = pr([0, 0, z]);
        return `<path d="M${p[0]} ${p[1] + 26 * s} l-19 ${-34 * s} h38 z"/>`;
      })
      .join("")}${sq([0, 0, 0.45], U, Z)}</g>`,
  par: () =>
    axis([0, 0, 0], U) +
    axis([0, 0, 1.2], U) +
    [-1.1, -0.66, -0.22, 0.22, 0.66, 1.1]
      .map((k) =>
        perp(
          U.map((u) => u * k),
          U.map((u, i) => u * k + 1.2 * Z[i]),
          "d_par",
        ),
      )
      .join("") +
    `<g class="m_par">${sq([0.22 * U[0], 0.22 * U[1], 0], U, Z)}</g>`,
};
// Scene 2 - links, joints and frames (Figures 3.2.1, 3.2.2)
export function s2({ T, world, ui, add, H }) {
  const t0 = 17.25,
    tI = 29.0,
    tF = cutAt("02b"),
    tZ = cutAt("03");
  // (1) serial chain R-R-P-R
  const C = add(new Robot(world, T, "s2c", "SCARA", { ax: 0.2 })),
    q0 = [25, -55, 0, 0].map((v) => v * D);
  T.def("s2c.q1", q0[0]);
  T.def("s2c.q2", q0[1]);
  const pts = robotPts(C, [q0, [25 * D, -55 * D, 0.15, 0]]);
  const wide = [100, 95, 1820, 915];
  H.cut(t0, fit(pts, orbitQ(-62, 24), wide), { vis: ["s2c"], gnd: 0 });
  H.orbit(t0 + 0.3, tI - 0.3, -62, -42, 24, pts, wide);
  const p = (x, n) => phrase("3:S2a", x, n),
    rev = p("revolute"),
    pri = p("prismatic"),
    ji = p("joint i"),
    l0 = p("link i minus one"),
    l1 = p("link i", 1),
    b0 = p("base link"),
    bn = p("link n");
  H.joint(C, 1, [
    [rev.t0 + 0.2, rev.t0 + 1.0, 60],
    [rev.t0 + 1.0, pri.t0 + 0.1, 25],
  ]);
  H.joint(C, 3, [
    [pri.t0 + 0.3, pri.t0 + 1.2, 0.15],
    [pri.t0 + 1.5, pri.t0 + 2.4, 0],
  ]);
  const mid =
      (i, j, u = 0.5) =>
      () =>
        C.O(i).lerp(C.O(j), u),
    up = (f, z) => () => {
      const v = f();
      v.z += z;
      return v;
    };
  add(
    new Arc(world, T, "s2.ra", {
      center: up(mid(1, 1), 0.12),
      axis: () => C.A(0, "Z"),
      from: () => C.A(0, "X"),
      ang: () => C.q[0],
      r: 0.24,
      color: 0xf59e0b,
    }),
  );
  add(
    new Poly(world, T, "s2.pa", {
      color: 0xf59e0b,
      w: 9,
      arrow: true,
      hs: 34,
      pts: () => {
        const o = C.O(2).lerp(C.P(3), 1);
        o.z = 0.33;
        const e = o.clone();
        e.z = 0.1;
        o.x += 0.13;
        e.x += 0.13;
        return [o, e];
      },
    }),
  );
  H.tag(
    add,
    "s2.tR",
    "$\\mathrm{R}$ <span style='font-weight:500'>revolute: rotates</span>",
    up(mid(1, 1), 0.12),
    "color:#0369A1",
    -190,
    -70,
    "big",
  );
  H.tag(
    add,
    "s2.tP",
    "$\\mathrm{P}$ <span style='font-weight:500'>prismatic: translates</span>",
    up(mid(2, 3, 1), 0.18),
    "color:#B45309",
    200,
    -70,
    "big",
  );
  H.show("s2.tR", rev.t0 - 0.05);
  H.show("s2.ra", rev.t0);
  H.hide("s2.ra", pri.t0 - 0.05);
  H.show("s2.tP", pri.t0 - 0.05);
  H.show("s2.pa", pri.t0 + 0.05);
  H.clear(["s2.tR", "s2.tP", "s2.pa"], ji.t0 - 0.5);
  H.tag(add, "s2.ji", "joint $i$", () => C.O(2), "color:#B45309", 0, 130, "big");
  H.tag(add, "s2.la", "link $i-1$", up(mid(1, 2), 0.05), "color:#0369A1", 0, -90, "big");
  H.tag(add, "s2.lb", "link $i$", up(mid(2, 3), 0.05), "color:#0369A1", 40, -100, "big");
  H.show("s2.ji", ji.t0);
  H.show("s2.la", l0.t0);
  H.show("s2.lb", l1.t0);
  H.isolate(C, [1, 2, 3], ji.t0 - 0.1, ji.t0 + 0.3);
  H.clear(["s2.ji", "s2.la", "s2.lb"], b0.t0 - 0.3);
  H.isolate(C, null, b0.t0 - 0.2, b0.t0 + 0.2);
  H.tag(
    add,
    "s2.l0",
    "base link $0$",
    () => {
      const v = C.O(0);
      v.z = 0.15;
      return v;
    },
    "color:#0369A1",
    -170,
    0,
    "big",
  );
  H.tag(add, "s2.ln", "link $n$", () => C.O(4), "color:#0369A1", 150, 50, "big");
  H.show("s2.l0", b0.t0);
  H.show("s2.ln", bn.t0);
  H.end(["s2."], tI);
  // (2) Figure 3.2.1: all three cases, side by side across the full frame
  H.cut(
    tI,
    fit(
      [
        [-1, -1, 0],
        [1, 1, 0.6],
      ],
      orbitQ(-60, 22),
      RECT.full,
    ),
    { vis: [] },
  );
  const ph = (w) => phrase("4:S2b", w).t0;
  ui.el(
    "s2.ft",
    `<span style="font-size:40px;font-weight:700">Common perpendicular between two joint axes</span>`,
    "left:0;top:104px;width:1920px;text-align:center",
  );
  H.show("s2.ft", tI + 0.3);
  [
    ["skew", "Skew axes", "1", "unique common perpendicular", ph("unique")],
    ["cross", "Intersecting axes", "2", "opposite directions", ph("double")],
    ["par", "Parallel axes", "∞", "infinitely many", ph("infinite")],
  ].forEach(([k, name, n, res, tt], j) => {
    ui.card(
      `s2.f_${k}`,
      `<svg width="504" height="400" viewBox="0 -40 500 397">${FIG[k]()}</svg><div id="s2_r_${k}" style="opacity:0;display:flex;align-items:center;justify-content:center;gap:16px;font-size:26px;font-weight:600;color:#B45309;white-space:nowrap"><span style="font-size:46px;line-height:1">${n}</span>${res}</div>`,
      {
        x: 70 + j * 604,
        y: 200,
        w: 572,
        t: `${name}<em>Fig. 3.2.1</em>`,
        css: "padding:24px 32px 26px;text-align:center",
      },
    );
    H.show(`s2.f_${k}`, tI + 0.32 + j * 0.14, 0.5);
    T.def(`s2.k_${k}`, 0);
    T.to(`s2.k_${k}`, tt - 0.25, tt + 0.55, 1);
    add({
      update: (t) => {
        const v = T.get(`s2.k_${k}`, t, 0);
        document.querySelectorAll(`.d_${k}`).forEach((e) => {
          e.style.strokeDashoffset = 1 - v;
          e.style.opacity = v < 0.01 ? 0 : 1;
        });
        document
          .querySelectorAll(`.m_${k}`)
          .forEach((e) => (e.style.opacity = Math.max(0, v * 3 - 2)));
        document.getElementById(`s2_r_${k}`).style.opacity = v;
      },
    });
  });
  H.end(["s2.f"], tF);
  // (3) Figure 3.2.2 for frame {i-1}: Z on joint axis i-1, X along the common perpendicular toward axis i,
  // Y by the right-hand rule. Only two joints, joined by link i-1; Z_i stands on axis i.
  const G = add(new Robot(world, T, "s2g", "GEN1", { ax: 0.42, fat: 0.042 })),
    q = (w, n) => phrase("5:S2c", w, n),
    S = snaps("5:S2c")[0],
    gp = robotPts(G, [[0]], { axes: false });
  gp.push(
    ...["X", "Y", "Z"].map((k) => G.O(0).addScaledVector(G.A(0, k), 0.46)),
    G.O(1).addScaledVector(G.A(1, "Z"), 0.46),
  );
  T.def("s2g.f1", 1);
  for (const k of ["a0X", "a0Y", "a0Z", "a1X", "a1Y", "a1Z"]) T.def(`s2g.${k}`, 0);
  const AXIS = [
    ["s2.x0", "s2.n0", "axis $i-1$", 0],
    ["s2.x1", "s2.n1", "axis $i$", 1],
  ];
  for (const [line, tag, txt, i] of AXIS) {
    const e = (u) => G.O(i).addScaledVector(G.A(i, "Z"), u);
    gp.push(e(-0.4), e(0.46));
    add(
      new Poly(world, T, line, {
        color: 0x16a34a,
        w: 4,
        dashed: true,
        pts: () => [e(-0.36), e(0.46)],
      }),
    );
    H.tag(add, tag, txt, () => e(-0.4), "color:#15803D", 0, 26, "big");
  }
  const gr = [110, 75, 1810, 895];
  H.cut(tF, fit(gp, orbitQ(-66, 22), gr), { vis: ["s2g"], gnd: -0.62 });
  const zw = q("z i minus one"),
    xw = q("x i minus one"),
    pw = q("perpendicular"),
    aw = q("axis i", 1),
    yw = q("y i minus one");
  H.orbit(tF + 0.3, yw.t0 - 1.0, -66, -56, 22, gp, gr);
  H.glide(yw.t0 - 1.0, yw.t0 + 0.1, fit(gp, orbitQ(-54, 34), gr));
  H.orbit(yw.t0 + 0.1, S.t0, -54, -50, 34, gp, gr);
  for (const [line, tag] of AXIS) {
    H.draw(line, tF + 0.25, 0.7);
    H.show(tag, tF + 0.45);
  }
  H.tag(
    add,
    "s2.lk",
    "link $i-1$",
    () =>
      G.O(0)
        .lerp(G.O(1), 0.6)
        .add(new Vector3(0, 0, -0.05)),
    "color:#0369A1",
    0,
    96,
    "big",
  );
  H.show("s2.lk", tF + 0.7);
  // axis tips, each label bound to its own frame and following it
  const AX = [
    [0, "Z", "i-1", zw.t0],
    [0, "X", "i-1", xw.t0],
    [0, "Y", "i-1", yw.t0],
    [1, "Z", "i", aw.t0],
  ];
  for (const [i, k, s, tt] of AX) {
    T.to(`s2g.a${i}${k}`, tt, tt + 0.4, 1);
    H.tag(
      add,
      `s2.t${i}${k}`,
      ptx(`${k}_{${s}}`),
      () => G.O(i).addScaledVector(G.A(i, k), 0.44),
      `color:${{ X: "#2563EB", Y: "#DC2626", Z: "#15803D" }[k]}`,
      0,
      -8,
      "big",
    );
    H.show(`s2.t${i}${k}`, tt);
  }
  // common perpendicular from axis i-1 to axis i
  add(
    new Poly(world, T, "s2.cp", {
      color: 0x2563eb,
      w: 5,
      dashed: true,
      pts: () => [G.O(0), G.P(1)],
    }),
  );
  H.draw("s2.cp", pw.t0, 1.0);
  add(
    new Arc(world, T, "s2.rh", {
      center: () => G.O(0),
      axis: () => G.A(0, "Z"),
      from: () => G.A(0, "X"),
      ang: () => Math.PI / 2,
      r: 0.3,
      color: 0xf59e0b,
      tex: "right-hand rule: $X_{i-1}\\to Y_{i-1}$ about $Z_{i-1}$",
      lr: 1,
      dx: 380,
      dy: -150,
    }),
  );
  H.clear(["s2.lk"], yw.t0 - 0.9);
  H.draw("s2.rh", q("follows").t0, 1.0);
  // View C, inside the 0.60 s silence: sight normal to X_{i-1}, so both right angles are true 90 degrees
  H.clear(["s2.rh", "s2.cp", "s2.n0", "s2.n1", "s2.x0", "s2.x1", "s2.t0Y"], S.t0 - 0.02, 0.2);
  T.to("s2g.a0Y", S.t0, S.t0 + 0.25, 0);
  T.def("s2g.body", 1);
  T.to("s2g.body", S.t0, S.t1, 0.35);
  const cp = [0, 1].flatMap((i) => [-0.3, 0.52].map((s) => G.O(i).addScaledVector(G.A(i, "Z"), s)));
  cp.push([-0.1, 0, 0], [1.46, 0, 0]);
  H.glide(S.t0, S.t1, fit(cp, orbitQ(-90, 0), [70, 130, 1340, 890], 0), {
    view: `VIEW C <b>·</b> NORMAL TO ${ptx("X_{i-1}")}`,
  });
  // frame {i} arrives with X_i; its Y_i follows in the Scene 3 perspective (here it would hide behind Z_i)
  T.to("s2g.a1X", S.t1 - 0.2, S.t1 + 0.2, 1);
  H.tag(
    add,
    "s2.t1X",
    ptx("X_{i}"),
    () => G.O(1).addScaledVector(G.A(1, "X"), 0.44),
    "color:#2563EB",
    0,
    -8,
    "big",
  );
  H.show("s2.t1X", S.t1 - 0.1);
  [
    ["s2.r0", 0, 1],
    ["s2.r1", 1, -1],
  ].forEach(([id, i, dir], k) => {
    add(
      new Right(world, T, id, {
        o: () => G.O(i),
        u: () => G.A(0, "X").multiplyScalar(dir),
        v: () => G.A(i, "Z"),
        px: 84,
        tex: "90\\circ",
        dx: 48 * dir,
        dy: -26,
      }),
    );
    H.show(id, S.t1 - 0.05 + 0.15 * k);
  });
  const sk = 45 * D;
  ui.card(
    "s2.c",
    `<div class="eqn">${tex("X_{i-1}\\perp Z_{i-1}")}</div><div class="eqn" style="margin-top:10px">${tex("X_{i-1}\\perp Z_{i}")}</div><div style="height:1px;background:#CBD5E1;margin:20px 0 14px"></div><div style="font-size:21px" class="dim">Seen along $X_{i-1}$: the axes are skew</div><svg width="400" height="265" viewBox="0 0 400 265"><g stroke-linecap="round" stroke-width="9"><line x1="200" y1="240" x2="200" y2="30" stroke="#16A34A"/><line x1="${200 + 60 * Math.sin(sk)}" y1="${175 + 60 * Math.cos(sk)}" x2="${200 - 165 * Math.sin(sk)}" y2="${175 - 165 * Math.cos(sk)}" stroke="#16A34A"/></g><path d="M200 75A100 100 0 0 0 ${200 - 100 * Math.sin(sk)} ${175 - 100 * Math.cos(sk)}" fill="none" stroke="#F59E0B" stroke-width="8"/><circle cx="200" cy="175" r="10" fill="#2563EB"/><g font-size="23" font-weight="700" fill="#16A34A"><text x="214" y="46">Z<tspan font-size="16" dy="6">i−1</tspan></text><text x="52" y="58">Z<tspan font-size="16" dy="6">i</tspan></text></g><text x="146" y="62" font-size="23" font-weight="700" fill="#B45309">α<tspan font-size="16" dy="6">i−1</tspan></text></svg>`,
    { x: 1390, y: 200, w: 462, t: "Perpendicular at both ends" },
  );
  H.show("s2.c", q("ninety").t0);
  H.end(["s2."], tZ);
}
