import { D2R, I4, mm, inv, dhT, extractDH, frame, cross, dotv } from "./kin.mjs";
let fails = 0;
const ok = (n, c, info = "") => {
  if (!c) fails++;
  console.log((c ? "PASS " : "FAIL ") + n + (info ? "  " + info : ""));
};
const near = (x, y, e = 1e-9) => Math.abs(x - y) < e;
const angEq = (x, y) => near(Math.atan2(Math.sin(x - y), Math.cos(x - y)), 0);

// ---- 1. Generic pair (Scene 1): frames built PHYSICALLY, then parameters extracted and compared
{
  const a = 1.4,
    al = 50 * D2R,
    d = 0.9,
    th = 40 * D2R;
  const z0 = [0, 0, 1],
    x0 = [1, 0, 0]; // frame {i-1}
  const zi = [0, -Math.sin(al), Math.cos(al)]; // Z_{i-1} rotated by alpha about X_{i-1} (right-hand rule)
  const p_axis = [a, 0, 0]; // Z_i axis crosses X_{i-1} at distance a
  const pi = p_axis.map((v, k) => v + d * zi[k]); // origin_i = foot + d along Z_i
  const xi = x0.map((v, k) => Math.cos(th) * v + Math.sin(th) * cross(zi, x0)[k]); // X_{i-1} rotated by theta about Z_i
  const Fi = frame(pi, xi, zi),
    F0 = frame([0, 0, 0], x0, z0);
  const T = mm(inv(F0), Fi),
    e = extractDH(T);
  ok("S1 extract a", near(e.a, a));
  ok("S1 extract alpha", angEq(e.al, al));
  ok("S1 extract d", near(e.d, d));
  ok("S1 extract theta", angEq(e.th, th));
  ok("S1 X_{i-1} perpendicular to Z_{i-1}", near(dotv(x0, z0), 0));
  ok("S1 X_{i-1} perpendicular to Z_i", near(dotv(x0, zi), 0));
  ok("S1 a>=0 (X points Z_{i-1}->Z_i)", e.a >= 0);
  const T2 = dhT(a, al, d, th);
  ok(
    "S1 dhT == physical pose",
    T.flat().every((v, k) => near(v, T2.flat()[k])),
  );
  // right-hand-rule: rotation of Z_{i-1} to Z_i about +X is positive for alpha>0: z0 x zi . x0 > 0
  ok("S1 alpha sign (RHR about X_{i-1})", dotv(cross(z0, zi), x0) > 0);
  ok("S1 theta sign (RHR about Z_i)", dotv(cross(x0, xi), zi) > 0);
  ok("S1 d sign (along +Z_i from X_{i-1} line)", dotv([pi[0] - a, pi[1], pi[2]], zi) > 0);
}

// ---- 2. SCARA RRPR (Scene 2)
const L1 = 1.0,
  L2 = 0.8,
  d4 = 0.25;
const th1 = 30 * D2R,
  th2 = -50 * D2R,
  d3 = 0.4,
  th4 = 70 * D2R;
const rows = [
  [0, 0, 0, th1],
  [L1, 0, 0, th2],
  [L2, Math.PI, d3, 0],
  [0, 0, d4, th4],
];
{
  let T = I4();
  const Fs = [T];
  rows.forEach(([a, al, d, th]) => {
    T = mm(T, dhT(a, al, d, th));
    Fs.push(T);
  });
  const col = (F, k) => [F[0][k], F[1][k], F[2][k]],
    org = (F) => col(F, 3);
  // Z axes: Z0,Z1,Z2 up, Z3 DOWN, Z4 DOWN
  ok(
    "SCARA Z0,Z1,Z2 up",
    [0, 1, 2].every((i) => near(col(Fs[i], 2)[2], 1)),
  );
  ok("SCARA Z3 points DOWN", near(col(Fs[3], 2)[2], -1));
  ok("SCARA Z4 points DOWN", near(col(Fs[4], 2)[2], -1));
  // geometry: joint 2 at L1 along (cos th1, sin th1); joint 3 axis at L1 + L2 at angle th1+th2
  const p2 = [L1 * Math.cos(th1), L1 * Math.sin(th1)],
    p3 = [p2[0] + L2 * Math.cos(th1 + th2), p2[1] + L2 * Math.sin(th1 + th2)];
  ok("SCARA origin of {2}", near(org(Fs[2])[0], p2[0]) && near(org(Fs[2])[1], p2[1]));
  ok("SCARA origin of {3} xy", near(org(Fs[3])[0], p3[0]) && near(org(Fs[3])[1], p3[1]));
  ok(
    "SCARA prismatic: moving down d3 (Z3 down) lowers origin",
    near(org(Fs[3])[2], -d3),
    "z=" + org(Fs[3])[2].toFixed(3),
  );
  ok("SCARA tool origin z = -(d3+d4)", near(org(Fs[4])[2], -(d3 + d4)));
  // the flip alpha2 = 180deg about X2: Y flips, Z flips
  ok(
    "SCARA flip (alpha2=180 about X2): Z3=-Z2, Y3=-Y2 (X unchanged at theta3=0)",
    [0, 1, 2].every(
      (k) =>
        near(col(Fs[3], 2)[k], -col(Fs[2], 2)[k]) &&
        near(col(Fs[3], 1)[k], -col(Fs[2], 1)[k]) &&
        near(col(Fs[3], 0)[k], col(Fs[2], 0)[k]),
    ),
  );
  // extract DH back from physical frames
  rows.forEach((r, i) => {
    const e = extractDH(mm(inv(Fs[i]), Fs[i + 1]));
    ok(
      `SCARA row ${i + 1} extract`,
      near(e.a, r[0]) && angEq(e.al, r[1]) && near(e.d, r[2]) && angEq(e.th, r[3]),
    );
  });
  ok(
    "SCARA each X_{i-1} perp to Z_{i-1} and Z_i",
    Fs.slice(0, 4).every(
      (F, i) => near(dotv(col(F, 0), col(F, 2)), 0) && near(dotv(col(F, 0), col(Fs[i + 1], 2)), 0),
    ),
  );
  ok(
    "SCARA a_{i-1}>=0",
    rows.every((r) => r[0] >= 0),
  );
}

// ---- 3. Four-bar (Scene 3), relative-angle thetas, loop closure with the fixed ground link
{
  const L0 = 3.0,
    L1b = 1.0,
    L2b = 3.2,
    L3b = 2.4,
    phi = 70 * D2R;
  const O1 = [0, 0],
    O2 = [L0, 0],
    A = [L1b * Math.cos(phi), L1b * Math.sin(phi)];
  // B: intersection |B-A|=L2b, |B-O2|=L3b
  const dx = O2[0] - A[0],
    dy = O2[1] - A[1],
    D = Math.hypot(dx, dy);
  const aa = (L2b * L2b - L3b * L3b + D * D) / (2 * D),
    h = Math.sqrt(L2b * L2b - aa * aa);
  const mx = A[0] + (aa * dx) / D,
    my = A[1] + (aa * dy) / D;
  const B = [mx + (h * dy) / D, my - (h * dx) / D]; // elbow-up branch
  const B2 = [mx - (h * dy) / D, my + (h * dx) / D];
  const Bp = B[1] > B2[1] ? B : B2;
  const dir = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
  const d1 = dir(O1, A),
    d2 = dir(A, Bp),
    d3 = dir(Bp, O2),
    d4 = Math.PI; // X4 points O2->O1
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const th = [d1, wrap(d2 - d1), wrap(d3 - d2), wrap(d4 - d3), Math.PI];
  const aS = [0, L1b, L2b, L3b, L0];
  ok(
    "4bar loop is solvable (|B-A|=L2, |B-O2|=L3)",
    near(Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), L2b) &&
      near(Math.hypot(Bp[0] - O2[0], Bp[1] - O2[1]), L3b),
  );
  let T = I4();
  const Fs = [T];
  for (let i = 0; i < 5; i++) {
    T = mm(T, dhT(aS[i], 0, 0, th[i]));
    Fs.push(T);
  }
  ok("4bar origins: {2}=A", near(Fs[2][0][3], A[0]) && near(Fs[2][1][3], A[1]));
  ok("4bar origins: {3}=B", near(Fs[3][0][3], Bp[0]) && near(Fs[3][1][3], Bp[1]));
  ok("4bar origins: {4}=O2", near(Fs[4][0][3], O2[0]) && near(Fs[4][1][3], O2[1]), "");
  ok(
    "4bar closure with ground transform: product = I",
    Fs[5].flat().every((v, k) => near(v, I4().flat()[k], 1e-9)),
  );
  // the WRONG identity (without ground link) is NOT identity
  const noGround = Fs[4];
  ok(
    "4bar WITHOUT ground link is not identity (prompt formula flawed)",
    !noGround.flat().every((v, k) => near(v, I4().flat()[k], 1e-6)),
  );
  ok(
    "4bar all alpha=0 and d=0 (extract)",
    Fs.slice(0, 5).every((F, i) => {
      const e = extractDH(mm(inv(F), Fs[i + 1]));
      return near(e.al, 0) && near(e.d, 0);
    }),
  );
  ok("4bar theta sum = 2*pi k (turn closes)", near(Math.cos(th.reduce((x, y) => x + y)), 1));
  console.log("thetas(deg)", th.map((t) => (t / D2R).toFixed(2)).join(", "));
}
console.log(fails ? `\n${fails} FAILURES` : "\nALL CHECKS PASSED");
process.exit(fails ? 1 : 0);
