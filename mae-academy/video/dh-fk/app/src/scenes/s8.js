import * as THREE from "three";
import { Robot, Poly } from "../rig.js";
import { orbitQ, tex } from "../world.js";
import { camMove, isolate } from "../macros.js";
import { scene, phrase, win } from "../sync.js";
import { EQ, e38 } from "../eq.js";
const D = Math.PI / 180;
const mat = (R) => new THREE.Matrix4().set(...R[0], ...R[1], ...R[2], ...R[3]);
export function tri(world, T, add, id, pose, len = 0.3, w = 5) {
  const ax = [
    ["X", 0x3b82f6, [1, 0, 0]],
    ["Y", 0xef4444, [0, 1, 0]],
    ["Z", 0x22c55e, [0, 0, 1]],
  ];
  return ax.map(([k, col, v]) =>
    add(
      new Poly(world, T, `${id}${k}`, {
        color: col,
        w,
        pts: () => {
          const M = pose(),
            o = new THREE.Vector3().setFromMatrixPosition(M);
          return [o, new THREE.Vector3(...v).multiplyScalar(len).applyMatrix4(M)];
        },
      }),
    ),
  );
}
export const fadeAll = (T, list, t, d, v) => list.forEach((a) => T.to(a.id + ".o", t, t + d, v));
// Scene 8 - Path 1, the link transform (Figure 3.4, equations 3.2, 3.4-3.8)
export function s8({ T, world, ui, add }) {
  const S = scene("S8"),
    t0 = S.start_sec,
    t1 = S.end_sec;
  const R = add(new Robot(world, T, "s8", "PUMA", { ax: 0.2 }));
  T.to("s8.vis", t0, t0 + 0.4, 1);
  isolate(T, "s8", 6, [3, 4], t0, t0 + 0.4);
  T.to("s8.q4", t0, t0 + 0.4, 40 * D);
  const wc = win(t0, 0.5, 294.85);
  camMove(T, wc.t0, wc.t1, { q: orbitQ(-38, 24), tgt: [1.1, 0.3, -0.55], h: 0.95, p: 1 });
  ui.pel(
    "s8.title",
    `<div class="ptitle">Scene 8 &middot; Path 1: the link transform</div>`,
    "left:28px;top:22px;width:520px",
  );
  T.to("s8.title.o", t0 + 0.2, t0 + 0.6, 1);
  const st = [
    ["R", "e34", phrase("28:S8a", "frame r").t0, "al"],
    ["Q", "e35", phrase("28:S8a", "frame q").t0, "a"],
    ["P", "e36", phrase("28:S8a", "frame p").t0, "th"],
    ["i", "e37", phrase("28:S8a", "translate d").t0, "d"],
  ];
  st.forEach(([, e, tt, m], j) => {
    T.def(`s8.m_${m}`, 0);
    T.to(`s8.m_${m}`, tt + 0.5, tt + 1.4, 1);
    ui.pel(
      `s8.${e}`,
      `<div style="font-size:30px">${tex(EQ[e])}</div>`,
      `left:28px;top:${96 + j * 86}px;width:512px`,
      "card",
    );
    T.to(`s8.${e}.o`, tt, tt + 0.3, 1);
    T.def(`s8.st${j}`, 0);
    T.to(`s8.st${j}`, tt, tt + 0.02, 1, "lin");
  });
  const frameAt = (t) => {
    const r = R.row(4),
      g = (k) => T.get(`s8.m_${k}`, t, 0);
    const M = mat(R.W[3]);
    return M.multiply(new THREE.Matrix4().makeRotationX(r.al * g("al")))
      .multiply(new THREE.Matrix4().makeTranslation(r.a * g("a"), 0, 0))
      .multiply(new THREE.Matrix4().makeRotationZ(r.th * g("th")))
      .multiply(new THREE.Matrix4().makeTranslation(0, 0, r.d * g("d")));
  };
  const mv = tri(world, T, add, "s8.mv", () => frameAt(R.t), 0.3, 7);
  fadeAll(T, mv, t0 + 0.6, 0.3, 1);
  T.to("s8.lab.o", t0 + 0.7, t0 + 1.0, 1);
  T.to("s8.lab.o", t1 - 0.5, t1, 0);
  const lab = world.label("", "color:#F5B83D;font-size:24px");
  add({
    update: (t) => {
      let n = -1;
      st.forEach((_, j) => {
        if (T.get(`s8.st${j}`, t, 0) > 0.5) n = j;
      });
      const M = frameAt(t);
      lab.innerHTML = n < 0 ? tex("\\{i-1\\}") : tex(`\\{${st[n][0]}\\}`);
      world.place(
        lab,
        new THREE.Vector3().setFromMatrixPosition(M),
        T.get("s8.lab.o", t, 0),
        -34,
        -26,
      );
    },
  });
  // S8b: 3.2 multiplies out to 3.8
  const pm = phrase("29:S8b", "post multiply"),
    rot = phrase("29:S8b", "rotation"),
    pos = phrase("29:S8b", "position");
  for (const e of st) T.to(`s8.${e[1]}.o`, pm.t0 - 0.2, pm.t0 + 0.2, 0);
  ui.pel(
    "s8.e32",
    `<div style="font-size:28px">${tex(EQ.e32)}</div>`,
    "left:28px;top:96px;width:512px",
    "card",
  );
  T.to("s8.e32.o", pm.t0, pm.t0 + 0.3, 1);
  const mats = [null, "rot", "pos"].map((h, k) => {
    const id = `s8.m38_${k}`;
    ui.pel(
      id,
      `<div class="ptitle" style="margin-bottom:6px">Equation 3.8</div><div style="font-size:18px">${tex(e38(h), true)}</div>`,
      "left:28px;top:260px;width:512px",
      "card",
    );
    return id;
  });
  T.to(`${mats[0]}.o`, rot.t0 - 0.9, rot.t0 - 0.5, 1);
  T.to(`${mats[0]}.o`, rot.t0 - 0.05, rot.t0 + 0.05, 0, "lin");
  T.to(`${mats[1]}.o`, rot.t0 - 0.05, rot.t0 + 0.05, 1, "lin");
  T.to(`${mats[1]}.o`, pos.t0 - 0.05, pos.t0 + 0.05, 0, "lin");
  T.to(`${mats[2]}.o`, pos.t0 - 0.05, pos.t0 + 0.05, 1, "lin");
  for (const id of ["s8.title", "s8.e32", mats[2]]) T.to(id + ".o", t1 - 0.5, t1, 0);
  for (const e of st) T.to(`s8.${e[1]}.o`, t1 - 0.5, t1, 0);
  T.to("s8.vis", t1 - 0.5, t1, 0);
  fadeAll(T, mv, t1 - 0.5, 0.5, 0);
}
