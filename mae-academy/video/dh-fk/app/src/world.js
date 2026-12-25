import * as THREE from "three";
import katex from "katex";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
// Full-bleed stage: the 3D viewport IS the 1920x1080 frame. Z is up in the world.
export const VW = 1920,
  VH = 1080;
export const COL = { X: 0x2563eb, Y: 0xdc2626, Z: 0x16a34a };
export const HEX = {
  X: "#2563EB",
  Y: "#DC2626",
  Z: "#16A34A",
  Zt: "#15803D",
  ink: "#0F172A",
  amber: "#B45309",
};
export const tex = (s, display = false) =>
  katex.renderToString(s, { throwOnError: true, displayMode: display, output: "html" });
// Every mathematical symbol on screen goes through KaTeX.
// ptx("X_{i-1}") sets the whole string as math; ptx("joint $i$") sets only the $...$ parts, the rest stays Poppins.
const clean = (x) =>
  x
    .replace(/−/g, "-")
    .replace(/\\circ/g, "^\\circ")
    .replace(/°/g, "^\\circ");
export const ptx = (s) =>
  s.includes("$") ? s.replace(/\$([^$]+)\$/g, (_, m) => tex(clean(m))) : tex(clean(s));
const GREEK = { α: "\\alpha", θ: "\\theta", φ: "\\varphi", σ: "\\sigma", π: "\\pi" };
const atom = (c) => GREEK[c] ?? c;
// Safety net for hand-written HTML / SVG: subscripted symbols, {frames} and $...$ become KaTeX before they reach the DOM
export const typeset = (h) =>
  h
    .replace(
      /<text x="([\d.]+)" y="([\d.]+)"([^>]*)>(⊗ |⊙ )?([A-Za-zα-ω])<tspan[^>]*>([^<]+)<\/tspan><\/text>/g,
      (_, x, y, at, op, c, sb) => {
        const col = at.match(/fill="([^"]+)"/)?.[1] ?? "#15803D";
        return `<foreignObject x="${x}" y="${+y - 27}" width="58" height="34" style="overflow:visible"><div style="font-size:26px;line-height:1.3;white-space:nowrap;color:${col}">${tex((op ? (op[0] === "⊗" ? "\\otimes\\," : "\\odot\\,") : "") + `${atom(c)}_{${clean(sb)}}`)}</div></foreignObject>`;
      },
    )
    .replace(/([A-Za-zα-ω])<sub>([^<]+)<\/sub>/g, (_, c, x) => tex(`${atom(c)}_{${clean(x)}}`))
    .replace(/\$([^$]+)\$/g, (_, m) => tex(clean(m)))
    .replace(/(?<![\w\\])\{([0-9A-Za-z][−+\-0-9a-z]*)\}/g, (_, x) => tex(`\\{${clean(x)}\\}`));
const FWD0 = new THREE.Vector3(0, 0, -1);
export const viewQ = (fwd, up) => {
  const f = new THREE.Vector3(...fwd).normalize(),
    u = new THREE.Vector3(...up).normalize();
  const r = new THREE.Vector3().crossVectors(f, u).normalize(),
    uu = new THREE.Vector3().crossVectors(r, f).normalize();
  const q = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(r, uu, f.clone().negate()),
  );
  return [q.x, q.y, q.z, q.w];
};
// Named orthographic views (script table). fwd = look direction; screen right = fwd x up.
export const VIEWS = {
  A: { fwd: [-1, 0, 0], up: [0, 0, 1], name: "VIEW A" }, // camera on +X0, Z0 up, +Y0 right
  Btop: { fwd: [0, 0, -1], up: [0, 1, 0], name: "TOP" }, // right +X0, up +Y0
  Bbot: { fwd: [0, 0, 1], up: [0, -1, 0], name: "BOTTOM" }, // right +X0, up -Y0
  Bleft: { fwd: [0, -1, 0], up: [0, 0, 1], name: "LEFT (+Y₀)" }, // right -X0, up +Z0
};
export const vq = (k) => viewQ(VIEWS[k].fwd, VIEWS[k].up);
export const orbitQ = (azDeg, elDeg) => {
  const a = (azDeg * Math.PI) / 180,
    e = (elDeg * Math.PI) / 180;
  return viewQ([-Math.cos(e) * Math.cos(a), -Math.cos(e) * Math.sin(a), -Math.sin(e)], [0, 0, 1]);
};
export const FOV0 = 30;

// studio backdrop: #F8FAFC with a soft radial vignette
function backdrop() {
  const c = document.createElement("canvas");
  c.width = 960;
  c.height = 540;
  const g = c.getContext("2d"),
    r = g.createRadialGradient(480, 235, 60, 480, 270, 640);
  r.addColorStop(0, "#FFFFFF");
  r.addColorStop(0.45, "#F8FAFC");
  r.addColorStop(1, "#DDE5EF");
  g.fillStyle = r;
  g.fillRect(0, 0, 960, 540);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// architectural ground grid that vanishes with distance from the camera target
const gridMat = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      c: { value: new THREE.Vector2() },
      rad: { value: 3 },
      op: { value: 1 },
      dpr: { value: window.devicePixelRatio || 1 },
    },
    vertexShader:
      "varying vec2 w; void main(){ vec4 p=modelMatrix*vec4(position,1.0); w=p.xy; gl_Position=projectionMatrix*viewMatrix*p; }",
    fragmentShader: `varying vec2 w; uniform vec2 c; uniform float rad; uniform float op; uniform float dpr;
      float ln(vec2 p,float s,float t){ vec2 q=p/s; vec2 d=fwidth(q)*dpr; vec2 a=abs(fract(q-0.5)-0.5)/max(d,vec2(1e-6)); vec2 k=clamp(t-a,0.0,1.0)*clamp(1.0-d*2.2,0.0,1.0); return max(k.x,k.y); }
      void main(){ float f=1.0-smoothstep(0.25,1.0,length(w-c)/rad); float g=max(ln(w,0.2,1.0)*0.35, ln(w,1.0,1.5)*0.8); gl_FragColor=vec4(0.58,0.66,0.76,g*f*op*0.75); }`,
  });

export function createWorld(T, host, labelHost) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(window.devicePixelRatio || 1); // 2 for the 4K master: native 3840 x 2160, not an upscale
  renderer.setSize(VW, VH);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = backdrop();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  // 3-point rig: warm key (shadow), cool fill, white rim
  const key = new THREE.DirectionalLight(0xfff3e2, 1.9),
    KEY = new THREE.Vector3(3, -4, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.01;
  key.shadow.radius = 5;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xc6dbff, 0.7);
  fill.position.set(-5, -2, 2.5);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  rim.position.set(1, 6, 3);
  scene.add(fill, rim);
  for (const l of [key, fill, rim]) l.layers.enable(1);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.ShadowMaterial({ opacity: 0.2 }),
  );
  ground.receiveShadow = true;
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), gridMat());
  ground.renderOrder = -3;
  grid.renderOrder = -2;
  scene.add(ground, grid);
  T.def("gnd.z", -0.4);
  T.def("gnd.o", 1);
  const persp = new THREE.PerspectiveCamera(FOV0, VW / VH, 0.05, 20000),
    ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.05, 2000);
  let cam = persp;
  const info = { ortho: false, fwd: new THREE.Vector3(), h: 2, p: 1, wpp: 0.002 };
  function updateCamera(t) {
    const tgt = new THREE.Vector3(...T.get("cam.tgt", t, [0, 0, 0])),
      h = T.get("cam.h", t, 2),
      p = Math.max(T.get("cam.p", t, 1), 0);
    const quat = new THREE.Quaternion(...T.get("cam.q", t)).normalize();
    // damped orbital parallax (about 6 degrees peak to peak) in perspective holds only; orthographic views stay locked
    const amp = Math.min(Math.max((p - 0.5) / 0.5, 0), 1) * (Math.PI / 180);
    if (amp > 0)
      quat.multiply(
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler(
            1.1 * Math.sin((2 * Math.PI * t) / 11) * amp,
            2.9 * Math.sin((2 * Math.PI * t) / 14 + 1) * amp,
            0,
          ),
        ),
      );
    const fwd = FWD0.clone().applyQuaternion(quat);
    info.fwd.copy(fwd);
    info.h = h;
    info.p = p;
    info.wpp = (2 * h) / VH;
    const asp = VW / VH;
    if (p <= 0.004) {
      cam = ortho;
      info.ortho = true;
      Object.assign(ortho, { left: -h * asp, right: h * asp, top: h, bottom: -h });
      ortho.position.copy(tgt).addScaledVector(fwd, -60);
      ortho.quaternion.copy(quat);
      ortho.updateProjectionMatrix();
    } else {
      cam = persp;
      info.ortho = false;
      const dist = h / Math.tan((FOV0 * Math.PI) / 360) / p;
      persp.fov = (2 * Math.atan(h / dist) * 180) / Math.PI;
      persp.near = Math.max(dist - 60, 0.05);
      persp.far = dist + 60;
      persp.position.copy(tgt).addScaledVector(fwd, -dist);
      persp.quaternion.copy(quat);
      persp.updateProjectionMatrix();
    }
    cam.updateMatrixWorld(true);
    const gz = T.get("gnd.z", t);
    ground.position.set(tgt.x, tgt.y, gz);
    grid.position.set(tgt.x, tgt.y, gz + 0.0005);
    grid.material.uniforms.c.value.set(tgt.x, tgt.y);
    grid.material.uniforms.rad.value = Math.max(h * 3.4, 1.4);
    grid.material.uniforms.op.value = T.get("gnd.o", t);
    ground.material.opacity = (0.04 + 0.16 * p) * T.get("gnd.o", t); // no displaced silhouettes in orthographic views
    const s = Math.max(h * 2.1, 1.2);
    key.position.copy(tgt).addScaledVector(KEY, 1.5);
    key.target.position.copy(tgt);
    Object.assign(key.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 30 });
    key.shadow.camera.updateProjectionMatrix();
  }
  const _v = new THREE.Vector3();
  const project = (v) => {
    _v.copy(v).project(cam);
    return { x: (_v.x * 0.5 + 0.5) * VW, y: (-_v.y * 0.5 + 0.5) * VH, vis: Math.abs(_v.z) < 1 };
  };
  // ---- pill badges with a deterministic screen-space collision resolver ----
  const labels = [],
    pins = [];
  let pending = [],
    obst = [],
    keep = [],
    on = 1;
  const leaders = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  leaders.setAttribute("width", VW);
  leaders.setAttribute("height", VH);
  leaders.style.cssText = "position:absolute;left:0;top:0;pointer-events:none";
  labelHost.appendChild(leaders);
  function label(html, css = "", o = {}) {
    html = typeset(html);
    const el = document.createElement("div");
    el.className = "lb " + (o.cls ?? "");
    el.style.cssText = css + ";opacity:0";
    el.innerHTML = html;
    Object.assign(el, { _html: html, _mk: o.mk ?? null, _i: labels.length });
    labelHost.appendChild(el);
    labels.push(el);
    return el;
  }
  function place(el, v, op, dx = 0, dy = 0) {
    el.style.opacity = 0;
    op *= on;
    if (op < 0.02) return;
    const s = project(v);
    if (s.vis) pending.push({ el, ax: s.x, ay: s.y, x: s.x + dx, y: s.y + dy, op });
  }
  // exact (unresolved) screen marker, e.g. a target reticle
  function pin(html) {
    const el = document.createElement("div");
    el.style.cssText = "position:absolute;left:0;top:0;opacity:0";
    el.innerHTML = html;
    labelHost.appendChild(el);
    pins.push(el);
    return (v, op, sc = 1) => {
      op *= on;
      el.style.opacity = op;
      if (op < 0.01) return;
      const s = project(v);
      el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-50%) scale(${sc.toFixed(3)})`;
    };
  }
  const obstacle = (v, r = 16) => {
    const s = project(v);
    if (s.vis) obst.push({ x: s.x, y: s.y, r });
  };
  function push(a, kx, ky, kw, kh) {
    const cx = kx + kw / 2,
      cy = ky + kh / 2,
      ox = (a.w + kw) / 2 - Math.abs(a.x - cx),
      oy = (a.h + kh) / 2 - Math.abs(a.y - cy);
    if (ox <= 0 || oy <= 0) return false;
    if (oy <= ox) a.y += (a.y >= cy ? 1 : -1) * (oy + 0.5);
    else a.x += (a.x >= cx ? 1 : -1) * (ox + 0.5);
    return true;
  }
  function flush() {
    const L = pending;
    pending = [];
    for (const a of L) a.group = [a];
    // merge coincident same-axis tags: Z0 and Z1 at one point -> "Z0, Z1"
    for (let i = 0; i < L.length; i++) {
      const a = L[i];
      if (a.hidden || !a.el._mk || a.op < 0.6) continue;
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j];
        if (b.hidden || b.el._mk !== a.el._mk || b.op < 0.6) continue;
        if (Math.hypot(a.ax - b.ax, a.ay - b.ay) < 18) {
          a.group.push(b);
          b.hidden = true;
        }
      }
    }
    const V = L.filter((q) => !q.hidden);
    for (const q of V) {
      const html =
        q.group.length > 1
          ? q.group.map((g) => g.el._html).join('<i class="sep">,</i> ')
          : q.el._html;
      if (q.el._cur !== html) {
        q.el.innerHTML = html;
        q.el._cur = html;
      }
      q.w = q.el.offsetWidth + 12;
      q.h = q.el.offsetHeight + 10;
    }
    for (let it = 0; it < 80; it++) {
      let moved = false;
      for (let i = 0; i < V.length; i++)
        for (let j = i + 1; j < V.length; j++) {
          const a = V[i],
            b = V[j],
            ox = (a.w + b.w) / 2 - Math.abs(a.x - b.x),
            oy = (a.h + b.h) / 2 - Math.abs(a.y - b.y);
          if (ox <= 0 || oy <= 0) continue;
          moved = true;
          if (oy <= ox) {
            const d = (a.y <= b.y ? -1 : 1) * (oy / 2 + 0.5);
            a.y += d;
            b.y -= d;
          } else {
            const d = (a.x <= b.x ? -1 : 1) * (ox / 2 + 0.5);
            a.x += d;
            b.x -= d;
          }
        }
      for (const a of V) {
        for (const o of obst) moved = push(a, o.x - o.r, o.y - o.r, 2 * o.r, 2 * o.r) || moved;
        for (const k of keep) moved = push(a, ...k) || moved;
        a.x = Math.min(Math.max(a.x, a.w / 2 + 10), VW - a.w / 2 - 10);
        a.y = Math.min(Math.max(a.y, a.h / 2 + 10), VH - a.h / 2 - 10);
      }
      if (!moved) break;
    }
    for (const q of V) q.y = Math.min(q.y, 916 - q.h / 2); // the caption band is never entered
    let ln = "";
    for (const q of V) {
      q.el.style.opacity = q.op;
      q.el.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-50%)`;
      const d = Math.hypot(q.x - q.ax, q.y - q.ay);
      if (d > q.h / 2 + 34) {
        const ux = (q.ax - q.x) / d,
          uy = (q.ay - q.y) / d,
          t = Math.min(
            (q.w - 12) / 2 / Math.max(Math.abs(ux), 1e-3),
            (q.h - 10) / 2 / Math.max(Math.abs(uy), 1e-3),
          );
        ln += `<line x1="${q.ax.toFixed(1)}" y1="${q.ay.toFixed(1)}" x2="${(q.x + ux * t).toFixed(1)}" y2="${(q.y + uy * t).toFixed(1)}" stroke="#475569" stroke-width="2" opacity="${q.op}"/><circle cx="${q.ax.toFixed(1)}" cy="${q.ay.toFixed(1)}" r="4" fill="#475569" opacity="${q.op}"/>`;
      }
    }
    leaders.innerHTML = ln;
    obst = [];
  }
  // The ground only has to be shaded where a shadow can land: fit it to the casters projected along the key light.
  const fitGround = () => {
    ground.visible = true;
    if (window.__fullGround) return ground.scale.set(1, 1, 1);
    scene.updateMatrixWorld();
    const c = new THREE.Vector3(),
      gz = ground.position.z;
    let x0 = Infinity,
      x1 = -Infinity,
      y0 = Infinity,
      y1 = -Infinity;
    scene.traverseVisible((o) => {
      if (!o.castShadow || !o.geometry) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const b = o.geometry.boundingSphere,
        k = (c.copy(b.center).applyMatrix4(o.matrixWorld).z - gz) / KEY.z,
        r = b.radius * o.matrixWorld.getMaxScaleOnAxis() * 1.2 + 0.06 * info.h + 0.05,
        x = c.x - KEY.x * k,
        y = c.y - KEY.y * k;
      x0 = Math.min(x0, x - r);
      x1 = Math.max(x1, x + r);
      y0 = Math.min(y0, y - r);
      y1 = Math.max(y1, y + r);
    });
    if (x1 < x0) return void (ground.visible = false);
    ground.position.set((x0 + x1) / 2, (y0 + y1) / 2, gz);
    ground.scale.set((x1 - x0) / 60, (y1 - y0) / 60, 1);
  };
  return {
    renderer,
    scene,
    info,
    updateCamera,
    project,
    cards: () => keep,
    label,
    place,
    pin,
    flush,
    obstacle,
    labels: (v) => (on = v),
    keepOut: (k) => (keep = k),
    // x0..x1 = horizontal slice of the frame to draw (wipe transitions draw two time states)
    render: (x0 = 0, x1 = VW) => {
      if (window.__noDraw) return; // layout QA measures geometry and DOM only
      fitGround();
      renderer.setScissorTest(x0 > 0 || x1 < VW);
      renderer.setScissor(x0, 0, x1 - x0, VH);
      renderer.clear();
      // pass 1: bodies and ground; pass 2: frame triads and annotations, always readable on top of the metal
      cam.layers.set(0);
      renderer.render(scene, cam);
      const bg = scene.background;
      scene.background = null;
      cam.layers.set(1);
      renderer.clearDepth();
      renderer.shadowMap.autoUpdate = false;
      renderer.render(scene, cam);
      renderer.shadowMap.autoUpdate = true;
      scene.background = bg;
      cam.layers.set(0);
    },
  };
}
