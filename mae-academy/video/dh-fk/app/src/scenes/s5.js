import { Robot } from "../rig.js";
import { pairAnnos, camMove, isolate, ledger, pairSeq, ledAuto, closeScene } from "../macros.js";
import { autoHL } from "../ui.js";
import { orbitQ } from "../world.js";
import { scene, params, win } from "../sync.js";
import { ROWS } from "../tables.js";
// Scene 5 - 4R and NR planar, Examples 3.2 and 3.8 (block 15:S5a)
export function s5({ T, world, ui, add }) {
  const S = scene("S5"),
    t0 = S.start_sec,
    t1 = S.end_sec,
    id = "15:S5a",
    P = params(id);
  const R = add(new Robot(world, T, "r4", "R4", { ax: 0.26 }));
  for (let i = 0; i <= 4; i++) R.tags(i, "XZ", null, i % 2 ? 24 : -24);
  const ann = pairAnnos(world, T, R, 4, { r: 0.26 });
  ann.all.forEach(add);
  const g = ui.pel(
    "s5.title",
    `<div class="ptitle">Scene 5 &middot; 4R and NR planar</div>`,
    "left:28px;top:22px;width:520px",
  );
  void g;
  ui.table("s5.tbl", ROWS.R4, "left:28px;top:96px;width:512px");
  for (let i = 1; i <= 3; i++) T.def(`s5.tbl.row${i}`, 1);
  T.def("s5.tbl.row4", 0);
  ledger(ui, T, "s5.led4", "R4", 4, "left:28px;top:440px;width:512px");
  const gen = [
    ["0", "0", "0", "\\theta_1"],
    ["0", "L_1", "0", "\\theta_2"],
    ["\\vdots", "\\vdots", "\\vdots", "\\vdots"],
    ["0", "L_{N-1}", "0", "\\theta_N"],
  ];
  ui.table("s5.gen", gen, "left:28px;top:400px;width:512px", {
    labels: ["1", "2", "\\vdots", "N"],
  });
  ui.pel(
    "s5.gent",
    `<div class="ptitle">NR planar &middot; general row</div>`,
    "left:28px;top:360px;width:520px",
  );
  // camera: figure 3.2.6 in perspective, View A before the block, View B in the pause after "alpha three zero,"
  T.to("r4.vis", t0 - 0.01, t0 + 0.4, 1);
  T.to("r4.vis", t1 - 0.5, t1, 0);
  for (const k of ["s5.title", "s5.tbl"]) T.to(k + ".o", t0 + 0.3, t0 + 0.8, 1);
  const pa = P.find((p) => p.spoken === "alpha three"),
    pa2 = P.find((p) => p.spoken === "a three"),
    pt = P.find((p) => p.spoken === "theta four");
  for (let i = 0; i <= 4; i++) T.def(`r4.lb${i}`, 0);
  const wA = win(t0 + 0.0, 0.6, pa.start_sec - 0.05);
  const wB = win(pa.end_sec + 0.05, 0.6, pa2.start_sec - 0.02);
  pairSeq(T, R, ann, 4, {
    A: { w: wA },
    B: { w: wB, view: "Btop", aT: pa2.start_sec, thT: pt.start_sec, sweep: 40 },
  });
  T.to("s5.tbl.row4", pa.start_sec - 0.25, pa.start_sec + 0.1, 1);
  T.to("s5.led4.o", wA.t1, wA.t1 + 0.3, 1);
  ledAuto(T, "s5.led4", P);
  autoHL(T, "s5.tbl", P);
  T.to("r4.lb3", wA.t1, wA.t1 + 0.3, 1);
  T.to("r4.lb4", wA.t1, wA.t1 + 0.3, 1);
  // N R: generic row, camera relaxes to the full chain in the pause after "theta four"
  const tN = P.find((p) => p.spoken === "alpha i minus one"),
    tD = P.find((p) => p.spoken === "d i"),
    tA1 = P.find((p) => p.spoken === "a one"),
    tAn = P.find((p) => p.spoken === "a n minus one");
  const wN = win(pt.end_sec + 0.1, 0.6, tN.start_sec - 0.05);
  camMove(T, wN.t0, wN.t1, { q: orbitQ(-60, 32), tgt: [1.2, 0, 0], h: 1.45, p: 1 });
  isolate(T, "r4", 4, [0, 1, 2, 3, 4], wN.t0, wN.t1);
  for (const k of ["r4.p4.Barc", "r4.p4.Bdim", "r4.p4.Bdot", "s5.led4", "s5.tbl"])
    T.to(k + ".o", wN.t0, wN.t0 + 0.3, 0);
  T.to("r4.q4", wN.t0, wN.t1, 0);
  for (let i = 0; i <= 4; i++) T.to(`r4.lb${i}`, wN.t0, wN.t1, 1);
  for (const k of ["s5.gen", "s5.gent"]) T.to(k + ".o", wN.t1, wN.t1 + 0.3, 1);
  T.to("s5.gen.hh1", tN.start_sec - 0.03, tN.start_sec + 0.02, 1, "lin");
  T.to("s5.gen.hh1", tN.end_sec + 0.5, tN.end_sec + 1.0, 0.0);
  T.to("s5.gen.hh3", tD.start_sec - 0.03, tD.start_sec + 0.02, 1, "lin");
  T.to("s5.gen.hh3", tD.end_sec + 0.5, tD.end_sec + 1.0, 0.0);
  T.to("s5.gen.hl2_2", tA1.start_sec - 0.03, tA1.start_sec + 0.02, 1, "lin");
  T.to("s5.gen.hl2_2", tAn.start_sec - 0.05, tAn.start_sec - 0.01, 0);
  T.to("s5.gen.hl4_2", tAn.start_sec - 0.03, tAn.start_sec + 0.02, 1, "lin");
  T.to("s5.gen.hl4_2", tAn.end_sec + 1.0, tAn.end_sec + 1.5, 0);
  closeScene(T, ui, "s5.", ann.all, [], t1);
}
