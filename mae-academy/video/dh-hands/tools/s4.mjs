import { C, BASE_CSS, TX, cue, exitTL, entryTL } from "./lib.mjs";
import { ENGINE } from "./engine.mjs";
import { HANDS, handDom, HAND_CSS } from "./hands.mjs";
import { KIN_SRC } from "./kin.mjs";

export const S4_DUR = 15;
export function buildS4(startAbs) {
  const sfx = (n, t, v) => cue(n, startAbs + t, v),
    dur = S4_DUR;
  const N = (l, c = "", px = 40) => TX(l, px, c);
  const items = [
    [
      C.ink,
      `Fill the table in this order: ${N("i", C.ink)} · ${N("a_{i-1}", C.aG)} · ${N("\\alpha_{i-1}", C.aG)} · ${N("d_i", C.dP)} · ${N("\\theta_i", C.dP)}`,
    ],
    [
      C.xL,
      `${N("X_{i-1}", C.xL)} ⟂ ${N("Z_{i-1}", C.zL)} and ${N("Z_i", C.zR)}, pointing ${N("Z_{i-1}", C.zL)} → ${N("Z_i", C.zR)}, so ${N("a_{i-1}\\ge 0", C.aG)}`,
    ],
    [
      C.dP,
      `Revolute joint ⇒ ${N("\\theta_i", C.dP)} is the variable. Prismatic joint ⇒ ${N("d_i", C.dP)} is the variable.`,
    ],
    [
      C.xR,
      `Never measure angles from the global horizontal. Always from the extended ${N("X_{i-1}", C.xL)}.`,
    ],
  ];
  const css = `${BASE_CSS}${HAND_CSS}
.card{position:absolute;left:70px;top:150px;width:1130px;background:#fff;border:4px solid ${C.line};border-radius:32px;padding:22px 30px;box-shadow:0 12px 32px rgba(30,41,59,.10)}
.card h1{font-size:46px;font-weight:800;margin:6px 0 16px}
.it{display:flex;gap:24px;align-items:center;min-height:150px;border-top:3px solid ${C.grid};font-size:38px;font-weight:600;line-height:1.4;opacity:0}
.ck{flex:0 0 76px;height:76px;border-radius:38px;background:${C.aG};color:#fff;font-size:50px;font-weight:900;display:flex;align-items:center;justify-content:center}`;
  const html = `<template><style>${css}</style>
<div id="root" data-composition-id="s4" data-width="1920" data-height="1080"><div class="grid"></div><div class="wrap">
 <div class="chip">4 · Professor's checklist</div>
 <svg viewBox="0 0 1920 1080" width="1920" height="1080" style="position:absolute;left:0;top:0" data-layout-ignore>
  <g><path id="s4-fl-p" fill="#E2E8F0" fill-opacity=".55"/><path id="s4-fl-g" fill="none" stroke="#CBD5E1" stroke-width="2.5"/></g>
  <g id="g-h0">${handDom("h0", C.zL, C.xL)}</g><g id="g-h1">${handDom("h1", C.zR, C.xR)}</g></svg>
 <div class="card"><h1>Before you trust a DH table</h1>
 ${items.map(([, h], i) => `<div class="it" id="it${i}"><div class="ck" id="ck${i}">✓</div><div>${h}</div></div>`).join("")}</div>
</div></div><script>${js()}</script></template>`;
  function js() {
    return `${ENGINE}${HANDS}${KIN_SRC}
const A=2.6,AL=40*DEG,D=1.2,TH=35*DEG,F0={o:[0,0,0],x:[1,0,0],y:[0,1,0],z:[0,0,1]},F1=FR(dhT(A,AL,D,TH));
Object.assign(cam,{psi:-50,phi:22,sc:92,tx:1.5,ty:-0.4,tz:0.9,sx:1520,sy:560});
function R(){camSet();floor('s4-fl',-1.6,-3,7,-4,4,1);drawHand('h0',F0,1);drawHand('h1',F1,1);
  [['g-h0',dep(F0.o)],['g-h1',dep(F1.o)]].sort((p,q)=>q[1]-p[1]).forEach(it=>sel('#g-h0').parentNode.appendChild(sel('#'+it[0])));}
const tl=gsap.timeline({paused:true});tl.eventCallback('onUpdate',R);
${entryTL(".wrap")}${exitTL(".wrap", dur)}
tl.set('.it',{opacity:0},0);tl.set('.ck',{scale:0},0);
tl.set('#it0',{opacity:1},0);[0.0,3.8,7.0,10.2].forEach((t,i)=>{if(i)tl.fromTo('#it'+i,{opacity:0,x:-40},{opacity:1,x:0,duration:0.45,ease:'power3.out'},t);tl.fromTo('#ck'+i,{scale:0,transformOrigin:'50% 50%'},{scale:1,duration:0.35,ease:'back.out(2)'},t+0.9);});
tl.to(cam,{psi:-20,phi:20,duration:14,ease:'power1.inOut'},0);
R();window.__timelines['s4']=tl;`;
  }
  [0.0, 3.8, 7.0, 10.2].forEach((t) => {
    if (t) sfx("pop", t, 0.4);
    sfx("click", t + 0.9, 0.5);
  });
  sfx("sparkle", 12.4, 0.35);
  sfx("impact-bass-1", 13.0, 0.4);
  return { html, dur };
}
