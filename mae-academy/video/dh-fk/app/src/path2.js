// Path 2: direct spatial kinematics. Only trigonometry, unit vectors and link vectors; no matrix is ever multiplied.
import { SCARA, PUMA } from "./kin.js";
const add = (a, b, k = 1) => a.map((v, i) => v + k * b[i]),
  mul = (a, k) => a.map((v) => v * k),
  cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  // unit vector v (perpendicular to unit axis n) turned by angle t about n
  turn = (v, n, t) => add(mul(v, Math.cos(t)), cross(n, v), Math.sin(t)),
  frame = (x, z, o) => {
    const y = cross(z, x);
    return [
      [x[0], y[0], z[0], o[0]],
      [x[1], y[1], z[1], o[1]],
      [x[2], y[2], z[2], o[2]],
      [0, 0, 0, 1],
    ];
  };
const K = [0, 0, 1],
  DN = [0, 0, -1],
  I = [1, 0, 0],
  O = [0, 0, 0];
const u = (t) => [Math.cos(t), Math.sin(t), 0];
export function scara([t1, t2, d3, t4]) {
  const { L1, L2, L3 } = SCARA,
    o1 = [0, 0, L1],
    o2 = add(o1, u(t1), L2),
    o3 = add(add(o2, u(t1 + t2), L3), DN, d3);
  return [
    frame(I, K, O),
    frame(u(t1), K, o1),
    frame(u(t1 + t2), K, o2),
    frame(u(t1 + t2), DN, o3),
    frame(u(t1 + t2 + t4), K, o3),
  ];
}
export function puma([t1, t2, t3, t4, t5, t6]) {
  const { a2, a3, d3, d4 } = PUMA,
    x1 = u(t1),
    s = cross(K, x1), // shoulder axis
    x2 = turn(x1, s, t2),
    x3 = turn(x1, s, t2 + t3),
    fore = cross(s, x3), // forearm direction
    o3 = add(mul(x2, a2), s, d3),
    o4 = add(add(o3, x3, a3), fore, d4),
    x4 = turn(x3, fore, t4),
    z5 = mul(cross(fore, x4), -1),
    x5 = turn(x4, z5, t5),
    z6 = cross(z5, x5),
    x6 = turn(x5, z6, t6);
  return [
    frame(I, K, O),
    frame(x1, K, O),
    frame(x2, s, O),
    frame(x3, s, o3),
    frame(x4, fore, o4),
    frame(x5, z5, o4),
    frame(x6, z6, o4),
  ];
}
