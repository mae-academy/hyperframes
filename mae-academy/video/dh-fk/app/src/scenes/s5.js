import { Robot } from "../rig.js";
import { fit, robotPts, pairAnnos } from "../macros.js";
import { orbitQ } from "../world.js";
import { phrase, params, win, clock } from "../sync.js";
import { ROWS } from "../tables.js";
import { autoTable, cellAt } from "../ui.js";
import { linkDims } from "./s4.js";
// Scene 5 - 4R planar (Example 3.2) and the NR generalisation (Example 3.8)
export function s5({ T, world, ui, add, H }) {
  const at = clock("S5");
  const t0 = at(155.45),
    tN = at(164.5),
    tE = at(177.4),
    R = add(new Robot(world, T, "s5r", "R4", { ax: 0.4, fat: 0.034 }));
  for (let i = 0; i <= 4; i++) R.tags(i);
  const lf = [70, 130, 1270, 905];
  const pts = [...robotPts(R), [0, -0.46, 0], [2.4, -0.46, 0]];
  H.cut(t0, fit(pts, orbitQ(-68, 38), [50, 200, 1290, 905]), {
    vis: ["s5r"],
    gnd: -0.375,
    view: "",
  });
  linkDims(
    world,
    T,
    add,
    R,
    "s5",
    [
      [1, "L_1"],
      [2, "L_2"],
      [3, "L_3"],
    ],
    -0.4,
  );
  [at(156.4), at(156.9), at(157.6)].forEach((t, k) => H.draw(`s5.L${k + 1}`, t, 0.5));
  H.tag(add, "s5.j4", "joint $4$", () => R.O(4), "color:#B45309", 0, 96, "big");
  H.show("s5.j4", at(158.2));
  const w = win(at(159.4), 0.28);
  H.orbit(t0 + 0.3, w.t0, -68, -60, 38, pts, [50, 200, 1290, 905]);
  H.clear(["s5.L1", "s5.L2", "s5.L3", "s5.j4"], w.t0 - 0.2, 0.18);
  const P = pairAnnos(world, T, R, 4, { r: 0.3, fx: { 4: { Bdot: { dx: -84, dy: 66 } } } });
  P.all.forEach(add);
  const q = (x) => phrase("15:S5a", x);
  H.pair(R, P, 4, {
    rect: lf,
    B: { w, view: "Btop", aT: q("a three").t0, thT: q("theta four").t0, sweep: 40, dur: 0.8 },
  });
  ui.table("s5.tb", ROWS.R4, {
    x: 1316,
    y: 130,
    w: 560,
    t: "$4\\mathrm{R}$ planar<em>Example 3.2</em>",
  });
  for (const i of [1, 2, 3]) T.set(`s5.tb.row${i}`, 150, 1);
  H.show("s5.tb", w.t1);
  autoTable(
    T,
    "s5.tb",
    params("15:S5a").filter((x) => x.start_sec < tN),
  );
  ui.card(
    "s5.va",
    `<svg width="500" height="225" viewBox="0 0 500 225" font-size="24" font-weight="700" stroke-linecap="round"><path d="M175 190V52M165 190h20" stroke="#16A34A" stroke-width="9"/><path d="M160 58l15-34 15 34z" fill="#16A34A"/><path d="M175 190h150" stroke="#DC2626" stroke-width="9"/><path d="M320 175l34 15-34 15z" fill="#DC2626"/><circle cx="175" cy="190" r="13" fill="#2563EB"/><foreignObject x="205" y="33" width="110" height="34" style="overflow:visible"><div style="font-size:26px;line-height:1.3;white-space:nowrap;color:#15803D">$Z_3\\parallel Z_4$</div></foreignObject><foreignObject x="205" y="85" width="110" height="34" style="overflow:visible"><div style="font-size:26px;line-height:1.3;white-space:nowrap;color:#B45309">$\\alpha_3=0,\\ d_4=0$</div></foreignObject><foreignObject x="366" y="171" width="110" height="34" style="overflow:visible"><div style="font-size:26px;line-height:1.3;white-space:nowrap;color:#DC2626">$Y_3,\\ Y_4$</div></foreignObject></svg>`,
    { x: 1316, y: 570, w: 560, t: "<span>View A · down X<sub>3</sub></span>" },
  );
  H.show("s5.va", q("alpha three").t0);
  H.end(["s5.", P.id], tN);
  H.labs(R, tN - 0.4, false);
  // NR: the same row repeats; extra joints extend the chain
  const N = add(new Robot(world, T, "s5n", "RN", { ax: 0.34, fat: 0.036 })),
    bend = [-14, -12, 20, 24, -20, -16];
  const np = [...robotPts(N), ...robotPts(N, [bend.map((v) => (v * Math.PI) / 180)])],
    nr = [70, 400, 1850, 905];
  H.cut(tN, fit(np, orbitQ(-80, 44), nr), { vis: ["s5n"], view: "" });
  H.orbit(tN + 0.3, tE - 0.2, -80, -72, 44, np, nr);
  for (const i of [5, 6]) {
    T.def(`s5n.h${i}`, 0);
    T.to(`s5n.h${i}`, at(165.2) + (i - 5) * 0.6, at(165.7) + (i - 5) * 0.6, 1);
  }
  linkDims(
    world,
    T,
    add,
    N,
    "s5n.d",
    [
      [1, "L_1"],
      [2, "L_2"],
      [3, "L_3"],
      [4, "⋯"],
      [5, "L_{N-1}"],
    ],
    -0.36,
  );
  ui.table(
    "s5.tn",
    [
      ["0", "0", "0", "\\theta_1"],
      ["0", "L_1", "0", "\\theta_2"],
      ["\\vdots", "\\vdots", "\\vdots", "\\vdots"],
      ["0", "L_{N-1}", "0", "\\theta_N"],
    ],
    {
      x: 1316,
      y: 90,
      w: 560,
      t: "$N\\mathrm{R}$ planar<em>general rows</em>",
      shown: true,
      labels: ["1", "2", "\\vdots", "N"],
      css: "",
    },
  );
  H.show("s5.tn", at(166.0));
  const al = q("every alpha"),
    d = q("d i"),
    a = q("a one"),
    aN = q("a n minus one"),
    l1 = q("are l one");
  for (const r of [1, 2, 4]) {
    cellAt(T, "s5.tn", r, 1, al.t0 + 0.3, al.t1, 1.2);
    cellAt(T, "s5.tn", r, 3, d.t0, d.t1, 1.2);
  }
  cellAt(T, "s5.tn", 2, 2, a.t0, aN.t1, 2.5);
  cellAt(T, "s5.tn", 4, 2, aN.t0, aN.t1, 3);
  [0, 1, 2, 3, 4].forEach((k) => H.draw(`s5n.d.L${k + 1}`, l1.t0 + k * 0.35, 0.4));
  bend.forEach((v, k) =>
    H.joint(N, k + 1, [
      [at(166.6), at(169.6), v],
      [at(175.0), at(177.1), v * 0.4],
    ]),
  );
  H.end(["s5.", "s5n."], tE);
}
