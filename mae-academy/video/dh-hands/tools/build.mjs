import { writeFileSync, mkdirSync } from "node:fs";
import { cues, cue, SFX_DUR } from "./lib.mjs";
import { buildS1, S1_DUR } from "./s1.mjs";
const plan = [["s1", buildS1, S1_DUR]];
for (const m of ["s2", "s3", "s4"]) {
  try {
    const x = await import(`./${m}.mjs`);
    plan.push([m, x[`build${m.toUpperCase()}`], x[`${m.toUpperCase()}_DUR`]]);
  } catch (e) {
    if (e.code !== "ERR_MODULE_NOT_FOUND") throw e;
  }
}
process.chdir(new URL("..", import.meta.url).pathname);
mkdirSync("compositions", { recursive: true });
let t = 0;
const hosts = [];
for (const [id, fn, dur] of plan) {
  const r = fn(t);
  if (Math.abs(r.dur - dur) > 1e-6) throw new Error(`${id}: planned ${dur} built ${r.dur}`);
  writeFileSync(`compositions/${id}.html`, r.html);
  if (t > 0) cue("whoosh-short", t - 0.12, 0.45);
  hosts.push(
    `  <div id="${id}" class="clip" data-composition-id="${id}" data-composition-src="compositions/${id}.html" data-start="${t}" data-duration="${dur}" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080"></div>`,
  );
  t = +(t + dur).toFixed(3);
}
const total = t,
  sorted = cues.filter((c) => c.t >= 0 && c.t < total).sort((a, b) => a.t - b.t),
  lanes = [];
const audio = sorted.map((c, i) => {
  const dur = Math.min(SFX_DUR[c.name], +(total - c.t).toFixed(2));
  let lane = lanes.findIndex((e) => e <= c.t + 0.001);
  if (lane < 0) {
    lane = lanes.length;
    lanes.push(0);
  }
  lanes[lane] = c.t + dur;
  return `  <audio id="sfx-${i + 1}" class="clip" data-start="${c.t}" data-duration="${dur}" data-track-index="${10 + lane}" data-volume="${c.vol}" src="assets/sfx/${c.name}.mp3"></audio>`;
});
writeFileSync(
  "index.html",
  `<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=1920, height=1080">
<title>Modified DH - Two Hands</title>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{margin:0;width:1920px;height:1080px;overflow:hidden;background:#F8FAFC}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="1920" data-height="1080">
${hosts.join("\n")}
${audio.join("\n")}
</div>
<script>
const tl = gsap.timeline({ paused: true });
window.__timelines["main"] = tl;
tl.seek(0);
</script>
</body>
</html>
`,
);
console.log("built", total, "s;", sorted.length, "cues");
