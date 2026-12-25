import { Vector3 } from "three";
import { Robot, Poly, Right, Arc, arrow } from "../rig.js";
import { fit, robotPts, RECT, D } from "../macros.js";
import { orbitQ, tex, ptx, COL } from "../world.js";
import { snaps, phrase } from "../sync.js";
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
    tF = 37.1,
    tZ = 51.1,
    tE = 63.45;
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
  // (3) Figure 3.2.2: Z_i on joint axis i, X_i along the common perpendicular toward axis i+1, Y_i by the right hand
  const G = add(new Robot(world, T, "s2g", "GEN2", { ax: 0.42, fat: 0.042 })),
    names = (s) => ({ X: `X_{${s}}`, Y: `Y_{${s}}`, Z: `Z_{${s}}` });
  G.tags(0, "XZ", names("i-1"));
  G.tags(1, "XYZ", names("i"));
  for (const k of ["a0", "a2"]) T.def(`s2g.${k}`, 0);
  T.def("s2g.f0", 0.25);
  const S = snaps("5:S2c")[0],
    gp = robotPts(G, [[0, 0]], { axes: false });
  gp.push(
    ...[0, 1].flatMap((i) => ["X", "Y", "Z"].map((k) => G.O(i).addScaledVector(G.A(i, k), 0.46))),
  );
  const axl = (id, o, f) =>
    add(
      new Poly(world, T, id, {
        color: 0x16a34a,
        w: 4,
        dashed: true,
        pts: () => [
          o().addScaledVector(G.A(f, "Z"), -0.34),
          o().addScaledVector(G.A(f, "Z"), 0.42),
        ],
      }),
    );
  axl("s2.x0", () => G.O(0), 0);
  axl("s2.x1", () => G.P(1), 1);
  axl("s2.x2", () => G.P(2), 2);
  H.tag(
    add,
    "s2.n0",
    "axis $i-1$",
    () => G.O(0).addScaledVector(G.A(0, "Z"), -0.4),
    "color:#15803D",
    0,
    26,
  );
  H.tag(
    add,
    "s2.n1",
    "axis $i$",
    () => G.P(1).addScaledVector(G.A(1, "Z"), -0.4),
    "color:#15803D",
    0,
    26,
  );
  H.tag(
    add,
    "s2.n2",
    "axis $i+1$",
    () => G.P(2).addScaledVector(G.A(2, "Z"), -0.4),
    "color:#15803D",
    0,
    26,
  );
  gp.push(
    ...[0, 1, 2].flatMap((i) =>
      [-0.38, 0.42].map((s) => (i ? G.P(i) : G.O(0)).addScaledVector(G.A(i, "Z"), s)),
    ),
  );
  const g0 = fit(gp, orbitQ(-60, 22), [150, 75, 1770, 915]);
  H.cut(tF, g0, { vis: ["s2g"], gnd: -0.62 });
  const yi = phrase("5:S2c", "y i").t0,
    gr = [110, 50, 1810, 925];
  H.orbit(tF + 0.3, yi - 1.0, -60, -50, 22, gp, gr);
  H.glide(yi - 1.0, yi + 0.1, fit(gp, orbitQ(-32, 38), gr));
  H.orbit(yi + 0.1, S.t0, -32, -28, 38, gp, gr);
  for (const k of ["s2.x0", "s2.x1", "s2.x2"]) H.draw(k, tF + 0.25, 0.7);
  for (const k of ["s2.n0", "s2.n1", "s2.n2"]) H.show(k, tF + 0.4);
  const q = (w) => phrase("5:S2c", w).t0;
  for (const [k, w] of [
    ["Z", "z i"],
    ["X", "x i"],
    ["Y", "y i"],
  ]) {
    T.def(`s2g.a1${k}`, 0);
    T.to(`s2g.a1${k}`, q(w), q(w) + 0.4, 1);
  }
  // labels of frame {i} follow their arrows
  G.lbl.length = 0;
  for (const [i, k, s] of [
    [0, "X", "i-1"],
    [0, "Z", "i-1"],
    [1, "X", "i"],
    [1, "Y", "i"],
    [1, "Z", "i"],
  ])
    H.tag(
      add,
      `s2.t${i}${k}`,
      ptx(`${k}_{${s}}`),
      () => G.O(i).addScaledVector(G.A(i, k), 0.43),
      `color:${{ X: "#2563EB", Y: "#DC2626", Z: "#15803D" }[k]}`,
      0,
      -8,
      "big",
    );
  H.show("s2.t1Z", q("z i"));
  H.show("s2.t1X", q("x i"));
  H.show("s2.t1Y", q("y i"));
  add(
    new Poly(world, T, "s2.cp", {
      color: 0x2563eb,
      w: 5,
      dashed: true,
      pts: () => [G.O(1), G.P(2)],
    }),
  );
  H.draw("s2.cp", q("x i") + 0.3, 1.0);
  add(
    new Arc(world, T, "s2.rh", {
      center: () => G.O(1),
      axis: () => G.A(1, "Z"),
      from: () => G.A(1, "X"),
      ang: () => Math.PI / 2,
      r: 0.3,
      color: 0xf59e0b,
      tex: "right hand: $X_i\\to Y_i$ about $Z_i$",
      lr: 1.25,
      dx: 210,
      dy: -120,
    }),
  );
  H.draw("s2.rh", q("y i") + 0.3, 1.0);
  // View C: sight normal to X_{i-1}; both right angles are true 90 degrees
  H.clear(
    ["s2.rh", "s2.cp", "s2.x2", "s2.n0", "s2.n1", "s2.n2", "s2.t1X", "s2.t1Y", "s2.t1Z"],
    S.t0 - 0.12,
    0.2,
  );
  T.to("s2g.a1", S.t0 - 0.1, S.t0 + 0.2, 0);
  T.to("s2g.f0", S.t0, S.t1, 1);
  T.to("s2g.h2", S.t0, S.t0 + 0.25, 0);
  T.to("s2g.a0", S.t0, S.t1, 1);
  T.def("s2g.a0Y", 0);
  const cp = [G.O(0), G.P(1)].flatMap((o, i) =>
    [-0.3, 0.52].map((s) => o.clone().addScaledVector(G.A(i, "Z"), s)),
  );
  cp.push([-0.1, 0, 0], [1.1, 0, 0]);
  H.glide(S.t0, S.t1, fit(cp, orbitQ(-90, 0), [70, 130, 1340, 890], 0), {
    view: `VIEW C <b>·</b> NORMAL TO ${ptx("X_{i-1}")}`,
  });
  add(
    new Right(world, T, "s2.r0", {
      o: () => G.O(0),
      u: () => G.A(0, "X"),
      v: () => G.A(0, "Z"),
      px: 84,
      tex: "90\\circ",
      dx: 48,
      dy: -26,
    }),
  );
  add(
    new Right(world, T, "s2.r1", {
      o: () => G.P(1),
      u: () => G.A(0, "X").negate(),
      v: () => G.A(1, "Z"),
      px: 84,
      tex: "90\\circ",
      dx: -48,
      dy: -26,
    }),
  );
  const tc = phrase("5:S2c", "ninety").t0;
  H.show("s2.r0", S.t1 - 0.05);
  H.show("s2.r1", S.t1 + 0.1);
  H.show("s2.t0Z", S.t1 - 0.15);
  H.show("s2.t0X", S.t1 - 0.15);
  H.tag(
    add,
    "s2.zi",
    ptx("Z_i"),
    () => G.P(1).addScaledVector(G.A(1, "Z"), 0.52),
    "color:#15803D",
    0,
    -8,
    "big",
  );
  H.show("s2.zi", S.t1 - 0.15);
  // Z_i drawn exactly like Z_{i-1}: same mesh, same length, solid green
  const zi = arrow(COL.Z, 0.42, 0.42 * 0.042);
  world.scene.add(zi);
  T.def("s2.za.o", 0);
  H.show("s2.za", S.t1 - 0.25, 0.3);
  add({
    update: (t) => {
      const o = T.get("s2.za.o", t, 0);
      zi.userData.set(o);
      if (o < 0.004) return;
      zi.position.copy(G.P(1));
      zi.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), G.A(1, "Z"));
    },
  });
  T.def("s2g.body", 1);
  T.to("s2g.body", S.t0, S.t1, 0.35);
  const sk = 38 * D;
  ui.card(
    "s2.c",
    `<div class="eqn">${tex("X_{i-1}\\perp Z_{i-1}")}</div><div class="eqn" style="margin-top:10px">${tex("X_{i-1}\\perp Z_{i}")}</div><div style="height:1px;background:#CBD5E1;margin:20px 0 14px"></div><div style="font-size:21px" class="dim">Seen along X<sub>i−1</sub>: the axes are skew</div><svg width="400" height="265" viewBox="0 0 400 265"><g stroke-linecap="round" stroke-width="9"><line x1="200" y1="240" x2="200" y2="30" stroke="#16A34A"/><line x1="${200 + 60 * Math.sin(sk)}" y1="${175 + 60 * Math.cos(sk)}" x2="${200 - 165 * Math.sin(sk)}" y2="${175 - 165 * Math.cos(sk)}" stroke="#16A34A"/></g><path d="M200 75A100 100 0 0 0 ${200 - 100 * Math.sin(sk)} ${175 - 100 * Math.cos(sk)}" fill="none" stroke="#F59E0B" stroke-width="8"/><circle cx="200" cy="175" r="10" fill="#2563EB"/><g font-size="23" font-weight="700" fill="#16A34A"><text x="214" y="46">Z<tspan font-size="16" dy="6">i−1</tspan></text><text x="52" y="58">Z<tspan font-size="16" dy="6">i</tspan></text></g><text x="146" y="62" font-size="23" font-weight="700" fill="#B45309">α<tspan font-size="16" dy="6">i−1</tspan></text></svg>`,
    { x: 1390, y: 200, w: 462, t: "Perpendicular at both ends" },
  );
  H.show("s2.c", tc);
  H.end(["s2."], tZ);
  // (4) zero pose, {0} on {1}, X_n after X_{n-1}, ghost frame {n+1}
  const F = add(new Robot(world, T, "s2f", "R3", { ax: 0.42, ghost: true, ghostA: 0.62 })),
    qa = [30, -40, 50];
  F.callout(0, [0, 0, 0.62]);
  T.def("s2f.df0", 1);
  for (let i = 0; i <= 3; i++) F.tags(i, "XZ");
  qa.forEach((v, k) => T.def(`s2f.q${k + 1}`, v * D));
  const fp = [...robotPts(F, [[0, 0, 0], qa.map((v) => v * D)]), [0, 0, 1.0], [2.85, 0, 0]],
    fr = [150, 235, 1690, 895];
  H.cut(tZ, fit(fp, orbitQ(-80, 32), fr), { vis: ["s2f"], gnd: -0.375, view: "" });
  H.orbit(tZ + 0.3, tE - 0.2, -80, -70, 32, fp, fr);
  const z = (w) => phrase("6:S2d", w);
  qa.forEach((_, k) => T.to(`s2f.q${k + 1}`, z("assign").t0 + 0.3, z("zero").t1, 0));
  H.labs(F, z("zero").t0, true);
  const fz = z("frame zero"),
    xn = z("x n"),
    gh = z("frame n");
  T.to("s2f.df0", fz.t0 + 0.2, fz.t0 + 1.3, 0);
  ui.list(
    "s2.z",
    [
      tex("\\theta_1=\\theta_2=\\dots=0"),
      tex("\\{0\\}\\equiv\\{1\\}"),
      tex("X_n\\parallel X_{n-1}"),
      tex("\\{n+1\\}\\ \\text{closes link}\\ n"),
    ],
    { x: 1420, y: 96, w: 440, t: "Zero-pose assignment", css: "font-size:30px;line-height:1.5" },
  );
  H.show("s2.z", z("assign").t0);
  [z("all joint").t0, fz.t0, xn.t0, gh.t0].forEach((tt, k) => ui.line("s2.z", k, tt, tt + 1.4));
  T.def("s2f.fg", 0);
  T.to("s2f.fg", gh.t0, gh.t0 + 0.5, 1);
  add(
    new Poly(world, T, "s2.gx", {
      color: 0x64748b,
      w: 5,
      dashed: true,
      pts: () => [F.O(3), F.O(3).addScaledVector(F.A(3, "X"), 0.62)],
    }),
  );
  H.draw("s2.gx", gh.t0, 0.6);
  H.tag(
    add,
    "s2.gt",
    "{n+1}",
    () => F.O(3).addScaledVector(F.A(3, "X"), 0.62),
    "color:#475569",
    -74,
    64,
    "big",
  );
  H.show("s2.gt", gh.t0 + 0.2);
  H.end(["s2."], tE);
  H.labs(F, tE - 0.4, false);
}
