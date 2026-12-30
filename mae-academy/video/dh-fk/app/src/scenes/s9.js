import * as THREE from "three";
import { Robot, Poly, Dim, triad } from "../rig.js";
import { fit, robotPts, D } from "../macros.js";
import { orbitQ, tex } from "../world.js";
import { phrase, clock } from "../sync.js";
import { EQ, SCARA_T, PUMA_T } from "../eq.js";
import { matrix } from "../ui.js";
import { cyl, box, STEEL, MID, DARK, CHROME } from "../body.js";
import { reticle } from "./s4.js";
import { worldFrames, ROBOTS } from "../kin.js";
const V = (...a) => new THREE.Vector3(...a);
// Scene 9 - forward kinematics results (Examples 3.6 to 3.10) and the standard frames (Figure 3.5)
export function s9({ T, world, ui, add, H }) {
  const at = clock("S9");
  const t0 = at(320.5),
    tP = at(326.35),
    tS = at(331.45),
    tU = at(335.65),
    tF = at(340.3),
    tE = at(357.6),
    p = (b, w, n) => phrase(b, w, n).t0,
    A = "30:S9a",
    A2 = "31:S9b";
  // Equation 3.9: complete PUMA, {0} = {B}, {N} = {W}
  const R = add(new Robot(world, T, "s9r", "PUMA", { ax: 0.3 }));
  const qp = [20, -25, 15, 0, 35, 0].map((v) => v * D);
  for (const i of [1, 2, 3, 4, 5]) T.def(`s9r.a${i}`, 0);
  qp.forEach((v, k) => T.def(`s9r.q${k + 1}`, v));
  const rp = robotPts(R, [qp, qp.map((v, k) => v + (k === 0 ? 0.35 : 0))]),
    lf = [60, 110, 1150, 905];
  H.cut(t0, fit(rp, orbitQ(-58, 16), lf), { vis: ["s9r"], gnd: -1.3, view: "" });
  H.orbit(t0 + 0.3, tP, -58, -46, 16, rp, lf);
  H.joint(R, 1, [[at(321.2), at(325.8), 40]]);
  H.tag(
    add,
    "s9.tb",
    "$\\{0\\}=\\{B\\}$",
    () => R.O(0).add(V(0, 0, 0.3)),
    "color:#0369A1",
    -130,
    -30,
    "big",
  );
  H.tag(add, "s9.tw", "$\\{N\\}=\\{W\\}$", () => R.O(6), "color:#B45309", 160, 10, "big");
  H.show("s9.tb", p(A, "equation"));
  H.show("s9.tw", p(A, "chains"));
  [0, 1, 2, 3].forEach((k) => {
    // the chain lights up joint by joint from {0} to {N}
    const ids = [
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 6],
    ][k];
    add(
      new Poly(world, T, `s9.ch${k}`, {
        color: 0xf59e0b,
        w: 8,
        arrow: true,
        hs: 30,
        pts: () => [
          k === 0 ? R.O(1) : R.O(ids[0]),
          k === 0
            ? R.O(2).add(R.A(2, "Z").multiplyScalar(0.3))
            : k === 3
              ? R.O(6).add(R.A(6, "Z").multiplyScalar(0.13))
              : k === 1
                ? R.O(3)
                : R.O(4),
        ],
      }),
    );
  });
  H.draw("s9.ch0", p(A, "chains"), 0.4);
  H.draw("s9.ch1", p(A, "chains") + 0.4, 0.5);
  H.draw("s9.ch2", p(A, "chains") + 0.9, 0.5);
  H.draw("s9.ch3", p(A, "chains") + 1.4, 0.3);
  ui.card(
    "s9.e9",
    `<div style="font-size:30px;white-space:nowrap;padding:14px 0">${tex(EQ.e39)}</div><div class="dim" style="font-size:22px;margin-top:10px">Base $\\{0\\}=\\{B\\}$, wrist $\\{N\\}=\\{W\\}$</div>`,
    { x: 1190, y: 330, w: 680, t: "Forward kinematics<em>Eq. 3.9</em>", css: "text-align:center" },
  );
  H.show("s9.e9", p(A, "equation"));
  H.end(["s9."], tP);
  // planar arms: head-to-tail link vectors
  const N = add(new Robot(world, T, "s9n", "R4", { ax: 0.34, fat: 0.034 })),
    qn = [30, 25, -40, 30].map((v) => v * D);
  for (const i of [1, 2, 3]) T.def(`s9n.a${i}`, 0);
  qn.forEach((v, k) => T.def(`s9n.q${k + 1}`, v * 0.9));
  qn.forEach((v, k) => T.to(`s9n.q${k + 1}`, tP + 0.3, at(328.6), v));
  const np = robotPts(N, [qn]);
  H.cut(tP, fit(np, orbitQ(-84, 56), [40, 100, 1125, 910]), { vis: ["s9n"], gnd: -0.375 });
  [1, 2, 3].forEach((k) => {
    add(
      new Poly(world, T, `s9.l${k}`, {
        color: 0x0891b2,
        w: 9,
        arrow: true,
        hs: 36,
        pts: () => [N.O(k), N.O(k + 1)],
        tex: `L_${k}`,
        dy: -46,
      }),
    );
    H.draw(`s9.l${k}`, p(A2, "sum") + (k - 1) * 0.35, 0.35);
  });
  add(
    new Poly(world, T, "s9.lp", {
      color: 0xdc2626,
      w: 6,
      dashed: true,
      arrow: true,
      pts: () => [N.O(1), N.O(4)],
      tex: "p",
      dx: 60,
      dy: 90,
    }),
  );
  H.draw("s9.lp", at(328.5), 0.6);
  ui.card(
    "s9.pl",
    `<div style="font-size:27px;line-height:2.1;white-space:nowrap">${tex("\\sigma_k=\\theta_1+\\dots+\\theta_k")}<br>${tex("p_x=\\sum_{k=1}^{N-1}L_k\\cos\\sigma_k")}<br>${tex("p_y=\\sum_{k=1}^{N-1}L_k\\sin\\sigma_k")}<br>${tex("p_z=0")}<br><span id="s9_ph" style="padding:4px 12px;margin-left:-12px;border-radius:8px">${tex("\\varphi=\\theta_1+\\dots+\\theta_N,\\ \\ R=R_Z(\\varphi)")}</span></div>`,
    {
      x: 1190,
      y: 220,
      w: 680,
      t: "Planar arms: $3\\mathrm{R}$, $4\\mathrm{R}$, $N\\mathrm{R}$<em>Examples 3.6 to 3.8</em>",
    },
  );
  H.show("s9.pl", tP + 0.3);
  T.def("s9.phh", 0);
  T.to("s9.phh", p(A2, "add"), p(A2, "add") + 0.2, 1);
  add({
    update: (t) =>
      (document.getElementById("s9_ph").style.background =
        `rgba(245,158,11,${0.25 * T.get("s9.phh", t, 0)})`),
  });
  H.end(["s9."], tS);
  // SCARA
  const S = add(new Robot(world, T, "s9s", "SCARA", { ax: 0.2 })),
    qs = [30 * D, 60 * D, 0.15, 45 * D];
  for (const i of [1, 2, 3]) T.def(`s9s.a${i}`, 0);
  qs.forEach((v, k) => T.def(`s9s.q${k + 1}`, k === 2 ? 0 : v));
  const sp = robotPts(S, [qs, [qs[0], qs[1], 0, qs[3]]]);
  H.cut(tS, fit(sp, orbitQ(-72, 18), [60, 110, 1030, 905]), { vis: ["s9s"], gnd: 0 });
  const zt = phrase(A2, "l one", 0);
  T.to("s9s.q3", zt.t0, at(334.6), 0.15);
  add(
    new Dim(world, T, "s9.z", {
      p0: () => {
        const o = S.O(4);
        o.z = 0;
        return o;
      },
      p1: () => S.O(4),
      off: () => V(0.2, -0.12, 0),
      color: 0x0891b2,
      tex: "L_1-d_3",
      dx: 84,
      dy: 0,
    }),
  );
  H.draw("s9.z", zt.t0, 0.5);
  ui.card(
    "s9.sc",
    `<div style="display:flex;align-items:center;gap:12px;font-size:25px"><span style="white-space:nowrap">${tex("{}^{0}_{4}T=")}</span>${matrix(
      SCARA_T,
      {
        css: "gap:24px 30px;padding:16px 26px",
        boxes: [{ id: "s9.zb", r0: 3, c0: 4, r1: 3, c1: 4, col: "#D97706" }],
      },
    )}</div>`,
    { x: 1070, y: 260, w: 800, t: "SCARA<em>Example 3.9</em>" },
  );
  H.show("s9.sc", tS + 0.3);
  T.def("s9.zbo", 0);
  T.to("s9.zbo", zt.t0, zt.t0 + 0.25, 1);
  add({ update: (t) => (document.getElementById("s9_zb").style.opacity = T.get("s9.zbo", t, 0)) });
  H.end(["s9."], tU);
  // PUMA: wrist joints sweep, the wrist centre p stays locked
  const U = add(new Robot(world, T, "s9u", "PUMA", { ax: 0.32 }));
  for (const i of [1, 2, 3, 4, 5]) T.def(`s9u.a${i}`, 0);
  const qu = [15, -20, 10].map((v) => v * D);
  qu.forEach((v, k) => T.def(`s9u.q${k + 1}`, v));
  const up = robotPts(U, [
    [...qu, 0, 0, 0],
    [...qu, 0.9, 0.9, 0],
    [...qu, -0.9, -0.9, 0],
  ]);
  H.cut(tU, fit(up, orbitQ(-54, 14), [60, 110, 1050, 905]), { vis: ["s9u"], gnd: -1.3 });
  const sw = [
    [at(336.0), at(337.0), 1],
    [at(337.0), at(338.6), -1],
    [at(338.6), at(339.9), 0.6],
  ];
  H.joint(
    U,
    4,
    sw.map(([a, b, s]) => [a, b, 50 * s]),
  );
  H.joint(
    U,
    5,
    sw.map(([a, b, s]) => [a, b, -50 * s]),
  );
  H.joint(
    U,
    6,
    sw.map(([a, b, s]) => [a, b, 50 * s]),
  );
  reticle(world, T, add, "s9.ret", () => U.O(6), 1, "#16A34A");
  H.show("s9.ret", at(336.0));
  H.tag(add, "s9.pp", "$p$ locked", () => U.O(6), "color:#15803D", 150, -40, "big");
  H.show("s9.pp", at(336.6));
  const L = (a, b) =>
    `<div style="display:grid;grid-template-columns:66px 1fr;height:47px;align-items:center;white-space:nowrap"><span>${tex(a)}</span><span>${tex("=" + b)}</span></div>`;
  const rows = (k) =>
    Object.entries(PUMA_T)
      .filter(([a]) => a[0] === k)
      .map(([a, b]) => L(a, b))
      .join("");
  ui.card(
    "s9.pu",
    `<div style="font-size:22.5px">${rows("r")}<div id="s9_pb" style="margin:12px -14px 0;padding:8px 14px;border-radius:10px">${rows("p")}<div style="font-size:21px;font-weight:600;color:#B45309;margin-top:4px">$p$ depends on θ<sub>1</sub>, θ<sub>2</sub>, θ<sub>3</sub> only</div></div><div class="dim" style="font-size:17px;margin-top:10px">showing entries corrected from handout p.26</div></div>`,
    { x: 1080, y: 150, w: 796, t: "PUMA 560<em>Example 3.10, corrected</em>" },
  );
  H.show("s9.pu", tU + 0.3);
  T.def("s9.pbh", 0);
  T.to("s9.pbh", p(A2, "theta one two"), p(A2, "theta one two") + 0.25, 1);
  add({
    update: (t) =>
      (document.getElementById("s9_pb").style.background =
        `rgba(245,158,11,${0.2 * T.get("s9.pbh", t, 0)})`),
  });
  H.end(["s9."], tF);

  // Figure 3.5: arm, tool pin, work table and target block
  const C = add(new Robot(world, T, "s9c", "SCARA", { ax: 0.17 })),
    q0 = [42 * D, 28 * D, -0.12, -70 * D],
    qg = [-12 * D, -42 * D, 0, 54 * D],
    HT = 0.27, // tool length below {W}
    FL = -0.28,
    toolT = (q) => {
      const W = worldFrames(ROBOTS.SCARA, q)[4];
      return V(W[0][3], W[1][3], W[2][3] - HT);
    },
    gp = toolT(qg);
  for (const i of [1, 2, 3]) T.def(`s9c.a${i}`, 0);
  T.def("s9c.a0", 0);
  T.def("s9c.a4", 0);
  q0.forEach((v, k) => T.def(`s9c.q${k + 1}`, v));
  const props = new THREE.Group(),
    mk = (g, m, x, y, z, par = props) => {
      const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial(m));
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      par.add(o);
      return o;
    };
  world.scene.add(props);
  world.props = props; // counted as part of the subject by the layout QA
  const TX = [gp.x - 0.34, gp.x + 0.3],
    TY = [gp.y - 0.26, gp.y + 0.3],
    top = gp.z - 0.075,
    cx = (TX[0] + TX[1]) / 2,
    cy = (TY[0] + TY[1]) / 2;
  mk(cyl(0.2, 0.16, -FL), MID, 0, 0, FL / 2);
  mk(
    box(TX[1] - TX[0], TY[1] - TY[0], 0.04, 0.01),
    { color: 0xc89f6b, metalness: 0.05, roughness: 0.6 },
    cx,
    cy,
    top - 0.02,
  );
  for (const x of TX)
    for (const y of TY)
      mk(
        box(0.045, 0.045, top - 0.04 - FL, 0.008),
        DARK,
        x + (x < cx ? 0.05 : -0.05),
        y + (y < cy ? 0.05 : -0.05),
        (top - 0.04 + FL) / 2,
      );
  mk(
    box(0.13, 0.13, 0.075, 0.008),
    { color: 0x0ea5e9, metalness: 0.2, roughness: 0.4 },
    gp.x,
    gp.y,
    gp.z - 0.0375,
  );
  mk(cyl(0.018, 0.018, 0.13), CHROME, 0, 0, -0.17, C.nodes[4]);
  const cone = new THREE.ConeGeometry(0.018, 0.035, 24);
  cone.rotateX(-Math.PI / 2);
  mk(cone, STEEL, 0, 0, -HT + 0.0175, C.nodes[4]);
  T.def("s9f.vis", 0);
  const Spt = V(TX[0], TY[0], top),
    fr = (id, at) => {
      const tr = triad(0.17, 0.0065);
      world.scene.add(tr.g);
      T.def(id + ".o", 0);
      add({
        update: (t) => {
          const { p: o, r = 0 } = at();
          tr.g.position.copy(o);
          tr.g.rotation.z = r;
          tr.set(T.get(id + ".o", t, 0));
        },
      });
    },
    phi = () => C.q[0] + C.q[1] + C.q[3],
    tp = () => C.O(4).add(V(0, 0, -HT));
  add({ update: (t) => (props.visible = T.get("s9f.vis", t, 0) > 0.5) });
  fr("s9.fB", () => ({ p: V(0, 0, 0) }));
  fr("s9.fW", () => ({ p: C.O(4), r: phi() }));
  fr("s9.fS", () => ({ p: Spt }));
  fr("s9.fT", () => ({ p: tp(), r: phi() }));
  fr("s9.fG", () => ({ p: gp }));
  const fp = [
    ...robotPts(C, [q0, qg]),
    ...[...TX].flatMap((x) => TY.flatMap((y) => [V(x, y, top), V(x, y, FL)])),
    V(0, -0.2, FL),
    V(0, 0, 0.7),
  ];
  const ff = [40, 95, 1200, 912];
  H.cut(tF, fit(fp, orbitQ(-66, 24), ff), { vis: ["s9c", "s9f"], gnd: FL });
  H.orbit(tF + 0.3, at(353.6), -66, -54, 24, fp, ff);
  const B = "32:S9c";
  [
    ["B", "Base", () => V(0, 0, 0), "base", -120, 20],
    ["W", "Wrist", () => C.O(4), "wrist", 120, -50],
    ["S", "Station", () => Spt, "station", -120, 50],
    ["T", "Tool", tp, "tool", 120, 40],
    ["G", "Goal", () => gp, "goal", 130, 30],
  ].forEach(([k, n, at, w, dx, dy]) => {
    H.tag(
      add,
      `s9.t${k}`,
      `{${k}} <span style="font-weight:500">${n}</span>`,
      at,
      "color:#0F172A",
      dx,
      dy,
      "big",
    );
    H.show(`s9.t${k}`, p(B, w));
    H.show(`s9.f${k}`, p(B, w));
  });
  const bend = (a, b, h) =>
    [...Array(21).keys()].map((i) => {
      const u = i / 20,
        v = a.clone().lerp(b, u);
      return v.add(h.clone().multiplyScalar(4 * u * (1 - u)));
    });
  const po = (id, a, b, h, c) =>
    add(
      new Poly(world, T, id, {
        color: c,
        w: 7,
        dashed: true,
        arrow: true,
        hs: 32,
        pts: () => bend(a(), b(), h),
      }),
    );
  const BL = 0x2563eb,
    OR = 0xd97706;
  po(
    "s9.p1",
    () => V(0, 0, 0),
    () => C.O(4),
    V(-0.05, 0.1, 0.3),
    BL,
  );
  po("s9.p2", () => C.O(4), tp, V(0.09, -0.05, 0), BL);
  po(
    "s9.p3",
    () => V(0, 0, 0),
    () => Spt,
    V(0, -0.08, 0.1),
    OR,
  );
  po("s9.p4", () => Spt, tp, V(0, -0.05, 0.12), OR);
  const tw = p(B, "two paths");
  H.draw("s9.p1", tw, 0.6);
  H.draw("s9.p2", tw + 0.55, 0.3);
  H.draw("s9.p3", tw + 0.95, 0.5);
  H.draw("s9.p4", tw + 1.4, 0.5);
  ui.card(
    "s9.ea",
    `<div style="font-size:29px;white-space:nowrap;padding:8px 0 4px">${tex(EQ.e310a)}</div><div style="display:flex;justify-content:center;gap:50px;font-size:21px;font-weight:600;margin-top:12px"><span style="color:#B45309">via Station</span><span style="color:#1D4ED8">via Wrist</span></div>`,
    { x: 1220, y: 230, w: 650, t: "Two paths to {T}<em>Eq. 3.10a</em>", css: "text-align:center" },
  );
  ui.card(
    "s9.eb",
    `<div style="font-size:29px;white-space:nowrap;padding:8px 0 4px">${tex(EQ.e310b)}</div>`,
    {
      x: 1220,
      y: 500,
      w: 650,
      t: "Solve for tool in station<em>Eq. 3.10b</em>",
      css: "text-align:center",
    },
  );
  H.show("s9.ea", tw);
  H.show("s9.eb", p(B, "solve") - 0.2);
  // the arm carries {T} onto {G}
  const mv = at(353.75);
  H.clear(
    ["s9.p1", "s9.p2", "s9.p3", "s9.p4", "s9.ea", "s9.eb", "s9.tW", "s9.tS", "s9.tB"],
    mv - 0.1,
  );
  T.to("s9c.q1", mv, at(355.4), qg[0]);
  T.to("s9c.q2", mv, at(355.4), qg[1]);
  T.to("s9c.q4", mv, at(355.4), qg[3]);
  T.to("s9c.q3", at(355.3), at(356.1), qg[2]);
  H.glide(
    mv,
    at(355.8),
    fit(
      [
        gp.clone().add(V(-0.36, -0.3, -0.1)),
        gp.clone().add(V(0.36, 0.34, -0.1)),
        V(gp.x, gp.y, 0.62),
        V(gp.x - 0.45, gp.y + 0.3, 0.4),
      ],
      orbitQ(-50, 22),
      [260, 120, 1660, 900],
    ),
  );
  H.clear(["s9.tT", "s9.tG", "s9.fG"], at(355.9));
  H.tag(
    add,
    "s9.co",
    "COINCIDENT <span style='opacity:.6'>·</span> $\\{T\\}=\\{G\\}$",
    () => gp,
    "color:#fff;background:#16A34A;border-color:#16A34A",
    330,
    -30,
    "big",
  );
  H.show("s9.co", at(356.15));
  const ring = world.pin(
    `<div style="width:220px;height:220px;border-radius:50%;border:7px solid #16A34A"></div>`,
  );
  add({
    update: (t) => {
      const u = (t - at(356.1)) / 1.3;
      ring(gp, u > 0 && u < 1 ? 1 - u : 0, 0.25 + 0.75 * Math.max(0, Math.min(1, u)));
    },
  });
  H.end(["s9."], tE);
}
