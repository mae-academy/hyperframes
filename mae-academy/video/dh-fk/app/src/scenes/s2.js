import { Robot, Poly, Right, Arc } from "../rig.js";
import { orbitQ, tex } from "../world.js";
import { camMove, isolate, closeScene } from "../macros.js";
import { scene, snaps, phrase, win } from "../sync.js";
const D = Math.PI / 180;
// three inset cases for the common perpendicular (skew / intersecting / parallel)
const inset = (kind) => {
  const L = {
    skew: `<line x1="30" y1="95" x2="190" y2="35" stroke="#22C55E" stroke-width="5"/><line x1="60" y1="30" x2="220" y2="100" stroke="#22C55E" stroke-width="5"/><line x1="118" y1="25" x2="118" y2="105" stroke="#F5B83D" stroke-width="4" stroke-dasharray="7 5"/>`,
    cross: `<line x1="30" y1="95" x2="220" y2="35" stroke="#22C55E" stroke-width="5"/><line x1="40" y1="30" x2="210" y2="100" stroke="#22C55E" stroke-width="5"/><line x1="125" y1="20" x2="125" y2="110" stroke="#F5B83D" stroke-width="4" stroke-dasharray="7 5"/><line x1="125" y1="65" x2="170" y2="20" stroke="#F5B83D" stroke-width="4" stroke-dasharray="7 5"/>`,
    par: `<line x1="30" y1="40" x2="220" y2="40" stroke="#22C55E" stroke-width="5"/><line x1="30" y1="95" x2="220" y2="95" stroke="#22C55E" stroke-width="5"/>${[60, 110, 160, 200].map((x) => `<line x1="${x}" y1="40" x2="${x}" y2="95" stroke="#F5B83D" stroke-width="3" stroke-dasharray="7 5"/>`).join("")}`,
  }[kind];
  return `<svg width="250" height="130" viewBox="0 0 250 130">${L}</svg>`;
};
// Scene 2 - links, joints and frames (Figures 3.2.1, 3.2.2)
export function s2({ T, world, ui, add }) {
  const S = scene("S2"),
    t0 = S.start_sec,
    t1 = S.end_sec;
  // (1) serial chain: SCARA as the R-R-P-R example
  const C = add(new Robot(world, T, "s2c", "SCARA", { ax: 0.15 }));
  C.tags(0, "Z", null, -22);
  for (let i = 1; i <= 4; i++) C.tags(i, "Z", null, 22);
  for (let i = 0; i <= 4; i++) T.def(`s2c.lb${i}`, 0);
  const w00 = win(t0, 0.5, t0 + 0.6);
  camMove(T, w00.t0, w00.t1, { q: orbitQ(-35, 28), tgt: [0.45, 0.1, 0.2], h: 0.85, p: 1 });
  T.to("s2c.vis", t0, t0 + 0.4, 1);
  ui.pel(
    "s2.title",
    `<div class="ptitle">Scene 2 &middot; links, joints, frames</div>`,
    "left:28px;top:22px;width:520px",
  );
  T.to("s2.title.o", t0 + 0.2, t0 + 0.6, 1);
  ui.pel(
    "s2.rp",
    `<div class="ptitle" style="margin-bottom:8px">Joint types</div><div style="font-size:32px;padding:3px 0"><b style="color:#38BDF8">R</b> &nbsp;revolute: rotates</div><div style="font-size:32px;padding:3px 0"><b style="color:#F5B83D">P</b> &nbsp;prismatic: translates</div>`,
    "left:28px;top:96px;width:512px",
    "card",
  );
  const rev = phrase("3:S2a", "revolute"),
    pri = phrase("3:S2a", "prismatic"),
    ji = phrase("3:S2a", "joint i"),
    bs = phrase("3:S2a", "base link");
  T.to("s2.rp.o", rev.t0 - 0.2, rev.t0 + 0.2, 1);
  T.to("s2c.q1", rev.t1 - 0.4, rev.t1 + 0.6, 50 * D);
  T.to("s2c.q1", rev.t1 + 0.6, pri.t0 - 0.05, 0);
  T.to("s2c.q3", pri.t0 + 0.3, pri.t1 + 0.6, 0.15);
  T.to("s2c.q3", pri.t1 + 0.6, pri.t1 + 1.4, 0);
  for (let i = 0; i <= 4; i++) T.to(`s2c.lb${i}`, t0 + 0.5, t0 + 0.9, 1);
  ui.pel(
    "s2.ji",
    `<div class="ptitle" style="margin-bottom:8px">Joint i</div><div style="font-size:32px">${tex("\\text{joint } i \\text{ connects link } i-1 \\text{ to link } i")}</div><div style="font-size:30px;margin-top:10px;color:#8AA0C0">${tex("\\text{base link }0 \\to \\text{link } n")}</div>`,
    "left:28px;top:330px;width:512px",
    "card",
  );
  T.to("s2.ji.o", ji.t0 - 0.1, ji.t0 + 0.3, 1);
  isolate(T, "s2c", 4, [1, 2], ji.t0 - 0.1, ji.t0 + 0.3);
  isolate(T, "s2c", 4, [0, 4], bs.t0 - 0.1, bs.t0 + 0.3);
  // (2) common perpendicular cases
  const un = phrase("4:S2b", "unique"),
    dbl = phrase("4:S2b", "double"),
    inf = phrase("4:S2b", "infinite");
  T.to("s2.rp.o", un.t0 - 1.2, un.t0 - 0.9, 0);
  T.to("s2.ji.o", un.t0 - 1.2, un.t0 - 0.9, 0);
  [
    ["skew", "unique: one perpendicular", un, 96],
    ["cross", "double if they intersect", dbl, 330],
    ["par", "infinite if parallel", inf, 564],
  ].forEach(([k, txt, ph, y]) => {
    ui.pel(
      `s2.in_${k}`,
      `<div class="ptitle" style="margin-bottom:4px">${txt}</div>${inset(k)}`,
      `left:28px;top:${y}px;width:512px;text-align:center`,
      "card",
    );
    T.to(`s2.in_${k}.o`, ph.t0 - 0.2, ph.t0 + 0.3, 1);
  });
  // (3) frame assignment on the 3R planar chain (pair {1},{2}), zero pose
  const f0 = phrase("5:S2c", "z i").t0,
    sn = snaps("5:S2c")[0];
  const R = add(new Robot(world, T, "s2f", "R3", { ax: 0.26, ghost: true }));
  for (let i = 0; i <= 3; i++) R.tags(i, "XZ", null, i % 2 ? 24 : -24);
  for (let i = 0; i <= 4; i++) T.def(`s2f.lb${i}`, 0);
  for (const k of ["s2.in_skew", "s2.in_cross", "s2.in_par"]) T.to(k + ".o", f0 - 1.0, f0 - 0.7, 0);
  const wc = win(f0 - 1.0 > inf.t1 ? f0 - 1.0 : inf.t1 + 0.1, 0.6, f0 - 0.05);
  T.to("s2c.vis", wc.t0, wc.t1, 0);
  T.to("s2f.vis", wc.t0, wc.t1, 1);
  camMove(T, wc.t0, wc.t1, { q: orbitQ(-55, 30), tgt: [1.0, 0, 0.1], h: 1.2, p: 1 });
  for (let i = 0; i <= 4; i++) if (i !== 2) T.to(`s2f.f${i}`, wc.t0, wc.t1, i === 1 ? 1 : 0.15);
  T.to("s2f.f2", wc.t0, wc.t1, 0.001); // frame {2} is redrawn axis by axis below
  for (let i = 0; i <= 3; i++) T.to(`s2f.lb${i}`, wc.t1, wc.t1 + 0.3, i === 1 ? 1 : 0.0);
  const ax = (k, len, col) => {
    const p = add(
      new Poly(world, T, `s2.ax${k}`, {
        color: col,
        w: 5,
        pts: () => [R.O(2), R.O(2).addScaledVector(R.A(2, k), len)],
      }),
    );
    return p;
  };
  ax("Z", 0.5, 0x22c55e);
  ax("X", 0.5, 0x3b82f6);
  ax("Y", 0.5, 0xef4444);
  const tz = phrase("5:S2c", "z i"),
    tx = phrase("5:S2c", "x i"),
    ty = phrase("5:S2c", "y i");
  T.to("s2.axZ.o", tz.t0, tz.t0 + 0.4, 1);
  T.to("s2.axX.o", tx.t0, tx.t0 + 0.4, 1);
  T.to("s2.axY.o", ty.t0, ty.t0 + 0.4, 1);
  const rh = add(
    new Arc(world, T, "s2.rh", {
      center: () => R.O(2),
      axis: () => R.A(2, "Z"),
      from: () => R.A(2, "X"),
      ang: () => Math.PI / 2,
      r: 0.28,
      color: 0xf5b83d,
      tex: "",
      dx: 0,
      dy: 0,
    }),
  );
  T.to("s2.rh.o", ty.t0 + 0.4, ty.t0 + 0.7, 1);
  T.to("s2.rh.p", ty.t0 + 0.4, ty.t0 + 1.4, 1);
  T.to("s2.rh.o", sn.t0 - 0.05, sn.t0 + 0.1, 0);
  // View C at the diamond: sight along Y, true 90 degrees at both ends of X_{i-1} (= X_1)
  camMove(T, sn.t0, sn.t1, { q: orbitQ(270, 0), tgt: [0.5, 0, 0.15], h: 0.7, p: 0 });
  const rc = [
    add(
      new Right(world, T, "s2.rc1", {
        color: 0xf5b83d,
        o: () => R.O(1),
        u: () => R.A(1, "X"),
        v: () => R.A(1, "Z"),
        s: 0.12,
      }),
    ),
    add(
      new Right(world, T, "s2.rc2", {
        color: 0xf5b83d,
        o: () => R.O(2),
        u: () => R.A(1, "X").negate(),
        v: () => R.A(2, "Z"),
        s: 0.12,
      }),
    ),
  ];
  for (const r of rc) T.to(r.id + ".o", sn.t1, sn.t1 + 0.3, 1);
  ui.pel(
    "s2.c",
    `<div class="ptitle" style="margin-bottom:8px">View C</div><div style="font-size:30px">${tex("X_{i-1}\\perp Z_{i-1},\\ X_{i-1}\\perp Z_i")}</div>`,
    "left:28px;top:96px;width:512px",
    "card",
  );
  T.to("s2.c.o", sn.t1, sn.t1 + 0.3, 1);
  const wz = win(50.75, 0.6, 51.45);
  camMove(T, wz.t0, wz.t1, { q: orbitQ(-55, 30), tgt: [1.0, 0, 0.1], h: 1.75, p: 1 });
  // (4) zero pose and the ghost frame {n+1}
  const z = phrase("6:S2d", "zero"),
    f01 = phrase("6:S2d", "frame zero"),
    xn = phrase("6:S2d", "x n"),
    gh = phrase("6:S2d", "frame n");
  for (const r of rc) T.to(r.id + ".o", sn.t1 + 1.0, sn.t1 + 1.3, 0);
  for (const k of ["s2.axZ", "s2.axX", "s2.axY"]) T.to(k + ".o", sn.t1 + 1.0, sn.t1 + 1.3, 0);
  T.to("s2.c.o", sn.t1 + 1.0, sn.t1 + 1.3, 0);
  for (let i = 0; i <= 3; i++) T.to(`s2f.f${i}`, sn.t1 + 1.0, sn.t1 + 1.3, 1);
  for (let i = 0; i <= 3; i++) T.to(`s2f.lb${i}`, sn.t1 + 1.0, sn.t1 + 1.3, 1);
  const a0 = [30, -40, 50];
  a0.forEach((v, k) => T.to(`s2f.q${k + 1}`, sn.t1 + 1.0, sn.t1 + 2.2, v * D));
  a0.forEach((v, k) => T.to(`s2f.q${k + 1}`, z.t0, z.t0 + 1.0, 0));
  [
    ["q_1=\\dots=q_n=0", z.t0],
    ["\\{0\\}\\equiv\\{1\\}", f01.t0],
    ["X_n \\parallel X_{n-1}", xn.t0],
    ["\\{n+1\\}\\ \\text{closes link } n", gh.t0],
  ].forEach(([e, tt], k) => {
    ui.pel(
      `s2.zero${k}`,
      `<div style="font-size:30px">${tex(e)}</div>`,
      `left:28px;top:${96 + k * 74}px;width:512px`,
      "card",
    );
    T.to(`s2.zero${k}.o`, tt, tt + 0.3, 1);
  });
  T.to("s2f.fg", gh.t0, gh.t0 + 0.4, 1);
  closeScene(T, ui, "s2.", [...rc, rh], ["s2.axZ", "s2.axX", "s2.axY"], t1);
  T.to("s2f.vis", t1 - 0.5, t1, 0);
}
