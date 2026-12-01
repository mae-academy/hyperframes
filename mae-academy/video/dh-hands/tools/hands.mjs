// Hand primitives for the 3D SVG engine. Local hand frame: origin = web between thumb and index,
// thumb along +z, index along +x (exactly 90 deg), palm in the x-z plane, three fingers curled (blobs on the +y side).
export const HANDS = String.raw`
const PALM=[[-1.0,-1.25],[-0.2,-1.25],[0.05,-1.0],[0.05,-0.25],[-0.2,0.05],[-1.0,0.05],[-1.25,-0.25],[-1.25,-1.0]];
const circ=(id,pt,r)=>{const q=P(pt);setD('#'+id,'M'+f1(q[0]-r)+','+f1(q[1])+'a'+r+','+r+' 0 1,0 '+(2*r)+',0a'+r+','+r+' 0 1,0 '+(-2*r)+',0');};
const LOC=(F,lx,ly,lz)=>add(F.o,add(mul(F.x,lx),add(mul(F.y,ly),mul(F.z,lz))));
function drawHand(p,F,k){k=k||1;
  setD('#'+p+'-palm',Dp(PALM.map(q=>P(LOC(F,q[0]*k,0,q[1]*k)))));
  [0,1,2].forEach(i=>circ(p+'-kn'+i,LOC(F,(-0.3-0.36*i)*k,0.2*k,-0.62*k),0.2*k*cam.sc*0.55));
  capsule(p+'-th',LOC(F,0,0,0),LOC(F,0,0,1.7*k));capsule(p+'-ix',LOC(F,0,0,0),LOC(F,1.9*k,0,0));
  circ(p+'-tz',LOC(F,0,0,1.7*k),0.13*k*cam.sc*0.6);circ(p+'-tx',LOC(F,1.9*k,0,0),0.13*k*cam.sc*0.6);
  setAxis(p+'-az',F.o,F.z,3.5*k,30,1.7*k);setAxis(p+'-ax',F.o,F.x,3.6*k,30,1.9*k);}
function arc3(id,c,u,v,r,sw0,sw1){const pts=[];const n=Math.max(2,Math.ceil(Math.abs(sw1-sw0)/(4*DEG)));
  for(let i=0;i<=n;i++){const a=sw0+(sw1-sw0)*i/n;pts.push(P(add(c,mul(add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),r))));}
  if(Math.abs(sw1-sw0)<0.03){setD('#'+id+'-l','');setD('#'+id+'-h','');return null;}
  setD('#'+id+'-l',Lp(pts));const e=pts[pts.length-1],b=pts[pts.length-2],dx=e[0]-b[0],dy=e[1]-b[1],L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L,h=26,nx=-uy,ny=ux;
  setD('#'+id+'-h','M'+f1(e[0]+ux*h*0.6)+','+f1(e[1]+uy*h*0.6)+'L'+f1(e[0]-ux*h*0.4+nx*h*0.5)+','+f1(e[1]-uy*h*0.4+ny*h*0.5)+'L'+f1(e[0]-ux*h*0.4-nx*h*0.5)+','+f1(e[1]-uy*h*0.4-ny*h*0.5)+'Z');return e;}
function dash3(id,p,q){setD('#'+id,seg3(p,q));}
function dim3(id,p,q,off){const o=off||[0,0,0];const a=add(p,o),b=add(q,o);setD('#'+id+'-l',seg3(a,b));setD('#'+id+'-e',seg3(p,a)+seg3(q,b)); }
function placeH(id,pt,dx,dy){const e=sel('#'+id);if(!e)return;const q=P(pt);e.style.left=f1(q[0]+(dx||0))+'px';e.style.top=f1(q[1]+(dy||0))+'px';}
`;
export const handDom = (p, zc, xc) => `<g id="${p}" class="hand">
 <path id="${p}-palm" class="palm"/><path id="${p}-kn0" class="kn"/><path id="${p}-kn1" class="kn"/><path id="${p}-kn2" class="kn"/>
 ${["th", "ix"].map((k) => `<g id="${p}-${k}" fill="none" stroke-linecap="round"><path id="${p}-${k}-o" stroke="#1E293B" stroke-width="40"/><path id="${p}-${k}-t" stroke="#F6DFC0" stroke-width="29"/><path id="${p}-${k}-s" stroke="#FFF3DF" stroke-width="7" opacity=".8"/></g>`).join("")}
 <path id="${p}-tz" fill="${zc}" stroke="#1E293B" stroke-width="3"/><path id="${p}-tx" fill="${xc}" stroke="#1E293B" stroke-width="3"/>
 <g id="${p}-az"><path id="${p}-az-l" fill="none" stroke="${zc}" stroke-width="9" stroke-linecap="round"/><path id="${p}-az-h" fill="${zc}" stroke="${zc}" stroke-width="2" stroke-linejoin="round"/></g>
 <g id="${p}-ax"><path id="${p}-ax-l" fill="none" stroke="${xc}" stroke-width="9" stroke-linecap="round"/><path id="${p}-ax-h" fill="${xc}" stroke="${xc}" stroke-width="2" stroke-linejoin="round"/></g>
</g>`;
export const arcDom = (id, col, w = 7) =>
  `<g id="${id}"><path id="${id}-l" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/><path id="${id}-h" fill="${col}"/></g>`;
export const dashDom = (id, col, w = 6, dash = "16 11") =>
  `<path id="${id}" fill="none" stroke="${col}" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linecap="round"/>`;
export const dimDom = (id, col) =>
  `<g id="${id}"><path id="${id}-e" fill="none" stroke="${col}" stroke-width="3"/><path id="${id}-l" fill="none" stroke="${col}" stroke-width="7" stroke-dasharray="16 11" stroke-linecap="round"/></g>`;
export const HAND_CSS = `.palm{fill:#F6DFC0;stroke:#1E293B;stroke-width:5;stroke-linejoin:round}.kn{fill:#EBCBA2;stroke:#1E293B;stroke-width:4}`;
