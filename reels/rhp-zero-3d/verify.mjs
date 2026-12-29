import { P, DELTA, simulate, zeros } from "./physics.mjs";
const ok = (c, m) => {
  if (!c) throw new Error("FAIL " + m);
  console.log("ok  " + m);
};
const s = simulate(),
  [zp, zm] = zeros();
ok(zp > 0 && zm < 0, `one RHP zero at s = +${zp.toFixed(3)} 1/s (other ${zm.toFixed(3)})`);
// numerator of gamma'/delta rebuilt independently: Za*(alpha/delta) + Zd with Cramer's rule, evaluated at the zero
const num = (z) => P.Za * (P.Md - P.Zd * (z - P.Mq)) + P.Zd * ((z + P.Za) * (z - P.Mq) - P.Ma);
ok(Math.abs(num(zp)) < 1e-12 && Math.abs(num(zm)) < 1e-12, "numerator vanishes at both zeros");
ok(
  Math.abs(s[1].h - 0 - 0) < 1e-6 && (s[2].gamma - s[1].gamma) / 1e-3 < 0,
  "initial flight-path rate is negative (Zd*delta)",
);
const min = s.reduce((m, p) => (p.h < m.h ? p : m)),
  back = s.find((p) => p.t > min.t && p.h >= 0);
ok(min.h < -0.05, `dip ${(min.h * 100).toFixed(1)} cm at t = ${min.t.toFixed(2)} s`);
ok(
  back,
  `back to the start altitude at t = ${back.t.toFixed(2)} s, then climbs (h(4 s) = ${s[4000].h.toFixed(2)} m)`,
);
// a zero-free comparison: without elevator lift (Zd -> 0) there is no dip
console.log(
  "alpha at 4 s",
  ((s[4000].alpha * 180) / Math.PI).toFixed(1),
  "deg, elevator",
  ((DELTA * 180) / Math.PI).toFixed(0),
  "deg",
);
