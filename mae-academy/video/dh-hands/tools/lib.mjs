import { tex } from "./tex.mjs";
export const C = {
  bg: "#F8FAFC",
  ink: "#1E293B",
  muted: "#64748B",
  grid: "#E2E8F0",
  line: "#CBD5E1",
  zL: "#2563EB",
  xL: "#DC2626",
  zR: "#0891B2",
  xR: "#EA580C",
  aG: "#059669",
  dP: "#7C3AED",
  cream: "#F6DFC0",
};
export const TX = (latex, px = 44, color = "") =>
  `<span class="tx" dir="ltr" style="${color ? `color:${color};` : ""}">${tex(latex, px).svg}</span>`;
export const TXG = (id, latex, px, color, pill = true) => {
  const t = tex(latex, px),
    pad = 10;
  const w = t.w + (pill ? pad * 2 : 0),
    h = t.h + (pill ? pad : 0),
    ox = pill ? pad : 0,
    oy = pill ? pad / 2 : 0;
  return `<g id="${id}" class="lbl" data-w="${w.toFixed(1)}" data-h="${h.toFixed(1)}" style="color:${color}" opacity="0">${pill ? `<rect x="0" y="0" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${(h / 2).toFixed(1)}" fill="#fff" fill-opacity=".94" stroke="${color}" stroke-width="3"/>` : ""}${t.svg.replace("<svg ", `<svg x="${ox}" y="${oy}" `)}</g>`;
};
export const BASE_CSS = `
#root{position:absolute;inset:0;background:${C.bg};overflow:hidden;font-family:'Inter',sans-serif;color:${C.ink}}
#root *{box-sizing:border-box}
.grid{position:absolute;inset:0;background-image:linear-gradient(${C.grid} 2px,transparent 2px),linear-gradient(90deg,${C.grid} 2px,transparent 2px);background-size:60px 60px;opacity:.7}
.wrap{position:absolute;inset:0}
.tx{display:inline-block;direction:ltr;unicode-bidi:isolate;vertical-align:middle}
.w{display:inline-block;white-space:nowrap}
.lbl{pointer-events:none}
.chip{position:absolute;left:60px;top:44px;font-weight:800;font-size:34px;letter-spacing:.02em;color:${C.ink};background:#fff;border:4px solid ${C.line};border-radius:40px;padding:10px 28px;box-shadow:0 8px 20px rgba(30,41,59,.08)}
.call{position:absolute;left:60px;bottom:48px;width:1080px;min-height:112px;background:#fff;border:4px solid var(--c,${C.line});border-left-width:18px;border-radius:26px;padding:20px 32px;font-size:40px;line-height:1.42;font-weight:600;box-shadow:0 10px 28px rgba(30,41,59,.10);opacity:0}
.call .w{opacity:0}
`;
export const words = (html) => {
  const stash = [];
  html = html.replace(
    /<span class="tx"[^>]*>[\s\S]*?<\/svg><\/span>/g,
    (m) => (stash.push(m), `${stash.length - 1}`),
  );
  return html
    .split(/\s+/)
    .filter(Boolean)
    .map((u) => `<span class="w">${u.replace(/(\d+)/g, (_, n) => stash[+n])}</span>`)
    .join(" ");
};
export const SFX_DUR = {
  "whoosh-short": 0.57,
  whoosh: 0.57,
  pop: 0.72,
  "click-soft": 0.37,
  click: 0.37,
  ping: 1.32,
  sparkle: 1.8,
  "impact-bass-1": 2.12,
  riser: 10.03,
  servo: 1.3,
};
export const cues = [];
export const cue = (name, t, vol = 0.5) => cues.push({ name, t: +t.toFixed(3), vol });
export const SEAM = { dur: 0.34, dx: 230 };
export const exitTL = (sel, endT) =>
  `tl.to("${sel}",{x:-${SEAM.dx},duration:${SEAM.dur},ease:"power4.in"},${(endT - SEAM.dur).toFixed(3)});tl.to("${sel}",{opacity:0,duration:${(SEAM.dur - 0.03).toFixed(2)},ease:"none"},${(endT - SEAM.dur).toFixed(3)});`;
export const entryTL = (sel) =>
  `tl.fromTo("${sel}",{x:${SEAM.dx},opacity:0.35},{x:0,opacity:1,duration:${SEAM.dur},ease:"power4.out"},0);`;
export const CASCADE = `function cascade(sel,t0){const els=document.querySelectorAll(sel+' .w');let t=t0,gap=0.07;els.forEach(el=>{tl.set(el,{opacity:0},0);tl.set(el,{opacity:1},t);tl.fromTo(el,{y:26},{y:0,duration:0.17,ease:'power4.out'},t);t+=gap;gap*=0.96;});}
function callout(id,t0,t1){tl.set('#'+id,{opacity:1},t0);cascade('#'+id,t0);tl.to('#'+id,{opacity:0,duration:0.25,ease:'none'},t1-0.25);}`;
