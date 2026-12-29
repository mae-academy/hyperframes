// Dusk sky dome, cloud deck under the aircraft, image-based lighting and the sun/key/fill lights.
import * as THREE from "./three.module.min.js";

const SUN = new THREE.Vector3(-0.45, 0.05, -0.89).normalize(); // low, just outside the hook frame

export const seed = { value: [0, 0, 1] }; // frame offset x, y and grain cell (= supersampling)

const skyMaterial = (grain = 0) =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { sun: { value: SUN }, seed, grain: { value: grain } },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 sun; uniform vec3 seed; uniform float grain; varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 zenith = vec3(0.0015, 0.002, 0.007), mid = vec3(0.003, 0.006, 0.028), low = vec3(0.022, 0.010, 0.050);
        vec3 col = mix(low, mid, smoothstep(0.0, 0.14, h));
        col = mix(col, zenith, smoothstep(0.12, 0.45, h));
        float s = max(dot(d, sun), 0.0);
        float band = exp(-abs(h - 0.015) * 24.0);
        col += band * (vec3(0.17, 0.028, 0.085) * (0.30 + 0.70 * pow(s, 3.0)) + vec3(0.30, 0.10, 0.03) * pow(s, 14.0));
        col += vec3(1.0, 0.45, 0.22) * pow(s, 900.0) * 1.1;
        col = mix(col, vec3(0.010, 0.008, 0.028), smoothstep(0.0, -0.10, h));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // ~1.7 % film grain dithers the sky gradient against 8-bit banding; the seed follows the frame number
        gl_FragColor.rgb += grain * (fract(sin(dot(floor(gl_FragCoord.xy / seed.z) + seed.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.034;
      }`,
  });

const cloudMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { sun: { value: SUN }, seed, grain: { value: 1 } },
    vertexShader: `varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    // value-noise fbm: deterministic, no textures
    fragmentShader: `uniform vec3 sun; uniform vec3 seed; uniform float grain; varying vec3 vW;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
      void main() {
        vec2 p = vW.xz * 0.028;
        float n = fbm(p + fbm(p * 0.7));
        float cover = smoothstep(0.34, 0.72, n);
        float lit = clamp((n - fbm(p + fbm(p * 0.7) + normalize(sun.xz) * 0.16)) * 4.0 + 0.45, 0.0, 1.0);
        vec3 shade = vec3(0.012, 0.012, 0.045), mid = vec3(0.030, 0.018, 0.070), rim = vec3(0.24, 0.065, 0.11);
        vec3 col = mix(shade, mid, smoothstep(0.0, 0.6, lit));
        col = mix(col, rim, smoothstep(0.55, 1.0, lit) * cover);
        vec3 v = vW - cameraPosition;
        float dist = length(v);
        float haze = smoothstep(120.0, 850.0, dist);
        float s = max(dot(normalize(vec3(v.x, 0.0, v.z)), normalize(vec3(sun.x, 0.0, sun.z))), 0.0);
        col = mix(col, vec3(0.022, 0.010, 0.048) + vec3(0.11, 0.03, 0.035) * pow(s, 8.0), haze);
        gl_FragColor = vec4(col, max(cover, 0.55) * (1.0 - smoothstep(700.0, 1100.0, dist)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // ~1.7 % film grain dithers the sky gradient against 8-bit banding; the seed follows the frame number
        gl_FragColor.rgb += grain * (fract(sin(dot(floor(gl_FragCoord.xy / seed.z) + seed.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.034;
      }`,
  });

export function buildEnvironment(renderer, scene) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1500, 64, 48), skyMaterial(1)));
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), cloudMaterial());
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = -26;
  scene.add(deck);

  // reflections: the same sky plus soft boxes that draw long highlights on the paint and chrome
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), skyMaterial()));
  const softbox = (color, k, w, h, x, y, z) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(k),
        side: THREE.DoubleSide,
      }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  softbox(0xcfdcff, 2.2, 40, 7, 4, 22, 14);
  softbox(0xffffff, 1.1, 26, 5, 24, 6, 20);
  softbox(0x0088ff, 1.2, 22, 8, 30, -4, -6);
  softbox(0xb026ff, 1.3, 30, 9, -26, -6, 8);
  softbox(0xff5a78, 1.4, 30, 3, -20, 1, -22);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, 0.02).texture;

  const light = (color, k, x, y, z) => {
    const l = new THREE.DirectionalLight(color, k);
    l.position.set(x, y, z);
    scene.add(l);
  };
  light(0xff8a70, 3.2, SUN.x, 0.25, SUN.z); // sunset rim
  light(0xdfe8ff, 1.5, 0.5, 0.8, 0.7); // key
  light(0x7a4dff, 0.9, -0.2, -0.7, 0.6); // bounce from the clouds
}
