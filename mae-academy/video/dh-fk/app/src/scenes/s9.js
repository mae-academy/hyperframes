import * as THREE from "three";
import { Robot, Poly } from "../rig.js";
import { worldFrames, ROBOTS } from "../kin.js";
import { orbitQ, tex } from "../world.js";
import { camMove, isolate } from "../macros.js";
import { scene, phrase, win } from "../sync.js";
import { EQ } from "./../eq.js";
import { tri, fadeAll } from "./s8.js";
const D = Math.PI / 180;
const pose = (p, yawDeg) => new THREE.Matrix4().makeRotationZ(yawDeg * D).setPosition(...p);
// Scene 9 - forward kinematics and world frames (Eq 3.9, results, Figure 3.5, Eq 3.10a/b)
export function s9({ T, world, ui, add }) {
  const S = scene("S9"),
    t0 = S.start_sec,
    t1 = S.end_sec;
  const R = add(new Robot(world, T, "s9", "PUMA", { ax: 0.18 }));
  for (let i = 0; i <= 6; i++) T.def(`s9.lb${i}`, 0);
  R.addLabel(0, [0, 0, 0.0], "\\{0\\}=\\{B\\}", "color:#F5B83D", -40, 28);
  R.addLabel(6, [0, 0, 0.0], "\\{N\\}=\\{W\\}", "color:#F5B83D", 40, 28);
  T.to("s9.lb0", t0 + 0.7, t0 + 1.0, 1);
  T.to("s9.lb6", t0 + 0.7, t0 + 1.0, 1);
  T.to("s9.vis", t0, t0 + 0.4, 1);
  [30, -20, 20].forEach((v, k) => T.to(`s9.q${k + 1}`, t0, t0 + 0.4, v * D));
  const w0 = win(t0 + 0.0, 0.5, 321.0);
  camMove(T, w0.t0, w0.t1, { q: orbitQ(-38, 26), tgt: [0.7, 0.3, -0.5], h: 1.45, p: 1 });
  ui.pel(
    "s9.title",
    `<div class="ptitle">Scene 9 &middot; forward kinematics</div>`,
    "left:28px;top:22px;width:520px",
  );
  T.to("s9.title.o", t0 + 0.2, t0 + 0.6, 1);
  const e9 = phrase("30:S9a", "equation three");
  ui.pel(
    "s9.e39",
    `<div class="ptitle" style="margin-bottom:6px">Equation 3.9</div><div style="font-size:30px">${tex(EQ.e39)}</div><div style="font-size:26px;color:#8AA0C0;margin-top:8px">${tex("\\{0\\}=\\{B\\},\\ \\{N\\}=\\{W\\}")}</div>`,
    "left:28px;top:96px;width:512px",
    "card",
  );
  T.to("s9.e39.o", e9.t0, e9.t0 + 0.4, 1);
  // result cards
  const rp = phrase("31:S9b", "planar"),
    rs = phrase("31:S9b", "scara"),
    rm = phrase("31:S9b", "puma");
  const card = (id, ttl, body, y, tt) => {
    ui.pel(
      id,
      `<div class="ptitle" style="margin-bottom:6px">${ttl}</div><div style="font-size:26px">${body}</div>`,
      `left:28px;top:${y}px;width:512px`,
      "card",
    );
    T.to(id + ".o", tt, tt + 0.3, 1);
  };
  card(
    "s9.cp",
    "Planar arms &middot; E6",
    `${tex("p=\\sum_k L_k\\,(\\cos\\Sigma_k,\\ \\sin\\Sigma_k)")}<br>${tex("\\phi=\\sum_i\\theta_i")}`,
    270,
    rp.t0,
  );
  card("s9.cs", "SCARA &middot; E7", `${tex("z=L_1-d_3")}`, 420, rs.t0);
  ui.pel(
    "s9.cm",
    `<div class="ptitle" style="margin-bottom:6px">PUMA &middot; E8</div><div style="font-size:26px">${tex("p=p(\\theta_1,\\theta_2,\\theta_3)")}</div><div id="s9_pp" style="font:500 24px 'IBM Plex Sans';margin-top:8px;font-variant-numeric:tabular-nums"></div>`,
    "left:28px;top:530px;width:512px",
    "card",
  );
  T.to("s9.cm.o", rm.t0, rm.t0 + 0.3, 1);
  const th = phrase("31:S9b", "theta one");
  const sw = [
    [4, 60],
    [5, 50],
    [6, 90],
  ];
  sw.forEach(([k, v]) => T.to(`s9.q${k}`, th.t0 + 0.3, th.t0 + 1.8, v * D));
  sw.forEach(([k]) => T.to(`s9.q${k}`, th.t0 + 1.8, th.t0 + 3.3, 0));
  const def = ROBOTS.PUMA;
  add({
    update: (t) => {
      const W = worldFrames(
        def,
        Array.from({ length: 6 }, (_, k) => T.get(`s9.q${k + 1}`, t, 0)),
      );
      const el = document.getElementById("s9_pp");
      if (el)
        el.innerHTML = `p = (${[0, 1, 2].map((r) => W[6][r][3].toFixed(3)).join(", ")}) m &nbsp;(fixed while &theta;<sub>4,5,6</sub> sweep)`;
    },
  });
  // Figure 3.5: {B},{W},{S},{T},{G}
  const f5 = phrase("32:S9c", "base");
  const wf = win(339.4, 0.6, f5.t0 - 0.05);
  for (const k of ["s9.e39", "s9.cp", "s9.cs", "s9.cm", "s9.title"])
    T.to(k + ".o", wf.t0, wf.t0 + 0.3, 0);
  T.to("s9.vis", wf.t0, wf.t1, 0);
  camMove(T, wf.t0, wf.t1, { q: orbitQ(-50, 36), tgt: [0.9, 0.1, 0.2], h: 1.5, p: 1 });
  const Pw = [1.0, 0.3, 0.5],
    Ps = [1.7, -0.6, 0.0],
    Pg = [1.6, 0.6, 0.3];
  const poseT = () => {
    const u = T.get("s9.tm", poseT.t, 0),
      p0 = [1.25, 0.55, 0.62],
      k = 1 - u;
    return pose(
      [p0[0] * k + Pg[0] * u, p0[1] * k + Pg[1] * u, p0[2] * k + Pg[2] * u],
      60 * k + 100 * u,
    );
  };
  T.def("s9.tm", 0);
  const fr = [
    ["B", "base", () => pose([0, 0, 0], 0), 0.36],
    ["W", "wrist", () => pose(Pw, 30), 0.3],
    ["S", "station", () => pose(Ps, -20), 0.3],
    ["T", "tool", poseT, 0.3],
    ["G", "goal", () => pose(Pg, 100), 0.3],
  ];
  const all = [];
  fr.forEach(([k, w, fn, len]) => {
    const id = `s9f${k}`,
      ph = phrase("32:S9c", w);
    const a = tri(world, T, add, id, fn, len, 6);
    all.push(...a);
    fadeAll(T, a, ph.t0 - 0.05, 0.3, 1);
    const el = world.label("", "color:#F5B83D;font-size:24px");
    el.innerHTML = tex(`\\{${k}\\}`);
    T.def(`${id}.l`, 0);
    T.to(`${id}.l`, ph.t0 - 0.05, ph.t0 + 0.25, 1);
    add({
      update: (t) => {
        poseT.t = t;
        world.place(
          el,
          new THREE.Vector3().setFromMatrixPosition(fn()),
          T.get(`${id}.l`, t, 0) * (k === "G" ? 1 : 1),
          -30,
          -24,
        );
      },
    });
  });
  add({
    update: (t) => {
      poseT.t = t;
    },
  });
  const ta = phrase("32:S9c", "two paths"),
    tb = phrase("32:S9c", "so we"),
    tg = phrase("32:S9c", "at the");
  ui.pel("s9.f", `<div class="ptitle">Figure 3.5</div>`, "left:28px;top:96px;width:512px");
  T.to("s9.f.o", f5.t0 - 0.2, f5.t0 + 0.2, 1);
  ui.pel(
    "s9.e310a",
    `<div class="ptitle" style="margin-bottom:6px">Equation 3.10a</div><div style="font-size:30px">${tex(EQ.e310a)}</div>`,
    "left:28px;top:160px;width:512px",
    "card",
  );
  ui.pel(
    "s9.e310b",
    `<div class="ptitle" style="margin-bottom:6px">Equation 3.10b</div><div style="font-size:30px">${tex(EQ.e310b)}</div>`,
    "left:28px;top:320px;width:512px",
    "card",
  );
  const org = (fn) => new THREE.Vector3().setFromMatrixPosition(fn());
  const pt = (id, a, b, col) => {
    add(
      new Poly(world, T, id, {
        color: col,
        w: 4,
        dashed: true,
        pts: () => [org(fr[a][2]), org(fr[b][2])],
      }),
    );
  };
  pt("s9.pw1", 0, 1, 0x38bdf8);
  pt("s9.pw2", 1, 3, 0x38bdf8);
  pt("s9.ps1", 0, 2, 0xf5b83d);
  pt("s9.ps2", 2, 3, 0xf5b83d);
  for (const k of ["s9.pw1", "s9.pw2"]) T.to(k + ".o", ta.t0, ta.t0 + 0.4, 1);
  for (const k of ["s9.ps1", "s9.ps2"]) T.to(k + ".o", ta.t0 + 0.8, ta.t0 + 1.2, 1);
  for (const k of ["s9.pw1", "s9.pw2", "s9.ps1", "s9.ps2"]) T.to(k + ".o", t1 - 0.4, t1, 0);
  T.to("s9.e310a.o", ta.t0, ta.t0 + 0.3, 1);
  T.to("s9.e310b.o", tb.t0, tb.t0 + 0.3, 1);
  T.to("s9.tm", tg.t0 + 0.4, tg.t0 + 2.0, 1);
  for (const k of ["s9.f", "s9.e310a", "s9.e310b"]) T.to(k + ".o", t1 - 0.4, t1, 0);
  fadeAll(T, all, t1 - 0.4, 0.4, 0);
  for (const fk of ["B", "W", "S", "T", "G"]) T.to(`s9f${fk}.l`, t1 - 0.4, t1, 0);
  void isolate;
  void fadeAll;
}
