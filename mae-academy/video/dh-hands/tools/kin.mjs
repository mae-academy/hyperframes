// Modified DH (Craig): ^{i-1}_iT = RotX(alpha_{i-1}) TransX(a_{i-1}) RotZ(theta_i) TransZ(d_i)
export const D2R = Math.PI / 180;
export const I4 = () => [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
  [0, 0, 0, 1],
];
export const mm = (A, B) =>
  A.map((r, i) => B[0].map((_, j) => r.reduce((s, _, k) => s + A[i][k] * B[k][j], 0)));
export const c = Math.cos,
  s = Math.sin;
export const rx = (t) => [
  [1, 0, 0, 0],
  [0, c(t), -s(t), 0],
  [0, s(t), c(t), 0],
  [0, 0, 0, 1],
];
export const rz = (t) => [
  [c(t), -s(t), 0, 0],
  [s(t), c(t), 0, 0],
  [0, 0, 1, 0],
  [0, 0, 0, 1],
];
export const tx = (a) => [
  [1, 0, 0, a],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
  [0, 0, 0, 1],
];
export const tz = (d) => [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, d],
  [0, 0, 0, 1],
];
export const dhT = (a, al, d, th) => mm(mm(rx(al), tx(a)), mm(rz(th), tz(d)));
// rigid inverse
export const inv = (T) => {
  const R = [0, 1, 2].map((i) => [0, 1, 2].map((j) => T[j][i]));
  const p = [0, 1, 2].map((i) => -(R[i][0] * T[0][3] + R[i][1] * T[1][3] + R[i][2] * T[2][3]));
  return [
    [...R[0], p[0]],
    [...R[1], p[1]],
    [...R[2], p[2]],
    [0, 0, 0, 1],
  ];
};
// Extract (a, alpha, d, theta) from relative pose T = F_{i-1}^-1 F_i (closed form for the product above)
export const extractDH = (T) => {
  const al = Math.atan2(-T[1][2], T[2][2]),
    th = Math.atan2(-T[0][1], T[0][0]);
  const a = T[0][3],
    d = c(al) * T[2][3] - s(al) * T[1][3];
  return { a, al, d, th };
};
// Frame builder from physical data: origin p, x axis, z axis (y = z × x)
export const cross = (u, v) => [
  u[1] * v[2] - u[2] * v[1],
  u[2] * v[0] - u[0] * v[2],
  u[0] * v[1] - u[1] * v[0],
];
export const frame = (p, x, z) => {
  const y = cross(z, x);
  return [
    [x[0], y[0], z[0], p[0]],
    [x[1], y[1], z[1], p[1]],
    [x[2], y[2], z[2], p[2]],
    [0, 0, 0, 1],
  ];
};
export const dotv = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
// Scene-1 pair: frame {i-1} = base, frame {i} from (a,alpha,d,theta)
export const pairFrames = (a, al, d, th) => {
  const F0 = I4();
  return [F0, mm(F0, dhT(a, al, d, th))];
};

// four-bar loop closure (elbow-up branch): returns joint positions + the 5 relative thetas of the closed chain
export const fourbar = (L0, L1, L2, L3, phi) => {
  const A = [L1 * Math.cos(phi), L1 * Math.sin(phi)],
    O2 = [L0, 0];
  const dx = O2[0] - A[0],
    dy = O2[1] - A[1],
    D = Math.hypot(dx, dy);
  const aa = (L2 * L2 - L3 * L3 + D * D) / (2 * D),
    h = Math.sqrt(Math.max(0, L2 * L2 - aa * aa));
  const mx = A[0] + (aa * dx) / D,
    my = A[1] + (aa * dy) / D;
  const B1 = [mx + (h * dy) / D, my - (h * dx) / D],
    B2 = [mx - (h * dy) / D, my + (h * dx) / D];
  const B = B1[1] > B2[1] ? B1 : B2,
    dir = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
  const w = (x) => Math.atan2(Math.sin(x), Math.cos(x)),
    d1 = dir([0, 0], A),
    d2 = dir(A, B),
    d3 = dir(B, O2);
  return { A, B, O2, th: [d1, w(d2 - d1), w(d3 - d2), w(Math.PI - d3), Math.PI] };
};
// browser-side copy of the kinematics (same source of truth, injected into scene scripts)
export const KIN_SRC = `const c=Math.cos,s=Math.sin;
const mm=${mm.toString()};
const rx=${rx.toString()},rz=${rz.toString()},tx=${tx.toString()},tz=${tz.toString()};
const dhT=${dhT.toString()};
const fourbar=${fourbar.toString()};
const FR=T=>({o:[T[0][3],T[1][3],T[2][3]],x:[T[0][0],T[1][0],T[2][0]],y:[T[0][1],T[1][1],T[2][1]],z:[T[0][2],T[1][2],T[2][2]]});`;
