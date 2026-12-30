import { Tracks } from "./track.js";
import { createWorld, VW, typeset } from "./world.js";
import { UI } from "./ui.js";
import { mountCaptions, SEN } from "./captions.js";
import { helpers } from "./macros.js";
import { meta, clock } from "./sync.js";
import { watermark } from "./brand.js";
const $ = (id) => document.getElementById(id);
export async function start(scenes) {
  const T = new Tracks(),
    world = createWorld(T, $("gl"), $("lbl")),
    ui = new UI(T, $("ov")),
    upd = [],
    cuts = [], // wipe transitions {t, d}
    views = [], // camera-mode pill schedule [t, html]
    robots = [];
  const add = (o) => {
    upd.push(o);
    if (o.check) robots.push(o);
    return o;
  };
  const H = helpers({ T, world, ui, cuts, views });
  await Promise.all([...document.fonts].map((f) => f.load())); // label and caption widths depend on the real glyphs
  T.def("cam.q", [0, 0, 0, 1], true);
  T.def("cam.tgt", [0, 0, 0]);
  T.def("cam.h", 1);
  T.def("cam.p", 1);
  for (const s of scenes) s({ T, world, ui, add, H });
  views.sort((a, b) => a[0] - b[0]);
  const pill = $("mode"),
    wipe = $("wipe"),
    cap = mountCaptions($("root"));
  // glass pulse just after every scene boundary, and once in the middle of the long scenes
  const B = meta.cuts.filter((c) => c[0] !== "01" && c[0] !== "02b").map((c) => c[1]),
    pulses = B.slice(0, -1).flatMap((b, i) => {
      const e = B[i + 1];
      return e - b > 38 ? [b + 0.6, (b + e) / 2] : [b + 0.6];
    }),
    wm = watermark(T, $("root"), 17.3, clock("Close")(388.2), pulses);
  let pv = null;
  const state = (t) => {
    world.updateCamera(t);
    for (const u of upd) u.update(t);
  };
  const io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  let drawn = null; // render(t) is pure, so a repeated seek to the same instant needs no second draw
  const render = (t) => {
    if (t === drawn && !window.__noDraw && !window.__force) return;
    drawn = window.__noDraw ? null : t;
    const c = cuts.find((c) => Math.abs(t - c.t) < c.d / 2),
      near = Math.min(1, ...cuts.map((c) => Math.max(0, (Math.abs(t - c.t) - c.d / 2) / 0.15)));
    wipe.style.opacity = c ? 1 : 0;
    if (c) {
      const x = Math.round(VW * io((t - c.t + c.d / 2) / c.d));
      world.labels(0);
      if (x < VW) {
        state(Math.min(t, c.t - 1e-4));
        world.render(x, VW);
      }
      if (x > 0) {
        state(Math.max(t, c.t));
        world.render(0, x);
      }
      wipe.style.transform = `translateX(${x - 40}px)`;
      ui.update(t);
      world.flush();
    } else {
      world.labels(near);
      state(t);
      ui.update(t);
      world.keepOut([
        [0, 0, pv ? 640 : 0, pv ? 92 : 0],
        [VW - 128, 0, 128, 96],
        [0, 918, VW, 162],
        ...ui.zones(),
      ]);
      world.flush();
      world.render();
    }
    cap(t);
    wm(t);
    let v = "";
    for (const [a, h] of views) if (t >= a) v = h;
    if (v !== pv) {
      pv = v;
      pill.innerHTML = typeset(v);
      pill.style.opacity = v ? 1 : 0;
    }
    window.__t = t;
  };
  // state only, nothing drawn: used by the every-frame connectivity assertion
  const probe = (t) => {
    world.labels(0);
    state(t);
    world.flush();
    return robots.filter((r) => r.group.visible).map((r) => ({ id: r.id, ...r.check() }));
  };
  Object.assign(window, {
    __probe: probe,
    __render: render,
    __T: T,
    __world: world,
    __robots: robots,
    __cuts: cuts,
    __caps: SEN,
  });
  render(0);
}
