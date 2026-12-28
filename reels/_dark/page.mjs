// Shared builder for the dark high-contrast reels (1080x1920, 30 fps, canvas-drawn).
//   build({ dir: import.meta.url, title, DUR, cfg })   inlines common.js + the reel's anim.js
// Writes index.html + dist/ (dist is what gets linted / rendered), reusing the GSAP and KaTeX fonts kept next to this file.
import fs from "node:fs";
const W = 1080,
  H = 1920;
export function build({ dir, title, DUR, cfg }) {
  const here = new URL("./", dir),
    f = (p) => new URL(p, here),
    kit = new URL("./", import.meta.url);
  const common = fs.readFileSync(new URL("./common.js", import.meta.url), "utf8");
  const anim = fs.readFileSync(f("./anim.js"), "utf8");
  const faces = ["Main-Regular", "Main-Bold", "Main-Italic", "Math-Italic"]
    .map((n) => {
      const [fam, st] = n.split("-");
      return `@font-face{font-family:KaTeX_${fam};src:url(assets/fonts/KaTeX_${n}.woff2) format("woff2");font-weight:${st === "Bold" ? 700 : 400};font-style:${st === "Italic" ? "italic" : "normal"}}`;
    })
    .join("\n");
  const hasSfx = fs.existsSync(f("./assets/sfx.wav"));
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=${W}, height=${H}"><title>${title}</title>
<style>${faces}
*{margin:0;padding:0}html,body{width:${W}px;height:${H}px;overflow:hidden;background:#0A0A10}
#root,#cv{position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden}</style></head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="${W}" data-height="${H}" data-fps="30">
<canvas id="cv" data-layout-allow-overflow data-layout-ignore></canvas>
${hasSfx ? `<audio id="sfx" class="clip" src="assets/sfx.wav" data-start="0" data-duration="${DUR}" data-track-index="2" data-volume="1"></audio>` : ""}
</div>
<script src="vendor/gsap/gsap.min.js"></script>
<script>window.__CFG = ${JSON.stringify(Object.assign({ DUR }, cfg))};
${common}
${anim}</script></body></html>
`;
  fs.mkdirSync(f("./assets/"), { recursive: true });
  fs.writeFileSync(f("./assets/sched.json"), JSON.stringify({ dur: DUR }));
  fs.mkdirSync(f("./dist/assets/fonts/"), { recursive: true });
  fs.cpSync(new URL("./vendor/gsap/", kit), f("./dist/vendor/gsap/"), { recursive: true });
  for (const n of ["Main-Regular", "Main-Bold", "Main-Italic", "Math-Italic"])
    fs.copyFileSync(
      new URL(`./fonts/KaTeX_${n}.woff2`, kit),
      f(`./dist/assets/fonts/KaTeX_${n}.woff2`),
    );
  if (hasSfx) fs.copyFileSync(f("./assets/sfx.wav"), f("./dist/assets/sfx.wav"));
  fs.writeFileSync(f("./dist/index.html"), html);
  fs.writeFileSync(f("./.gitignore"), "out/\ndist/\nassets/sfx.wav\n");
  console.log("built dist/index.html");
}
