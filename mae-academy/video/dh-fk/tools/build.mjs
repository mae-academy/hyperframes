// Bundles app/src -> dist/app.js, copies fonts/katex/gsap, writes index.html (deterministic composition)
import { execSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
const root = resolve(dirname(new URL(import.meta.url).pathname), "..");
process.chdir(root);
const meta = JSON.parse(readFileSync("assets/audio/timeline_sync.json", "utf8"));
const TOTAL = meta.total_sec;
mkdirSync("dist/fonts", { recursive: true });
mkdirSync("dist/katex", { recursive: true });
const nm = "app/node_modules";
for (const f of ["inter-latin-400-normal", "inter-latin-600-normal", "inter-latin-700-normal"])
  cpSync(`${nm}/@fontsource/inter/files/${f}.woff2`, `dist/fonts/${f}.woff2`);
for (const f of [
  "ibm-plex-sans-latin-400-normal",
  "ibm-plex-sans-latin-500-normal",
  "ibm-plex-sans-latin-600-normal",
])
  cpSync(`${nm}/@fontsource/ibm-plex-sans/files/${f}.woff2`, `dist/fonts/${f}.woff2`);
cpSync(`${nm}/katex/dist/katex.min.css`, "dist/katex/katex.min.css");
cpSync(`${nm}/katex/dist/fonts`, "dist/katex/fonts", { recursive: true });
cpSync(`${nm}/gsap/dist/gsap.min.js`, "dist/gsap.min.js");
execSync(
  "bun build app/src/entry.js --outfile dist/app.js --target browser --format iife" +
    (process.env.MIN === "0" ? "" : " --minify"),
  { stdio: "inherit" },
);
const css = `
@font-face{font-family:Inter;font-weight:400;src:url(fonts/inter-latin-400-normal.woff2)}
@font-face{font-family:Inter;font-weight:600;src:url(fonts/inter-latin-600-normal.woff2)}
@font-face{font-family:Inter;font-weight:700;src:url(fonts/inter-latin-700-normal.woff2)}
@font-face{font-family:"IBM Plex Sans";font-weight:400;src:url(fonts/ibm-plex-sans-latin-400-normal.woff2)}
@font-face{font-family:"IBM Plex Sans";font-weight:500;src:url(fonts/ibm-plex-sans-latin-500-normal.woff2)}
@font-face{font-family:"IBM Plex Sans";font-weight:600;src:url(fonts/ibm-plex-sans-latin-600-normal.woff2)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1920px;height:1080px;overflow:hidden;background:#0A0E17;font-family:"IBM Plex Sans",Inter,sans-serif;color:#E6EDF7}
#root{position:relative;width:1920px;height:1080px;background:#0A0E17}
#vp{position:absolute;left:0;top:0;width:1300px;height:1080px;overflow:hidden;background:
 linear-gradient(rgba(56,189,248,.05) 1px,transparent 1px) 0 0/54px 54px,linear-gradient(90deg,rgba(56,189,248,.05) 1px,transparent 1px) 0 0/54px 54px,#0A0E17}
#gl,#lbl,#ov{position:absolute;left:0;top:0;width:1300px;height:1080px}#gl canvas{display:block}
#lbl,#ov{pointer-events:none}
#panel{position:absolute;left:1328px;top:24px;width:568px;height:1032px;background:#0F1624;border:1px solid #24324B;border-radius:14px;overflow:hidden}
.lb{position:absolute;left:0;top:0;white-space:nowrap;font-size:30px;font-weight:500;text-shadow:0 0 6px #0A0E17,0 0 3px #0A0E17;will-change:transform}
.lb .katex{font-size:1em}.dot{font-size:34px;margin-right:6px;vertical-align:middle}.dotl{vertical-align:middle}
.badge{position:absolute;left:28px;top:24px;padding:9px 18px;border:1px solid #38BDF8;border-radius:999px;background:rgba(15,22,36,.92);font:600 24px "IBM Plex Sans";color:#E6EDF7;letter-spacing:.02em}
.badge .katex{font-size:1.02em}
table.dh{border-collapse:collapse;width:100%;font-size:30px;text-align:center}
table.dh th{font-weight:600;color:#7C8BA3;padding:10px 6px;border-bottom:1px solid #24324B}
table.dh td{padding:11px 6px;border-bottom:1px solid #182236;transition:none}
table.dh td.ri{color:#7C8BA3}
.ptitle{font:600 21px "IBM Plex Sans";letter-spacing:.12em;text-transform:uppercase;color:#38BDF8}
.psub{font:500 25px "IBM Plex Sans";color:#E6EDF7}
.cap{position:absolute;left:28px;bottom:28px;padding:12px 22px;border-left:4px solid #F5B83D;background:rgba(15,22,36,.92);font:500 27px "IBM Plex Sans";color:#E6EDF7}
.card{position:absolute;padding:18px 22px;border:1px solid #24324B;border-radius:12px;background:#121B2C;font-size:27px}
.eq{font-size:34px}.eqs{font-size:28px}
.title{font:700 60px Inter;letter-spacing:-.01em;line-height:1.1}
.flow{font:500 30px "IBM Plex Sans"}
`;
writeFileSync("dist/style.css", css);
writeFileSync(
  "index.html",
  `<!doctype html>
<html lang="en" dir="ltr"><head><meta charset="UTF-8"><meta name="viewport" content="width=1920, height=1080"><title>Forward Kinematics of Robotic Manipulators</title>
<link rel="stylesheet" href="dist/katex/katex.min.css"><link rel="stylesheet" href="dist/style.css"><script src="dist/gsap.min.js"></script></head>
<body><div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1920" data-height="1080" data-fps="60">
<div id="vp"><div id="gl"></div><div id="lbl"></div><div id="ov"></div></div><div id="panel"></div>
<audio id="vo" class="clip" data-start="0" data-duration="${TOTAL}" data-track-index="2" data-volume="1" src="assets/audio/master_vo.wav"></audio>
</div><script src="dist/app.js"></script></body></html>
`,
);
console.log("built index.html, total", TOTAL, "s");
