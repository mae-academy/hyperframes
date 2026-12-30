import { Robot, Poly } from "../rig.js";
import { fit, robotPts, D } from "../macros.js";
import { orbitQ, tex } from "../world.js";
import { phrase, cutAt } from "../sync.js";
// Scene 3B - the zero-pose convention, a special case shown on a planar arm just before the planar example
export function s3b({ T, world, ui, add, H }) {
  const t0 = cutAt("03b"),
    tE = cutAt("04");
  // zero pose, {0} on {1}, X_n after X_{n-1}, ghost frame {n+1}
  const F = add(new Robot(world, T, "s3z", "R3", { ax: 0.42, ghost: true, ghostA: 0.62 })),
    qa = [30, -40, 50];
  F.callout(0, [0, 0, 0.62]);
  T.def("s3z.df0", 1);
  for (let i = 0; i <= 3; i++) F.tags(i, "XZ");
  qa.forEach((v, k) => T.def(`s3z.q${k + 1}`, v * D));
  const fp = [...robotPts(F, [[0, 0, 0], qa.map((v) => v * D)]), [0, 0, 1.0], [2.85, 0, 0]],
    fr = [150, 235, 1690, 895];
  H.cut(t0, fit(fp, orbitQ(-80, 32), fr), { vis: ["s3z"], gnd: -0.375, view: "" });
  H.orbit(t0 + 0.3, tE - 0.2, -80, -70, 32, fp, fr);
  const z = (w) => phrase("6:S2d", w);
  qa.forEach((_, k) => T.to(`s3z.q${k + 1}`, z("assign").t0 + 0.3, z("zero").t1, 0));
  H.labs(F, z("zero").t0, true);
  const fz = z("frame zero"),
    xn = z("x n"),
    gh = z("frame n");
  T.to("s3z.df0", fz.t0 + 0.2, fz.t0 + 1.3, 0);
  ui.list(
    "s3b.z",
    [
      `${tex("q_1=q_2=\\dots=q_n=0")}&ensp;<span class="dim" style="font-size:23px">(all $\\theta_i,\\ d_i=0$)</span>`,
      tex("\\{0\\}=\\{1\\}"),
      tex("X_n\\parallel X_{n-1}"),
      tex("\\{n+1\\}\\ \\text{closes link}\\ n"),
    ],
    {
      x: 1290,
      y: 104,
      w: 582,
      t: `<span><span style="display:inline-block;margin:0 0 12px -4px;padding:6px 16px 7px;border-radius:999px;background:#B45309;color:#fff;font-size:16px;letter-spacing:.05em">Special case · for demonstration (planar)</span><br>Zero-pose assignment</span>`,
      css: "font-size:28px;line-height:1.5",
    },
  );
  H.show("s3b.z", z("assign").t0);
  [z("all joint").t0, fz.t0, xn.t0, gh.t0].forEach((tt, k) => ui.line("s3b.z", k, tt, tt + 1.4));
  T.def("s3z.fg", 0);
  T.to("s3z.fg", gh.t0, gh.t0 + 0.5, 1);
  add(
    new Poly(world, T, "s3b.gx", {
      color: 0x64748b,
      w: 5,
      dashed: true,
      pts: () => [F.O(3), F.O(3).addScaledVector(F.A(3, "X"), 0.62)],
    }),
  );
  H.draw("s3b.gx", gh.t0, 0.6);
  H.tag(
    add,
    "s3b.gt",
    "{n+1}",
    () => F.O(3).addScaledVector(F.A(3, "X"), 0.62).addScaledVector(F.A(3, "Z"), 0.42), // above its Z arrow
    "color:#475569",
    0,
    -34,
    "big",
  );
  H.show("s3b.gt", gh.t0 + 0.2);
  H.end(["s3b."], tE);
  H.labs(F, tE - 0.4, false);
}
