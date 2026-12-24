import { Tracks } from "./track.js";
import { createWorld, VIEWS } from "./world.js";
import { UI } from "./ui.js";
import { TOTAL } from "./sync.js";
export const T = new Tracks();
const host = document.getElementById("gl"),
  lblHost = document.getElementById("lbl"),
  panel = document.getElementById("panel");
export const world = createWorld(T, host, lblHost);
export const ui = new UI(T, document.getElementById("ov"), panel);
const badge = document.createElement("div");
badge.style.cssText =
  "position:absolute;left:28px;top:24px;padding:8px 16px;border:1.5px solid #2A3A57;border-radius:8px;background:rgba(15,22,36,.85);color:#E6EDF7;font:600 22px 'IBM Plex Sans';letter-spacing:.02em";
document.getElementById("ov").appendChild(badge);
const VN = {
  ...Object.fromEntries(Object.entries(VIEWS).map(([k, v]) => [k, { f: v.fwd, n: v.name }])),
  C: { f: [0, 1, 0], n: "View C \u00b7 perpendicularity" },
};
function badgeText() {
  const i = world.info;
  if (!i.ortho) return "Perspective";
  for (const k in VN)
    if (Math.hypot(i.fwd.x - VN[k].f[0], i.fwd.y - VN[k].f[1], i.fwd.z - VN[k].f[2]) < 0.02)
      return VN[k].n;
  return "Orthographic";
}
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
    badge.textContent = badgeText();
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
