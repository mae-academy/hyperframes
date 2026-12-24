import * as THREE from "three";
import { Robot, Poly } from "../rig.js";
import { orbitQ, tex } from "../world.js";
import { camMove, isolate, pairAnnos, pairSeq, closeScene } from "../macros.js";
import { autoHL } from "../ui.js";
import { scene, params, snaps, phrase, win } from "../sync.js";
const D = Math.PI / 180;
const mat = (R) => new THREE.Matrix4().set(...R[0], ...R[1], ...R[2], ...R[3]);
// Scene 3 - four parameters, two projections (Figure 3.2.3, Table 3.2.1)
export function s3({ T, world, ui, add }) {
  const S = scene("S3"),
    t0 = S.start_sec,
    t1 = S.end_sec;
  const R = add(new Robot(world, T, "s3", "PUMA", { ax: 0.2 }));
  R.tags(3, "XZ", null, -22);
  R.tags(4, "XZ", null, 22);
  for (let i = 0; i <= 6; i++) T.def(`s3.lb${i}`, 0);
  T.to("s3.vis", t0, t0 + 0.4, 1);
  const pa = params("7:S3a");
  // frame pair {3},{4} (all four parameters non-zero), everything else at 15 %
  isolate(T, "s3", 6, [3, 4], t0, t0 + 0.6);
  T.to("s3.q4", t0, t0 + 0.6, 40 * D);
  T.to("s3.lb3", t0 + 0.6, t0 + 1.0, 1);
  T.to("s3.lb4", t0 + 0.6, t0 + 1.0, 1);
  const w0 = win(t0 + 0.0, 0.6, t0 + 1.2);
  camMove(T, w0.t0, w0.t1, { q: orbitQ(-38, 24), tgt: [1.1, 0.3, -0.55], h: 0.95, p: 1 });
  ui.pel(
    "s3.title",
    `<div class="ptitle">Scene 3 &middot; four parameters</div>`,
    "left:28px;top:22px;width:520px",
  );
  T.to("s3.title.o", t0 + 0.3, t0 + 0.7, 1);
  ui.table(
    "s3.tbl",
    [["\\alpha_{i-1}", "a_{i-1}", "d_{i}", "\\theta_{i}"]],
    "left:28px;top:96px;width:512px",
    { labels: ["i"] },
  );
  ui.pel("s3.cap", `<div class="ptitle">Table 3.2.1</div>`, "left:28px;top:66px;width:512px");
  const ph = phrase("7:S3a", "four parameters");
  T.to("s3.tbl.o", ph.t0, ph.t0 + 0.4, 1);
  T.to("s3.cap.o", ph.t0, ph.t0 + 0.4, 1);
  ui.pel(
    "s3.cnt",
    `<div class="ptitle" style="margin-bottom:6px">Frame {i&minus;1} onto frame {i}</div><div id="s3_num" style="font:600 64px Inter;color:#F5B83D;font-variant-numeric:tabular-nums">0/4</div><div id="s3_sym" style="font-size:30px;color:#8AA0C0;min-height:46px"></div>`,
    "left:28px;top:250px;width:512px",
    "card",
  );
  T.to("s3.cnt.o", ph.t0 + 1.0, ph.t0 + 1.4, 1);
  // morph frame: product order RX(alpha) DX(a) RZ(theta) DZ(d); a/alpha and d/theta pairs commute, so the spoken order is kept
  const steps = [
    ["a_{i-1}", pa.find((p) => p.spoken === "a i minus one").start_sec],
    ["\\alpha_{i-1}", pa.find((p) => p.spoken === "alpha i minus one").start_sec],
    ["d_{i}", pa.find((p) => p.spoken === "d i").start_sec],
    ["\\theta_{i}", pa.find((p) => p.spoken === "theta i").start_sec],
  ];
  const mk = ["a", "al", "d", "th"];
  mk.forEach((k, j) => {
    T.def(`s3.m_${k}`, 0);
    T.to(`s3.m_${k}`, steps[j][1], steps[j][1] + 1.1, 1);
  });
  const frameAt = (t) => {
    const r = R.row(4),
      g = (k) => T.get(`s3.m_${k}`, t, 0);
    const M = mat(R.W[3]);
    const rx = new THREE.Matrix4().makeRotationX(r.al * g("al")),
      dx = new THREE.Matrix4().makeTranslation(r.a * g("a"), 0, 0),
      rz = new THREE.Matrix4().makeRotationZ(r.th * g("th")),
      dz = new THREE.Matrix4().makeTranslation(0, 0, r.d * g("d"));
    return M.multiply(rx).multiply(dx).multiply(rz).multiply(dz);
  };
  const axl = [
    ["X", 0x3b82f6, [1, 0, 0]],
    ["Y", 0xef4444, [0, 1, 0]],
    ["Z", 0x22c55e, [0, 0, 1]],
  ];
  const mv = axl.map(([k, col, v]) =>
    add(
      new Poly(world, T, `s3.mv${k}`, {
        color: col,
        w: 7,
        pts: () => {
          const M = frameAt(R.t),
            o = new THREE.Vector3().setFromMatrixPosition(M);
          return [o, new THREE.Vector3(...v).multiplyScalar(0.28).applyMatrix4(M)];
        },
      }),
    ),
  );
  for (const m of mv) T.to(m.id + ".o", ph.t1 - 0.2, ph.t1 + 0.1, 1);
  steps.forEach(([, tt], j) => {
    T.def(`s3.n${j}`, 0);
    T.to(`s3.n${j}`, tt - 0.02, tt + 0.02, 1, "lin");
  });
  add({
    update: (t) => {
      let n = 0,
        sym = "";
      steps.forEach(([s], j) => {
        if (T.get(`s3.n${j}`, t, 0) > 0.5) {
          n = j + 1;
          sym = s;
        }
      });
      document.getElementById("s3_num").textContent = `${n}/4`;
      document.getElementById("s3_sym").innerHTML = sym ? tex(sym) : "";
    },
  });
  autoHL(T, "s3.tbl", [...pa, ...params("8:S3b"), ...params("9:S3c")], { generic: true });
  // View A and B pair annotations for {3},{4}
  const ann = pairAnnos(world, T, R, 4, { r: 0.2 });
  ann.all.forEach(add);
  const pb = params("8:S3b"),
    pc = params("9:S3c"),
    sA = snaps("8:S3b")[0],
    sB = snaps("9:S3c")[0];
  for (const m of mv) T.to(m.id + ".o", sA.t0 - 0.05, sA.t0 + 0.1, 0);
  T.to("s3.cnt.o", sA.t0 - 0.05, sA.t0 + 0.2, 0);
  pairSeq(T, R, ann, 4, {
    A: { w: sA, alphaT: pb[0].start_sec, dT: pb[1].start_sec, dotT: pb[2].start_sec },
    B: { w: sB, view: "Bbot", aT: pc[1].start_sec, thT: pc[0].start_sec, sweep: 40 },
  });
  // split screen: revolute (left) / prismatic (right)
  const rv = phrase("10:S3d", "revolute"),
    pm = phrase("10:S3d", "prismatic");
  const wS = win(102.55, 0.6, rv.t0 - 0.02);
  for (const a of ann.all) T.to(a.id + ".o", wS.t0, wS.t0 + 0.2, 0);
  T.to("s3.vis", wS.t0, wS.t1, 0);
  for (const k of ["s3.tbl", "s3.cap"]) T.to(k + ".o", wS.t0, wS.t0 + 0.3, 0);
  const L = add(new Robot(world, T, "s3r", "R3", { ax: 0.2 })),
    Pm = add(new Robot(world, T, "s3p", "SCARA", { ax: 0.14 }));
  L.group.position.set(-2.0, 0, 0);
  Pm.group.position.set(0.2, 0, 0);
  for (const r of [L, Pm]) {
    r.tags = () => {};
  }
  T.to("s3r.vis", wS.t0, wS.t1, 1);
  T.to("s3p.vis", wS.t0, wS.t1, 1);
  T.to("s3r.q1", wS.t0, wS.t1, 0);
  camMove(T, wS.t0, wS.t1, { q: orbitQ(-60, 38), tgt: [-0.6, 0.2, 0.1], h: 1.35, p: 1 });
  const side = (id, ttl, body, x) =>
    ui.pel(
      id,
      `<div class="ptitle" style="margin-bottom:6px">${ttl}</div><div style="font-size:28px;line-height:1.5">${body}</div>`,
      `left:28px;top:${x}px;width:512px`,
      "card",
    );
  side(
    "s3.rev",
    "Revolute",
    `${tex("\\theta_i \\text{ varies}")}<br>${tex("a_{i-1},\\alpha_{i-1},d_i \\text{ fixed}")}`,
    96,
  );
  side(
    "s3.pri",
    "Prismatic",
    `${tex("d_i \\text{ varies}")}<br>${tex("a_{i-1},\\alpha_{i-1},\\theta_i \\text{ fixed}")}`,
    290,
  );
  T.to("s3.rev.o", rv.t0, rv.t0 + 0.3, 1);
  T.to("s3.pri.o", pm.t0, pm.t0 + 0.3, 1);
  T.to(
    "s3r.q2",
    phrase("10:S3d", "theta i").t0 + 0.3,
    phrase("10:S3d", "theta i").t0 + 1.6,
    55 * D,
  );
  T.to("s3r.q2", pm.t0 - 0.3, pm.t0 - 0.1, 0);
  const dv = phrase("10:S3d", "d i", 1);
  T.to("s3p.q3", dv.t0 + 0.2, dv.t0 + 1.6, 0.15);
  ui.pel(
    "s3.fix",
    `<div style="font:600 40px Inter;color:#F5B83D;text-align:center">3n fixed parameters, n variables</div>`,
    "left:28px;top:490px;width:512px",
    "card",
  );
  T.to("s3.fix.o", phrase("10:S3d", "fixed", 1).t0, phrase("10:S3d", "fixed", 1).t0 + 0.4, 1);
  closeScene(T, ui, "s3.", [...ann.all, ...mv], [], t1);
  for (const k of ["s3r", "s3p"]) T.to(k + ".vis", t1 - 0.5, t1, 0);
}
