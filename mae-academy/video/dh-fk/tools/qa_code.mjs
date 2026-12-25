// QA A1/A2: independent code checks of kinematics, scene-graph invariants, view projections and displayed numbers
import fs from "node:fs";
import { ROBOTS, worldFrames, rowAt, rowT, mmul, extractDH, det3 } from "../app/src/kin.js";
import { VIEWS } from "../app/src/world.js";
import { E38, EQ, SCARA_T, PUMA_T } from "../app/src/eq.js";
import * as P2 from "../app/src/path2.js";
import { SCARA as SP, PUMA as PP } from "../app/src/kin.js";
const D = Math.PI / 180,
  res = [];
const ok = (name, pass, info = "") => {
  res.push({ name, pass, info });
  console.log(pass ? "PASS" : "FAIL", name, info);
};
let seed = 12345;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const col = (M, c) => [M[0][c], M[1][c], M[2][c]];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// 1. scene graph invariants on random poses
for (const key of Object.keys(ROBOTS)) {
  const def = ROBOTS[key];
  let worst = { det: 0, yzx: 0, dh: 0 };
  for (let n = 0; n < 200; n++) {
    const q = Array.from({ length: def.n }, (_, i) =>
      def.rows[i].v === "d" ? rnd() * 0.3 : (rnd() - 0.5) * 2 * Math.PI,
    );
    const W = worldFrames(def, q);
    for (let i = 0; i <= def.n; i++) {
      const X = col(W[i], 0),
        Y = col(W[i], 1),
        Z = col(W[i], 2);
      worst.det = Math.max(worst.det, Math.abs(det3(W[i]) - 1));
      const c = cross(Z, X);
      worst.yzx = Math.max(worst.yzx, Math.hypot(c[0] - Y[0], c[1] - Y[1], c[2] - Y[2]));
      if (i > 0) {
        const e = extractDH(W[i - 1], W[i]),
          r = rowAt(def, i, q);
        worst.dh = Math.max(
          worst.dh,
          Math.abs(wrap(e.al - r.al)),
          Math.abs(e.a - r.a),
          Math.abs(e.d - r.d),
          Math.abs(wrap(e.th - r.th)),
        );
      }
    }
  }
  ok(`${key} det R = +1 (200 poses)`, worst.det < 1e-9, worst.det.toExponential(1));
  ok(`${key} Y = Z x X`, worst.yzx < 1e-9, worst.yzx.toExponential(1));
  ok(
    `${key} (alpha,a,d,theta) recovered from world transforms == table`,
    worst.dh < 1e-9,
    worst.dh.toExponential(1),
  );
}
// 2. closed form of eq 3.8 == product RX DX RZ DZ == rowT
{
  let w = 0;
  const RX = (a) => [
    [1, 0, 0, 0],
    [0, Math.cos(a), -Math.sin(a), 0],
    [0, Math.sin(a), Math.cos(a), 0],
    [0, 0, 0, 1],
  ];
  const RZ = (a) => [
    [Math.cos(a), -Math.sin(a), 0, 0],
    [Math.sin(a), Math.cos(a), 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];
  const TX = (x) => [
    [1, 0, 0, x],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];
  const TZ = (z) => [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, z],
    [0, 0, 0, 1],
  ];
  for (let n = 0; n < 500; n++) {
    const al = (rnd() - 0.5) * 6,
      a = rnd(),
      d = rnd(),
      th = (rnd() - 0.5) * 6;
    const P = mmul(mmul(mmul(RX(al), TX(a)), RZ(th)), TZ(d)),
      M = rowT(al, a, d, th);
    const c = Math.cos,
      s = Math.sin;
    const F = [
      [c(th), -s(th), 0, a],
      [s(th) * c(al), c(th) * c(al), -s(al), -s(al) * d],
      [s(th) * s(al), c(th) * s(al), c(al), c(al) * d],
      [0, 0, 0, 1],
    ];
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++)
        w = Math.max(w, Math.abs(P[i][j] - M[i][j]), Math.abs(F[i][j] - M[i][j]));
  }
  ok("eq 3.2 product == eq 3.8 closed form == film transform", w < 1e-12, w.toExponential(1));
  const t = E38.map((r) => r.join("&"))
    .join("\\\\")
    .replaceAll("\\,", "");
  const need = [
    "c\\theta_i&-s\\theta_i&0&a_{i-1}",
    "s\\theta_ic\\alpha_{i-1}&c\\theta_ic\\alpha_{i-1}&-s\\alpha_{i-1}&-s\\alpha_{i-1}d_i",
    "s\\theta_is\\alpha_{i-1}&c\\theta_is\\alpha_{i-1}&c\\alpha_{i-1}&c\\alpha_{i-1}d_i",
  ];
  ok(
    "on-screen eq 3.8 rows match the verified closed form",
    need.every((x) => t.includes(x)),
  );
  ok(
    "on-screen eq 3.2/3.4-3.7 operator order RX DX RZ DZ",
    EQ.e32.indexOf("R_X") < EQ.e32.indexOf("D_X") &&
      EQ.e32.indexOf("D_X") < EQ.e32.indexOf("R_Z") &&
      EQ.e32.indexOf("R_Z") < EQ.e32.indexOf("D_Z"),
  );
}
// 3. view projections: screen angle between projected axes == alpha_{i-1} / theta_i, CCW positive, at the zero pose
const basis = (V) => {
  const f = V.fwd,
    u = V.up,
    r = cross(f, u);
  const n = Math.hypot(...r),
    rr = r.map((x) => x / n),
    up = cross(rr, f);
  return { r: rr, up };
};
const scr = (B, v) => [dot(v, B.r), dot(v, B.up)];
const ang2 = (a, b) => Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
const VIEWB = {
  R3: [null, "Btop", "Btop", "Btop"],
  R4: [null, "Btop", "Btop", "Btop", "Btop"],
  SCARA: [null, "Btop", "Btop", "Bbot", "Btop"],
  PUMA: [null, "Btop", "Bleft", "Bleft", "Bbot", "Bleft", "Bbot"],
};
for (const key of Object.keys(VIEWB)) {
  const def = ROBOTS[key],
    W = worldFrames(def, Array(def.n).fill(0));
  let eA = 0,
    eB = 0,
    bad = "";
  for (let i = 1; i <= def.n; i++) {
    const r = rowAt(def, i, Array(def.n).fill(0));
    const A = basis(VIEWS.A),
      Bv = basis(VIEWS[VIEWB[key][i]]);
    // View A: Z_{i-1} -> Z_i screen angle
    const zA = ang2(scr(A, col(W[i - 1], 2)), scr(A, col(W[i], 2)));
    if (
      Math.hypot(...scr(A, col(W[i - 1], 2))) > 1e-9 &&
      Math.hypot(...scr(A, col(W[i], 2))) > 1e-9
    )
      eA = Math.max(eA, Math.abs(wrap(zA - r.al)) / D);
    // View B: X_{i-1} -> X_i after theta = 40 deg
    const q = Array(def.n).fill(0);
    if (def.rows[i - 1].v === "th") q[i - 1] = 40 * D;
    const W2 = worldFrames(def, q),
      th = q[i - 1];
    if (def.rows[i - 1].v === "th") {
      const xB = ang2(scr(Bv, col(W2[i - 1], 0)), scr(Bv, col(W2[i], 0)));
      eB = Math.max(eB, Math.abs(wrap(xB - (r.th + th - 0))) / D);
      if (Math.abs(wrap(xB - (r.th + th))) / D > 0.1)
        bad += ` i${i}:${(xB / D).toFixed(1)}vs${((r.th + th) / D).toFixed(1)}`;
    }
  }
  ok(
    `${key} View A: projected Z_{i-1}->Z_i angle == alpha_{i-1} (CCW +) within 0.1 deg`,
    eA < 0.1,
    eA.toExponential(1),
  );
  ok(
    `${key} View B: projected X_{i-1}->X_i angle == theta_i (CCW +) within 0.1 deg`,
    eB < 0.1,
    eB.toExponential(1) + bad,
  );
}
// 4. displayed Scene 10 numbers vs the SymPy oracle
const O = JSON.parse(fs.readFileSync(new URL("../math/oracle_results.json", import.meta.url)));
{
  const WS = worldFrames(ROBOTS.SCARA, [30 * D, 60 * D, 0.15, 45 * D]);
  const p = [0, 1, 2].map((r) => WS[4][r][3]),
    phi = Math.atan2(WS[4][1][0], WS[4][0][0]) / D;
  ok(
    "Scene 10 SCARA p=(0.433,0.650,0.250), phi=135",
    Math.abs(p[0] - 0.433) < 5e-4 &&
      Math.abs(p[1] - 0.65) < 5e-4 &&
      Math.abs(p[2] - 0.25) < 5e-4 &&
      Math.abs(phi - 135) < 1e-9,
    `${p.map((x) => x.toFixed(4))} phi=${phi.toFixed(2)}`,
  );
  const WP = worldFrames(ROBOTS.PUMA, [90 * D, 0, -90 * D, 0, 0, 0]);
  const pp = [0, 1, 2].map((r) => WP[6][r][3]);
  ok(
    "Scene 10 PUMA p=(-0.3,2.0,0.1)",
    Math.abs(pp[0] + 0.3) < 1e-9 && Math.abs(pp[1] - 2) < 1e-9 && Math.abs(pp[2] - 0.1) < 1e-9,
    pp.map((x) => x.toFixed(4)).join(","),
  );
  const near = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9);
  ok(
    "Scene 10 PUMA X6=+Z0, Y6=+X0, Z6=+Y0",
    near(col(WP[6], 0), [0, 0, 1]) &&
      near(col(WP[6], 1), [1, 0, 0]) &&
      near(col(WP[6], 2), [0, 1, 0]),
  );
  ok(
    "oracle results file reports all checks passed",
    JSON.stringify(O).includes("false") === false,
    Object.keys(O).join(","),
  );
}
// 5. the exact strings shown on screen, parsed and evaluated against the matrix chain; Path 2 against Path 1
{
  const evalTex = (tex, q, K) => {
    const sum = (d) => [...d].reduce((s, i) => s + q[+i - 1], 0);
    const js = tex
      .replace(/[[\]]/g, (b) => (b === "[" ? "(" : ")"))
      .replace(/([csadL])_\{?(\d+)\}?/g, (_, f, d) => {
        const v =
          f === "c" ? Math.cos(sum(d)) : f === "s" ? Math.sin(sum(d)) : (K[f + d] ?? q[+d - 1]);
        return `<${v}>`;
      })
      .replace(/([>)])(?=[<(])/g, "$1*")
      .replace(/</g, "(")
      .replace(/>/g, ")");
    return Function(`return ${js}`)();
  };
  let eS = 0,
    eP = 0,
    e2 = 0;
  for (let n = 0; n < 500; n++) {
    const r = () => (rnd() - 0.5) * 6,
      qs = [r(), r(), rnd() * 0.3, r()],
      qp = [r(), r(), r(), r(), r(), r()];
    const S = worldFrames(ROBOTS.SCARA, qs),
      P = worldFrames(ROBOTS.PUMA, qp);
    SCARA_T.forEach((row, i) =>
      row.forEach((x, j) => (eS = Math.max(eS, Math.abs(evalTex(x, qs, SP) - S[4][i][j])))),
    );
    for (const [k, x] of Object.entries(PUMA_T)) {
      const m = k.match(/r_\{(\d)(\d)\}/),
        v = m ? P[6][m[1] - 1][m[2] - 1] : P[6]["xyz".indexOf(k[2])][3];
      eP = Math.max(eP, Math.abs(evalTex(x, qp, PP) - v));
    }
    for (const [A, B] of [
      [S, P2.scara(qs)],
      [P, P2.puma(qp)],
    ])
      A.forEach((M, i) =>
        M.forEach((w, a) => w.forEach((x, b) => (e2 = Math.max(e2, Math.abs(x - B[i][a][b]))))),
      );
  }
  ok("displayed SCARA 0_4T (Ex. 3.9) == matrix chain, 500 poses", eS < 1e-12, eS.toExponential(1));
  ok(
    "displayed PUMA r11,r12,r22,r32,r13,p (Ex. 3.10 corrected) == matrix chain, 500 poses",
    eP < 1e-12,
    eP.toExponential(1),
  );
  ok(
    "Path 2 (trigonometry + link vectors) == Path 1 for every frame, 500 poses",
    e2 < 1e-12,
    e2.toExponential(1),
  );
  const src = fs.readFileSync(new URL("../app/src/path2.js", import.meta.url), "utf8");
  ok(
    "Path 2 source uses no matrix product or transform helper",
    !/mmul|rowT|worldFrames|Matrix4/.test(src),
  );
}
fs.mkdirSync(new URL("../qa", import.meta.url), { recursive: true });
fs.writeFileSync(new URL("../qa/qa_code.json", import.meta.url), JSON.stringify(res, null, 1));
process.exit(res.every((r) => r.pass) ? 0 : 1);
