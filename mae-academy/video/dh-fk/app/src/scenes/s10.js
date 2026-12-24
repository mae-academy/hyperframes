import * as THREE from "three";
import { Poly } from "../rig.js";
import { worldFrames, ROBOTS } from "../kin.js";
import { orbitQ, tex } from "../world.js";
import { camMove } from "../macros.js";
import { scene, phrase, win } from "../sync.js";
const D = Math.PI / 180;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const f3 = (x) => (Math.abs(x) < 5e-4 ? 0 : x).toFixed(3);
// Rodrigues rotation of ONE vector (trigonometry on vectors; no matrix products)
const rot = (v, k, a) => {
  const c = Math.cos(a),
    s = Math.sin(a),
    d = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
  const x = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]];
  return v.map((vi, i) => vi * c + x[i] * s + k[i] * d * (1 - c));
};
// ---- Path 2 models: trigonometry and link vectors only ----
const L1 = 0.4,
  L2 = 0.5,
  L3 = 0.4,
  qs = [30 * D, 60 * D, 0.15, 45 * D];
const p2s = () => {
  const [t1, t2, d3, t4] = qs;
  const v2 = [L2 * Math.cos(t1), L2 * Math.sin(t1)],
    v3 = [L3 * Math.cos(t1 + t2), L3 * Math.sin(t1 + t2)];
  return { v2, v3, p: [v2[0] + v3[0], v2[1] + v3[1], L1 - d3], phi: (t1 + t2 + t4) / D };
};
const A2 = 1.0,
  A3 = 0.1,
  D3 = 0.3,
  D4 = 1.0,
  qp = [90 * D, 0, -90 * D, 0, 0, 0];
const p2p = () => {
  const [t1, t2, t3] = qp,
    s23 = Math.sin(t2 + t3),
    c23 = Math.cos(t2 + t3);
  const rho = A2 * Math.cos(t2) + A3 * c23 - D4 * s23,
    z = -A2 * Math.sin(t2) - A3 * s23 - D4 * c23;
  const p = [rho * Math.cos(t1) - D3 * Math.sin(t1), rho * Math.sin(t1) + D3 * Math.cos(t1), z];
  // zero-pose tool axes and joint axes (read off the figure), rotated joint by joint from the last to the first
  const ax0 = [
    [0, 0, 1],
    [0, 1, 0],
    [0, 1, 0],
    [0, 0, -1],
    [0, 1, 0],
    [0, 0, -1],
  ];
  let X = [1, 0, 0],
    Y = [0, -1, 0],
    Z = [0, 0, -1];
  for (let j = 5; j >= 0; j--) {
    X = rot(X, ax0[j], qp[j]);
    Y = rot(Y, ax0[j], qp[j]);
    Z = rot(Z, ax0[j], qp[j]);
  }
  return { rho, z, p, X, Y, Z };
};
// Scene 10 - Path 2: direct spatial kinematics
export function s10({ T, world, ui, add }) {
  const S = scene("S10"),
    t0 = S.start_sec,
    t1 = S.end_sec;
  const w0 = win(t0, 0.55, 358.35);
  camMove(T, w0.t0, w0.t1, { q: orbitQ(-60, 38), tgt: [0.3, 0.3, 0.2], h: 0.85, p: 1 });
  ui.pel(
    "s10.title",
    `<div class="ptitle">Scene 10 &middot; Path 2: direct kinematics</div>`,
    "left:28px;top:22px;width:520px",
  );
  T.to("s10.title.o", t0 + 0.2, t0 + 0.6, 1);
  // Path 1 readout (matrices, kin.js) -- left side of the split
  const WS = worldFrames(ROBOTS.SCARA, qs);
  const phi1 = Math.atan2(WS[4][1][0], WS[4][0][0]) / D;
  ui.pel(
    "s10.p1",
    `<div class="ptitle" style="margin-bottom:6px">Path 1 &middot; matrix readout</div><div style="font:500 26px 'IBM Plex Sans';line-height:1.55;font-variant-numeric:tabular-nums">SCARA &nbsp;L<sub>1</sub>=0.40, L<sub>2</sub>=0.50, L<sub>3</sub>=0.40 m<br>q = (30&deg;, 60&deg;, 0.15 m, 45&deg;)<br>p = (${[0, 1, 2].map((r) => f3(WS[4][r][3])).join(", ")}) m<br>&phi; = ${phi1.toFixed(1)}&deg;</div>`,
    "left:28px;top:96px;width:512px",
    "card",
  );
  const a = phrase("33:S10a", "add the");
  const m2 = p2s();
  ui.pel(
    "s10.p2",
    `<div class="ptitle" style="margin-bottom:6px">Path 2 &middot; link vectors and angles</div><div style="font:500 26px 'IBM Plex Sans';line-height:1.55;font-variant-numeric:tabular-nums">p = (${m2.p.map(f3).join(", ")}) m<br>&phi; = &theta;<sub>1</sub>+&theta;<sub>2</sub>+&theta;<sub>4</sub> = ${m2.phi.toFixed(1)}&deg;</div>`,
    "left:28px;top:340px;width:512px",
    "card",
  );
  const pn = phrase("33:S10a", "path two"),
    sm = phrase("33:S10a", "same position");
  T.to("s10.p1.o", pn.t0, pn.t0 + 0.4, 1);
  const seg = (id, pts, col, tt, w = 6) => {
    add(new Poly(world, T, id, { color: col, w, pts: () => pts }));
    T.to(id + ".o", tt, tt + 0.3, 1);
  };
  const base = V(0, 0, 0),
    top = V(0, 0, L1),
    e2 = V(m2.v2[0], m2.v2[1], L1),
    e3 = V(m2.p[0], m2.p[1], L1);
  seg("s10.col", [base, top], 0x8aa0c0, pn.t0 + 0.2);
  seg("s10.v2", [top, e2], 0x38bdf8, a.t0);
  seg("s10.v3", [e2, e3], 0x38bdf8, a.t0 + 0.5);
  seg("s10.q", [e3, V(m2.p[0], m2.p[1], m2.p[2])], 0xf5b83d, phrase("33:S10a", "quill").t0);
  const ang = phrase("33:S10a", "angles");
  ui.pel(
    "s10.ang",
    `<div style="font-size:30px">${tex("\\phi=\\theta_1+\\theta_2+\\theta_4")}</div>`,
    "left:28px;top:520px;width:512px",
    "card",
  );
  T.to("s10.ang.o", ang.t0, ang.t0 + 0.3, 1);
  T.to("s10.p2.o", sm.t0, sm.t0 + 0.3, 1);
  ui.pel(
    "s10.eq",
    `<div style="font:600 32px Inter;color:#22C55E">${Math.hypot(m2.p[0] - WS[4][0][3], m2.p[1] - WS[4][1][3], m2.p[2] - WS[4][2][3]) < 1e-9 && Math.abs(m2.phi - phi1) < 1e-9 ? "Path 1 = Path 2: same p, same &phi;" : "MISMATCH"}</div>`,
    "left:28px;top:620px;width:512px",
    "card",
  );
  T.to(
    "s10.eq.o",
    phrase("33:S10a", "orientation").t0,
    phrase("33:S10a", "orientation").t0 + 0.3,
    1,
  );
  // PUMA
  const pu = phrase("34:S10b", "puma");
  const wP = win(370.3, 0.6, pu.t0 - 0.02);
  for (const k of ["s10.col", "s10.v2", "s10.v3", "s10.q", "s10.p1", "s10.p2", "s10.ang", "s10.eq"])
    T.to(k + ".o", wP.t0, wP.t0 + 0.25, 0);
  const P2 = p2p(),
    WP = worldFrames(ROBOTS.PUMA, qp);
  camMove(T, wP.t0, wP.t1, { q: orbitQ(-35, 30), tgt: [-0.1, 1.0, 0.1], h: 1.6, p: 1 });
  const rho = P2.rho,
    c1 = Math.cos(qp[0]),
    s1 = Math.sin(qp[0]);
  const o = V(0, 0, 0),
    e1 = V(rho * c1, rho * s1, 0),
    e2p = V(rho * c1 - D3 * s1, rho * s1 + D3 * c1, 0),
    e3p = V(P2.p[0], P2.p[1], P2.p[2]);
  seg("s10.pa", [o, e1], 0x38bdf8, pu.t0);
  seg("s10.pb", [e1, e2p], 0x38bdf8, pu.t0 + 0.5);
  seg("s10.pc", [e2p, e3p], 0xf5b83d, pu.t0 + 1.0);
  [
    ["X", P2.X, 0x3b82f6],
    ["Y", P2.Y, 0xef4444],
    ["Z", P2.Z, 0x22c55e],
  ].forEach(([k, v, col], j) =>
    seg(
      `s10.t${k}`,
      [e3p, e3p.clone().add(V(...v).multiplyScalar(0.4))],
      col,
      pu.t0 + 1.5 + j * 0.2,
      6,
    ),
  );
  const fmt = (v) => `(${v.map((x) => f3(x)).join(", ")})`;
  const ok = Math.hypot(P2.p[0] - WP[6][0][3], P2.p[1] - WP[6][1][3], P2.p[2] - WP[6][2][3]) < 1e-9;
  ui.pel(
    "s10.u1",
    `<div class="ptitle" style="margin-bottom:6px">PUMA &middot; Path 1 (matrices)</div><div style="font:500 24px 'IBM Plex Sans';line-height:1.55;font-variant-numeric:tabular-nums">a<sub>2</sub>=1.0, a<sub>3</sub>=0.1, d<sub>3</sub>=0.3, d<sub>4</sub>=1.0<br>q = (90&deg;, 0, &minus;90&deg;, 0, 0, 0)<br>p = ${fmt([0, 1, 2].map((r) => WP[6][r][3]))}<br>X<sub>6</sub> = ${fmt([0, 1, 2].map((r) => WP[6][r][0]))}<br>Y<sub>6</sub> = ${fmt([0, 1, 2].map((r) => WP[6][r][1]))}<br>Z<sub>6</sub> = ${fmt([0, 1, 2].map((r) => WP[6][r][2]))}</div>`,
    "left:28px;top:96px;width:512px",
    "card",
  );
  ui.pel(
    "s10.u2",
    `<div class="ptitle" style="margin-bottom:6px">PUMA &middot; Path 2 (trigonometry)</div><div style="font:500 24px 'IBM Plex Sans';line-height:1.55;font-variant-numeric:tabular-nums">p = ${fmt(P2.p)}<br>X<sub>6</sub> = ${fmt(P2.X)} = +Z<sub>0</sub><br>Y<sub>6</sub> = ${fmt(P2.Y)} = +X<sub>0</sub><br>Z<sub>6</sub> = ${fmt(P2.Z)} = +Y<sub>0</sub><br><span style="color:${ok ? "#22C55E" : "#EF4444"}">${ok ? "agrees with Path 1" : "MISMATCH"}</span></div>`,
    "left:28px;top:420px;width:512px",
    "card",
  );
  T.to("s10.u1.o", wP.t1, wP.t1 + 0.3, 1);
  T.to("s10.u2.o", phrase("34:S10b", "agrees").t0, phrase("34:S10b", "agrees").t0 + 0.3, 1);
  const tr = phrase("34:S10b", "trigonometric identities");
  ui.pel(
    "s10.pf",
    `<div style="font-size:28px">${tex("\\text{simulation: checks the numbers}")}<br>${tex("\\text{trigonometric identities: prove them for every } q")}</div>`,
    "left:28px;top:760px;width:512px",
    "card",
  );
  T.to("s10.pf.o", tr.t0 - 1.5, tr.t0 - 1.2, 1);
  for (const k of [
    "s10.title",
    "s10.u1",
    "s10.u2",
    "s10.pf",
    "s10.pa",
    "s10.pb",
    "s10.pc",
    "s10.tX",
    "s10.tY",
    "s10.tZ",
  ])
    T.to(k + ".o", t1 - 0.4, t1, 0);
}
// Close - joint space -> task space, then the dashed reverse arrow
export function sC({ T, ui }) {
  const S = scene("Close"),
    t0 = S.start_sec;
  const arrow = (id, y, dash, txt) =>
    `<svg width="980" height="150" viewBox="0 0 980 150"><defs><marker id="${id}" markerWidth="14" markerHeight="14" refX="11" refY="7" orient="auto"><path d="M0,0 L14,7 L0,14 z" fill="${dash ? "#F5B83D" : "#38BDF8"}"/></marker></defs><line x1="${dash ? 790 : 190}" y1="75" x2="${dash ? 190 : 790}" y2="75" stroke="${dash ? "#F5B83D" : "#38BDF8"}" stroke-width="6" ${dash ? 'stroke-dasharray="16 12"' : ""} marker-end="url(#${id})"/><text x="490" y="${y}" fill="#8AA0C0" font-size="28" text-anchor="middle" font-family="IBM Plex Sans">${txt}</text></svg>`;
  ui.el(
    "c.node",
    `<div style="display:flex;justify-content:space-between;width:1100px;font:600 46px Inter;color:#E6EDF7"><span>joint space</span><span>task space</span></div>`,
    "position:absolute;left:100px;top:330px",
  );
  ui.el(
    "c.fw",
    arrow("fw", 40, false, "forward kinematics"),
    "position:absolute;left:160px;top:400px",
  );
  ui.el(
    "c.bk",
    arrow("bk", 130, true, "next: the reverse"),
    "position:absolute;left:160px;top:520px",
  );
  T.to("c.node.o", t0 + 0.5, t0 + 1.0, 1);
  const fk = phrase("35:C", "forward kinematics"),
    nx = phrase("35:C", "next");
  T.to("c.fw.o", fk.t0, fk.t0 + 0.5, 1);
  T.to("c.bk.o", nx.t0, nx.t0 + 0.5, 1);
}
