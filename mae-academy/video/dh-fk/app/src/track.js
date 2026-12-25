// Keyframe tracks: every on-screen quantity is a pure function of time t (deterministic, seekable).
const E = {
  lin: (x) => x,
  io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  out: (x) => 1 - Math.pow(1 - x, 3),
  in: (x) => x * x * x,
  hold: (x) => (x < 1 ? 0 : 1),
  cb: (x) => 1 - Math.pow(1 - x, 5), // ~ cubic-bezier(0.22, 1, 0.36, 1)
};
function slerp(a, b, u) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3],
    s = 1;
  if (d < 0) {
    d = -d;
    s = -1;
  }
  if (d > 0.9995) {
    const r = a.map((v, i) => v + u * (s * b[i] - v));
    const n = Math.hypot(...r);
    return r.map((v) => v / n);
  }
  const th = Math.acos(d),
    st = Math.sin(th),
    wa = Math.sin((1 - u) * th) / st,
    wb = (Math.sin(u * th) / st) * s;
  return a.map((v, i) => wa * v + wb * b[i]);
}
export class Tracks {
  constructor() {
    this.m = new Map();
    this.q = new Set();
  }
  _g(n, init) {
    let k = this.m.get(n);
    if (!k) {
      k = [[-1e9, init === undefined ? 0 : init, "hold"]];
      this.m.set(n, k);
    }
    return k;
  }
  def(n, v, quat = false) {
    const k = this._g(n, v);
    if (k.length === 1) k[0][1] = v; // a later default replaces an earlier one until the track is keyed
    if (quat) this.q.add(n);
  }
  last(n) {
    const k = this._g(n);
    return k[k.length - 1][1];
  }
  lastT(n) {
    const k = this._g(n);
    return k[k.length - 1][0];
  }
  set(n, t, v) {
    const k = this._g(n);
    const p = k[k.length - 1];
    if (t < p[0] - 1e-6) throw new Error(`track ${n}: set at ${t} before ${p[0]}`);
    k.push([t, v, "hold"]);
  }
  to(n, t0, t1, v, ease = "io") {
    const k = this._g(n);
    const p = k[k.length - 1];
    if (t0 < p[0] - 1e-6) throw new Error(`track ${n}: tween at ${t0} before last key ${p[0]}`);
    if (t0 > p[0]) k.push([t0, p[1], "hold"]);
    k.push([t1, v, ease]);
  }
  get(n, t, d = 0) {
    const k = this.m.get(n);
    if (!k) return d;
    let lo = 0,
      hi = k.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (k[mid][0] <= t) lo = mid;
      else hi = mid - 1;
    }
    if (lo === k.length - 1) return k[lo][1];
    const a = k[lo],
      b = k[lo + 1];
    if (b[2] === "hold") return a[1];
    const u = E[b[2]]((t - a[0]) / (b[0] - a[0]));
    if (this.q.has(n)) return slerp(a[1], b[1], u);
    if (Array.isArray(a[1])) return a[1].map((v, i) => v + (b[1][i] - v) * u);
    return a[1] + (b[1] - a[1]) * u;
  }
}
