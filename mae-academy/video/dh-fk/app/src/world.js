import * as THREE from "three";
import katex from "katex";
export const VW = 1300,
  VH = 1080;
export const COL = { X: 0x3b82f6, Y: 0xef4444, Z: 0x22c55e };
export const HEX = {
  X: "#3B82F6",
  Y: "#EF4444",
  Z: "#22C55E",
  ink: "#E6EDF7",
  dim: "#7C8BA3",
  amber: "#F5B83D",
  cyan: "#38BDF8",
  panel: "#0F1624",
  line: "#24324B",
};
export const tex = (s, display = false) =>
  katex.renderToString(s, { throwOnError: true, displayMode: display, output: "html" });
const FWD0 = new THREE.Vector3(0, 0, -1);
export const viewQ = (fwd, up) => {
  const f = new THREE.Vector3(...fwd).normalize(),
    u = new THREE.Vector3(...up).normalize();
  const r = new THREE.Vector3().crossVectors(f, u).normalize(),
    uu = new THREE.Vector3().crossVectors(r, f).normalize();
  const m = new THREE.Matrix4().makeBasis(r, uu, f.clone().negate());
  const q = new THREE.Quaternion().setFromRotationMatrix(m);
  return [q.x, q.y, q.z, q.w];
};
// Named views (script table). fwd = look direction; right/up on screen follow from fwd x up.
export const VIEWS = {
  A: { fwd: [-1, 0, 0], up: [0, 0, 1], name: "View A \u00b7 down X" }, // camera on +X0, Z0 up, +Y0 right
  Btop: { fwd: [0, 0, -1], up: [0, 1, 0], name: "View B \u00b7 top" }, // right +X0, up +Y0
  Bbot: { fwd: [0, 0, 1], up: [0, -1, 0], name: "View B \u00b7 bottom" }, // right +X0, up -Y0
  Bleft: { fwd: [0, -1, 0], up: [0, 0, 1], name: "View B \u00b7 left (+Y0)" }, // right -X0, up +Z0
};
export const vq = (k) => viewQ(VIEWS[k].fwd, VIEWS[k].up);
export const orbitQ = (azDeg, elDeg) => {
  const a = (azDeg * Math.PI) / 180,
    e = (elDeg * Math.PI) / 180;
  return viewQ([-Math.cos(e) * Math.cos(a), -Math.cos(e) * Math.sin(a), -Math.sin(e)], [0, 0, 1]);
};

export function createWorld(T, host, labelHost) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(VW, VH);
  renderer.setClearColor(0x0a0e17, 1);
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 1.15));
  const dl = new THREE.DirectionalLight(0xffffff, 1.4);
  dl.position.set(3, -4, 6);
  scene.add(dl);
  const FOV0 = 30,
    persp = new THREE.PerspectiveCamera(FOV0, VW / VH, 0.05, 20000),
    ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.05, 2000);
  let cam = persp;
  const info = { ortho: false, fwd: new THREE.Vector3(), h: 2 };
  function updateCamera(t) {
    const tgt = new THREE.Vector3(...T.get("cam.tgt", t, [0, 0, 0])),
      h = T.get("cam.h", t, 2),
      p = Math.max(T.get("cam.p", t, 1), 0),
      q = T.get("cam.q", t);
    const quat = new THREE.Quaternion(...q).normalize(),
      fwd = FWD0.clone().applyQuaternion(quat);
    info.fwd.copy(fwd);
    info.h = h;
    if (p <= 0.004) {
      cam = ortho;
      info.ortho = true;
      ortho.left = -h * (VW / VH);
      ortho.right = h * (VW / VH);
      ortho.top = h;
      ortho.bottom = -h;
      ortho.position.copy(tgt).addScaledVector(fwd, -60);
      ortho.quaternion.copy(quat);
      ortho.updateProjectionMatrix();
    } else {
      cam = persp;
      info.ortho = false;
      const D0 = h / Math.tan((FOV0 * Math.PI) / 360),
        dist = D0 / p;
      persp.fov = (2 * Math.atan(h / dist) * 180) / Math.PI;
      persp.near = Math.max(dist - 200, 0.05);
      persp.far = dist + 200;
      persp.position.copy(tgt).addScaledVector(fwd, -dist);
      persp.quaternion.copy(quat);
      persp.updateProjectionMatrix();
    }
    cam.updateMatrixWorld(true);
  }
  const _v = new THREE.Vector3();
  const project = (v) => {
    _v.copy(v).project(cam);
    return {
      x: (_v.x * 0.5 + 0.5) * VW,
      y: (-_v.y * 0.5 + 0.5) * VH,
      z: _v.z,
      vis: _v.z > -1 && _v.z < 1,
    };
  };
  // HTML labels positioned from 3D points
  function label(html, css = "") {
    const el = document.createElement("div");
    el.className = "lb";
    el.style.cssText = css;
    el.innerHTML = html;
    el.style.opacity = 0;
    labelHost.appendChild(el);
    return el;
  }
  function place(el, v, op, dx = 0, dy = 0) {
    const s = project(v);
    if (op < 0.02 || !s.vis) {
      el.style.opacity = 0;
      return;
    }
    el.style.opacity = op;
    el.style.transform = `translate(${(s.x + dx).toFixed(1)}px,${(s.y + dy).toFixed(1)}px) translate(-50%,-50%)`;
  }
  return {
    renderer,
    scene,
    get cam() {
      return cam;
    },
    info,
    updateCamera,
    project,
    label,
    place,
    render: () => renderer.render(scene, cam),
  };
}
