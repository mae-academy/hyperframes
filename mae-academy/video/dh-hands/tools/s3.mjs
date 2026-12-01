import { C, BASE_CSS, TX, TXG, cue, exitTL, entryTL, CASCADE } from "./lib.mjs";
import { ENGINE } from "./engine.mjs";
import { HANDS, handDom, arcDom, dimDom, dashDom, HAND_CSS } from "./hands.mjs";
import { KIN_SRC } from "./kin.mjs";
import { callText } from "./s1.mjs";

export const S3_DUR = 40;
const cylDom = (id) =>
  `<g id="${id}" class="cad"><path id="${id}-b" class="b"/><path id="${id}-l" class="l"/><path id="${id}-c" class="c"/></g>`;
const barDom = (id, col) =>
  `<g id="${id}" fill="none" stroke-linecap="round" opacity=".62"><path id="${id}-o" stroke="#1E293B" stroke-width="58"/><path id="${id}-t" stroke="${col}" stroke-width="50"/><path id="${id}-s" stroke="#fff" stroke-width="9" opacity=".7"/></g>`;

export function buildS3(startAbs) {
  const sfx = (n, t, v) => cue(n, startAbs + t, v),
    dur = S3_DUR;
  const N = (l, c = "", px = 38) => TX(l, px, c);
  const calls = [
    [
      "c0",
      C.ink,
      0.6,
      4.4,
      `Planar four-bar: ground ${N("L_0", C.ink)}, crank ${N("L_1", C.ink)}, coupler ${N("L_2", C.ink)}, rocker ${N("L_3", C.ink)}. All ${N("Z", C.zL)} axes point out of the page.`,
    ],
    ["c00", C.ink, 4.8, 9.2, `One degree of freedom: turn the crank and the other angles follow.`],
    [
      "c1",
      C.aG,
      9.8,
      14.2,
      `${N("a_0=0,\\ \\alpha_0=0^\\circ,\\ d_1=0", C.aG)}. ${N("\\theta_1", C.dP)}: from ${N("X_0", C.xL)} (ground) to ${N("X_1", C.xR)} along the crank.`,
    ],
    [
      "c2",
      C.aG,
      14.8,
      19.2,
      `${N("a_1=L_1", C.aG)} along ${N("X_1", C.xL)}. ${N("\\theta_2", C.dP)} is measured from the extended ${N("X_1", C.xL)}, not from the horizontal.`,
    ],
    [
      "c3",
      C.aG,
      19.8,
      24.2,
      `${N("a_2=L_2", C.aG)} along the coupler. ${N("\\theta_3", C.dP)}: from the extended ${N("X_2", C.xL)} to ${N("X_3", C.xR)}.`,
    ],
    [
      "c4",
      C.aG,
      24.8,
      29.2,
      `${N("a_3=L_3", C.aG)} along the rocker. ${N("\\theta_4", C.dP)}: from the extended ${N("X_3", C.xL)} to ${N("X_4", C.xR)}.`,
    ],
    [
      "c5",
      C.aG,
      30.0,
      36.9,
      `Close the loop with the ground link (row 5): ${N("a_4=L_0,\\ \\theta_5=180^\\circ", C.aG)}.`,
    ],
  ];
  const colr = [C.ink, C.aG, C.aG, C.dP, C.dP];
  const head = ["i", "a_{i-1}", "\\alpha_{i-1}", "d_i", "\\theta_i"];
  const cells = [
    ["1", "0", "0^\\circ", "0", "\\theta_1^{*}"],
    ["2", "L_1", "0^\\circ", "0", "\\theta_2^{*}"],
    ["3", "L_2", "0^\\circ", "0", "\\theta_3^{*}"],
    ["4", "L_3", "0^\\circ", "0", "\\theta_4^{*}"],
    ["5", "L_0", "0^\\circ", "0", "180^\\circ"],
  ];
  const css = `${BASE_CSS}${HAND_CSS}
.cad .b{fill:#BFD6F6;fill-opacity:.55;stroke:#1E293B;stroke-width:3.5;stroke-linejoin:round}.cad .l{fill:#fff;fill-opacity:.4;stroke:none}.cad .c{fill:#DCE9FB;fill-opacity:.65;stroke:#1E293B;stroke-width:3.5}
.tbl{position:absolute;left:1190px;top:130px;width:670px;background:#fff;border:4px solid ${C.line};border-radius:26px;padding:12px 14px 14px;box-shadow:0 10px 28px rgba(30,41,59,.10)}
.tr{display:grid;grid-template-columns:70px repeat(4,1fr);align-items:center;height:82px;text-align:center}.tr.h{border-bottom:3px solid ${C.line};height:80px}.r .td{opacity:0}
.rowhl{position:absolute;left:1198px;width:654px;height:82px;border:6px solid ${C.aG};border-radius:18px;opacity:0;top:230px}
.hl{position:absolute;font-weight:800;font-size:30px;white-space:nowrap;background:#fff;border:4px solid var(--c);color:var(--c);border-radius:28px;padding:4px 18px;opacity:0;transform:translate(-50%,0)}
.loop{position:absolute;left:1190px;top:670px;width:670px;background:#fff;border:4px solid ${C.aG};border-radius:26px;padding:16px 24px;font-size:30px;font-weight:600;line-height:1.5;opacity:0;box-shadow:0 10px 28px rgba(30,41,59,.10)}
.loop .eq{text-align:center;margin-bottom:6px}.ck{color:${C.aG};font-weight:900;margin-right:10px}
.call{width:1090px}.tr.g .td{color:${C.muted}}`;
  const svg = `<svg viewBox="0 0 1920 1080" width="1920" height="1080" style="position:absolute;left:0;top:0" data-layout-ignore>
 <g><path id="s3-fl-p" fill="#E2E8F0" fill-opacity=".55"/><path id="s3-fl-g" fill="none" stroke="#CBD5E1" stroke-width="2.5"/></g>
 <g id="gm">${barDom("k0", "#94A3B8")}${barDom("k1", "#BFD6F6")}${barDom("k2", "#BFD6F6")}${barDom("k3", "#BFD6F6")}${["p1", "p2", "p3", "p4"].map(cylDom).join("")}</g>
 <g id="g-h0">${handDom("h0", C.zL, C.xL)}</g><g id="g-h1">${handDom("h1", C.zR, C.xR)}</g>
 <g id="gA">${dimDom("adim", C.aG)}${dashDom("xext", C.xL, 6, "10 9")}${arcDom("arcT", C.dP, 9)}</g>
 ${TXG("l-a", "a_{i-1}", 44, C.aG)}${TXG("l-th", "\\theta_i", 44, C.dP)}
 ${TXG("n-o1", "O_1", 38, C.ink, false)}${TXG("n-a", "A", 38, C.ink, false)}${TXG("n-b", "B", 38, C.ink, false)}${TXG("n-o2", "O_2", 38, C.ink, false)}
 ${TXG("n-l0", "L_0", 40, C.ink)}${TXG("n-l1", "L_1", 40, C.ink)}${TXG("n-l2", "L_2", 40, C.ink)}${TXG("n-l3", "L_3", 40, C.ink)}
</svg>`;
  const eq = "{}^{0}_{1}T\\,{}^{1}_{2}T\\,{}^{2}_{3}T\\,{}^{3}_{4}T\\,{}^{4}_{5}T=I_4";
  const html = `<template><style>${css}</style>
<div id="root" data-composition-id="s3" data-width="1920" data-height="1080"><div class="grid"></div><div class="wrap">
 <div class="chip">3 · Planar four-bar: all ${N("\\alpha", C.aG, 30)} = 0°, all ${N("d", C.dP, 30)} = 0</div>
 ${svg}
 <div id="hl0" class="hl" style="--c:${C.zL}">LEFT ${N("\\{i-1\\}", C.zL, 30)}</div><div id="hl1" class="hl" style="--c:${C.zR}">RIGHT ${N("\\{i\\}", C.zR, 30)}</div>
 <div class="tbl"><div class="tr h">${head.map((h, i) => `<div>${N(h, colr[i], 42)}</div>`).join("")}</div>
 ${cells.map((r, k) => `<div class="tr r${k === 4 ? " g" : ""}" id="r${k + 1}">${r.map((c, i) => `<div class="td">${N(c, colr[i], 40)}</div>`).join("")}</div>`).join("")}</div>
 <div id="rowhl" class="rowhl"></div>
 <div id="loop" class="loop"><div class="eq">${N(eq, C.ink, 40)}</div>
  <div><span class="ck">✓</span>all ${N("\\alpha_{i-1}=0^\\circ", C.aG, 30)}: every ${N("Z", C.zL, 30)} axis parallel</div>
  <div><span class="ck">✓</span>all ${N("d_i=0", C.dP, 30)}: the mechanism is planar</div>
  <div><span class="ck">✓</span>${N("\\theta_i", C.dP, 30)} from the extended ${N("X_{i-1}", C.xL, 30)} to ${N("X_i", C.xR, 30)}</div></div>
 ${calls.map(([id, c, , , h]) => callText(id, c, h)).join("\n")}
</div></div><script>${js()}</script></template>`;
  function js() {
    return `${ENGINE}${HANDS}${KIN_SRC}
const I4=()=>[[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]];
const L0=3.6,L1=1.2,L2=3.4,L3=2.6,S={phi:1.22};
Object.assign(cam,{psi:0,phi:58,sc:150,tx:1.8,ty:1.2,tz:0,sx:560,sy:560});
const setCyl=(id,c,X,Y,Z,r,t0,t1)=>{const o=cyl(c,X,Y,Z,r,t0,t1);setD('#'+id+'-b',o.body);setD('#'+id+'-l',o.lit);setD('#'+id+'-c',o.cap);};
const UX=[1,0,0],UY=[0,1,0],UZ=[0,0,1],Z0=[0,0,0];
function R(){camSet();floor('s3-fl',-0.6,-1.5,6.2,-2,4.4,1);
  const fb=fourbar(L0,L1,L2,L3,S.phi),aS=[0,L1,L2,L3,L0];let T=I4();const Fs=[FR(T)];for(let i=0;i<5;i++){T=mm(T,dhT(aS[i],0,0,fb.th[i]));Fs.push(FR(T));}
  const O1=[0,0,0],O2=[L0,0,0],A=[fb.A[0],fb.A[1],0],B=[fb.B[0],fb.B[1],0];
  capsule('k0',[0,0,-0.35],[L0,0,-0.35]);capsule('k1',O1,A);capsule('k2',A,B);capsule('k3',B,O2);
  [['p1',O1],['p2',A],['p3',B],['p4',O2]].forEach(it=>setCyl(it[0],it[1],UX,UY,UZ,0.3,-0.25,0.3));
  place('n-o1',O1,-44,30);place('n-a',A,-4,-48);place('n-b',B,6,-52);place('n-o2',O2,40,30);
  place('n-l0',[L0/2,0,-0.35],0,36);place('n-l1',mul(add(O1,A),0.5),-36,-30);place('n-l2',mul(add(A,B),0.5),0,-44);place('n-l3',mul(add(B,O2),0.5),40,-24);
  const t=tl.time(),row=t<9.7?0:t<14.7?1:t<19.7?2:t<24.7?3:t<29.7?4:5;
  if(row>=1&&row<=4){const FA=Fs[row-1],FB=Fs[row];drawHand('h0',FA,0.78);drawHand('h1',FB,0.78);
    const hh=[['g-h0',dep(FA.o)],['g-h1',dep(FB.o)]].sort((a,b)=>b[1]-a[1]);hh.forEach(it=>sel('#gA').parentNode.insertBefore(sel('#'+it[0]),sel('#gA')));
    placeH('hl0',FA.o,-130,50);placeH('hl1',FB.o,130,-80);
    const xa=FA.x,ya=cross(UZ,xa),th=fb.th[row-1];
    setD('#xext',seg3(FB.o,add(FB.o,mul(xa,2.4))));arc3('arcT',FB.o,xa,ya,1.3,0,th);
    const mid=th/2;place('l-th',add(FB.o,mul(add(mul(xa,Math.cos(mid)),mul(ya,Math.sin(mid))),1.75)),0,0);
    if(row>=2){const off=mul(ya,-0.6);dim3('adim',FA.o,FB.o,off);place('l-a',add(mul(add(FA.o,FB.o),0.5),off),0,0);}else{setD('#adim-l','');setD('#adim-e','');place('l-a',[-9,-9,0],0,0);}}
  else{setD('#xext','');setD('#adim-l','');setD('#adim-e','');setD('#arcT-l','');setD('#arcT-h','');}}
${CASCADE}
const tl=gsap.timeline({paused:true});tl.eventCallback('onUpdate',R);
${entryTL(".wrap")}${exitTL(".wrap", dur)}
tl.set('#g-h0,#g-h1,#hl0,#hl1,#l-a,#l-th,#gA,#rowhl,#loop',{opacity:0},0);
tl.set('#n-o1,#n-a,#n-b,#n-o2,#n-l0,#n-l1,#n-l2,#n-l3',{opacity:0},0);
tl.set('#k0,#p1,#p4',{opacity:1},0);tl.set('#k0',{opacity:0.62},0);tl.set('#k1,#k2,#k3,#p2,#p3',{opacity:0},0);['k1','p2','k2','p3','k3'].forEach((id,i)=>tl.fromTo('#'+id,{opacity:0},{opacity:id[0]=='k'?0.62:1,duration:0.4,ease:'power2.out'},0.8+i*0.4));
['n-o1','n-a','n-b','n-o2'].forEach((id,i)=>tl.to('#'+id,{opacity:1,duration:0.3,ease:'none'},1.8+i*0.3));
['n-l0','n-l1','n-l2','n-l3'].forEach((id,i)=>tl.to('#'+id,{opacity:1,duration:0.3,ease:'none'},2.6+i*0.3));
tl.fromTo('.tbl',{opacity:0,x:60},{opacity:1,x:0,duration:0.5,ease:'power3.out'},4.2);
tl.to('#n-l0,#n-l1,#n-l2,#n-l3',{opacity:0,duration:0.3,ease:'none'},9.4);
// 1-DOF demo
tl.to(S,{phi:1.62,duration:2.2,ease:'power2.inOut'},5.0);tl.to(S,{phi:0.85,duration:2.0,ease:'power2.inOut'},7.2);tl.to(S,{phi:1.22,duration:2.0,ease:'power2.inOut'},9.2);
const row=(n,t0,t1)=>{tl.fromTo('#g-h0,#g-h1,#hl0,#hl1,#gA,#l-th',{opacity:0},{opacity:1,duration:0.4,ease:'none'},t0+0.3);if(n>=2)tl.to('#l-a',{opacity:1,duration:0.3,ease:'none'},t0+0.5);
  tl.to('#g-h0,#g-h1,#hl0,#hl1,#gA,#l-th,#l-a',{opacity:0,duration:0.3,ease:'none'},t1-0.45);
  tl.set('#rowhl',{top:230+(n-1)*82},t0);tl.fromTo('#rowhl',{opacity:0},{opacity:1,duration:0.3,ease:'none'},t0+0.2);tl.to('#rowhl',{opacity:0,duration:0.2,ease:'none'},t1-0.3);
  document.querySelectorAll('#r'+n+' .td').forEach((el,i)=>tl.fromTo(el,{opacity:0,y:18},{opacity:1,y:0,duration:0.3,ease:'power3.out'},t0+0.9+i*0.26));};
row(1,9.7,14.7);row(2,14.7,19.7);row(3,19.7,24.7);row(4,24.7,29.7);
// loop closure
tl.fromTo('#r5',{opacity:0},{opacity:1,duration:0.3,ease:'none'},30.1);document.querySelectorAll('#r5 .td').forEach((el,i)=>tl.fromTo(el,{opacity:0,y:18},{opacity:1,y:0,duration:0.3,ease:'power3.out'},30.2+i*0.26));
tl.fromTo('#loop',{opacity:0,y:30},{opacity:1,y:0,duration:0.5,ease:'power3.out'},31.6);
document.querySelectorAll('#loop .ck').forEach((el,i)=>tl.fromTo(el,{scale:0,transformOrigin:'50% 50%'},{scale:1,duration:0.3,ease:'back.out(2)'},33.6+i*0.8));
tl.to(S,{phi:0.95,duration:3,ease:'power1.inOut'},33.5);
[${calls.map(([id, , a, b]) => `['${id}',${a},${b}]`).join(",")}].forEach(c=>callout(c[0],c[1],c[2]));
tl.to(cam,{dp:7,duration:40,ease:'none'},0);
R();window.__timelines['s3']=tl;`;
  }
  [0.6, 1.0, 1.4, 1.8, 2.2, 2.6, 3.0, 3.4].forEach((t) => sfx("pop", t, 0.3));
  sfx("whoosh-short", 4.2, 0.3);
  sfx("servo", 5.0, 0.25);
  sfx("servo", 7.2, 0.25);
  [9.7, 14.7, 19.7, 24.7].forEach((t) => {
    sfx("pop", t + 0.3, 0.4);
    [0, 1, 2, 3, 4].forEach((k) => sfx("click-soft", t + 0.9 + k * 0.26, 0.28));
    sfx("click", t + 3.2, 0.5);
  });
  sfx("pop", 30.1, 0.4);
  sfx("riser", 29.8, 0.25);
  [33.6, 34.4, 35.2].forEach((t) => sfx("click", t, 0.5));
  sfx("sparkle", 35.4, 0.35);
  return { html, dur };
}
