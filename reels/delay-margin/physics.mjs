// Unity feedback around L(s) = K e^{-sTd} / s  ->  y'(t) = K [1(t-Td) - y(t-Td)],  y = 0 for t <= 0.
export const K = 10;
export const TD = [0, 0.1, 0.2];
export const TD_CRIT = Math.PI / (2 * K);
// exact solution by the method of steps: y(t) = sum_{n=1}^{floor(t/Td)} (-1)^{n+1} K^n (t - n Td)^n / n!
export function yExact(t, Td) {
  if (Td === 0) return 1 - Math.exp(-K * t);
  let s = 0,
    fact = 1;
  for (let n = 1; n * Td <= t; n++) {
    fact *= n;
    const term = Math.pow(K * (t - n * Td), n) / fact;
    s += n % 2 ? term : -term;
  }
  return s;
}
// phase margin at the gain crossover wc = K (|L| = K/w for every Td)
export const pmDeg = (Td) => 90 - (180 / Math.PI) * K * Td;
