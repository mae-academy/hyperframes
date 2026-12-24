import { Robot, Dim } from "../rig.js";
import { pairAnnos, camMove, camSet, isolate, ledger, viewFor, closeScene } from "../macros.js";
import { autoHL } from "../ui.js";
import { orbitQ, tex } from "../world.js";
import { scene, params, snaps, phrase, win } from "../sync.js";
import { ROWS } from "../tables.js";
const D = Math.PI / 180;
// Scene 4 - 3R planar, Example 3.1 (blocks 11:S4a .. 14:S4d)
export function s4({ T, world, ui, add }) {
  const S = scene("S4"),
    t0 = S.start_sec,
    t1 = S.end_sec;
  const R = add(new Robot(world, T, "r3", "R3", { ax: 0.3 }));
  for (let i = 1; i <= 3; i++) R.tags(i, "XZ", null, i % 2 ? 26 : -26);
  R.tags(0, "XZ", null, -26);
  const A = [null, 1, 2, 3].map((_, k) => (k ? pairAnnos(world, T, R, k, { r: 0.28 }) : null));
  for (const a of A.slice(1)) a.all.forEach(add);
  add(
    new Dim(world, T, "r3.L1", {
      p0: () => R.O(1),
      p1: () => R.O(2),
      color: 0xe6edf7,
      tex: "L_1",
      dy: -30,
    }),
  );
  add(
    new Dim(world, T, "r3.L2", {
      p0: () => R.O(2),
      p1: () => R.O(3),
      color: 0xe6edf7,
      tex: "L_2",
      dy: -30,
    }),
  );
  // ---- panel
  ui.pel(
    "s4.title",
    `<div class="ptitle">Scene 4 &middot; 3R planar</div>`,
    "left:28px;top:22px;width:520px",
  );
  ui.table("s4.tbl", ROWS.R3, "left:28px;top:96px;width:512px");
  for (let i = 1; i <= 3; i++) T.def(`s4.tbl.row${i}`, 0);
  const fig = `<div class="ptitle" style="margin-bottom:8px">Figure 3.2.4 (top view)</div><svg width="512" height="170" viewBox="0 0 512 170"><g stroke="#8AA0C0" stroke-width="7" stroke-linecap="round"><line x1="60" y1="95" x2="270" y2="95"/><line x1="270" y1="95" x2="430" y2="95"/></g>${[60, 270, 430].map((x, k) => `<circle cx="${x}" cy="95" r="15" fill="#0F1624" stroke="#22C55E" stroke-width="3"/><circle cx="${x}" cy="95" r="4" fill="#22C55E"/><text x="${x}" y="142" fill="#7C8BA3" font-size="22" text-anchor="middle" font-family="IBM Plex Sans">joint ${k + 1}</text>`).join("")}<text x="165" y="76" fill="#E6EDF7" font-size="26" text-anchor="middle" font-family="IBM Plex Sans" font-style="italic">L&#8321;</text><text x="350" y="76" fill="#E6EDF7" font-size="26" text-anchor="middle" font-family="IBM Plex Sans" font-style="italic">L&#8322;</text></svg>`;
  ui.pel("s4.fig", fig, "left:28px;top:760px;width:512px", "card");
  [1, 2, 3].forEach((i) => ledger(ui, T, `s4.led${i}`, "R3", i, "left:28px;top:440px;width:512px"));
  // ---- camera: perspective orbit during the intro, then true-orthographic views at the snaps
  camSet(T, { q: orbitQ(-58, 30), tgt: [0.9, 0, 0], h: 1.25, p: 1 });
  T.to("cam.q", t0, snaps("12:S4b")[0].t0, orbitQ(-36, 30), "lin");
  T.to("r3.vis", t0 - 0.01, t0 + 0.4, 1);
  T.to("r3.vis", t1 - 0.5, t1, 0);
  for (const id of ["s4.title", "s4.fig", "s4.tbl"]) T.to(id + ".o", t0 + 0.3, t0 + 0.8, 1);
  const ph = (id, txt) => params(id).find((p) => p.spoken === txt);
  const led = (i, pp) =>
    ["al", "a", "d", "th"].forEach((k, n) =>
      T.to(`s4.led${i}.l${n}`, pp[k].start_sec - 0.03, pp[k].start_sec + 0.1, 1, "lin"),
    );
  // S4a: links, joint 3, Z axes out of the plane
  const l1 = phrase("11:S4a", "l one"),
    l2 = phrase("11:S4a", "l two"),
    j3 = phrase("11:S4a", "joint three"),
    zz = phrase("11:S4a", "all z axes");
  T.to("r3.L1.o", l1.t0, l1.t0 + 0.4, 1);
  T.to("r3.L2.o", l2.t0, l2.t0 + 0.4, 1);
  const jl = world.label(tex("\\text{joint }3"), "color:#E6EDF7");
  add({ update: (t) => world.place(jl, R.O(3), T.get("s4.j3.o", t, 0) * R.frameOp(3), 0, 44) });
  T.to("s4.j3.o", j3.t0, j3.t0 + 0.3, 1);
  T.to("s4.j3.o", j3.t1 + 2.0, j3.t1 + 2.3, 0);
  for (let i = 0; i <= 3; i++) {
    T.def(`r3.lb${i}`, 0);
    T.to(`r3.lb${i}`, zz.t0, zz.t0 + 0.4, 1);
  }
  // pair {0},{1}: View A at the first diamond, View B in the natural pause before "theta one"
  const s1 = snaps("12:S4b")[0];
  const p1 = {
    al: ph("12:S4b", "alpha zero"),
    a: ph("12:S4b", "a zero"),
    d: ph("12:S4b", "d one"),
    th: ph("12:S4b", "theta one"),
  };
  T.to("r3.L1.o", s1.t0, s1.t0 + 0.3, 0);
  T.to("r3.L2.o", s1.t0, s1.t0 + 0.3, 0);
  T.to("s4.fig.o", s1.t0, s1.t1, 0);
  camMove(T, s1.t0, s1.t1, viewFor(R, 1, "A"));
  isolate(T, "r3", 3, [0, 1], s1.t0, s1.t1);
  T.to("r3.lb0", s1.t0, s1.t1, 1);
  T.to("r3.lb1", s1.t0, s1.t1, 1);
  T.to("r3.lb2", s1.t0, s1.t1, 0);
  T.to("r3.lb3", s1.t0, s1.t1, 0);
  T.to("s4.led1.o", s1.t1, s1.t1 + 0.3, 1);
  led(1, p1);
  T.to("r3.p1.Adot.o", p1.a.start_sec, p1.a.start_sec + 0.3, 1);
  autoHL(T, "s4.tbl", params("12:S4b"));
  T.to("s4.tbl.row1", p1.al.start_sec - 0.2, p1.al.start_sec + 0.2, 1);
  const wB1 = win(p1.d.end_sec + 0.05, 0.6, p1.th.start_sec - 0.01);
  camMove(T, wB1.t0, wB1.t1, { ...viewFor(R, 1, "Btop"), bump: 0.25 });
  T.to("r3.p1.Adot.o", wB1.t0, wB1.t0 + 0.2, 0);
  T.to("r3.p1.Bdot.o", wB1.t1, wB1.t1 + 0.3, 1);
  T.to("r3.q1", p1.th.start_sec, p1.th.start_sec + 0.9, 40 * D);
  T.to("r3.p1.Barc.o", p1.th.start_sec, p1.th.start_sec + 0.2, 1);
  // pair {1},{2}: diamonds in 13:S4c
  const sa = snaps("13:S4c");
  const p2 = {
    al: ph("13:S4c", "alpha one"),
    d: ph("13:S4c", "d two"),
    a: ph("13:S4c", "a one"),
    th: ph("13:S4c", "theta two"),
  };
  for (const id of ["r3.p1.Barc", "r3.p1.Bdot", "s4.led1"])
    T.to(id + ".o", sa[0].t0, sa[0].t0 + 0.3, 0);
  T.to("r3.q1", sa[0].t0, sa[0].t1, 0);
  camMove(T, sa[0].t0, sa[0].t1, { ...viewFor(R, 2, "A"), bump: 0.25 });
  isolate(T, "r3", 3, [1, 2], sa[0].t0, sa[0].t1);
  T.to("r3.lb0", sa[0].t0, sa[0].t1, 0);
  T.to("r3.lb1", sa[0].t0, sa[0].t1, 1);
  T.to("r3.lb2", sa[0].t0, sa[0].t1, 1);
  T.to("s4.led2.o", sa[0].t1, sa[0].t1 + 0.3, 1);
  T.to("r3.p2.Adot.o", sa[0].t1, sa[0].t1 + 0.3, 1);
  T.to("r3.p2.Adot.o", sa[1].t0, sa[1].t0 + 0.2, 0);
  led(2, p2);
  autoHL(T, "s4.tbl", params("13:S4c"));
  T.to("s4.tbl.row2", p2.al.start_sec - 0.2, p2.al.start_sec + 0.2, 1);
  camMove(T, sa[1].t0, sa[1].t1, viewFor(R, 2, "Btop"));
  T.to("r3.p2.Bdim.o", p2.a.start_sec, p2.a.start_sec + 0.3, 1);
  T.to("r3.p2.Bdim.p", p2.a.start_sec, p2.a.start_sec + 0.5, 1);
  T.to("r3.p2.Bdot.o", sa[1].t1, sa[1].t1 + 0.3, 1);
  T.to("r3.q2", p2.th.start_sec, p2.th.start_sec + 0.9, 40 * D);
  T.to("r3.p2.Barc.o", p2.th.start_sec, p2.th.start_sec + 0.2, 1);
  // pair {2},{3}: no diamonds in 14:S4d -> natural pauses
  const p3 = {
    al: ph("14:S4d", "alpha two"),
    a: ph("14:S4d", "a two"),
    d: ph("14:S4d", "d three"),
    th: ph("14:S4d", "theta three"),
  };
  const w3 = win(params("13:S4c").at(-1).end_sec + 0.5, 0.6, p3.al.start_sec - 0.02);
  for (const id of ["r3.p2.Barc", "r3.p2.Bdot", "r3.p2.Bdim", "s4.led2"])
    T.to(id + ".o", w3.t0, w3.t0 + 0.3, 0);
  T.to("r3.q2", w3.t0, w3.t1, 0);
  camMove(T, w3.t0, w3.t1, { ...viewFor(R, 3, "A"), bump: 0.25 });
  isolate(T, "r3", 3, [2, 3], w3.t0, w3.t1);
  T.to("r3.lb1", w3.t0, w3.t1, 0);
  T.to("r3.lb2", w3.t0, w3.t1, 1);
  T.to("r3.lb3", w3.t0, w3.t1, 1);
  T.to("s4.led3.o", w3.t1, w3.t1 + 0.3, 1);
  T.to("r3.p3.Adot.o", w3.t1, w3.t1 + 0.3, 1);
  led(3, p3);
  autoHL(T, "s4.tbl", params("14:S4d"));
  T.to("s4.tbl.row3", p3.al.start_sec - 0.2, p3.al.start_sec + 0.2, 1);
  const wB3 = win(p3.d.end_sec + 0.05, 0.6, p3.th.start_sec - 0.04);
  camMove(T, wB3.t0, wB3.t1, { ...viewFor(R, 3, "Btop"), bump: 0.25 });
  T.to("r3.p3.Adot.o", wB3.t0, wB3.t0 + 0.2, 0);
  T.to("r3.p3.Bdim.o", wB3.t0 + 0.1, wB3.t1, 1);
  T.to("r3.p3.Bdot.o", wB3.t1, wB3.t1 + 0.3, 1);
  const xy = world.label(tex("(x,\\,y)"), "color:#F5B83D");
  add({ update: (t) => world.place(xy, R.O(3), T.get("s4.xy.o", t, 0), 0, 46) });
  T.to("s4.xy.o", p3.th.start_sec + 1.0, p3.th.start_sec + 1.3, 1);
  T.to("r3.q3", p3.th.start_sec, p3.th.start_sec + 1.0, 50 * D);
  T.to("r3.p3.Barc.o", p3.th.start_sec, p3.th.start_sec + 0.2, 1);
  closeScene(
    T,
    ui,
    "s4.",
    [...A.slice(1).flatMap((a) => a.all), ...["r3.L1", "r3.L2"].map((id) => ({ id }))],
    ["s4.xy", "s4.j3"],
    t1,
  );
}
