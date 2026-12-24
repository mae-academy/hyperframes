import * as THREE from "three";
import { Robot, Poly } from "../rig.js";
import { worldFrames, ROBOTS } from "../kin.js";
import { orbitQ } from "../world.js";
import { camSet } from "../macros.js";
import { scene, phrase } from "../sync.js";
const D = Math.PI / 180;
// Scene 1 - the question: PUMA 560 orbit, six joint readouts, tool-tip path, title card and flow line
export function s1({ T, world, ui, add }) {
  const S = scene("S1"),
    t0 = S.start_sec,
    t1 = S.end_sec;
  const R = add(new Robot(world, T, "s1", "PUMA", { ax: 0.16 }));
  camSet(T, { q: orbitQ(-55, 24), tgt: [0.6, 0.2, -0.62], h: 1.75, p: 1 });
  T.to("cam.q", t0, t1, orbitQ(-25, 24), "lin"); // slow 30 degree orbit
  T.to("s1.vis", t0, t0 + 0.4, 1);
  const amp = [50, 28, 30, 60, 35, 80],
    per = [7, 5.2, 6, 4.3, 3.5, 3];
  const qa = (k, t) => amp[k] * D * Math.sin((2 * Math.PI * t) / per[k]);
  for (let t = t0 + 0.25; t <= t1 - 0.4; t += 0.25) {
    for (let k = 0; k < 6; k++) T.to(`s1.q${k + 1}`, t - 0.25, t, qa(k, t), "lin");
  }
  const def = ROBOTS.PUMA;
  const tip = (t) => {
    const W = worldFrames(
      def,
      Array.from({ length: 6 }, (_, k) => T.get(`s1.q${k + 1}`, t, 0)),
    );
    return [W[6][0][3], W[6][1][3], W[6][2][3]];
  };
  add(
    new Poly(world, T, "s1.trace", {
      color: 0xf5b83d,
      w: 2.6,
      pts: () => {
        const out = [],
          e = R.t;
        for (let t = Math.max(0, e - 6); t < e; t += 0.1) out.push(new THREE.Vector3(...tip(t)));
        out.push(new THREE.Vector3(...tip(e)));
        if (out.length < 2) out.push(out[0].clone());
        return out;
      },
    }),
  );
  T.to("s1.trace.o", t0 + 0.4, t0 + 0.8, 1);
  const rows = [1, 2, 3, 4, 5, 6]
    .map(
      (k) =>
        `<div style="display:flex;justify-content:space-between;font:500 30px 'IBM Plex Sans';padding:3px 0"><span style="color:#8AA0C0">q<sub>${k}</sub></span><span id="s1_q${k}" style="font-variant-numeric:tabular-nums">+0.0&deg;</span></div>`,
    )
    .join("");
  ui.pel(
    "s1.ro",
    `<div class="ptitle" style="margin-bottom:8px">Joint values in</div>${rows}`,
    "left:28px;top:96px;width:512px",
    "card",
  );
  ui.pel(
    "s1.out",
    `<div class="ptitle" style="margin-bottom:8px">Pose out</div><div id="s1_pos" style="font:500 28px 'IBM Plex Sans';font-variant-numeric:tabular-nums;line-height:1.5"></div>`,
    "left:28px;top:470px;width:512px",
    "card",
  );
  add({
    update: (t) => {
      for (let k = 1; k <= 6; k++) {
        const v = T.get(`s1.q${k}`, t, 0) / D;
        document.getElementById(`s1_q${k}`).textContent =
          `${v >= 0 ? "+" : "\u2212"}${Math.abs(v).toFixed(1)}\u00b0`;
      }
      const p = tip(t);
      document.getElementById("s1_pos").innerHTML =
        `p = (${p.map((x) => x.toFixed(3)).join(", ")}) m<br>R &isin; SO(3)`;
    },
  });
  T.to("s1.ro.o", t0 + 0.6, t0 + 1.0, 1);
  const pj = phrase("1:S1a", "joint values"),
    po = phrase("1:S1a", "one position");
  T.to("s1.ro.o", pj.t0 - 0.05, pj.t0 + 0.2, 1);
  T.to("s1.out.o", po.t0 - 0.05, po.t0 + 0.3, 1);
  // title card and flow line
  const ch = phrase("2:S1b", "chapter three");
  T.to("s1.vis", ch.t0 - 0.5, ch.t0 - 0.1, 0.08);
  T.to("s1.trace.o", ch.t0 - 0.5, ch.t0 - 0.1, 0);
  T.to("s1.ro.o", ch.t0 - 0.5, ch.t0 - 0.1, 0);
  T.to("s1.out.o", ch.t0 - 0.5, ch.t0 - 0.1, 0);
  ui.el(
    "s1.title",
    `<div style="font:600 64px Inter;letter-spacing:-0.01em;color:#E6EDF7;text-align:center;line-height:1.15">Forward Kinematics of Robotic Manipulators</div><div style="font:500 34px 'IBM Plex Sans';color:#38BDF8;text-align:center;margin-top:18px">Chapter 3</div>`,
    "position:absolute;left:60px;top:250px;width:1180px",
  );
  T.to("s1.title.o", ch.t0, ch.t0 + 0.4, 1);
  const chips = [
    ["joint space", phrase("2:S1b", "links").t0],
    ["D-H parameters", phrase("2:S1b", "d h").t0],
    ["transforms", phrase("2:S1b", "transforms").t0],
    ["task space", phrase("2:S1b", "verified").t0],
  ];
  ui.el(
    "s1.flow",
    chips
      .map(
        ([c], k) =>
          `<span id="s1_chip${k}" style="padding:14px 22px;border:2px solid #2A3A57;border-radius:10px;font:500 30px 'IBM Plex Sans';color:#8AA0C0">${c}</span>`,
      )
      .join(`<span style="color:#38BDF8;font:600 34px Inter;padding:0 14px">&rarr;</span>`),
    "position:absolute;left:30px;top:560px;width:1240px;display:flex;align-items:center;justify-content:center",
  );
  T.to("s1.flow.o", ch.t0 + 0.4, ch.t0 + 0.8, 1);
  chips.forEach(([, tt], k) => {
    T.def(`s1.chip${k}`, 0);
    T.to(`s1.chip${k}`, tt, tt + 0.2, 1);
  });
  add({
    update: (t) => {
      chips.forEach((_, k) => {
        const v = T.get(`s1.chip${k}`, t, 0),
          e = document.getElementById(`s1_chip${k}`);
        e.style.borderColor = v > 0.5 ? "#F5B83D" : "#2A3A57";
        e.style.color = v > 0.5 ? "#F5B83D" : "#8AA0C0";
      });
    },
  });
  T.to("s1.title.o", t1 - 0.5, t1, 0);
  T.to("s1.flow.o", t1 - 0.5, t1, 0);
  T.to("s1.vis", t1 - 0.5, t1, 0);
}
