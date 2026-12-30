import { Robot, Mover } from "../rig.js";
import { fit, robotPts } from "../macros.js";
import { orbitQ, tex, typeset } from "../world.js";
import { phrase, clock } from "../sync.js";
import { EQ, E38 } from "../eq.js";
import { matrix } from "../ui.js";
// Scene 8 - Path 1: the link transform (Figure 3.4, Equations 3.2 and 3.4 to 3.8)
export function s8({ T, world, ui, add, H }) {
  const at = clock("S8");
  const t0 = at(294.1),
    tE = at(320.5),
    G = add(new Robot(world, T, "s8g", "GEN", { ax: 0.33, fat: 0.036 })),
    nm = (s) => ({ X: `X_{${s}}`, Y: `Y_{${s}}`, Z: `Z_{${s}}` });
  G.tags(0, "XZ", nm("i-1"));
  G.tags(1, "XZ", nm("i"));
  T.def("s8g.a1", 0.22);
  const pts = [...robotPts(G), [1.32, 0, 0], [1, 0, 0.32]],
    lf = [-125, 60, 1330, 930],
    al = G.row(1).al,
    // {R}: Z after the first rotation leans out to the left; padded so the arrow head clears the frame edge
    mp = [...pts, [0, -0.47 * Math.sin(al), 0.47 * Math.cos(al)]];
  H.cut(t0, fit(mp, orbitQ(-66, 22), lf), { vis: ["s8g"], gnd: -0.42, view: "" });
  H.orbit(t0 + 0.3, at(312.0), -66, -50, 22, mp, lf);
  H.labs(G, t0 + 0.4, [0]);
  const p = (w) => phrase("28:S8a", w).t0,
    row = () => G.row(1);
  const m = add(new Mover(world, T, "s8.mv", { len: 0.33, row }));
  world.mover = m.tr; // part of the subject for the layout QA
  T.def("s8.mv.p", 0);
  H.show("s8.mv", t0 + 0.6, 0.2);
  const st = [
    ["{R}", p("frame r"), p("rotate"), EQ.e34, "rotate α<sub>i−1</sub> about X<sub>i−1</sub>"],
    [
      "{Q}",
      p("frame q"),
      p("translate a"),
      EQ.e35,
      "translate a<sub>i−1</sub> along X<sub>R</sub>",
    ],
    [
      "{P}",
      p("frame p"),
      phrase("28:S8a", "rotate theta").t0,
      EQ.e36,
      "rotate θ<sub>i</sub> about Z<sub>Q</sub>",
    ],
    [
      "{i}",
      p("translate d"),
      p("translate d"),
      EQ.e37,
      "translate d<sub>i</sub> along Z<sub>P</sub>",
    ],
  ];
  const ends = [at(299.4), at(303.4), at(307.7), at(312.0)];
  st.forEach(([, , mv], k) => T.to("s8.mv.p", mv, mv + 1.5, k + 1, "io"));
  const el = world.label("", "color:#fff;background:#B45309;border-color:#B45309", { cls: "big" });
  let cur = "";
  add({
    update: (t) => {
      const k = st.findLastIndex((s) => t >= s[1] - 0.05),
        h = k < 0 ? "" : st[k][0];
      if (h !== cur) {
        cur = h;
        el._html = typeset(h);
      }
      world.place(el, m.tip("O"), h ? T.get("s8.mv.o", t, 0) : 0, 40, 84);
    },
  });
  ui.list(
    "s8.k",
    st.map(
      (s, k) =>
        `<div style="display:grid;grid-template-columns:266px 1fr;align-items:center;height:92px"><span style="font-size:25px">${tex(s[3])}</span><span style="font-size:21px;white-space:normal;line-height:1.35">${s[4]}<br><span class="dim" style="font-size:18px">Eq. 3.${k + 4}</span></span></div>`,
    ),
    {
      x: 1308,
      y: 170,
      w: 586,
      t: `<span style="text-transform:none">${tex("\\{i-1\\}\\to\\{R\\}\\to\\{Q\\}\\to\\{P\\}\\to\\{i\\}")}</span><em>Fig. 3.4</em>`,
      css: "padding-left:34px",
    },
  );
  H.show("s8.k", st[0][1] - 0.3);
  st.forEach((s, k) => ui.line("s8.k", k, s[1], ends[k] - 0.6));
  T.to("s8g.a1", at(311.4), at(311.8), 1);
  H.labs(G, at(311.4), true);
  H.hide("s8.mv", at(311.7));
  // Equation 3.2 multiplies out to Equation 3.8
  const g0 = at(312.0),
    b = (w) => phrase("29:S8b", w);
  H.hide("s8.k", g0 - 0.05);
  H.glide(g0, g0 + 0.8, fit(pts, orbitQ(-50, 22), [50, 150, 900, 890]));
  ui.card("s8.e2", `<div style="font-size:26px;white-space:nowrap">${tex(EQ.e32)}</div>`, {
    x: 950,
    y: 130,
    w: 920,
    t: "Post-multiply, in order<em>Eq. 3.2</em>",
    css: "text-align:center",
  });
  H.show("s8.e2", b("post multiply").t0);
  ui.card(
    "s8.e8",
    `<div style="display:flex;align-items:center;justify-content:center;gap:16px;font-size:26px"><span style="white-space:nowrap">${tex("{}^{i-1}_{i}T=")}</span>${matrix(
      E38,
      {
        css: "gap:26px 38px;padding:20px 30px",
        boxes: [
          { id: "s8.rot", r0: 1, c0: 1, r1: 3, c1: 3, col: "#D97706" },
          { id: "s8.pos", r0: 1, c0: 4, r1: 3, c1: 4, col: "#0284C7" },
        ],
      },
    )}</div><div style="display:flex;justify-content:center;gap:60px;margin-top:26px;font-weight:600;font-size:24px"><span id="s8_rl" style="color:#B45309">Rotation $3\\times 3$</span><span id="s8_pl" style="color:#0369A1">Position $3\\times 1$</span></div>`,
    { x: 950, y: 360, w: 920, t: "Link transform<em>Eq. 3.8</em>" },
  );
  H.show("s8.e8", b("in that order").t0);
  const blk = [
    ["s8_rot", "s8_rl", "s8.vr", b("rotation").t0],
    ["s8_pos", "s8_pl", "s8.vp", b("position").t0],
  ];
  for (const [, , k, t] of blk) {
    T.def(k, 0);
    T.to(k, t, t + 0.35, 1);
  }
  add({
    update: (t) => {
      for (const [x, y, k] of blk) {
        document.getElementById(x).style.opacity = T.get(k, t, 0);
        document.getElementById(y).style.opacity = T.get(k, t, 0);
      }
    },
  });
  H.end(["s8."], tE);
}
