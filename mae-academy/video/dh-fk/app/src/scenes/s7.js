import * as THREE from "three";
import { Robot, Dim, Poly, Right } from "../rig.js";
import { fit, robotPts, pairAnnos, RECT, D } from "../macros.js";
import { orbitQ, ptx } from "../world.js";
import { snaps, phrase, params, win, clock } from "../sync.js";
import { ROWS } from "../tables.js";
import { autoTable } from "../ui.js";
import { PUMA } from "../kin.js";
const V = (...a) => new THREE.Vector3(...a);
// Scene 7 - PUMA 560 (Example 3.4)
export function s7({ T, world, ui, add, H }) {
  const at = clock("S7");
  const t0 = at(230.1),
    tE = at(294.1),
    R = add(new Robot(world, T, "s7r", "PUMA", { ax: 0.34, fat: 0.034 })),
    { a2, a3, d3, d4 } = PUMA,
    CY = 0x0891b2,
    RD = 0xdc2626;
  for (let i = 0; i <= 6; i++) R.tags(i);
  R.callout(2, [-0.1, 0, 0.62]);
  T.set("s7r.df2", 150, 1);
  // opening: handout figure viewpoint (+X0, -Y0 side, above), complete robot on its pedestal
  const pts = [...robotPts(R), V(-0.1, 0.35, 0.72), V(-0.1, 0, 0.98), V(1.5, 0.3, -1)];
  H.cut(t0, fit(pts, orbitQ(-52, 18), RECT.full), { vis: ["s7r"], gnd: -1.3, view: "" });
  H.solo(R, [1, 2, 3, 4], t0 - 0.4);
  H.orbit(t0 + 0.3, at(232.0), -52, -49, 18, pts, RECT.full);
  const pd = [...robotPts(R), V(a2 + 0.45, d3, -0.5), V(0, d3, 0.32)];
  H.glide(at(232.0), at(232.9), fit(pd, orbitQ(-48, 17), [180, 95, 1330, 910]));
  H.orbit(at(232.9), at(235.5), -48, -44, 17, pd, [180, 95, 1330, 910]);
  H.labs(R, t0 + 0.35, [1, 2, 3]);
  add(
    new Poly(world, T, "s7.cv", {
      color: RD,
      w: 6,
      arrow: true,
      pts: () =>
        [...Array(17).keys()].map((k) => {
          const u = k / 16;
          return V(-0.1 * (1 - u) - 0.42 * Math.sin(Math.PI * u), 0, 0.62 * (1 - u) + 0.02);
        }),
    }),
  );
  H.draw("s7.cv", at(230.7), 0.6);
  T.to("s7r.df2", at(231.4), at(232.2), 0);
  H.hide("s7.cv", at(232.1));
  const dim = (id, tex, a, b, off, c, dx, dy, t) => {
    add(
      new Dim(world, T, id, {
        p0: () => V(...a),
        p1: () => V(...b),
        off: () => V(...off),
        color: c,
        tex,
        dx,
        dy,
      }),
    );
    H.draw(id, t, 0.5);
  };
  dim("s7.a2", "a_2", [0, d3, 0], [a2, d3, 0], [0, 0, 0.3], CY, 0, -36, at(232.4));
  dim("s7.d3", "d_3", [a2, 0, 0], [a2, d3, 0], [0, 0, 0.3], CY, 20, -38, at(233.0));
  dim("s7.a3", "a_3", [a2, d3, 0], [a2 + a3, d3, 0], [0, 0, 0.17], RD, 62, 0, at(233.6));
  dim("s7.d4", "d_4", [a2 + a3, d3, 0], [a2 + a3, d3, -d4], [0.3, 0, 0], CY, 52, 0, at(234.2));
  ui.card(
    "s7.k",
    `<b>7</b> links <span class="dim">(0 to 6)</span>&emsp;<b>6</b> revolute joints`,
    { x: 1370, y: 96, w: 490, t: "PUMA 560<em>Example 3.4</em>" },
  );
  H.show("s7.k", phrase("21:S7a", "seven links").t0 - 0.1);
  const wA1 = win(at(235.5), 0.6);
  H.clear(["s7.k", "s7.a2", "s7.d3", "s7.a3", "s7.d4"], wA1.t0 - 0.02, 0.2);
  ui.table("s7.tb", ROWS.PUMA, { x: 1316, y: 110, w: 560, t: "PUMA 560<em>Example 3.4</em>" });
  H.show("s7.tb", wA1.t1);
  const fx = {
      1: {},
      2: { Adot: { dx: -96, dy: -62 } },
      3: { Bdot: { dx: 96, dy: -70 }, Adot: { dx: -96, dy: 74 } },
      4: {
        Bdim: { dx: 66 },
        Adot: { dx: -100, dy: -74 },
        Bdot: { dx: 104, dy: 78 },
        Barc: { lr: 1.3 },
      },
      5: { Adot: { dx: -120, dy: -84 }, Bdot: { dx: -110, dy: 84 } },
      6: { Adot: { dx: -120, dy: -84 }, Bdot: { dx: -110, dy: 84 } },
    },
    an = [1, 2, 3, 4, 5, 6].map((i) => {
      const P = pairAnnos(world, T, R, i, { r: 0.25, fx: { [i]: { Aarc: { w: 10 }, ...fx[i] } } });
      P.all.forEach(add);
      return P;
    }),
    q = (b, w) => phrase(b, w).t0,
    pw = (w) => ({ t0: w.t0, t1: w.t1 });
  H.pair(R, an[0], 1, {
    A: { w: wA1 },
    B: { w: win(at(239.9), 0.5), view: "Btop", thT: q("22:S7b", "theta one"), sweep: 40 },
  });
  // the shoulder
  const persp = (w, nodes, keep, az, rect = RECT.left) => {
    H.home(R, w.t0, w.t1);
    H.labs(R, w.t0, keep);
    H.isolate(R, keep, w.t0, w.t1);
    H.solo(R, keep, w.t0);
    H.glide(w.t0, w.t1, fit(robotPts(R, undefined, { nodes }), orbitQ(az, 20), rect), {
      bump: 0.4,
      view: "3D PERSPECTIVE",
    });
  };
  const wS = win(at(241.8), 0.6),
    [a2w, b2w] = snaps("23:S7c"),
    [a3w, b3w] = snaps("24:S7d"),
    [a4w, b4w] = snaps("25:S7e"),
    [a5w, a6w] = snaps("26:S7f");
  H.clear(
    an[0].all.map((x) => x.id),
    wS.t0,
    0.2,
  );
  persp(wS, [1, 2], [1, 2], -40);
  H.pair(R, an[1], 2, {
    A: { w: pw(a2w), alphaT: q("23:S7c", "alpha one") },
    B: { w: pw(b2w), view: "Bleft", thT: q("23:S7c", "theta two"), sweep: 35 },
  });
  const wE = win(at(253.0), 0.6);
  H.clear(
    an[1].all.map((x) => x.id),
    wE.t0,
    0.2,
  );
  persp(wE, [2, 3], [2, 3], -40);
  H.pair(R, an[2], 3, {
    A: { w: pw(a3w), dT: q("24:S7d", "d three") },
    B: {
      w: pw(b3w),
      view: "Bleft",
      aT: q("24:S7d", "a two"),
      thT: q("24:S7d", "theta three"),
      sweep: 35,
    },
  });
  H.pair(R, an[3], 4, {
    A: { w: pw(a4w), alphaT: q("25:S7e", "alpha three"), dT: q("25:S7e", "d four") },
    B: {
      w: pw(b4w),
      view: "Bbot",
      aT: q("25:S7e", "a three"),
      thT: q("25:S7e", "theta four"),
      sweep: 40,
    },
    rect: [70, 110, 850, 905],
  });
  // forearm side view (handout p. 15), seen along Z3: a3 and d4 together
  ui.card(
    "s7.in",
    `<svg width="352" height="560" viewBox="0 0 352 560" font-size="25" font-weight="700" stroke-linecap="round" stroke-linejoin="round"><path d="M88 120H176V440" fill="none" stroke="#CBD5E1" stroke-width="44"/><path d="M88 84V28M176 84V28" stroke="#94A3B8" stroke-width="3" stroke-dasharray="8 7"/><path d="M98 42h68M112 32l-14 10 14 10M152 32l14 10-14 10" fill="none" stroke="#DC2626" stroke-width="5"/><text x="190" y="50" fill="#DC2626">a<tspan font-size="17" dy="6">3</tspan></text><path d="M206 120h74M206 440h74" stroke="#94A3B8" stroke-width="3" stroke-dasharray="8 7"/><path d="M262 132V428M252 146l10-14 10 14M252 414l10 14 10-14" fill="none" stroke="#0891B2" stroke-width="5"/><text x="280" y="290" fill="#0891B2">d<tspan font-size="17" dy="6">4</tspan></text><foreignObject x="22" y="78" width="50" height="34" style="overflow:visible"><div style="font-size:24px;color:#0F172A">{3}</div></foreignObject><foreignObject x="100" y="424" width="50" height="34" style="overflow:visible"><div style="font-size:24px;color:#0F172A">{4}</div></foreignObject><circle cx="88" cy="120" r="15" fill="#fff" stroke="#16A34A" stroke-width="5"/><path d="M80 112l16 16M96 112l-16 16" stroke="#16A34A" stroke-width="4"/><circle cx="176" cy="440" r="15" fill="#fff" stroke="#0F172A" stroke-width="5"/><path d="M176 455V512M164 498l12 16 12-16" fill="none" stroke="#16A34A" stroke-width="7"/><text x="194" y="520" fill="#16A34A">Z<tspan font-size="17" dy="6">4</tspan></text><text x="14" y="176" fill="#16A34A">⊗ Z<tspan font-size="17" dy="6">3</tspan></text><text x="204" y="470" fill="#0F172A">O<tspan font-size="17" dy="6">4</tspan></text></svg>`,
    { x: 880, y: 200, w: 408, t: "<span>Side view along Z<sub>3</sub></span>" },
  );
  H.show("s7.in", b4w.t1 + 0.1);
  H.clear(["s7.in"], a5w.t0 - 0.3, 0.25);
  // {4},{5} and {5},{6}: both A views, then both B views
  const f = "26:S7f",
    wB5 = win(at(280.4), 0.5);
  H.pair(R, an[4], 5, { A: { w: pw(a5w), alphaT: q(f, "alpha four") } });
  H.tag(
    add,
    "s7.y5",
    `${ptx("Y_5")} points DOWN (Right-Hand Rule)`,
    () => R.O(5).addScaledVector(R.A(5, "Y"), 0.36),
    "color:#fff;background:#B91C1C;border-color:#B91C1C",
    0,
    64,
    "big",
  );
  H.show("s7.y5", a5w.t1 + 0.1);
  H.clear(["s7.y5"], a6w.t0 - 0.3, 0.2);
  H.pair(R, an[5], 6, { A: { w: pw(a6w), alphaT: q(f, "alpha five") } });
  H.pair(R, an[4], 5, {
    B: { w: wB5, view: "Bleft", thT: q(f, "theta five"), sweep: 40, dur: 0.9 },
  });
  const w6 = { t0: at(287.16), t1: at(287.6) };
  H.pair(R, an[5], 6, { B: { w: w6, view: "Bbot", thT: at(287.65), sweep: 40, dur: 0.7 } });
  for (const b of ["22:S7b", "23:S7c", "24:S7d", "25:S7e", "26:S7f"])
    autoTable(T, "s7.tb", params(b));
  // spherical wrist: three axes through one point
  const g = "27:S7g",
    tG = at(288.95);
  H.clear(
    an[5].all.map((x) => x.id),
    tG,
    0.2,
  );
  T.to("s7r.q6", tG, tG + 0.7, 0);
  T.to("s7r.q5", tG, tG + 0.7, -38 * D);
  H.labs(R, tG, false);
  H.isolate(R, [3, 4, 5, 6], tG, tG + 0.7);
  for (const i of [4, 5, 6]) {
    const k = `s7r.a${i}`;
    T.to(k, Math.max(tG, T.lastT(k)), tG + 0.3, 0);
  }
  const O = V(a2 + a3, d3, -d4),
    ln = 0.36,
    zs = () => [4, 5, 6].map((i) => R.A(i, "Z")),
    wp = [O.clone().add(V(0, 0, 0.3)), O.clone().add(V(0, 0, -ln))];
  for (const s of [-1, 1])
    wp.push(O.clone().add(V(0, s * ln, 0)), O.clone().add(V(s * ln * 0.62, 0, -s * ln * 0.78)));
  H.glide(tG, tG + 0.8, fit(wp, orbitQ(-48, 20), [110, 120, 1250, 895]), {
    bump: 0.35,
    view: "3D PERSPECTIVE",
  });
  [4, 5, 6].forEach((i, k) => {
    add(
      new Poly(world, T, `s7.z${i}`, {
        color: 0x16a34a,
        w: 7,
        dashed: true,
        arrow: true,
        headAfter: 0.4,
        hs: 40,
        pts: () => [
          O.clone().addScaledVector(R.A(i, "Z"), -ln * 0.8),
          O.clone().addScaledVector(R.A(i, "Z"), ln),
        ],
      }),
    );
    H.draw(`s7.z${i}`, tG + 0.55 + k * 0.2, 0.5);
    H.tag(
      add,
      `s7.t${i}`,
      ptx(`Z_${i}`),
      () => O.clone().addScaledVector(R.A(i, "Z"), ln),
      "color:#15803D",
      i === 4 ? -40 : 40,
      0,
      "big",
    );
    H.show(`s7.t${i}`, tG + 0.9 + k * 0.2);
  });
  add(
    new Right(world, T, "s7.r1", {
      o: () => O.clone(),
      u: () => zs()[0],
      v: () => zs()[1],
      px: 120,
      tex: "90\\circ",
      dx: 70,
      dy: 0,
    }),
  );
  add(
    new Right(world, T, "s7.r2", {
      o: () => O.clone(),
      u: () => zs()[2],
      v: () => zs()[1].negate(),
      px: 120,
      color: 0x7c3aed,
      tex: "90\\circ",
      dx: -70,
      dy: 10,
    }),
  );
  H.show("s7.r1", tG + 1.6);
  H.show("s7.r2", tG + 1.9);
  const glow = world.pin(
    `<div style="width:120px;height:120px;border-radius:50%;background:radial-gradient(circle,#FBBF24 0 14%,rgba(251,191,36,.55) 22%,rgba(251,191,36,0) 68%)"></div>`,
  );
  T.def("s7.gl.o", 0);
  add({ update: (t) => glow(O, T.get("s7.gl.o", t, 0), 1 + 0.12 * Math.sin(t * 5)) });
  H.show("s7.gl", q(g, "one point"));
  H.tag(add, "s7.oo", `${ptx("O_4=O_5=O_6")}`, () => O, "color:#0F172A", 260, -20, "big");
  H.show("s7.oo", q(g, "one point"));
  ui.card(
    "s7.sw",
    `<div style="line-height:1.8">${ptx("Z_4\\perp Z_5")} <span class="dim">&ensp;(${ptx("\\alpha_4=+\\pi/2")})</span><br>${ptx("Z_5\\perp Z_6")} <span class="dim">&ensp;(${ptx("\\alpha_5=-\\pi/2")})</span></div>`,
    { x: 1316, y: 640, w: 560, t: "Spherical wrist" },
  );
  H.show("s7.sw", tG + 1.7);
  H.end(["s7.", "s7r.p"], tE);
}
