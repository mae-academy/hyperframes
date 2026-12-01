import { C, BASE_CSS, TX, TXG, cue, exitTL, entryTL, CASCADE } from "./lib.mjs";
import { ENGINE } from "./engine.mjs";
import { HANDS, handDom, arcDom, dimDom, HAND_CSS } from "./hands.mjs";
import { KIN_SRC } from "./kin.mjs";
import { callText } from "./s1.mjs";

export const S2_DUR = 45;
const cylDom = (id) =>
  `<g id="${id}" class="cad"><path id="${id}-b" class="b"/><path id="${id}-l" class="l"/><path id="${id}-c" class="c"/></g>`;
const barDom = (id) =>
  `<g id="${id}" fill="none" stroke-linecap="round" opacity=".6"><path id="${id}-o" stroke="#1E293B" stroke-width="58"/><path id="${id}-t" stroke="#BFD6F6" stroke-width="50"/><path id="${id}-s" stroke="#fff" stroke-width="9" opacity=".7"/></g>`;

export function buildS2(startAbs) {
  const sfx = (n, t, v) => cue(n, startAbs + t, v),
    dur = S2_DUR;
  const N = (l, c = "", px = 38) => TX(l, px, c);
  const calls = [
    [
      "c1",
      C.aG,
      4.4,
      13.9,
      `${N("Z_0\\parallel Z_1", C.zL)}, frames share an origin: ${N("a_0=0,\\ \\alpha_0=0^\\circ,\\ d_1=0", C.aG)}. Revolute: ${N("\\theta_1", C.dP)} is the variable.`,
    ],
    [
      "c2",
      C.aG,
      14.2,
      21.9,
      `${N("Z_1\\parallel Z_2", C.zL)}, a link length apart along ${N("X_1", C.xL)}: ${N("a_1=L_1,\\ \\alpha_1=0^\\circ,\\ d_2=0", C.aG)}. ${N("\\theta_2", C.dP)} variable.`,
    ],
    [
      "c3",
      C.aG,
      22.2,
      35.9,
      `${N("Z_3", C.zR)} points down: rotate ${N("Z_2", C.zL)} by 180° about ${N("X_2", C.xL)}. ${N("a_2=L_2,\\ \\alpha_2=180^\\circ", C.aG)}. Prismatic: ${N("d_3", C.dP)} is the variable, ${N("\\theta_3=0^\\circ", C.dP)}.`,
    ],
    [
      "c4",
      C.dP,
      36.2,
      41.4,
      `${N("Z_4\\parallel Z_3", C.zL)}: ${N("a_3=0,\\ \\alpha_3=0^\\circ", C.aG)}. ${N("d_4", C.dP)} is a constant tool offset; ${N("\\theta_4", C.dP)} is the variable.`,
    ],
    [
      "c5",
      C.ink,
      41.6,
      44.66,
      `RRPR SCARA: 4 joint variables, ${N("\\theta_1^*,\\theta_2^*,d_3^*,\\theta_4^*", C.dP)}`,
    ],
  ];
  const cells = [
    ["1", "0", "0^\\circ", "0", "\\theta_1^{*}"],
    ["2", "L_1", "0^\\circ", "0", "\\theta_2^{*}"],
    ["3", "L_2", "180^\\circ", "d_3^{*}", "0^\\circ"],
    ["4", "0", "0^\\circ", "d_4", "\\theta_4^{*}"],
  ];
  const colr = [C.ink, C.aG, C.aG, C.dP, C.dP];
  const head = ["i", "a_{i-1}", "\\alpha_{i-1}", "d_i", "\\theta_i"];
  const css = `${BASE_CSS}${HAND_CSS}
.cad .b{fill:#BFD6F6;fill-opacity:.55;stroke:#1E293B;stroke-width:3.5;stroke-linejoin:round}.cad .l{fill:#fff;fill-opacity:.4;stroke:none}.cad .c{fill:#DCE9FB;fill-opacity:.65;stroke:#1E293B;stroke-width:3.5}
.tbl{position:absolute;left:1190px;top:150px;width:670px;background:#fff;border:4px solid ${C.line};border-radius:26px;padding:14px 14px 18px;box-shadow:0 10px 28px rgba(30,41,59,.10)}
.tr{display:grid;grid-template-columns:70px repeat(4,1fr);align-items:center;height:92px;text-align:center;border-radius:16px}
.tr.h{border-bottom:3px solid ${C.line};border-radius:0;height:90px}.td{opacity:1}.r .td{opacity:0}
.rowhl{position:absolute;left:1198px;width:654px;height:92px;border:6px solid ${C.aG};border-radius:18px;opacity:0;top:260px}
.hl{position:absolute;font-weight:800;font-size:30px;white-space:nowrap;background:#fff;border:4px solid var(--c);color:var(--c);border-radius:28px;padding:4px 18px;opacity:0;transform:translate(-50%,0)}
.call{width:1090px}`;
  const svg = `<svg viewBox="0 0 1920 1080" width="1920" height="1080" style="position:absolute;left:0;top:0" data-layout-ignore>
 <g><path id="s2-fl-p" fill="#E2E8F0" fill-opacity=".55"/><path id="s2-fl-g" fill="none" stroke="#CBD5E1" stroke-width="2.5"/></g>
 <g id="gm">${["base", "hs1", "k1", "hs2", "k2", "quill", "flange"].map((k) => (k.startsWith("k") ? barDom(k) : cylDom(k))).join("")}</g>
 <g id="tape"><path id="tape-p" fill="none" stroke="${C.dP}" stroke-width="16" stroke-linecap="round"/></g>
 <g id="g-h0">${handDom("h0", C.zL, C.xL)}</g><g id="g-h1">${handDom("h1", C.zR, C.xR)}</g>
 <g id="gA">${dimDom("adim", C.aG)}</g><g id="gD">${dimDom("ddim", C.dP)}</g>
 <g id="gF">${arcDom("flarc", C.aG, 9)}<path id="flg" fill="none" stroke="${C.zL}" stroke-width="7" stroke-dasharray="10 9" stroke-linecap="round"/></g>
 ${TXG("l-a", "a_{i-1}", 44, C.aG)}${TXG("l-d", "d_i", 44, C.dP)}${TXG("l-al", "\\alpha_2=180^\\circ", 42, C.aG)}
</svg>`;
  const html = `<template><style>${css}</style>
<div id="root" data-composition-id="s2" data-width="1920" data-height="1080"><div class="grid"></div><div class="wrap">
 <div class="chip">2 · SCARA RRPR: reading the table with your hands</div>
 ${svg}
 <div id="hl0" class="hl" style="--c:${C.zL}">LEFT ${N("\\{i-1\\}", C.zL, 30)}</div><div id="hl1" class="hl" style="--c:${C.zR}">RIGHT ${N("\\{i\\}", C.zR, 30)}</div>
 <div class="tbl"><div class="tr h">${head.map((h, i) => `<div>${N(h, colr[i], 42)}</div>`).join("")}</div>
 ${cells.map((r, k) => `<div class="tr r" id="r${k + 1}">${r.map((c, i) => `<div class="td">${N(c, colr[i], 42)}</div>`).join("")}</div>`).join("")}</div>
 <div id="rowhl" class="rowhl"></div>
 ${calls.map(([id, c, , , h]) => callText(id, c, h)).join("\n")}
</div></div><script>${js()}</script></template>`;
  function js() {
    return `${ENGINE}${HANDS}${KIN_SRC}
const I4=()=>[[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]];
const L1=2.3,L2=1.9,D4=0.55,q={t1:0.1,t2:0.5,d3:0.35,t4:0.2},S={flip:0,show:0};
Object.assign(cam,{psi:-38,phi:27,sc:140,tx:1.5,ty:0.9,tz:-0.5,sx:600,sy:600});
const setCyl=(id,c,X,Y,Z,r,t0,t1)=>{const o=cyl(c,X,Y,Z,r,t0,t1);setD('#'+id+'-b',o.body);setD('#'+id+'-l',o.lit);setD('#'+id+'-c',o.cap);};
const UX=[1,0,0],UY=[0,1,0],UZ=[0,0,1];
function R(){camSet();floor('s2-fl',-1.7,-1.5,6,-2.5,4.5,1);
  const rows=[[0,0,0,q.t1],[L1,0,0,q.t2],[L2,Math.PI,q.d3,0],[0,0,D4,q.t4]];
  let T=I4();const Fs=[FR(T)];rows.forEach(r=>{T=mm(T,dhT(r[0],r[1],r[2],r[3]));Fs.push(FR(T));});
  const O0=Fs[0].o,O2=Fs[2].o,x2=Fs[2].x,y2=Fs[2].y,p3=add(O2,mul(x2,L2)),O3=Fs[3].o,O4=Fs[4].o;
  setCyl('base',O0,UX,UY,UZ,0.8,-1.0,-0.15);setCyl('hs1',O0,UX,UY,UZ,0.5,-0.15,0.35);capsule('k1',O0,O2);
  setCyl('hs2',O2,UX,UY,UZ,0.42,-0.2,0.4);capsule('k2',O2,p3);
  setCyl('quill',[p3[0],p3[1],0],UX,UY,UZ,0.17,O4[2]-0.1,0.95);setCyl('flange',[O4[0],O4[1],O4[2]],UX,UY,UZ,0.34,-0.14,0.0);
  const gm=sel('#gm');[['base',dep([0,0,-0.6])],['hs1',dep([0,0,0.1])],['k1',dep(mul(O2,0.5))],['hs2',dep(O2)],['k2',dep(add(O2,mul(x2,L2/2)))],['quill',dep(p3)],['flange',dep(O4)]].sort((a,b)=>b[1]-a[1]).forEach(it=>gm.appendChild(sel('#'+it[0])));
  setD('#tape-p',S.show>0.5?seg3([p3[0],p3[1],0],O3):'');
  // hands for the active row
  const t=tl.time(),row=t<14.1?1:t<22.1?2:t<36.1?3:4,FA=Fs[row-1],FB=Fs[row];
  drawHand('h0',FA,0.8);drawHand('h1',FB,0.8);
  const hh=[['g-h0',dep(FA.o)],['g-h1',dep(FB.o)]].sort((a,b)=>b[1]-a[1]);hh.forEach(it=>sel('#gA').parentNode.insertBefore(sel('#'+it[0]),sel('#gA')));
  placeH('hl0',FA.o,-170,30);placeH('hl1',FB.o,170,110);
  // dimensions
  const off=[0,0,-0.7];
  const aOn=(row===2||row===3)?1:0;
  if(row===2){dim3('adim',Fs[1].o,Fs[2].o,off);place('l-a',add(mul(add(Fs[1].o,Fs[2].o),0.5),off),0,24);}
  else if(row===3){dim3('adim',O2,p3,off);place('l-a',add(mul(add(O2,p3),0.5),off),0,24);}
  else{setD('#adim-l','');setD('#adim-e','');}
  if(row===3){const fa=Math.PI*S.flip,zg=add(mul(UZ,Math.cos(fa)),mul(y2,-Math.sin(fa)));
    const f0=[p3[0],p3[1],0];setD('#flg',seg3(f0,add(f0,mul(zg,1.9))));arc3('flarc',f0,UZ,mul(y2,-1),1.25,0,fa);
    place('l-al',add(f0,add(mul(UZ,1.5*Math.cos(fa/2)),mul(y2,-1.5*Math.sin(fa/2)))),130,-30);}
  else{setD('#flg','');setD('#flarc-l','');setD('#flarc-h','');}
  if(row===4){dim3('ddim',O3,O4,[0.55,0,0]);place('l-d',add(mul(add(O3,O4),0.5),[0.55,0,0]),70,0);}
  else if(row===3&&S.show>0.5){dim3('ddim',[p3[0],p3[1],0],O3,[0.55,0,0]);place('l-d',add(mul(add([p3[0],p3[1],0],O3),0.5),[0.55,0,0]),70,0);}
  else{setD('#ddim-l','');setD('#ddim-e','');}}
${CASCADE}
const tl=gsap.timeline({paused:true});tl.eventCallback('onUpdate',R);
${entryTL(".wrap")}${exitTL(".wrap", dur)}
tl.set('#g-h0,#g-h1,#hl0,#hl1,#l-a,#l-d,#l-al,#gA,#gD,#gF,#tape,#rowhl',{opacity:0},0);
// model builds
['k1','hs2','k2','quill','flange'].forEach((id,i)=>{tl.fromTo('#'+id,{opacity:0},{opacity:1,duration:0.4,ease:'power2.out'},0.6+i*0.4);});
tl.fromTo('.tbl',{opacity:0,x:60},{opacity:1,x:0,duration:0.5,ease:'power3.out'},2.8);
// row phases
const row=(n,t0,t1)=>{tl.fromTo('#g-h0,#g-h1,#hl0,#hl1',{opacity:0},{opacity:1,duration:0.4,ease:'none'},t0+0.2);tl.to('#g-h0,#g-h1,#hl0,#hl1',{opacity:0,duration:0.3,ease:'none'},t1-0.45);
  tl.set('#rowhl',{top:260+(n-1)*92},t0);tl.fromTo('#rowhl',{opacity:0},{opacity:1,duration:0.3,ease:'none'},t0+0.2);if(n<4)tl.to('#rowhl',{opacity:0,duration:0.2,ease:'none'},t1-0.25);
  document.querySelectorAll('#r'+n+' .td').forEach((el,i)=>{tl.fromTo(el,{opacity:0,y:18},{opacity:1,y:0,duration:0.3,ease:'power3.out'},t0+0.9+i*0.28);});};
row(1,4.0,14.0);row(2,14.0,22.0);row(3,22.0,36.0);row(4,36.0,43.0);
tl.to('#rowhl',{opacity:0,duration:0.3,ease:'none'},42.6);
// motion of the joint variables
tl.to(q,{t1:1.05,duration:3,ease:'power2.inOut'},6.0);tl.to(q,{t1:0.55,duration:2,ease:'power2.inOut'},9.5);
tl.to(q,{t2:-0.5,duration:3,ease:'power2.inOut'},15.5);
tl.to('#gA',{opacity:1,duration:0.3,ease:'none'},15.0);tl.to('#l-a',{opacity:1,duration:0.3,ease:'none'},15.0);tl.to('#gA,#l-a',{opacity:0,duration:0.3,ease:'none'},21.3);
tl.to('#gA,#l-a',{opacity:1,duration:0.3,ease:'none'},23.0);tl.to('#gA,#l-a',{opacity:0,duration:0.3,ease:'none'},29.5);
tl.to('#gF,#l-al',{opacity:1,duration:0.3,ease:'none'},24.0);tl.to(S,{flip:1,duration:5.2,ease:'power2.inOut'},24.4);tl.to('#gF,#l-al',{opacity:0,duration:0.4,ease:'none'},31.2);
tl.set(S,{show:1},31.3);tl.to('#tape,#gD,#l-d',{opacity:1,duration:0.3,ease:'none'},31.3);tl.to(q,{d3:1.15,duration:2.6,ease:'power2.inOut'},31.4);tl.to('#tape,#gD,#l-d',{opacity:0,duration:0.3,ease:'none'},35.5);
tl.set(S,{show:0},35.8);
tl.to('#gD,#l-d',{opacity:1,duration:0.3,ease:'none'},37.0);tl.to(q,{t4:1.2,duration:2.4,ease:'power2.inOut'},37.4);tl.to('#gD,#l-d',{opacity:0,duration:0.3,ease:'none'},42.5);
// camera
tl.to(cam,{psi:-22,phi:24,duration:3.2,ease:'power2.inOut'},4.0);tl.to(cam,{psi:-48,phi:30,duration:3.2,ease:'power2.inOut'},14.0);
tl.to(cam,{psi:-70,phi:22,duration:2.6,ease:'power2.inOut'},22.2);tl.to(cam,{psi:-35,phi:32,duration:3,ease:'power2.inOut'},31.0);tl.to(cam,{psi:-60,phi:26,duration:6,ease:'power1.inOut'},38.0);
[${calls.map(([id, , a, b]) => `['${id}',${a},${b}]`).join(",")}].forEach(c=>callout(c[0],c[1],c[2]));
tl.to(cam,{dp:7,duration:45,ease:'none'},0);
R();window.__timelines['s2']=tl;`;
  }
  [0.4, 0.75, 1.1, 1.45, 1.8, 2.15, 2.5].forEach((t, i) => sfx("pop", t, 0.32 - i * 0.015));
  sfx("whoosh-short", 2.8, 0.35);
  [4.2, 14.2, 22.2, 36.2].forEach((t) => sfx("pop", t, 0.45));
  [5.0, 14.9, 23.1, 37.0].forEach((t) =>
    [0, 1, 2, 3, 4].forEach((k) => sfx("click-soft", t + 0.9 - 0.9 + k * 0.28 + 0.0, 0.3)),
  );
  [6.0, 15.5, 37.4].forEach((t) => sfx("servo", t, 0.22));
  sfx("riser", 24.0, 0.3);
  sfx("servo", 31.4, 0.25);
  sfx("impact-bass-1", 29.2, 0.55);
  [9.0, 18.5, 34.0, 40.0].forEach((t) => sfx("click", t, 0.5));
  sfx("sparkle", 43.4, 0.3);
  return { html, dur };
}
