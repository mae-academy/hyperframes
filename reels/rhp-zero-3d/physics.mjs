// Longitudinal short-period model (speed constant), illustrative large jet on approach. delta > 0 = elevator trailing edge DOWN.
//   gamma' = Za*alpha + Zd*delta        (flight-path angle: lift / mV)
//   alpha' = q - gamma'
//   q'     = Ma*alpha + Mq*q + Md*delta
//   h'     = V*gamma                    (small angles)
export const P = { V: 70, Za: 0.6, Zd: 0.07, Ma: -0.6, Mq: -0.7, Md: -0.8 };
export const DELTA = (-10 * Math.PI) / 180; // pull up: trailing edge UP
export function simulate(T = 6, dt = 1e-3, d = DELTA) {
  const f = ([a, q, g]) => {
    const gd = P.Za * a + P.Zd * d;
    return [q - gd, P.Ma * a + P.Mq * q + P.Md * d, gd, P.V * g];
  };
  let x = [0, 0, 0, 0];
  const out = [{ t: 0, alpha: 0, q: 0, gamma: 0, h: 0 }];
  const add = (u, v, k) => u.map((ui, i) => ui + k * v[i]);
  for (let n = 1; n <= Math.round(T / dt); n++) {
    const k1 = f(x),
      k2 = f(add(x, k1, dt / 2)),
      k3 = f(add(x, k2, dt / 2)),
      k4 = f(add(x, k3, dt));
    x = x.map((xi, i) => xi + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    out.push({ t: n * dt, alpha: x[0], q: x[1], gamma: x[2], h: x[3] });
  }
  return out;
}
// zeros of h(s)/delta(s): s^2 - Mq*s + (Za*Md/Zd - Ma) = 0
export function zeros() {
  const b = -P.Mq,
    c = (P.Za * P.Md) / P.Zd - P.Ma,
    r = Math.sqrt(b * b - 4 * c);
  return [(-b + r) / 2, (-b - r) / 2];
}
