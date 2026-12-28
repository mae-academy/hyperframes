// Page builder: pastel light field + drifting orbs, a WebGL canvas (three.js), one Liquid Glass card, a 2D canvas on top for text and curves.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { C, BT, css, glass, ORBS } from "../_liquid/lib.mjs";
const W = 1080,
  H = 1920;
export const CARD = { x: 70, y: 1150, w: 940, h: 310 };

const THREE_VERSION = "0.185.1";
// three.js is taken from npm on the first build instead of being committed (assets/three/ is ignored)
function fetchThree(to) {
  const want = [
    ["build/three.module.min.js", "three.module.min.js"],
    ["build/three.core.min.js", "three.core.min.js"],
    ["examples/jsm/environments/RoomEnvironment.js", "addons/environments/RoomEnvironment.js"],
    ["LICENSE", "Three-LICENSE.txt"],
  ];
  if (want.every(([, name]) => fs.existsSync(path.join(to, name)))) return;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "three-"));
  execFileSync("npm", ["pack", `three@${THREE_VERSION}`, "--silent"], { cwd: tmp });
  execFileSync("tar", ["-xzf", `three-${THREE_VERSION}.tgz`], { cwd: tmp });
  for (const [from, name] of want) {
    fs.mkdirSync(path.dirname(path.join(to, name)), { recursive: true });
    fs.copyFileSync(path.join(tmp, "package", from), path.join(to, name));
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}

export function buildPage({ dir, title, DUR, cfg, sched }) {
  const here = new URL("./", dir),
    f = (p) => new URL(p, here);
  fetchThree(fileURLToPath(f("./assets/three/")));
  const common = fs.readFileSync(new URL("../_liquid/cv_common.js", import.meta.url), "utf8");
  const anim = fs.readFileSync(f("./anim.js"), "utf8");
  fs.writeFileSync(f("./assets/sched.json"), JSON.stringify(Object.assign({ dur: DUR }, sched)));
  const extraOrbs = [
    ["o4", -80, 1380, 620, "255,70,120,.40"],
    ["o5", -120, 700, 620, "0,136,255,.36"],
    ["o6", 640, 60, 600, "176,38,255,.30"],
  ]
    .map(
      ([id, x, y, s, c]) =>
        `<div class="orb" id="${id}" style="left:${x}px;top:${y}px;width:${s}px;height:${s}px;background:radial-gradient(closest-side,rgba(${c}),rgba(${c.split(",").slice(0, 3).join(",")},0))"></div>`,
    )
    .join("\n");
  const field = `<style>
@font-face{font-family:Inter;font-weight:600;src:url(assets/inter/inter-latin-600-normal.woff2) format("woff2")}
@font-face{font-family:Inter;font-weight:800;src:url(assets/inter/inter-latin-800-normal.woff2) format("woff2")}
#root{background-image:radial-gradient(1300px 1000px at 0% 0%,#FFD3E4 0%,rgba(255,211,228,0) 62%),radial-gradient(1200px 1000px at 100% 38%,#D5CCFF 0%,rgba(213,204,255,0) 60%),radial-gradient(1300px 900px at 20% 100%,#C9E4FF 0%,rgba(201,228,255,0) 62%),linear-gradient(#FAF8FF,#EDF2FF)!important}
#cv,#gl{position:absolute;left:0;top:0;width:${W}px;height:${H}px}</style>`;
  const orbs = ORBS(W, H)
    .split("\n")
    .map((l, i) => l.replace('class="orb"', `class="orb" id="o${i + 1}"`))
    .join("\n");
  const page = (gsapSrc) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=${W}, height=${H}"><title>${title}</title>
<style>${css(W, H)}</style>${field}
<script type="importmap">{"imports":{"three":"./assets/three/three.module.min.js","three/addons/":"./assets/three/addons/"}}</script></head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="${W}" data-height="${H}" data-fps="60">
<div id="orbs" data-layout-ignore>${orbs}
${extraOrbs}</div>
<canvas id="gl" data-layout-allow-overflow data-layout-ignore></canvas>
${glass("card", CARD.x, CARD.y, CARD.w, CARD.h, 56)}
<canvas id="cv" data-layout-allow-overflow data-layout-ignore></canvas>
<audio id="sfx" class="clip" src="assets/sfx.wav" data-start="0" data-duration="${DUR}" data-track-index="2" data-volume="1"></audio>
</div>
<script src="${gsapSrc}"></script>
<script>window.__CFG = ${JSON.stringify(Object.assign({ DUR, COL: C, BT, CARD }, cfg))};
${common}</script>
<script type="module">
${anim}</script></body></html>
`;
  fs.writeFileSync(
    f("./index.html"),
    page("https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"),
  );
  fs.mkdirSync(f("./dist/"), { recursive: true });
  fs.writeFileSync(f("./dist/index.html"), page("vendor/gsap/gsap.min.js"));
  const lib = (p) => new URL(p, import.meta.url);
  fs.cpSync(lib("../_liquid/vendor/gsap/"), f("./dist/vendor/gsap/"), { recursive: true });
  for (const to of ["./dist/assets/fonts/", "./assets/fonts/"])
    fs.cpSync(lib("../_liquid/fonts/"), f(to), { recursive: true });
  for (const d of ["three", "inter"])
    fs.cpSync(f(`./assets/${d}/`), f(`./dist/assets/${d}/`), { recursive: true });
  if (fs.existsSync(f("./assets/sfx.wav")))
    fs.copyFileSync(f("./assets/sfx.wav"), f("./dist/assets/sfx.wav"));
  fs.copyFileSync(f("./assets/sched.json"), f("./dist/assets/sched.json"));
  console.log("built index.html + dist/");
}
