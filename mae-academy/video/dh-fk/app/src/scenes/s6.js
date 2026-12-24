import { Robot } from "../rig.js";
import {
  pairAnnos,
  camMove,
  isolate,
  ledger,
  pairSeq,
  ledAuto,
  tblRows,
  closeScene,
} from "../macros.js";
import { autoHL } from "../ui.js";
import { orbitQ, tex } from "../world.js";
import { scene, params, snaps, win, phrase } from "../sync.js";
import { ROWS } from "../tables.js";
const D = Math.PI / 180;
// Scene 6 - SCARA RRPR, Example 3.3 (blocks 16:S6a .. 20:S6e)
export function s6({ T, world, ui, add }) {
  const S = scene("S6"),
    t0 = S.start_sec,
    t1 = S.end_sec;
  const R = add(new Robot(world, T, "sc", "SCARA", { ax: 0.15 }));
  for (let i = 0; i <= 4; i++) R.tags(i, "XZ", null, i % 2 ? 22 : -22);
  const A = [null, 1, 2, 3, 4].map((_, k) => (k ? pairAnnos(world, T, R, k, { r: 0.15 }) : null));
  for (const a of A.slice(1)) a.all.forEach(add);
  ui.pel(
    "s6.title",
    `<div class="ptitle">Scene 6 &middot; SCARA RRPR</div>`,
    "left:28px;top:22px;width:520px",
  );
  ui.table("s6.tbl", ROWS.SCARA, "left:28px;top:96px;width:512px");
  const all = ["16:S6a", "17:S6b", "18:S6c", "19:S6d", "20:S6e"].flatMap((b) => params(b));
  tblRows(T, "s6.tbl", 4, all);
  [1, 2, 3, 4].forEach((i) =>
    ledger(ui, T, `s6.led${i}`, "SCARA", i, "left:28px;top:470px;width:512px"),
  );
  ui.pel(
    "s6.count",
    `<div class="ptitle" style="margin-bottom:10px">Structure</div><div style="font-size:30px;line-height:1.5">${tex("5\\text{ links, }4\\text{ joints}")}<br>${tex("\\mathrm{R}\\;\\mathrm{R}\\;\\mathrm{P}\\;\\mathrm{R}")}</div>`,
    "left:28px;top:470px;width:512px",
    "card",
  );
  ui.pel(
    "s6.pose",
    `<div class="ptitle" style="margin-bottom:6px">Handout pose</div>${tex("\\theta_1 \\approx -90^\\circ,\\ \\theta_2 \\approx +90^\\circ")}`,
    "left:28px;top:660px;width:512px",
    "card",
  );
  ui.pel(
    "s6.e1",
    `<div class="ptitle">Table E.1 complete</div>`,
    "left:28px;top:700px;width:512px",
  );
  // camera: handout viewpoint (camera on the -X0,-Y0 side, above), SCARA in the pose of the figure
  const w0 = win(t0, 0.6, t0 + 1.4);
  camMove(T, w0.t0, w0.t1, { q: orbitQ(225, 28), tgt: [0.45, 0.2, 0.2], h: 0.95, p: 1 });
  T.to("sc.vis", t0 - 0.01, t0 + 0.4, 1);
  T.to("sc.vis", t1 - 0.5, t1, 0);
  for (const k of ["s6.title", "s6.tbl"]) T.to(k + ".o", t0 + 0.3, t0 + 0.8, 1);
  for (let i = 0; i <= 4; i++) {
    T.def(`sc.lb${i}`, 0);
    T.to(`sc.lb${i}`, t0 + 0.6, t0 + 1.0, 1);
  }
  // 16:S6a - structure counted, frames {0} and {1} do not coincide, pose driven to zero
  const a = "16:S6a",
    f5 = phrase(a, "five links"),
    f4 = phrase(a, "four joints"),
    frm = phrase(a, "frames zero");
  T.def("sc.q1", -90 * D);
  T.def("sc.q2", 90 * D);
  T.to("s6.pose.o", t0 + 0.6, t0 + 1.0, 1);
  T.to("s6.count.o", f5.t0, f5.t0 + 0.4, 1);
  T.to("sc.q1", f4.t1 + 0.3, f4.t1 + 1.6, 0);
  T.to("sc.q2", f4.t1 + 0.3, f4.t1 + 1.6, 0);
  T.to("s6.pose.o", f4.t1 + 0.3, f4.t1 + 0.8, 0);
  isolate(T, "sc", 4, [0, 1], frm.t0 - 0.2, frm.t0 + 0.2);
  // 17:S6b {0},{1}: View A before the block, View B at the diamond
  const b = "17:S6b",
    Pb = params(b),
    sb = snaps(b)[0];
  const wA1 = win(t0 + 4.0, 0.6, Pb[0].start_sec - 0.05);
  T.to("s6.count.o", wA1.t0, wA1.t0 + 0.3, 0);
  pairSeq(T, R, A[1], 1, {
    A: { w: wA1, dT: wA1.t1 + 0.3 },
    B: { w: sb, view: "Btop", thT: Pb[3].start_sec, sweep: 40 },
  });
  T.to("s6.led1.o", wA1.t1, wA1.t1 + 0.3, 1);
  ledAuto(T, "s6.led1", Pb);
  autoHL(T, "s6.tbl", Pb);
  // 18:S6c {1},{2}
  const c = "18:S6c",
    Pc = params(c),
    wA2 = win(Pc[0].start_sec - 0.9, 0.6, Pc[0].start_sec - 0.05),
    wB2 = win(Pc[0].end_sec + 0.05, 0.6, Pc[1].start_sec - 0.02);
  T.to("s6.led1.o", wA2.t0, wA2.t0 + 0.3, 0);
  pairSeq(T, R, A[2], 2, {
    A: { w: wA2 },
    B: { w: wB2, view: "Btop", aT: Pc[1].start_sec, thT: Pc[3].start_sec, sweep: 40 },
  });
  T.to("s6.led2.o", wA2.t1, wA2.t1 + 0.3, 1);
  ledAuto(T, "s6.led2", Pc);
  autoHL(T, "s6.tbl", Pc);
  // 19:S6d {2},{3}: prismatic joint, diamonds to View A and View B (bottom)
  const d = "19:S6d",
    Pd = params(d),
    sd = snaps(d);
  T.to("s6.led2.o", sd[0].t0, sd[0].t0 + 0.3, 0);
  pairSeq(T, R, A[3], 3, {
    A: { w: sd[0], alphaT: Pd[0].start_sec, dT: Pd[1].start_sec },
    B: { w: sd[1], view: "Bbot", aT: Pd[2].start_sec },
  });
  T.to("sc.q3", Pd[1].start_sec + 0.3, Pd[1].start_sec + 1.4, 0.15);
  T.to("sc.q3", sd[1].t0 - 0.5, sd[1].t0, 0);
  T.to("s6.led3.o", sd[0].t1, sd[0].t1 + 0.3, 1);
  ledAuto(T, "s6.led3", Pd);
  autoHL(T, "s6.tbl", Pd);
  // 20:S6e {3},{4}: natural pauses
  const e = "20:S6e",
    Pe = params(e),
    wA4 = win(Pe[0].start_sec - 1.1, 0.6, Pe[0].start_sec - 0.05),
    wB4 = win(Pe[0].end_sec + 0.05, 0.6, Pe[1].start_sec - 0.02);
  T.to("s6.led3.o", wA4.t0, wA4.t0 + 0.3, 0);
  pairSeq(T, R, A[4], 4, {
    A: { w: wA4, alphaT: Pe[0].start_sec },
    B: { w: wB4, view: "Btop", thT: Pe[3].start_sec, sweep: 40 },
  });
  T.to("s6.led4.o", wA4.t1, wA4.t1 + 0.3, 1);
  ledAuto(T, "s6.led4", Pe);
  autoHL(T, "s6.tbl", Pe);
  T.to("s6.e1.o", Pe[3].end_sec + 0.5, Pe[3].end_sec + 0.9, 1);
  closeScene(
    T,
    ui,
    "s6.",
    A.slice(1).flatMap((a) => a.all),
    [],
    t1,
  );
}
