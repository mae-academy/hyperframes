import * as THREE from "three";
import { Robot, Poly, Arc } from "../rig.js";
import { fit, robotPts, D } from "../macros.js";
import { orbitQ, tex, ptx } from "../world.js";
import { phrase, clock } from "../sync.js";
import { lockup } from "../brand.js";
import { worldFrames, ROBOTS } from "../kin.js";
import * as P2 from "../path2.js";
const V = (...a) => new THREE.Vector3(...a);
const f3 = (x) => (x < -0.0005 ? "−" : "+") + Math.abs(x).toFixed(3);
const CHK = `<svg width="26" height="26" viewBox="0 0 30 30" style="vertical-align:-4px;margin-right:10px"><path d="M5 16l7 7L25 8" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const badge = (x) =>
  `<span style="display:inline-block;background:#16A34A;color:#fff;border-radius:999px;padding:9px 26px;font-size:24px;font-weight:600;white-space:nowrap">${CHK}${x}</span>`;
// Scene 10 - Path 2: the same poses without a single matrix product
export function s10({ T, world, ui, add, H }) {
  const at = clock("S10");
  const t0 = at(357.6),
    tP = at(370.8),
    tE = at(379.4),
    st = [985, 172, 1895, 770],
    a = (w) => phrase("33:S10a", w).t0,
    b = (w) => phrase("34:S10b", w).t0;
  const readout = (id, key, n, R) => {
    const cells = [0, 1, 2].map((r) =>
        [0, 1, 2, 3].map((c) => `<span id="${id}_${r}${c}" class="num"></span>`),
      ),
      grid = `<div class="mx" style="grid-template-columns:repeat(4,150px);gap:${key === "SCARA" ? "30px" : "10px"} 12px;padding:12px 24px;font-size:${key === "SCARA" ? 30 : 28}px">${cells.flat().join("")}<span>0</span><span>0</span><span>0</span><span>1</span></div>`;
    const cell = (k) => `<span id="${id}_${k}" class="num" style="font-weight:600"></span>`,
      pt = ptx("p="),
      line = (k) =>
        `<div style="font-size:26px;line-height:1.55;white-space:nowrap">${pt} ${cell("p" + k)} m<br>${cell("o" + k)}</div>`;
    // left half: Path 1. right half: Path 2 under the robot it drives. The two result cards face each other.
    ui.card(
      `s10.${id}`,
      `<div style="font-size:31px;margin-bottom:${key === "SCARA" ? 26 : 8}px">${tex(`{}^{0}_{${n}}T={}^{0}_{1}T\\cdots{}^{${n - 1}}_{${n}}T`)}</div><div style="text-align:center">${grid}</div>`,
      { x: 50, y: 182, w: 870, t: "Matrix chain" },
    );
    ui.card(`s10.${id}1`, line(1), { x: 50, y: 762, w: 870, css: "padding:12px 28px 14px" });
    ui.card(`s10.${id}2`, line(2), { x: 1000, y: 762, w: 870, css: "padding:12px 28px 14px" });
    const memo = {},
      math = (m) => (memo[m] ??= tex(m)),
      ax = (W) => {
        const nm = (c) => {
          const v = [0, 1, 2].map((r) => W[r][c]),
            k = v.findIndex((x) => Math.abs(x) > 0.9995);
          return k < 0 ? "\\ldots" : (v[k] < 0 ? "-" : "+") + "XYZ"[k] + "_0";
        };
        return math(`X_6=${nm(0)},\\quad Y_6=${nm(1)},\\quad Z_6=${nm(2)}`);
      };
    const set = (k, h) => {
      const e = document.getElementById(`${id}_${k}`);
      if (e._h !== h) e.innerHTML = e._h = h;
    };
    add({
      update: (t) => {
        if (T.get(`s10.${id}.o`, t, 0) < 0.003) return;
        const A = worldFrames(ROBOTS[key], R.q)[n], // Path 1: matrix product
          B = R.W[n]; // Path 2: trigonometry and link vectors
        for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) set(`${r}${c}`, f3(A[r][c]));
        const pv = (M) => `(${[0, 1, 2].map((r) => f3(M[r][3])).join(", ")})`,
          ph = (x) => `${math("\\varphi=")} ${(x / D).toFixed(1)}°`;
        set("p1", pv(A));
        set("p2", pv(B));
        set("o1", key === "SCARA" ? ph(Math.atan2(A[1][0], A[0][0])) : ax(A));
        set(
          "o2",
          key === "SCARA"
            ? ph(R.q[0] + R.q[1] + R.q[3]) +
                ` &ensp;<span class="dim" style="font-weight:500">${math("=\\theta_1+\\theta_2+\\theta_4")}</span>`
            : ax(B),
        );
      },
    });
  };
  // SCARA
  const S = add(new Robot(world, T, "s10s", "SCARA", { ax: 0.17, drive: P2.scara }));
  for (const i of [1, 2, 3]) T.def(`s10s.a${i}`, 0);
  const qs = [30 * D, 60 * D, 0.15, 45 * D],
    sp = robotPts(S, [[0, 0, 0, 0]]),
    sq = robotPts(S, [[qs[0], qs[1], 0.08, 0], qs]);
  H.cut(t0, fit(sp, orbitQ(-66, 24), st), { vis: ["s10s"], gnd: 0 });
  H.orbit(t0 + 0.3, at(362.7), -66, -63, 24, sp, st);
  H.glide(at(362.7), at(363.95), fit(sq, orbitQ(-58, 24), st));
  H.orbit(at(364.0), at(370.4), -58, -52, 24, sq, st);
  readout("sa", "SCARA", 4, S);
  H.show("s10.sa", t0 + 0.35);
  H.show("s10.sa1", t0 + 0.45);
  H.show("s10.sa2", a("path two"));
  const head = (id, h, t, x = 1000, c = "#0F172A") => {
    ui.el(
      id,
      `<span style="display:inline-block;padding:10px 28px;border-radius:999px;background:${c};color:#fff;font-size:22px;font-weight:600;letter-spacing:.05em">${h}</span>`,
      `left:${x}px;top:104px;width:${x < 900 ? 870 : 780}px;text-align:center`,
    );
    H.show(id, t);
  };
  ui.el("s10.sp", "", "", "split free");
  H.show("s10.sp", t0 + 0.05);
  head("s10.g1", "PATH 1 · MATRIX CHAIN", t0 + 0.35, 50, "#0369A1");
  head("s10.h1", "PATH 2 · DIRECT GEOMETRY · NO MATRICES", a("path two"));
  // numeric inputs of the example
  const chip = (id, h, t) => {
    ui.el(
      id,
      `<span style="display:inline-block;padding:9px 26px 10px;border-radius:999px;background:rgba(255,255,255,.92);border:1.5px solid rgba(3,105,161,.35);box-shadow:0 8px 22px rgba(15,23,42,.10);font-size:23px;white-space:nowrap">${h}</span>`,
      "left:360px;top:26px;width:1200px;text-align:center",
    );
    H.show(id, t);
  };
  const BAR = `&ensp;<span style="color:#94A3B8">|</span>&ensp;`;
  chip(
    "s10.in1",
    `${tex("L_1=0.40,\\; L_2=0.50,\\; L_3=0.40\\text{ m}")}${BAR}${tex("q=(30^\\circ,\\; 60^\\circ,\\; 0.15\\text{ m},\\; 45^\\circ)")}`,
    t0 + 0.5,
  );
  const ad = a("add the link"),
    lw = a("lower"),
    an = a("add the angles");
  T.to("s10s.q1", ad - 0.3, ad + 0.9, qs[0]);
  T.to("s10s.q2", ad - 0.3, ad + 0.9, qs[1]);
  T.to("s10s.q3", lw, lw + 0.8, qs[2]);
  T.to("s10s.q4", an, an + 0.9, qs[3]);
  const vec = (id, f, tx, dx, dy, c = 0x0891b2, o = {}) =>
    add(
      new Poly(world, T, id, {
        color: c,
        w: 10,
        arrow: true,
        hs: 38,
        pts: f,
        tex: tx,
        dx,
        dy,
        ...o,
      }),
    );
  const top = (R, i, z) => R.O(i).add(V(0, 0, z));
  vec("s10.v2", () => [S.O(1), S.O(2)], "L_2", 0, -54);
  vec("s10.v3", () => [S.O(2), V(S.O(3).x, S.O(3).y, 0.4)], "L_3", 40, -50);
  vec(
    "s10.v1",
    () => [V(S.O(3).x + 0.12, S.O(3).y, 0), V(S.O(3).x + 0.12, S.O(3).y, S.O(3).z)],
    "L_1-d_3",
    92,
    0,
    0xb45309,
    { headAfter: 0.3 }, // no loose arrowhead before the shaft has grown
  );
  H.draw("s10.v2", a("path two") + 0.9, 0.5);
  H.draw("s10.v3", a("path two") + 1.4, 0.5);
  H.draw("s10.v1", lw, 0.5);
  add(
    new Arc(world, T, "s10.ph", {
      center: () => top(S, 4, 0),
      axis: () => V(0, 0, 1),
      from: () => V(1, 0, 0),
      ang: () => S.q[0] + S.q[1] + S.q[3],
      r: 0.17,
      color: 0xf59e0b,
      tex: "\\varphi",
      lr: 1.4,
    }),
  );
  H.show("s10.ph", an);
  ui.el("s10.b1", badge("same position"), "left:0;top:880px;width:940px;text-align:right");
  ui.el("s10.b2", badge("same orientation"), "left:980px;top:880px");
  H.show("s10.b1", a("same position"));
  H.show("s10.b2", a("same orientation"));
  H.end(["s10."], tP);
  // PUMA
  const U = add(new Robot(world, T, "s10u", "PUMA", { ax: 0.32, drive: P2.puma })),
    qu = [90, 0, -90, 0, 0, 0].map((v) => v * D);
  for (const i of [1, 2, 3, 4, 5]) T.def(`s10u.a${i}`, 0);
  U.tags(0);
  U.tags(6);
  const up = robotPts(U, [[0, 0, 0, 0, 0, 0], [45 * D, 0, -45 * D, 0, 0, 0], qu]);
  H.cut(tP, fit(up, orbitQ(-28, 18), st), { vis: ["s10u"], gnd: -1.3 });
  T.to("s10u.q1", tP + 0.2, at(371.85), qu[0]);
  T.to("s10u.q3", tP + 0.2, at(371.85), qu[2]);
  H.glide(
    at(371.9),
    at(373.0),
    fit(robotPts(U, [qu], { axes: false }), orbitQ(-20, 14), [1010, 235, 1850, 768]),
  );
  H.labs(U, at(371.8), [0, 6]);
  readout("pu", "PUMA", 6, U);
  H.show("s10.pu", tP + 0.3);
  H.show("s10.pu1", tP + 0.3);
  ui.el("s10.sq", "", "", "split free");
  H.show("s10.sq", tP + 0.05);
  head("s10.g2", "PATH 1 · MATRIX CHAIN", tP + 0.3, 50, "#0369A1");
  H.show("s10.pu2", tP + 0.3);
  head("s10.h2", "PATH 2 · DIRECT GEOMETRY · NO MATRICES", tP + 0.3);
  chip(
    "s10.in2",
    `${tex("a_2=1.0,\\; a_3=0.1,\\; d_3=0.3,\\; d_4=1.0")}${BAR}${tex("q=(90^\\circ,\\; 0,\\; -90^\\circ,\\; 0,\\; 0,\\; 0)")}`,
    tP + 0.4,
  );
  const Q = (k) => U.O(k);
  vec("s10.w1", () => [Q(2), Q(2).addScaledVector(U.A(2, "Z"), 0.3)], "d_3", -50, -20);
  vec("s10.w2", () => [Q(2).addScaledVector(U.A(2, "Z"), 0.3), Q(3)], "a_2", 0, -56);
  vec("s10.w3", () => [Q(3), Q(3).addScaledVector(U.A(3, "X"), 0.1)], "a_3", -64, -10, 0xdc2626);
  vec("s10.w4", () => [Q(3).addScaledVector(U.A(3, "X"), 0.1), Q(4)], "d_4", 0, -56);
  [1, 2, 3, 4].forEach((k) => H.draw(`s10.w${k}`, tP + 0.5 + k * 0.25, 0.3));
  ui.el("s10.b3", badge("PUMA agrees"), "left:0;top:882px;width:1920px;text-align:center");
  H.show("s10.b3", b("agrees"));
  const tq = b("the simulation");
  H.clear(["s10.b3"], tq - 0.45, 0.2);
  ui.card(
    "s10.q",
    `<div style="white-space:normal;font-size:27px;line-height:1.45"><span id="s10_q1">The simulation checks the numbers;</span> <span id="s10_q2" style="font-weight:600;color:#B45309">the trigonometric identities prove them for every $q$.</span></div>`,
    { x: 50, y: 566, w: 870, t: "What each check proves" },
  );
  H.show("s10.q", tq - 0.1);
  H.end(["s10."], tE);
}
// Close
export function sC({ T, ui, add, H }) {
  const at = clock("Close");
  const t0 = at(379.4),
    p = (w) => phrase("35:C", w).t0;
  H.cut(
    t0,
    fit(
      [
        [-1, -1, 0],
        [1, 1, 0.6],
      ],
      orbitQ(-60, 22),
      [250, 105, 1670, 905],
    ),
    { vis: [], gnd: 0 },
  );
  const icon = (s) =>
    `<svg width="150" height="150" viewBox="0 0 84 84" fill="none" stroke="#0369A1" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`;
  const box = (id, x, i, n, v) => {
    ui.card(
      id,
      `${icon(i)}<div style="font-size:40px;font-weight:700;margin-top:14px">${n}</div><div style="font-size:27px;margin-top:8px" class="dim">${v}</div>`,
      { x, y: 300, w: 470, css: "text-align:center;padding:44px 20px 40px" },
    );
    H.show(id, t0 - 0.05, 0.4);
  };
  box(
    "sC.j",
    110,
    `<circle cx="22" cy="58" r="11"/><circle cx="58" cy="26" r="11"/><path d="M30 50 50 34M66 18a28 28 0 0 1 10 26"/>`,
    "Joint Space",
    `${ptx("q=(q_1,q_2,\\dots,q_n)")} · (${ptx("\\theta_i")} or ${ptx("d_i")})`,
  );
  box(
    "sC.t",
    1340,
    `<path d="M20 64V18M20 64h46M20 64l26-20"/><circle cx="60" cy="26" r="9"/>`,
    "Task Space",
    "position $p$, rotation $R$",
  );
  ui.card("sC.lk", lockup(54, 28), {
    x: 540,
    y: 800,
    w: 840,
    css: "padding:16px 20px;text-align:center;border-radius:999px;background:rgba(255,255,255,.72)",
  });
  H.show("sC.lk", at(388.35), 0.6);
  ui.el(
    "sC.h",
    `<span style="font-size:52px;font-weight:700">Forward Kinematics</span>`,
    "left:0;top:130px;width:1920px;text-align:center",
  );
  H.show("sC.h", t0 - 0.05, 0.4);
  ui.el(
    "sC.a",
    `<svg width="700" height="420" viewBox="0 0 700 420" style="overflow:visible"><path id="sC_f" d="M10 120H664" pathLength="1" stroke-dasharray="1" stroke="#0891B2" stroke-width="12" stroke-linecap="round" fill="none"/><path id="sC_fh" d="M690 120l-44-28v56z" fill="#0891B2"/><clipPath id="sC_cl"><rect id="sC_cr" x="0" y="250" width="700" height="120"/></clipPath><g clip-path="url(#sC_cl)"><path d="M690 310H40" stroke="#D97706" stroke-width="12" stroke-dasharray="30 22" fill="none"/></g><path id="sC_bh" d="M10 310l44-28v56z" fill="#D97706"/></svg>`,
    "left:610px;top:290px",
  );
  H.show("sC.a", t0 + 0.2, 0.1);
  ui.el(
    "sC.l1",
    `<span style="font-size:33px;font-weight:600;color:#0E7490">forward kinematics</span>`,
    "left:610px;top:336px;width:700px;text-align:center",
  );
  ui.el(
    "sC.l2",
    `<span style="font-size:33px;font-weight:600;color:#B45309">next: the reverse</span>`,
    "left:610px;top:630px;width:700px;text-align:center",
  );
  const f = p("forward"),
    r = p("next");
  T.def("sC.pf", 0);
  T.def("sC.pr", 0);
  T.to("sC.pf", f, f + 0.8, 1);
  T.to("sC.pr", r, r + 1.0, 1);
  H.show("sC.l1", f + 0.1);
  H.show("sC.l2", r + 0.1);
  add({
    update: (t) => {
      const a = T.get("sC.pf", t, 0),
        b = T.get("sC.pr", t, 0),
        g = (x) => document.getElementById(x);
      g("sC_f").style.strokeDashoffset = 1 - a;
      g("sC_f").style.opacity = a > 0.01 ? 1 : 0;
      g("sC_fh").style.opacity = Math.max(0, a * 6 - 5);
      g("sC_cr").setAttribute("x", (700 * (1 - b)).toFixed(1));
      g("sC_bh").style.opacity = Math.max(0, b * 6 - 5);
      const hi = (id, on) => {
        g(id).style.borderColor = on ? "#0369A1" : "rgba(15,23,42,.10)";
        g(id).style.boxShadow = on ? "0 12px 32px rgba(3,105,161,.22), 0 0 0 3px #0369A1" : "";
      };
      hi("sC_t", t >= f + 0.8);
      hi("sC_j", (t >= f - 0.2 && t < f + 0.8) || t >= r + 1.0);
    },
  });
}
