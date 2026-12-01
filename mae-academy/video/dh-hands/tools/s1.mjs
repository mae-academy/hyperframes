import { C, BASE_CSS, TX, TXG, words, cue, exitTL, entryTL, CASCADE } from "./lib.mjs";
import { ENGINE } from "./engine.mjs";
import { HANDS, handDom, arcDom, dashDom, dimDom, HAND_CSS } from "./hands.mjs";
import { KIN_SRC } from "./kin.mjs";

export const callText = (id, col, html) =>
  `<div id="${id}" class="call" style="--c:${col}">${words(html)}</div>`;
export const S1_DUR = 25;

export function buildS1(startAbs) {
  const sfx = (n, t, v) => cue(n, startAbs + t, v),
    dur = S1_DUR;
  const N = (l, c, px = 40) => TX(l, px, c);
  const calls = [
    [
      "c-a",
      C.aG,
      5.2,
      9.9,
      `${N("a_{i-1}", C.aG)}: Distance from ${N("Z_{i-1}", C.zL)} to ${N("Z_i", C.zR)} along ${N("X_{i-1}", C.xL)}`,
    ],
    [
      "c-al",
      C.aG,
      10.2,
      14.9,
      `${N("\\alpha_{i-1}", C.aG)}: Angle from ${N("Z_{i-1}", C.zL)} to ${N("Z_i", C.zR)} about ${N("X_{i-1}", C.xL)}`,
    ],
    [
      "c-d",
      C.dP,
      15.2,
      19.9,
      `${N("d_i", C.dP)}: Distance from ${N("X_{i-1}", C.xL)} to ${N("X_i", C.xR)} along ${N("Z_i", C.zR)}`,
    ],
    [
      "c-th",
      C.dP,
      20.2,
      24.65,
      `${N("\\theta_i", C.dP)}: Angle from ${N("X_{i-1}", C.xL)} to ${N("X_i", C.xR)} about ${N("Z_i", C.zR)}`,
    ],
  ];
  const css = `${BASE_CSS}${HAND_CSS}
.hl{position:absolute;font-weight:800;font-size:34px;white-space:nowrap;background:#fff;border:4px solid var(--c);color:var(--c);border-radius:30px;padding:6px 22px;opacity:0;transform:translate(-50%,0)}
.hl .tx{margin:0 2px}
.rhr{position:absolute;right:70px;top:150px;width:470px;background:#fff;border:4px solid ${C.aG};border-radius:24px;padding:16px 22px;font-size:30px;font-weight:600;line-height:1.35;opacity:0;box-shadow:0 8px 22px rgba(30,41,59,.1)}`;
  const svg = `<svg viewBox="0 0 1920 1080" width="1920" height="1080" style="position:absolute;left:0;top:0" data-layout-ignore>
 <g><path id="s1-fl-p" fill="#E2E8F0" fill-opacity=".55"/><path id="s1-fl-g" fill="none" stroke="#CBD5E1" stroke-width="2.5"/></g>
 ${dashDom("xext", C.xL, 5, "6 12")}
 <g id="g-h0">${handDom("h0", C.zL, C.xL)}</g><g id="g-h1">${handDom("h1", C.zR, C.xR)}</g>
 <path id="sq0" fill="none" stroke="#1E293B" stroke-width="3"/><path id="sq1" fill="none" stroke="#1E293B" stroke-width="3"/>
 <g id="gA">${dimDom("dimA", C.aG)}</g>
 <g id="gAl">${dashDom("zg0", C.zL, 6, "10 9")}${dashDom("zgq", C.zL, 6, "10 9")}${arcDom("arcA", C.aG, 8)}</g>
 <g id="gD">${dimDom("dd", C.dP)}</g>
 <g id="gT">${dashDom("xg0", C.xL, 6, "10 9")}${dashDom("xgm", C.xL, 6, "10 9")}${arcDom("arcT", C.dP, 8)}</g>
 ${TXG("l-z0", "Z_{i-1}", 44, C.zL)}${TXG("l-x0", "X_{i-1}", 44, C.xL)}${TXG("l-z1", "Z_i", 44, C.zR)}${TXG("l-x1", "X_i", 44, C.xR)}
 ${TXG("l-a", "a_{i-1}", 46, C.aG)}${TXG("l-al", "\\alpha_{i-1}", 46, C.aG)}${TXG("l-d", "d_i", 46, C.dP)}${TXG("l-th", "\\theta_i", 46, C.dP)}
</svg>`;
  const html = `<template><style>${css}</style>
<div id="root" data-composition-id="s1" data-width="1920" data-height="1080"><div class="grid"></div><div class="wrap">
 <div class="chip">1 · Four parameters, two hands</div>
 ${svg}
 <div id="hl0" class="hl" style="--c:${C.zL}">LEFT HAND = Frame ${N("\\{i-1\\}", C.zL, 34)}</div>
 <div id="hl1" class="hl" style="--c:${C.zR}">RIGHT HAND = Frame ${N("\\{i\\}", C.zR, 34)}</div>
 <div id="rhr" class="rhr">Right-hand rule: thumb along ${N("+X_{i-1}", C.xL, 28)}, fingers curl from ${N("Z_{i-1}", C.zL, 28)} to ${N("Z_i", C.zR, 28)}</div>
 ${calls.map(([id, c, , , h]) => callText(id, c, h)).join("\n")}
</div></div><script>${js()}</script></template>`;
  function js() {
    return `${ENGINE}${HANDS}${KIN_SRC}
const A=2.6,AL=40*DEG,D=1.2,TH=35*DEG;
const F0={o:[0,0,0],x:[1,0,0],y:[0,1,0],z:[0,0,1]},F1=FR(dhT(A,AL,D,TH)),Q=[A,0,0],Zi=F1.z,X0=[1,0,0],Y0=cross(Zi,X0);
const S={a:0,al:0,d:0,th:0};
Object.assign(cam,{psi:-34,phi:24,sc:142,tx:1.3,ty:-0.4,tz:0.9,sx:960,sy:540});
const sq=(F,k)=>Lp([P(LOC(F,0.42,0,0)),P(LOC(F,0.42,0,0.42)),P(LOC(F,0,0,0.42))]);
function R(){camSet();floor('s1-fl',-1.6,-3,7,-4,4,1);
  drawHand('h0',F0,1);drawHand('h1',F1,1);setD('#sq0',sq(F0));setD('#sq1',sq(F1));
  const g=sel('.wrap svg');[['g-h0',dep(F0.o)],['g-h1',dep(F1.o)]].sort((p,q)=>q[1]-p[1]).forEach(it=>sel('#sq0').parentNode.insertBefore(sel('#'+it[0]),sel('#sq0')));
  setD('#xext',seg3([-0.2,0,0],[A+3.3,0,0]));
  // a
  dim3('dimA',[0,0,0],[A*S.a,0,0],[0,0,-0.8]);
  if(S.a<0.02){setD('#dimA-l','');setD('#dimA-e','');}
  place('l-a',[A*S.a/2,0,-0.8],0,26);
  // alpha
  const ang=AL*S.al,zg=[0,-Math.sin(ang),Math.cos(ang)];
  setD('#zg0',S.al>0?seg3([0,0,0],mul(zg,2.4)):'');setD('#zgq',seg3(Q,add(Q,[0,0,2.6])));
  const ea=arc3('arcA',Q,[0,0,1],[0,-1,0],1.5,0,ang);place('l-al',add(Q,add(mul([0,0,1],1.7*Math.cos(ang/2)),mul([0,-1,0],1.7*Math.sin(ang/2)))),0,-4);
  // d
  const dE=add(Q,mul(Zi,D*S.d)),dOff=mul(Y0,-0.8);dim3('dd',Q,dE,dOff);if(S.d<0.02){setD('#dd-l','');setD('#dd-e','');}place('l-d',add(add(Q,mul(Zi,D*S.d/2)),dOff),-10,0);
  // theta
  const O=F1.o,tg=TH*S.th,xg=add(mul(X0,Math.cos(tg)),mul(Y0,Math.sin(tg)));
  setD('#xg0',seg3(O,add(O,mul(X0,3.2))));setD('#xgm',S.th>0.02?seg3(O,add(O,mul(xg,3.2))):'');
  arc3('arcT',O,X0,Y0,1.9,0,tg);place('l-th',add(O,add(mul(X0,2.25*Math.cos(tg/2)),mul(Y0,2.25*Math.sin(tg/2)))),0,-4);
  // axis labels
  place('l-z0',LOC(F0,0,0,3.75),0,-6);place('l-x0',LOC(F0,3.95,0,0),10,26);place('l-z1',LOC(F1,0,0,3.75),0,-6);place('l-x1',LOC(F1,3.95,0,0),10,26);
  placeH('hl0',LOC(F0,-0.6,0,-0.6),-10,125);placeH('hl1',LOC(F1,-0.6,0,-0.6),90,125);}
${CASCADE}
const tl=gsap.timeline({paused:true});tl.eventCallback('onUpdate',R);
${entryTL(".wrap")}${exitTL(".wrap", dur)}
// hands arrive, then names, then axes & labels
tl.set('#g-h1',{opacity:0},0);
tl.set('#g-h0',{opacity:1},0);tl.fromTo('#g-h1',{opacity:0,y:60},{opacity:1,y:0,duration:0.6,ease:'power3.out'},0.5);
tl.fromTo('#hl0',{opacity:0,y:14},{opacity:1,y:0,duration:0.35,ease:'power3.out'},0.6);tl.fromTo('#hl1',{opacity:0,y:14},{opacity:1,y:0,duration:0.35,ease:'power3.out'},1.3);
tl.set('#h0-az,#h0-ax,#h1-az,#h1-ax,#xext,#sq0,#sq1',{opacity:0},0);
tl.to('#sq0,#sq1',{opacity:1,duration:0.3,ease:'none'},2.8);
tl.to('#h0-az,#h0-ax',{opacity:1,duration:0.4,ease:'none'},3.2);tl.to('#h1-az,#h1-ax',{opacity:1,duration:0.4,ease:'none'},3.8);
['l-z0','l-x0','l-z1','l-x1'].forEach((id,i)=>tl.fromTo('#'+id,{opacity:0,scale:0.6,transformOrigin:'50% 50%'},{opacity:1,scale:1,duration:0.3,ease:'back.out(1.5)'},3.5+i*0.3));
tl.to('#xext',{opacity:1,duration:0.4,ease:'none'},4.4);
// phase groups hidden until their phase
tl.set('#gA,#gAl,#gD,#gT,#l-a,#l-al,#l-d,#l-th,#rhr',{opacity:0},0);
// a
tl.to(cam,{psi:-22,phi:16,duration:1.6,ease:'power2.inOut'},4.8);
tl.to('#gA,#l-a',{opacity:1,duration:0.3,ease:'none'},5.4);tl.to(S,{a:1,duration:1.8,ease:'power2.inOut'},5.5);
tl.to('#gA',{opacity:0.0,duration:0.4,ease:'none'},9.5);tl.to('#l-a',{opacity:0.0,duration:0.4,ease:'none'},9.7);
// alpha
tl.to('#hl0,#hl1',{opacity:0.15,duration:0.4,ease:'none'},10.0);tl.to('#hl0,#hl1',{opacity:1,duration:0.4,ease:'none'},14.9);tl.to(cam,{psi:-64,phi:14,duration:2.4,ease:'power2.inOut'},9.9);
tl.to('#gAl,#l-al,#rhr',{opacity:1,duration:0.3,ease:'none'},10.6);tl.to(S,{al:1,duration:2.4,ease:'power2.inOut'},11.2);
tl.to('#gAl,#l-al,#rhr',{opacity:0,duration:0.4,ease:'none'},14.5);
// d
tl.to(cam,{psi:-18,phi:14,duration:2.4,ease:'power2.inOut'},14.9);
tl.to('#gD,#l-d',{opacity:1,duration:0.3,ease:'none'},15.8);tl.to(S,{d:1,duration:1.8,ease:'power2.inOut'},16.0);
tl.to('#gD,#l-d',{opacity:0,duration:0.4,ease:'none'},19.5);
// theta
tl.to(cam,{psi:-30,phi:62,duration:2.4,ease:'power2.inOut'},19.9);tl.to('#hl0,#hl1',{opacity:0.25,duration:0.4,ease:'none'},19.9);
tl.to('#gT,#l-th',{opacity:1,duration:0.3,ease:'none'},21.0);tl.to(S,{th:1,duration:2.2,ease:'power2.inOut'},21.4);
[${calls.map(([id, , a, b]) => `['${id}',${a},${b}]`).join(",")}].forEach(c=>callout(c[0],c[1],c[2]));
tl.to(cam,{dp:7,duration:25,ease:'none'},0);
R();window.__timelines['s1']=tl;`;
  }
  [0.5, 1.0].forEach((t) => sfx("whoosh-short", t, 0.35));
  [0.9, 1.4].forEach((t) => sfx("pop", t, 0.4));
  sfx("click", 2.8, 0.4);
  [3.2, 3.8].forEach((t) => sfx("click-soft", t, 0.45));
  [5.5, 10.6, 15.8, 21.0].forEach((t) => sfx("pop", t, 0.45));
  [5.6, 11.4, 16.1, 21.5].forEach((t) => sfx("servo", t, 0.22));
  [7.4, 13.7, 17.9, 23.8].forEach((t) => sfx("click", t, 0.5));
  sfx("sparkle", 23.9, 0.3);
  return { html, dur };
}
