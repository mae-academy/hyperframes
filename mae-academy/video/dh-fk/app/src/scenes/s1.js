import * as THREE from "three";
import { Robot, Trail } from "../rig.js";
import { worldFrames, ROBOTS } from "../kin.js";
import { fit, robotPts, RECT, D } from "../macros.js";
import { orbitQ, ptx } from "../world.js";
import { book, lockup } from "../brand.js";
import { phrase } from "../sync.js";
// Scene 1 - the question: PUMA 560 in motion, joint values in / pose out, then the title and the flow line
export function s1({ T, ui, add, H, world }) {
  const TC = 9.1,
    TE = 17.25;
  const R = add(new Robot(world, T, "s1", "PUMA", { ax: 0.3 }));
  for (const i of [1, 2, 3, 4, 5]) T.def(`s1.a${i}`, 0);
  const amp = [26, 13, 16, 45, 35, 70],
    per = [9, 6.5, 7.5, 5, 4.2, 6],
    q = (k, t) => amp[k] * D * Math.sin((2 * Math.PI * (t + 0.6)) / per[k]);
  for (let k = 0; k < 6; k++) {
    T.def(`s1.q${k + 1}`, q(k, 0));
    for (let t = 0; t < TC; t += 0.1) T.to(`s1.q${k + 1}`, t, t + 0.1, q(k, t + 0.1), "lin");
  }
  const poses = [...Array(24).keys()].map((n) => amp.map((_, k) => q(k, n * 0.4))),
    pts = robotPts(R, poses),
    wide = [200, 60, 1720, 918];
  const jv = phrase("1:S1a", "joint values"),
    po = phrase("1:S1a", "one position");
  H.cut(-1, fit(pts, orbitQ(-66, 16), wide), { vis: ["s1"], gnd: -1.3, wipe: false });
  H.orbit(0, 3.65, -66, -54, 16, pts, wide);
  const lf = [60, 100, 1310, 905],
    b = fit(pts, orbitQ(-54, 16), lf);
  H.glide(3.65, 4.6, b);
  H.orbit(4.6, TC, -54, -36, 16, pts, lf);
  add(
    new Trail(world, T, "s1.trace", {
      pts: () => {
        const e = R.t,
          out = [];
        for (let i = 0; i <= 60; i++) {
          const t = Math.max(e - 3.6 + (3.6 * i) / 60, -0.4 + i * 0.001),
            W = worldFrames(
              ROBOTS.PUMA,
              amp.map((_, k) => q(k, Math.min(t, TC))),
            ),
            z = 0.13;
          out.push(
            new THREE.Vector3(
              W[6][0][3] + z * W[6][0][2],
              W[6][1][3] + z * W[6][1][2],
              W[6][2][3] + z * W[6][2][2],
            ),
          );
        }
        return out;
      },
    }),
  );
  T.to("s1.trace.o", 0, 0.5, 1);
  const rows = [1, 2, 3, 4, 5, 6]
    .map(
      (k) =>
        `<div style="display:grid;grid-template-columns:44px 1fr 96px;align-items:center;gap:14px;padding:5px 0"><span>${ptx(`\\theta_${k}`)}</span><span style="height:8px;border-radius:4px;background:#E2E8F0;position:relative"><span id="s1_b${k}" style="position:absolute;top:0;height:8px;border-radius:4px;background:#0EA5E9"></span></span><span id="s1_q${k}" class="num" style="text-align:right"></span></div>`,
    )
    .join("");
  ui.card("s1.in", rows, { x: 1400, y: 150, w: 440, t: "Joint values in", css: "font-size:25px" });
  ui.card(
    "s1.out",
    `<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 26px"><span class="dim" style="font-size:21px">position ${ptx("(x,\\,y,\\,z)")}</span><span class="dim" style="font-size:21px">angles ${ptx("(R,\\,P,\\,Y)")}</span>${[
      0, 1, 2,
    ]
      .map(
        (r) =>
          `<span class="num" style="white-space:nowrap;line-height:1.75">${ptx(["x=", "y=", "z="][r])} <span id="s1_p${r}"></span> m${r < 2 ? "," : ""}</span><span class="num" style="white-space:nowrap;line-height:1.75">${ptx(["R=", "P=", "Y="][r])} <span id="s1_r${r}"></span>${r < 2 ? "," : ""}</span>`,
      )
      .join("")}</div>`,
    {
      x: 1400,
      y: 555,
      w: 440,
      t: "Pose out",
      css: "font-size:25px",
    },
  );
  H.show("s1.in", jv.t0 - 0.1);
  H.show("s1.out", po.t0 - 0.05);
  add({
    update: (t) => {
      for (let k = 1; k <= 6; k++) {
        const v = R.q[k - 1] / D,
          f = v / 90,
          bar = document.getElementById(`s1_b${k}`);
        document.getElementById(`s1_q${k}`).textContent =
          `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(1)}°`;
        bar.style.left = `${(50 + Math.min(f, 0) * 50).toFixed(2)}%`;
        bar.style.width = `${(Math.abs(f) * 50).toFixed(2)}%`;
      }
      const W = R.W[6],
        f = (x) => (x < 0 ? "−" : "+") + Math.abs(x).toFixed(3),
        yaw = Math.atan2(W[1][0], W[0][0]) / D,
        pit = Math.atan2(-W[2][0], Math.hypot(W[2][1], W[2][2])) / D,
        rol = Math.atan2(W[2][1], W[2][2]) / D,
        g = (x) => (x < 0 ? "−" : "+") + Math.abs(x).toFixed(1) + "°";
      const pv = [0, 1, 2].map((r) => f(W[r][3])),
        rv = [rol, pit, yaw].map(g);
      for (let r = 0; r < 3; r++) {
        document.getElementById(`s1_p${r}`).textContent = pv[r];
        document.getElementById(`s1_r${r}`).textContent = rv[r];
      }
      void t;
    },
  });
  H.end(["s1."], TC);
  // academic co-production title card
  H.cut(
    TC,
    {
      ...fit(
        [
          [-1, -1, 0],
          [1, 1, 0.6],
        ],
        orbitQ(-60, 22),
        RECT.full,
      ),
      p: 1,
    },
    { gnd: 0 },
  );
  const p2 = (w) => phrase("2:S1b", w).t0,
    ch = p2("chapter three");
  ui.el("s1.bk", book(), "left:120px;top:176px");
  H.show("s1.bk", TC + 0.05, 0.4);
  const RX = 760,
    RW = 1100;
  ui.el(
    "s1.eb",
    `<span style="display:inline-block;padding:11px 26px;border-radius:999px;background:#E0F2FE;border:1px solid #BAE6FD;color:#075985;font-size:21px;font-weight:600;letter-spacing:.08em">CHAPTER 3 · ROBOTICS MANIPULATORS (1ST ED.)</span>`,
    `left:${RX}px;top:206px`,
  );
  ui.el(
    "s1.title",
    `<div style="font-size:70px;font-weight:600;letter-spacing:-.015em;line-height:1.14">Forward Kinematics<br>of Robotic Manipulators</div>`,
    `left:${RX}px;top:280px;width:${RW}px`,
  );
  ui.card("s1.lk", lockup(62, 30), {
    x: RX,
    y: 478,
    css: "padding:18px 34px;border-radius:999px;background:rgba(255,255,255,.72)",
  });
  H.show("s1.eb", TC + 0.22, 0.35);
  H.show("s1.title", TC + 0.22, 0.35);
  H.show("s1.lk", ch - 0.1, 0.5);
  const ic = {
    joint: `<circle cx="22" cy="58" r="11"/><circle cx="58" cy="26" r="11"/><path d="M30 50 50 34M66 18a28 28 0 0 1 10 26"/>`,
    dh: `<rect x="10" y="14" width="64" height="54" rx="6"/><path d="M10 32h64M31 14v54M53 14v54M10 50h64"/>`,
    tf: `<path d="M24 12h-10v58h10M60 12h10v58H60"/><path d="M28 28h10M46 28h10M28 41h10M46 41h10M28 54h10M46 54h10"/>`,
    task: `<path d="M20 64V18M20 64h46M20 64l26-20"/><circle cx="60" cy="26" r="9"/>`,
  };
  const chips = [
    ["Joint Space", ic.joint, p2("links")],
    ["D-H Parameters", ic.dh, p2("d h")],
    ["Transforms", ic.tf, p2("transforms")],
    ["Task Space", ic.task, p2("verified")],
  ];
  const G = 44,
    W = (RW - 3 * G) / 4;
  chips.forEach(([name, svg, tt], k) => {
    const x = RX + k * (W + G);
    ui.card(
      `s1.c${k}`,
      `<svg width="66" height="66" viewBox="0 0 84 84" fill="none" stroke="#0369A1" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${svg}</svg><div style="font-size:23px;font-weight:600;margin-top:10px;white-space:nowrap">${name}</div>`,
      { x, y: 640, w: W, css: "text-align:center;padding:24px 6px 22px" },
    );
    H.show(`s1.c${k}`, ch + 0.45 + k * 0.16, 0.5);
    T.def(`s1.g${k}`, 0);
    T.to(`s1.g${k}`, tt, tt + 0.25, 1);
    if (k) {
      ui.el(
        `s1.a${k}`,
        `<svg width="${G}" height="40" viewBox="0 0 ${G} 40"><path d="M6 20H${G - 8}M${G - 18} 10l11 10-11 10" fill="none" stroke="#0EA5E9" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
        `left:${x - G}px;top:697px`,
      );
      H.show(`s1.a${k}`, ch + 0.6 + k * 0.16, 0.4);
    }
  });
  T.def("s1.gls", 0);
  T.to("s1.gls", TC + 1.6, TC + 3.4, 1, "io");
  add({
    update: (t) => {
      chips.forEach((_, k) => {
        const v = T.get(`s1.g${k}`, t, 0);
        document.getElementById(`s1_c${k}`).style.borderColor =
          `rgba(3,105,161,${(0.1 + 0.9 * v).toFixed(3)})`;
      });
      document.getElementById("bk_gloss").style.transform =
        `translateX(${(-160 + 440 * T.get("s1.gls", t, 0)).toFixed(1)}%) rotate(12deg)`;
    },
  });
  H.end(["s1."], TE);
}
