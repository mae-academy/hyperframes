import { K, TD, TD_CRIT, yExact, pmDeg } from "./physics.mjs";
const ok = (c, m) => {
  if (!c) throw new Error("FAIL " + m);
  console.log("ok  " + m);
};
// 1) series vs an independent RK4 integration with a delayed-history buffer
function rk(Td, T, h = 1e-4) {
  const D = Math.round(Td / h),
    y = [0];
  const hist = (i) => (i <= 0 ? 0 : y[i]);
  for (let i = 0; i < Math.round(T / h); i++) {
    if (i < D) {
      y.push(0);
      continue;
    } // the step has not arrived at the plant yet
    const a = hist(i - D),
      b = hist(i - D + 1),
      m = (a + b) / 2;
    y.push(y[i] + (h / 6) * K * (1 - a + 4 * (1 - m) + (1 - b)));
  }
  return y;
}
for (const Td of [0.1, TD_CRIT, 0.2]) {
  const Tq = Math.round(Td / 1e-4) * 1e-4,
    y = rk(Tq, 2);
  let e = 0;
  for (let i = 0; i < y.length; i += 50) e = Math.max(e, Math.abs(y[i] - yExact(i * 1e-4, Tq)));
  ok(e < 2e-3, `series = RK4 for Td=${Td.toFixed(4)} (max err ${e.toExponential(1)})`);
}
// 2) the stability boundary: s = jK is a root exactly at K Td = pi/2
const re = Math.cos(-K * TD_CRIT) * K,
  im = K + Math.sin(-K * TD_CRIT) * K;
ok(Math.hypot(re, im) < 1e-12, `jK + K e^(-jK Tc) = 0, Tc = ${(TD_CRIT * 1000).toFixed(2)} ms`);
// 3) envelope: decays at 100 ms, sustained at Tc, grows at 200 ms
const amp = (Td, a, b) => {
  let m = 0;
  for (let t = a; t < b; t += 1e-3) m = Math.max(m, Math.abs(yExact(t, Td) - 1));
  return m;
};
const r = (Td) => amp(Td, 2.0, 2.7) / amp(Td, 1.0, 1.7);
ok(r(0.1) < 0.2, `100 ms decays (ratio ${r(0.1).toFixed(3)})`);
ok(
  Math.abs(r(TD_CRIT) - 1) < 0.03,
  `${(TD_CRIT * 1000).toFixed(0)} ms sustained (ratio ${r(TD_CRIT).toFixed(3)})`,
);
ok(r(0.2) > 1.8, `200 ms grows (ratio ${r(0.2).toFixed(3)})`);
ok(
  Math.round(pmDeg(0)) === 90 &&
    Math.round(pmDeg(0.1)) === 33 &&
    Math.round(pmDeg(0.2)) === -25 &&
    Math.abs(pmDeg(TD_CRIT)) < 1e-9,
  "PM = 90, 33, -25 deg; 0 at Tc",
);
for (const Td of TD) {
  let lo = 1e9,
    hi = -1e9;
  for (let t = 0; t <= 2; t += 1e-3) {
    const v = yExact(t, Td);
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  console.log(`    range Td=${Td}: ${lo.toFixed(2)} .. ${hi.toFixed(2)}`);
}
