// Modified DH (Craig / Abu Hammour Ch.3): ^{i-1}_iT = RX(alpha_{i-1}) DX(a_{i-1}) RZ(theta_i) DZ(d_i); table row i = (alpha_{i-1}, a_{i-1}, d_i, theta_i)
export const rowT = (al, a, d, th) => {
  const ca = Math.cos(al),
    sa = Math.sin(al),
    ct = Math.cos(th),
    st = Math.sin(th);
  return [
    [ct, -st, 0, a],
    [st * ca, ct * ca, -sa, -sa * d],
    [st * sa, ct * sa, ca, ca * d],
    [0, 0, 0, 1],
  ];
};
export const mmul = (A, B) =>
  A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
export const I4 = () => [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
  [0, 0, 0, 1],
];
const pi = Math.PI;
// Scene-10 values are used for every example so the film stays numerically consistent.
export const SCARA = { L1: 0.4, L2: 0.5, L3: 0.4 };
export const PUMA = { a2: 1.0, a3: 0.1, d3: 0.3, d4: 1.0 };
export const P3R = { L1: 1.0, L2: 0.8 };
export const P4R = { L1: 1.0, L2: 0.8, L3: 0.6 };
// v: which entry is the joint variable ('th' revolute / 'd' prismatic)
export const ROBOTS = {
  R3: {
    skin: "planar",
    n: 3,
    name: "3R planar",
    rows: [
      { al: 0, a: 0, d: 0, th: 0, v: "th" },
      { al: 0, a: P3R.L1, d: 0, th: 0, v: "th" },
      { al: 0, a: P3R.L2, d: 0, th: 0, v: "th" },
    ],
  },
  R4: {
    skin: "planar",
    n: 4,
    name: "4R planar",
    rows: [
      { al: 0, a: 0, d: 0, th: 0, v: "th" },
      { al: 0, a: P4R.L1, d: 0, th: 0, v: "th" },
      { al: 0, a: P4R.L2, d: 0, th: 0, v: "th" },
      { al: 0, a: P4R.L3, d: 0, th: 0, v: "th" },
    ],
  },
  SCARA: {
    skin: "scara",
    n: 4,
    name: "SCARA RRPR",
    rows: [
      { al: 0, a: 0, d: SCARA.L1, th: 0, v: "th" },
      { al: 0, a: SCARA.L2, d: 0, th: 0, v: "th" },
      { al: pi, a: SCARA.L3, d: 0, th: 0, v: "d" },
      { al: pi, a: 0, d: 0, th: 0, v: "th" },
    ],
  },
  PUMA: {
    skin: "puma",
    n: 6,
    name: "PUMA 560",
    rows: [
      { al: 0, a: 0, d: 0, th: 0, v: "th" },
      { al: -pi / 2, a: 0, d: 0, th: 0, v: "th" },
      { al: 0, a: PUMA.a2, d: PUMA.d3, th: 0, v: "th" },
      { al: -pi / 2, a: PUMA.a3, d: PUMA.d4, th: 0, v: "th" },
      { al: pi / 2, a: 0, d: 0, th: 0, v: "th" },
      { al: -pi / 2, a: 0, d: 0, th: 0, v: "th" },
    ],
  },
};
// generic pair {i-1},{i} (Figure 3.2.3): one link with two skew joint axes; frame 0 plays {i-1}, frame 1 plays {i}
// close-up joints for the revolute / prismatic comparison
const rad = (d) => (d * pi) / 180;
ROBOTS.GEN = {
  n: 1,
  skin: "gen",
  name: "generic link",
  rows: [{ al: rad(45), a: 1.0, d: 0.5, th: rad(35), v: "th" }],
};
// clean two-joint skew model of Scene 2: axis i-1 and axis i joined by link i-1, {i} drawn on the common perpendicular
ROBOTS.GEN1 = {
  n: 1,
  skin: "gen",
  stub: 0,
  name: "link i-1 between two skew axes",
  rows: [{ al: rad(45), a: 1.0, d: 0, th: 0, v: "th" }],
};
// the generic pair with the next link and axis i+1 (Figure 3.2.3): shows where X_i points
ROBOTS.GEN3 = {
  n: 2,
  skin: "gen",
  stub: 1,
  name: "generic link and its successor",
  rows: [ROBOTS.GEN.rows[0], { al: rad(-50), a: 0.62, d: 0, th: 0, v: "th" }],
};
// NR planar chain (first four joints identical to R4)
ROBOTS.RN = {
  n: 6,
  skin: "planar",
  name: "NR planar",
  rows: [0, 1.0, 0.8, 0.6, 0.6, 0.6].map((a) => ({ al: 0, a, d: 0, th: 0, v: "th" })),
};
ROBOTS.REVJ = {
  n: 1,
  skin: "revj",
  name: "revolute joint",
  rows: [{ al: 0, a: 0, d: 0, th: 0, v: "th" }],
};
ROBOTS.PRISJ = {
  n: 1,
  skin: "prisj",
  name: "prismatic joint",
  rows: [{ al: 0, a: 0, d: 0, th: 0, v: "d" }],
};
export const rowAt = (def, i, q) => {
  const r = def.rows[i - 1];
  const v = q[i - 1] || 0;
  return { al: r.al, a: r.a, d: r.d + (r.v === "d" ? v : 0), th: r.th + (r.v === "th" ? v : 0) };
};
// world poses of frames 0..n (frame 0 = base, identity)
export function worldFrames(def, q) {
  const W = [I4()];
  for (let i = 1; i <= def.n; i++) {
    const r = rowAt(def, i, q);
    W.push(mmul(W[i - 1], rowT(r.al, r.a, r.d, r.th)));
  }
  return W;
}
// recover (alpha_{i-1}, a_{i-1}, d_i, theta_i) from two world poses (used by the scene-graph assertion)
export function extractDH(Wp, Wi) {
  const inv = (M) => {
    const R = [0, 1, 2].map((i) => [0, 1, 2].map((j) => M[j][i]));
    const t = [0, 1, 2].map((i) => -(R[i][0] * M[0][3] + R[i][1] * M[1][3] + R[i][2] * M[2][3]));
    return [
      [...R[0], t[0]],
      [...R[1], t[1]],
      [...R[2], t[2]],
      [0, 0, 0, 1],
    ];
  };
  const T = mmul(inv(Wp), Wi);
  const al = Math.atan2(-T[1][2], T[2][2]),
    th = Math.atan2(-T[0][1], T[0][0]);
  const d = Math.cos(al) * T[2][3] - Math.sin(al) * T[1][3];
  return { al, a: T[0][3], d, th };
}
export const det3 = (M) =>
  M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) -
  M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) +
  M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
