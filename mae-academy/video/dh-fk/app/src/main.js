import { Tracks } from "./track.js";
import { createWorld } from "./world.js";
import { UI } from "./ui.js";
import { TOTAL } from "./sync.js";
export const T = new Tracks();
const host = document.getElementById("gl"),
  lblHost = document.getElementById("lbl"),
  panel = document.getElementById("panel");
export const world = createWorld(T, host, lblHost);
export const ui = new UI(T, document.getElementById("ov"), panel);
export const upd = []; // updaters, called every render in order (robots first, annotations after)
export const add = (o) => {
  upd.push(o);
  return o;
};
const SCENES = [];
export const registerScene = (fn) => SCENES.push(fn);
export async function start(scenes) {
  for (const s of scenes) s({ T, world, ui, add });
  const render = (t) => {
    world.updateCamera(t);
    for (const u of upd) u.update(t);
    ui.update(t);
    world.render();
    window.__t = t;
  };
  window.__render = render;
  window.__T = T;
  window.__upd = upd;
  window.__world = world;
  const S = { t: 0 },
    tl = gsap.timeline({ paused: true });
  tl.to(S, { t: TOTAL, duration: TOTAL, ease: "none", onUpdate: () => render(S.t) }, 0);
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
  render(0);
}
