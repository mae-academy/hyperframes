import * as THREE from "three";
import { Robot, Poly, Right } from "../rig.js";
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
// Scene 7 - PUMA 560, Example 3.4 (blocks 21:S7a .. 27:S7g)
export function s7({ T, world, ui, add }) {
  const S = scene("S7"),
    t0 = S.start_sec,
    t1 = S.end_sec;
  const R = add(new Robot(world, T, "pm", "PUMA", { ax: 0.2 }));
  for (let i = 0; i <= 6; i++) R.tags(i, "Z", null, i % 2 ? 22 : -22);
  const A = [null, 1, 2, 3, 4, 5, 6].map((_, k) =>
    k ? pairAnnos(world, T, R, k, { r: 0.2 }) : null,
  );
  for (const a of A.slice(1)) a.all.forEach(add);
  // spherical wrist construction (Scene 7g): dashed Z4,Z5,Z6 through the common point, perpendicularity marks
  const wr = [4, 5, 6].map((k) =>
    add(
      new Poly(world, T, `pm.z${k}`, {
        color: 0x22c55e,
        dashed: true,
        w: 2.6,
        pts: () => [
          R.O(k).addScaledVector(R.A(k, "Z"), -0.55),
          R.O(k).addScaledVector(R.A(k, "Z"), 0.55),
        ],
      }),
    ),
  );
  const rt = [
    add(
      new Right(world, T, "pm.r45", {
        color: 0xf5b83d,
        o: () => R.O(4),
        u: () => R.A(4, "Z"),
        v: () => R.A(5, "Z"),
        s: 0.12,
      }),
    ),
    add(
      new Right(world, T, "pm.r56", {
        color: 0xf5b83d,
        o: () => R.O(5),
        u: () => R.A(5, "Z"),
        v: () => R.A(6, "Z"),
        s: 0.2,
      }),
    ),
  ];
  ui.pel(
    "s7.title",
    `<div class="ptitle">Scene 7 &middot; PUMA 560</div>`,
    "left:28px;top:22px;width:520px",
  );
  ui.table("s7.tbl", ROWS.PUMA, "left:28px;top:96px;width:512px");
  const ids = ["21:S7a", "22:S7b", "23:S7c", "24:S7d", "25:S7e", "26:S7f", "27:S7g"];
  const all = ids.flatMap((b) => params(b));
  tblRows(T, "s7.tbl", 6, all);
  [1, 2, 3, 4, 5, 6].forEach((i) =>
    ledger(ui, T, `s7.led${i}`, "PUMA", i, "left:28px;top:590px;width:512px"),
  );
  ui.pel(
    "s7.count",
    `<div class="ptitle" style="margin-bottom:10px">Structure</div><div style="font-size:30px">${tex("7\\text{ links, }6\\text{ revolute joints}")}</div>`,
    "left:28px;top:590px;width:512px",
    "card",
  );
  ui.pel(
    "s7.wrist",
    `<div class="ptitle" style="margin-bottom:10px">Spherical wrist</div><div style="font-size:30px">${tex("O_4 = O_5 = O_6")}<br>${tex("Z_4 \\perp Z_5,\\ Z_5 \\perp Z_6")}</div>`,
    "left:28px;top:590px;width:512px",
    "card",
  );
  const inset = `<div class="ptitle" style="margin-bottom:6px">Forearm, seen along Z_3 (p.15)</div><svg width="512" height="120" viewBox="0 0 512 120"><line x1="130" y1="20" x2="130" y2="110" stroke="#8AA0C0" stroke-width="8" stroke-linecap="round"/><line x1="60" y1="20" x2="130" y2="20" stroke="#8AA0C0" stroke-width="8" stroke-linecap="round"/><circle cx="60" cy="20" r="9" fill="none" stroke="#22C55E" stroke-width="3"/><line x1="60" y1="2" x2="130" y2="2" stroke="#38BDF8" stroke-width="3"/><line x1="170" y1="20" x2="170" y2="110" stroke="#38BDF8" stroke-width="3"/><text x="95" y="-6" fill="#38BDF8" font-size="20" font-family="IBM Plex Sans">a&#8323;</text><text x="182" y="70" fill="#38BDF8" font-size="20" font-family="IBM Plex Sans">d&#8324;</text></svg>`;
  ui.pel("s7.inset", inset, "left:28px;top:850px;width:512px", "card");
  ui.pel(
    "s7.e",
    `<div class="ptitle">Table 3.4.1 complete: y&#8325; points down</div>`,
    "left:28px;top:560px;width:512px",
  );
  // camera: handout viewpoint (camera on +X0,-Y0 side, above)
  const w0 = win(t0, 0.6, t0 + 1.4);
  camMove(T, w0.t0, w0.t1, { q: orbitQ(-70, 26), tgt: [0.55, 0.15, -0.5], h: 1.25, p: 1 });
  T.to("pm.vis", t0 - 0.01, t0 + 0.4, 1);
  T.to("pm.vis", t1 - 0.5, t1, 0);
  for (const k of ["s7.title", "s7.tbl"]) T.to(k + ".o", t0 + 0.3, t0 + 0.8, 1);
  for (let i = 0; i <= 6; i++) {
    T.def(`pm.lb${i}`, 0);
    T.to(`pm.lb${i}`, t0 + 0.6, t0 + 1.0, 1);
  }
  // 21:S7a
  const sa = phrase("21:S7a", "seven links");
  T.to("s7.count.o", sa.t0 - 0.2, sa.t0 + 0.3, 1);
  const fade = (k, w, n = 0.3) => T.to(k + ".o", w.t0, w.t0 + n, 0);
  const labels = (w, keep) => {
    for (let i = 0; i <= 6; i++) T.to(`pm.lb${i}`, w.t0, w.t1, keep.includes(i) ? 1 : 0);
  };
  // 22:S7b  pair 1: A before the block, B in the natural pause before "theta one"
  const b = params("22:S7b"),
    wA1 = win(t0 + 4.0, 0.6, b[0].start_sec - 0.05),
    wB1 = win(b[2].end_sec + 0.05, 0.6, b[3].start_sec - 0.01);
  fade("s7.count", wA1);
  pairSeq(T, R, A[1], 1, {
    A: { w: wA1 },
    B: { w: wB1, view: "Btop", thT: b[3].start_sec, sweep: 40 },
  });
  labels(wA1, [0, 1]);
  T.to("s7.led1.o", wA1.t1, wA1.t1 + 0.3, 1);
  ledAuto(T, "s7.led1", b);
  autoHL(T, "s7.tbl", b);
  // 23:S7c  pair 2, two diamonds (A then B left)
  const c = params("23:S7c"),
    sc = snaps("23:S7c");
  T.to("s7.led1.o", sc[0].t0, sc[0].t0 + 0.3, 0);
  pairSeq(T, R, A[2], 2, {
    A: { w: sc[0], alphaT: c[0].start_sec },
    B: { w: sc[1], view: "Bleft", thT: c[3].start_sec, sweep: 40 },
  });
  labels(sc[0], [1, 2]);
  T.to("s7.led2.o", sc[0].t1, sc[0].t1 + 0.3, 1);
  ledAuto(T, "s7.led2", c);
  autoHL(T, "s7.tbl", c);
  // 24:S7d  pair 3
  const d = params("24:S7d"),
    sd = snaps("24:S7d");
  T.to("s7.led2.o", sd[0].t0, sd[0].t0 + 0.3, 0);
  pairSeq(T, R, A[3], 3, {
    A: { w: sd[0], dT: d[1].start_sec },
    B: { w: sd[1], view: "Bleft", aT: d[2].start_sec, thT: d[3].start_sec, sweep: 40 },
  });
  labels(sd[0], [2, 3]);
  T.to("s7.led3.o", sd[0].t1, sd[0].t1 + 0.3, 1);
  ledAuto(T, "s7.led3", d);
  autoHL(T, "s7.tbl", d);
  // 25:S7e  pair 4 + forearm inset
  const e = params("25:S7e"),
    se = snaps("25:S7e");
  T.to("s7.led3.o", se[0].t0, se[0].t0 + 0.3, 0);
  pairSeq(T, R, A[4], 4, {
    A: { w: se[0], alphaT: e[0].start_sec, dT: e[1].start_sec },
    B: { w: se[1], view: "Bbot", aT: e[2].start_sec, thT: e[3].start_sec, sweep: 40 },
  });
  labels(se[0], [3, 4]);
  T.to("s7.led4.o", se[0].t1, se[0].t1 + 0.3, 1);
  ledAuto(T, "s7.led4", e);
  autoHL(T, "s7.tbl", e);
  T.to("s7.inset.o", e[1].start_sec, e[1].start_sec + 0.4, 1);
  // 26:S7f  pairs 5 and 6 interleave in the narration: A5 (diamond), A6 (diamond), B5 (natural pause), B6 (right after the sentence)
  const f = params("26:S7f"),
    sf = snaps("26:S7f");
  T.to("s7.led4.o", sf[0].t0, sf[0].t0 + 0.3, 0);
  T.to("s7.inset.o", sf[0].t0, sf[0].t0 + 0.3, 0);
  pairSeq(T, R, A[5], 5, { A: { w: sf[0], alphaT: f[0].start_sec } });
  labels(sf[0], [4, 5]);
  T.to("s7.led5.o", sf[0].t1, sf[0].t1 + 0.3, 1);
  ledAuto(T, "s7.led5", [f[0], f[2], f[4], f[6]]);
  for (const a of A[5].all) T.to(a.id + ".o", sf[1].t0, sf[1].t0 + 0.2, 0);
  T.to("s7.led5.o", sf[1].t0, sf[1].t0 + 0.3, 0);
  pairSeq(T, R, A[6], 6, { A: { w: sf[1], alphaT: f[1].start_sec } });
  labels(sf[1], [5, 6]);
  T.to("s7.led6.o", sf[1].t1, sf[1].t1 + 0.3, 1);
  ledAuto(T, "s7.led6", [f[1], f[3], f[5], f[7]]);
  autoHL(T, "s7.tbl", f);
  const wB5 = win(f[5].end_sec + 0.03, 0.6, f[6].start_sec - 0.01);
  for (const a of A[6].all) T.to(a.id + ".o", wB5.t0, wB5.t0 + 0.2, 0);
  isolate(T, "pm", 6, [4, 5], wB5.t0, wB5.t1);
  labels(wB5, [4, 5]);
  T.to("s7.led6.o", wB5.t0, wB5.t0 + 0.3, 0);
  T.to("s7.led5.o", wB5.t1, wB5.t1 + 0.3, 1);
  pairSeq(T, R, A[5], 5, { B: { w: wB5, view: "Bleft", thT: f[6].start_sec, sweep: 40 } });
  const g = "27:S7g";
  // 27:S7g  the spherical wrist
  const wP = win(f[7].end_sec + 0.05, 0.6, phrase(g, "axes four").t0 - 0.02);
  for (const a of A[5].all) T.to(a.id + ".o", wP.t0, wP.t0 + 0.2, 0);
  T.to("pm.q5", wP.t0, wP.t1, 0);
  T.to("s7.led5.o", wP.t0, wP.t0 + 0.3, 0);
  for (const a of A[6].all) T.to(a.id + ".o", wP.t0, wP.t0 + 0.2, 0);
  T.to("s7.led6.o", wP.t0, wP.t0 + 0.3, 0);
  camMove(T, wP.t0, wP.t1, { q: orbitQ(-70, 26), tgt: R.O(4).toArray(), h: 0.9, p: 1 });
  for (let i = 0; i <= 6; i++) T.to(`pm.f${i}`, wP.t0, wP.t1, i >= 3 ? 1 : 0.15);
  T.to("pm.lb4", wP.t0, wP.t1, 1);
  T.to("pm.lb5", wP.t0, wP.t1, 1);
  T.to("pm.lb6", wP.t0, wP.t1, 1);
  const ax4 = phrase(g, "axes four");
  for (const w of wr) T.to(w.id + ".o", ax4.t0, ax4.t0 + 0.4, 1);
  const pt = phrase(g, "one point");
  for (const r of rt) T.to(r.id + ".o", pt.t0, pt.t0 + 0.4, 1);
  T.to("s7.wrist.o", pt.t0, pt.t0 + 0.4, 1);
  T.to("s7.e.o", scene("S7").end_sec - 3.0, scene("S7").end_sec - 2.6, 1);
  closeScene(T, ui, "s7.", [...A.slice(1).flatMap((a) => a.all), ...wr, ...rt], [], t1);
  void THREE;
}
