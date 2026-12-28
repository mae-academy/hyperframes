// SADDLE CUTS: one curved surface z = x² − y², sliced by planes. Every curve drawn in the reel is asserted here first.
//
// Scene coordinates (three.js, y up):  height Y = k (x² − z²)  on the diamond |x| + |z| <= L.
// Math coordinates on screen:          x = X_scene, y = −Z_scene, z = Y_scene / k   =>   z = x² − y².
//   * horizontal cut Y = h      ->  x² − y² = h/k =: q     (q > 0 hyperbola opening along ±x; q = 0 two lines; q < 0 opening along ±y)
//   * vertical cut Z_scene = 0  ->  z = x²                 (parabola, opens up)
//   * vertical cut X_scene = 0  ->  z = −y²                (parabola, opens down)
//   * u = x + Z, v = x − Z      ->  Y = k u v              (u = const and v = const are straight lines: doubly ruled)
import { buildPage } from "./page.mjs";

export const L = 2.75,
  K = 0.27,
  Q0 = 1.45; // half-diagonal of the domain, height scale, q of the first cut
const DUR = 22.0;

const must = (ok, msg) => {
  if (!ok) throw new Error("MATHS: " + msg);
};
const H = (x, z) => K * (x * x - z * z);

// ---- 1. horizontal cuts: the sampled branches lie on the surface AND on the plane, inside the domain
const zMax = (q) => (L * L - Math.abs(q)) / (2 * L); // where |x| + |z| = L meets x² − z² = ±|q|
for (const q of [Q0, 0.7, 0.2, -Q0, -0.2]) {
  const a = Math.sqrt(Math.abs(q)),
    S = Math.asinh(zMax(q) / a);
  for (let i = 0; i <= 200; i++) {
    const s = -S + (2 * S * i) / 200;
    for (const sg of [1, -1]) {
      const major = sg * a * Math.cosh(s),
        minor = a * Math.sinh(s);
      const [x, z] = q > 0 ? [major, minor] : [minor, major];
      must(Math.abs(H(x, z) - K * q) < 1e-12, `cut point off the plane, q=${q}`);
      must(Math.abs(x) + Math.abs(z) <= L + 1e-9, `cut point outside the domain, q=${q}`);
    }
  }
}
// ---- 2. it IS a hyperbola: |d1 − d2| = 2a to the two foci (±a√2, 0) for every point; and it is NOT a parabola
{
  const a = Math.sqrt(Q0),
    c = a * Math.SQRT2;
  for (let i = -100; i <= 100; i++) {
    const z = (i / 100) * zMax(Q0),
      x = Math.sqrt(Q0 + z * z);
    must(
      Math.abs(Math.abs(Math.hypot(x + c, z) - Math.hypot(x - c, z)) - 2 * a) < 1e-12,
      "focal property",
    );
  }
  const Z = 2.6,
    X = Math.sqrt(Q0 + Z * Z),
    beta = (X - a) / (Z * Z); // parabola through the vertex and the end point
  let dev = 0;
  for (let i = 0; i <= 100; i++) {
    const z = (i / 100) * Z;
    dev = Math.max(dev, Math.abs(Math.sqrt(Q0 + z * z) - (a + beta * z * z)));
  }
  must(dev > 0.1, "the branch must differ visibly from a parabola");
  console.log(
    `hyperbola: focal difference 2a = ${(2 * a).toFixed(4)} on 201 points; worst gap to a parabola fit ${dev.toFixed(3)} units`,
  );
}
// ---- 3. below the middle the SAME curve, turned by 90°
for (let i = -100; i <= 100; i++) {
  const z = (i / 100) * zMax(Q0),
    x = Math.sqrt(Q0 + z * z);
  const [xr, zr] = [-z, x]; // rotation by 90°
  must(Math.abs(H(xr, zr) + K * Q0) < 1e-12, "rotated cut");
}
// ---- 4. the exact middle: two straight lines z = ±x
for (let i = -100; i <= 100; i++) {
  const x = (i / 100) * (L / 2);
  must(Math.abs(H(x, x)) < 1e-12 && Math.abs(H(x, -x)) < 1e-12, "lines at the middle");
}
// ---- 5. vertical cuts: parabolas (focus/directrix property in the plane of the cut)
{
  const f = 1 / (4 * K);
  for (let i = -100; i <= 100; i++) {
    const s = (i / 100) * L;
    must(Math.abs(Math.hypot(s, H(s, 0) - f) - (H(s, 0) + f)) < 1e-12, "parabola up");
    must(Math.abs(Math.hypot(s, H(0, s) + f) - (f - H(0, s))) < 1e-12, "parabola down");
  }
}
// ---- 6. doubly ruled: the chord between two surface points with equal u (or v) lies on the surface
export const RODS_PER_FAMILY = 13;
export const rods = [];
for (const fam of [0, 1])
  for (let i = 0; i < RODS_PER_FAMILY; i++) {
    const c = -L + (2 * L * i) / (RODS_PER_FAMILY - 1);
    const pt = (w) => {
      const [u, v] = fam === 0 ? [c, w] : [w, c];
      return [(u + v) / 2, K * u * v, (u - v) / 2];
    };
    const A = pt(-L),
      B = pt(L);
    for (let j = 0; j <= 40; j++) {
      const f = j / 40,
        P = A.map((a, n) => a + (B[n] - a) * f);
      must(Math.abs(P[1] - H(P[0], P[2])) < 1e-12, "rod leaves the surface");
    }
    rods.push({ fam, c, A, B });
  }
console.log(`doubly ruled: ${rods.length} straight segments, every sample on the surface to 1e-12`);

// ---- timeline (video seconds); sound.py reads the same values from assets/sched.json
const T = {
  snap: 4.6,
  below: 7.45,
  belowCut: 8.4,
  up: 10.8,
  upCut: 11.35,
  turn: 13.1,
  turnCut: 13.7,
  ruled: 15.1,
  ruler: 15.55,
  rodsStart: 16.45,
  rodsEnd: 18.0,
  bare: 18.3,
  fuse: 19.5,
  blade: 20.25,
  lift: 20.85,
  land: 21.6,
};
buildPage({
  dir: import.meta.url,
  title: "Saddle cuts",
  DUR,
  cfg: { T, L, K, Q0, RODS: rods },
  sched: { T, rodOrder: rods.length },
});
