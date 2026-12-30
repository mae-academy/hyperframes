import * as THREE from "three";
import { Robot, Dim, Poly } from "../rig.js";
import { fit, robotPts, pairAnnos, RECT, D } from "../macros.js";
import { orbitQ, ptx } from "../world.js";
import { snaps, phrase, params, win, clock } from "../sync.js";
import { ROWS } from "../tables.js";
import { autoTable } from "../ui.js";
const V = (...a) => new THREE.Vector3(...a);
// Scene 6 - SCARA RRPR (Example 3.3)
export function s6({ T, world, ui, add, H }) {
  const at = clock("S6");
  const t0 = at(177.4),
    tE = at(230.1),
    R = add(new Robot(world, T, "s6r", "SCARA", { ax: 0.2, fat: 0.036 })),
    qh = [-90 * D, 90 * D, 0, 0];
  for (let i = 0; i <= 4; i++) R.tags(i);
  T.def("s6r.q1", qh[0]);
  T.def("s6r.q2", qh[1]);
  // handout figure viewpoint: camera on the -X0, -Y0 side, above; {2},{3},{4} drawn displaced with red leaders
  const off = { 2: [0.0, 0.05, 0.34], 3: [0.3, -0.3, 0.12], 4: [0.42, 0.02, -0.34] };
  for (const k of [2, 3, 4]) {
    R.callout(k, off[k]);
    T.set(`s6r.df${k}`, 150, 1);
  }
  const hp = [...robotPts(R, [qh]), V(0, -0.5, 0.95), V(0.9, -0.8, 0.5), V(0.95, -0.5, 0.0)];
  H.cut(t0, fit(hp, orbitQ(-135, 26), RECT.left), { vis: ["s6r"], gnd: 0, view: "" });
  H.labs(R, t0 + 0.35, true);
  ui.list(
    "s6.k",
    [
      `$5$ links <span class="dim">($0$ to $4$)</span>`,
      `$4$ joints <span class="dim">$\\mathrm{R\\cdot R\\cdot P\\cdot R}$</span>`,
      `<span class="dim" style="font-size:23px">handout pose:</span> ${ptx("\\theta_1\\approx-90^{\\circ},\\ \\theta_2\\approx+90^{\\circ}".replaceAll("^{\\circ}", "\\circ"))}`,
      `<span class="dim" style="font-size:23px">zero pose:</span> ${ptx("\\theta_1=\\theta_2=d_3=\\theta_4=0")}`,
      `{0} and {1} are separated by ${ptx("L_1")}`,
    ],
    {
      x: 1330,
      y: 230,
      w: 530,
      t: "SCARA · RRPR<em>Example 3.3</em>",
      css: "line-height:1.8;font-size:26px",
    },
  );
  const p = (w) => phrase("16:S6a", w);
  H.show("s6.k", t0 + 0.6);
  ui.line("s6.k", 2, t0 + 0.7, at(178.6));
  ui.line("s6.k", 0, p("five links").t0, p("five links").t1);
  ui.line("s6.k", 1, p("four joints").t0, p("four joints").t1);
  T.to("s6r.df2", at(179.6), at(180.4), 0);
  T.to("s6r.df3", at(180.1), at(180.9), 0);
  T.to("s6r.df4", at(180.6), at(181.4), 0);
  const zp = robotPts(R),
    fz = p("frames zero").t0;
  H.glide(at(181.5), at(183.3), fit(zp, orbitQ(-62, 22), RECT.left));
  H.joint(R, 1, [[at(181.7), at(183.3), 0]]);
  H.joint(R, 2, [[at(181.7), at(183.3), 0]]);
  ui.line("s6.k", 3, at(181.9), at(183.3));
  add(
    new Dim(world, T, "s6.L1", {
      p0: () => R.O(0),
      p1: () => R.O(1),
      off: () => V(-0.17, -0.1, 0),
      color: 0x0891b2,
      tex: "L_1",
      dx: -52,
      dy: 0,
    }),
  );
  H.draw("s6.L1", fz + 0.1);
  H.isolate(R, [0, 1], fz - 0.2, fz + 0.2);
  ui.line("s6.k", 4, fz, at(186.5));
  const an = [1, 2, 3, 4].map((i) => {
    const P = pairAnnos(world, T, R, i, {
      r: 0.15,
      fx: {
        [i]: {
          Adot: { dx: -96, dy: i > 2 ? 0 : 60 },
          Bdot: { dx: -88, dy: 68 },
          ...(i === 1 ? { Adim: { tex: "d_1=L_1", dx: -74 } } : {}),
          ...(i > 2 ? { Aarc: { w: 11, lr: 1.35, dy: i === 4 ? -90 : 0 } } : {}),
        },
      },
    });
    P.all.forEach(add);
    return P;
  });
  ui.table("s6.tb", ROWS.SCARA, { x: 1316, y: 230, w: 560, t: "SCARA<em>Table E.1</em>" });
  const wA1 = win(at(186.8), 0.6);
  H.clear(["s6.k", "s6.L1"], wA1.t0 - 0.02, 0.2);
  H.show("s6.tb", wA1.t1);
  const [a3, b3] = snaps("19:S6d"),
    q = (b, w) => phrase(b, w).t0,
    // View A stays until "d one is L one" has been spoken, with d_1 = L_1 in true length; the snap to the top view
    // uses the short pause right before "theta one varies"
    b1 = { t0: phrase("17:S6b", "l one").t1 + 0.005, t1: q("17:S6b", "theta one") - 0.005 };
  H.pair(R, an[0], 1, {
    A: { w: wA1, dT: q("17:S6b", "d one") },
    B: { w: b1, view: "Btop", thT: q("17:S6b", "theta one"), sweep: 40 },
  });
  const c = "18:S6c",
    wA2 = win(at(196.0), 0.6),
    wB2 = win(at(198.2), 0.48);
  H.pair(R, an[1], 2, {
    A: { w: wA2 },
    B: { w: wB2, view: "Btop", aT: q(c, "a one"), thT: q(c, "theta two"), sweep: 40 },
  });
  // joint three: the quill slides, seen in perspective, then View A and View B (bottom)
  const w3 = win(at(204.7), 0.6),
    d = "19:S6d",
    qp = robotPts(
      R,
      [
        [0, 0, 0, 0],
        [0, 0, 0.15, 0],
      ],
      { nodes: [1, 2, 3, 4] },
    );
  H.clear(
    an[1].all.map((x) => x.id),
    w3.t0,
    0.2,
  );
  H.home(R, w3.t0, w3.t1);
  H.labs(R, w3.t0, [2, 3]);
  H.isolate(R, [2, 3], w3.t0, w3.t1);
  H.solo(R, [2, 3], w3.t0);
  H.glide(w3.t0, w3.t1, fit(qp, orbitQ(-58, 18), RECT.left), { bump: 0.4, view: "3D PERSPECTIVE" });
  H.joint(R, 3, [
    [at(205.7), at(206.6), 0.15],
    [at(206.6), at(207.6), 0],
  ]);
  add(
    new Poly(world, T, "s6.pa", {
      color: 0xf59e0b,
      w: 10,
      arrow: true,
      hs: 36,
      pts: () => [V(1.03, 0, 0.42), V(1.03, 0, 0.2)],
      tex: "d_3",
      lc: 0xb45309,
      dx: 48,
      dy: 0,
    }),
  );
  H.show("s6.pa", at(205.7));
  H.hide("s6.pa", at(207.6));
  H.pair(R, an[2], 3, {
    A: { w: a3, alphaT: q(d, "alpha two"), extra: [V(0.9, 0, 0.1), V(0.9, 0, 0.77)] },
    B: { w: b3, view: "Bbot", aT: q(d, "a two") },
  });
  const dv = phrase(d, "d three");
  T.to("s6r.p3.Adim.o", dv.t0, dv.t0 + 0.2, 1);
  H.joint(R, 3, [
    [dv.t0, dv.t0 + 1.4, 0.17],
    [dv.t0 + 1.6, dv.t0 + 2.7, 0],
  ]);
  H.tag(
    add,
    "s6.zd",
    `${ptx("Z_3")} points DOWN`,
    () => R.O(3).add(V(0, 0, -0.12)),
    "color:#15803D",
    -230,
    20,
    "big",
  );
  H.show("s6.zd", q(d, "z three"));
  H.clear(["s6.zd"], at(211.6));
  // pair {3},{4}: View A first, then View B (top)
  const e = "20:S6e",
    wA4 = win(at(219.95), 0.6),
    wB4 = win(at(224.4), 0.5);
  H.pair(R, an[3], 4, {
    A: { w: wA4, alphaT: q(e, "alpha three"), extra: [V(0.9, 0, 0.77)] },
    B: { w: wB4, view: "Btop", thT: q(e, "theta four"), sweep: 40, dur: 0.8 },
  });
  H.tag(
    add,
    "s6.zu",
    `${ptx("Z_4")} points UP`,
    () => R.O(4).add(V(0, 0, 0.12)),
    "color:#15803D",
    210,
    -20,
    "big",
  );
  H.show("s6.zu", q(e, "z four"));
  H.tag(
    add,
    "s6.oo",
    `${ptx("O_4")} on ${ptx("O_3")}: ${ptx("a_3=0,\\ d_4=0")}`,
    () => R.O(4),
    "color:#0F172A",
    330,
    170,
    "big",
  );
  H.clear(["s6.zu"], wB4.t0 - 0.05, 0.2);
  H.show("s6.oo", q(e, "a three"));
  H.hide("s6.oo", q(e, "theta four") - 0.3);
  H.tag(
    add,
    "s6.xx",
    `at ${ptx("\\theta_4=0")}: ${ptx("X_4\\parallel X_3")}`,
    () => R.O(4),
    "color:#2563EB",
    330,
    240,
    "big",
  );
  H.show("s6.xx", q(e, "a three") + 0.5);
  H.hide("s6.xx", q(e, "theta four") - 0.3);
  for (const b of ["17:S6b", "18:S6c", "19:S6d", "20:S6e"]) autoTable(T, "s6.tb", params(b));
  H.end(["s6.", "s6r.p"], tE);
}
