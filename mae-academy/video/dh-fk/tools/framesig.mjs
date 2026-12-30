// Fingerprints the complete visual state of every frame (3D scene, camera, materials, line geometry, DOM) without drawing it.
// Two frames with the same fingerprint are the same picture, so capture.mjs draws only the first of them.
// usage: node tools/framesig.mjs [fps=60] [pages=4] -> qa/frame_reps.json: for frame k, the first frame of its run of identical frames
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const signature = () => {
  if (window.__sig) return window.__sig();
  const w = window.__world,
    F = new Float32Array(1),
    U = new Uint32Array(F.buffer);
  const geo = new WeakMap();
  const root = document.getElementById("root");
  window.__sig = () => {
    let a = 0x811c9dc5,
      b = 0x9e3779b9;
    const u = (x) => {
      a = Math.imul(a ^ x, 0x01000193) >>> 0;
      b = (Math.imul(b ^ (x + 0x7f4a7c15), 0x5bd1e995) ^ (b >>> 15)) >>> 0;
    };
    const f = (x) => {
      F[0] = x;
      u(U[0]);
    };
    const val = (v) => {
      if (typeof v === "number") f(v);
      else if (typeof v === "boolean") u(v ? 1 : 2);
      else if (v?.isColor) [v.r, v.g, v.b].forEach(f);
      else if (v?.toArray && !v.isTexture) v.toArray().forEach(f);
    };
    const attr = (g) => {
      for (const n in g.attributes) {
        const at = g.attributes[n].isInterleavedBufferAttribute
            ? g.attributes[n].data
            : g.attributes[n],
          c = geo.get(at);
        if (c && c[0] === at.version) {
          u(c[1]);
          continue;
        }
        const arr = at.array,
          s = [a, b];
        a = 1;
        const v = new Uint32Array(arr.buffer, arr.byteOffset, arr.byteLength >> 2);
        for (let i = 0; i < v.length; i++) u(v[i]);
        const h = a;
        [a, b] = s;
        geo.set(at, [at.version, h]);
        u(h);
      }
      u(g.drawRange.start);
      u(g.instanceCount === undefined || g.instanceCount === Infinity ? 0 : g.instanceCount);
    };
    w.scene.traverseVisible((o) => {
      u(o.id);
      o.updateMatrix();
      o.matrix.elements.forEach(f);
      if (o.isLight) {
        val(o.intensity);
        val(o.color);
        o.target?.position.toArray().forEach(f);
      }
      for (const m of o.material ? [].concat(o.material) : []) {
        for (const k of [
          "opacity",
          "color",
          "emissive",
          "emissiveIntensity",
          "linewidth",
          "dashOffset",
          "transparent",
          "depthWrite",
          "roughness",
          "metalness",
        ])
          if (m[k] !== undefined) val(m[k]);
        if (m.uniforms) for (const k in m.uniforms) val(m.uniforms[k].value);
      }
      if (o.geometry) attr(o.geometry);
    });
    const i = w.info;
    for (const k in i) val(i[k]);
    window.__T.get("cam.q", window.__t).forEach(f);
    const s = root.outerHTML;
    for (let k = 0; k < s.length; k++) u(s.charCodeAt(k));
    return a.toString(36) + b.toString(36);
  };
  return window.__sig();
};

const fps = +(process.argv[2] ?? 60),
  P = +(process.argv[3] ?? 4),
  N = Math.ceil(
    JSON.parse(readFileSync("assets/audio/timeline_sync.json", "utf8")).total_sec * fps - 1e-6,
  );
const part = async (k0, k1) => {
  const br = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const p = await br.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(pathToFileURL(resolve("index.html")).href);
  await p.waitForFunction(() => window.__render);
  const out = [];
  for (let k = k0; k < k1; k += 200)
    out.push(
      ...(await p.evaluate(
        ([fn, a, b, fps]) => {
          window.__noDraw = true;
          window.__sigf ??= (0, eval)(fn);
          const r = [];
          for (let k = a; k < b; k++) {
            const t = k / fps;
            window.__render(t);
            // a wipe draws two states at once: never treated as a repeat
            r.push(
              window.__cuts.some((c) => Math.abs(t - c.t) < c.d / 2 + 0.02)
                ? "w" + k
                : window.__sigf(),
            );
          }
          return r;
        },
        [`(${signature})`, k, Math.min(k + 200, k1), fps],
      )),
    );
  await br.close();
  return out;
};
const L = Math.ceil(N / P),
  t0 = Date.now(),
  sig = (
    await Promise.all([...Array(P).keys()].map((i) => part(i * L, Math.min(N, (i + 1) * L))))
  ).flat();
const rep = sig.map((_, k) => k);
for (let k = 1; k < N; k++) if (k % L && sig[k] === sig[k - 1]) rep[k] = rep[k - 1];
const uniq = rep.filter((r, k) => r === k).length;
writeFileSync("qa/frame_reps.json", JSON.stringify({ fps, frames: N, unique: uniq, rep }));
console.log(
  `${N} frames, ${uniq} unique (${((100 * uniq) / N).toFixed(1)} %), ${((Date.now() - t0) / 1000).toFixed(0)} s`,
);
