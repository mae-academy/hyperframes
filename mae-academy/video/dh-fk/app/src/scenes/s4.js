import { Robot, Dim } from "../rig.js";
import { fit, robotPts, pairAnnos, RECT } from "../macros.js";
import { orbitQ } from "../world.js";
import { snaps, phrase, params, win, clock } from "../sync.js";
import { ROWS } from "../tables.js";
import { autoTable } from "../ui.js";
import * as THREE from "three";
const RET = `<svg width="150" height="150" viewBox="0 0 150 150" fill="none" stroke="#DC2626" stroke-width="5"><circle cx="75" cy="75" r="44"/><path d="M75 4v44M75 102v44M4 75h44M102 75h44"/></svg>`;
export { RET };
// crosshair locked onto a world point (exact, never repelled)
export function reticle(world, T, add, id, at, scale = 1, color = "#DC2626") {
  const f = world.pin(RET.replace("#DC2626", color));
  T.def(id + ".o", 0);
  add({
    update: (t) => f(at(), T.get(id + ".o", t, 0), scale * (1.5 - 0.5 * T.get(id + ".o", t, 0))),
  });
}
export const linkDims = (world, T, add, R, id, names, z = 0.24) =>
  names.map(([i, nm]) => {
    add(
      new Dim(world, T, `${id}.L${i}`, {
        p0: () => R.O(i),
        p1: () => R.O(i + 1),
        off: () => R.A(i, "Y").multiplyScalar(z),
        color: 0x0891b2,
        tex: nm,
        dy: -36,
      }),
    );
    return `${id}.L${i}`;
  });
// Scene 4 - 3R planar (Example 3.1)
export function s4({ T, world, ui, add, H }) {
  const at = clock("S4");
  const t0 = at(119.3),
    tE = at(155.45),
    R = add(new Robot(world, T, "s4r", "R3", { ax: 0.4, fat: 0.034 }));
  for (let i = 0; i <= 3; i++) R.tags(i);
  const zf = [[0, 0, 0]],
    pts = [...robotPts(R, zf), new THREE.Vector3(0, -0.46, 0), new THREE.Vector3(1.8, -0.46, 0)],
    rf = [90, 250, 1800, 905];
  H.cut(t0, fit(pts, orbitQ(-74, 34), rf), { vis: ["s4r"], gnd: -0.375 });
  linkDims(
    world,
    T,
    add,
    R,
    "s4",
    [
      [1, "L_1"],
      [2, "L_2"],
    ],
    -0.4,
  );
  const p = (w, n) => phrase("11:S4a", w, n),
    s1 = snaps("12:S4b")[0],
    [a2, b2] = snaps("13:S4c");
  H.orbit(t0 + 0.3, s1.t0, -74, -62, 34, pts, rf);
  const F = (x, y) => [70 + 165 * x, 176 - 165 * y];
  const pq = [
    [0, 0],
    [0.82, 0.42],
    [1.52, 0.2],
    [1.95, 0.42],
  ].map((c) => F(...c));
  ui.card(
    "s4.fig",
    `<svg width="430" height="220" viewBox="0 0 430 220" font-size="22" font-weight="700"><path d="M20 176h390" stroke="#CBD5E1" stroke-width="3"/><polyline points="${pq.map((c) => c.join(",")).join(" ")}" fill="none" stroke="#64748B" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/>${pq
      .slice(0, 3)
      .map(
        (c, k) =>
          `<circle cx="${c[0]}" cy="${c[1]}" r="13" fill="#fff" stroke="#0F172A" stroke-width="5"/><text x="${c[0] + 14}" y="${c[1] + 34}" fill="#B45309">θ<tspan font-size="15" dy="5">${k + 1}</tspan></text>`,
      )
      .join(
        "",
      )}<text x="104" y="112" fill="#0891B2">L<tspan font-size="15" dy="5">1</tspan></text><text x="256" y="106" fill="#0891B2">L<tspan font-size="15" dy="5">2</tspan></text></svg>`,
    { x: 1374, y: 96, w: 486, t: "$3\\mathrm{R}$ planar arm<em>Fig. 3.2.4</em>" },
  );
  H.show("s4.fig", t0 + 0.55);
  H.draw("s4.L1", p("l one").t0);
  H.draw("s4.L2", p("l two").t0);
  H.tag(add, "s4.j3", "joint $3$", () => R.O(3), "color:#B45309", 10, 96, "big");
  H.show("s4.j3", p("joint three").t0);
  H.labs(R, p("all").t0, true);
  H.clear(["s4.j3"], p("all").t0);
  H.clear(["s4.fig", "s4.L1", "s4.L2"], s1.t0 - 0.05);
  // pairs, each with View A then View B
  ui.table("s4.tb", ROWS.R3, {
    x: 1316,
    y: 250,
    w: 560,
    t: "$3\\mathrm{R}$ planar<em>Example 3.1</em>",
  });
  H.show("s4.tb", s1.t0 + 0.3);
  const an = [1, 2, 3].map((i) => {
    const P = pairAnnos(world, T, R, i, {
      r: 0.3,
      fx: { [i]: { Adot: { dx: -90 }, Bdot: { dx: -84, dy: 66 } } },
    });
    P.all.forEach(add);
    return P;
  });
  const q = (b, w, n) => phrase(b, w, n).t0,
    w1 = win(at(133.9), 0.45);
  H.pair(R, an[0], 1, {
    A: { w: { t0: s1.t0, t1: s1.t0 + 0.6 }, back: 1.05 }, // the whole base stays above the caption
    B: { w: w1, view: "Btop", thT: q("12:S4b", "theta one"), sweep: 40 },
  });
  H.pair(R, an[1], 2, {
    A: { w: { t0: a2.t0, t1: a2.t0 + 0.6 } },
    B: {
      w: { t0: b2.t0, t1: b2.t0 + 0.6 },
      view: "Btop",
      aT: q("13:S4c", "a one"),
      thT: q("13:S4c", "theta two"),
      sweep: 40,
    },
  });
  const a3 = win(at(144.6), 0.55),
    b3 = win(at(146.9), 0.45);
  H.pair(R, an[2], 3, { A: { w: a3 }, B: { w: b3, view: "Btop", aT: q("14:S4d", "a two") } });
  for (const b of ["12:S4b", "13:S4c", "14:S4d"]) autoTable(T, "s4.tb", params(b));
  // theta_3 turns the end effector, the point (x, y) stays put
  const w4 = win(at(151.0), 0.6);
  H.clear(
    an[2].all.map((x) => x.id),
    w4.t0,
    0.2,
  );
  H.labs(R, w4.t0, false, 0.2);
  H.isolate(R, null, w4.t0, w4.t1);
  H.glide(
    w4.t0,
    w4.t1,
    fit(
      robotPts(R, [
        [0, 0, 1.2],
        [0, 0, -0.9],
        [0, 0, 0],
      ]),
      orbitQ(-84, 58),
      RECT.left,
    ),
    { bump: 0.4, view: "3D PERSPECTIVE" },
  );
  reticle(world, T, add, "s4.ret", () => R.O(3));
  H.show("s4.ret", w4.t1 - 0.1);
  H.joint(R, 3, [
    [w4.t1, at(152.7), 62],
    [at(152.7), at(154.0), -45],
    [at(154.0), at(155.0), 0],
  ]);
  H.tag(add, "s4.xy", "$(x,\\,y)$ fixed", () => R.O(3), "color:#DC2626", 0, 120, "big");
  H.show("s4.xy", at(153.4));
  H.end(["s4."], tE);
}
