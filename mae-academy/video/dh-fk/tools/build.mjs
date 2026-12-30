// Bundles app/src -> dist/app.js, copies fonts/katex/gsap, writes index.html (deterministic composition)
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
const root = resolve(dirname(new URL(import.meta.url).pathname), "..");
process.chdir(root);
const meta = JSON.parse(readFileSync("assets/audio/timeline_sync.json", "utf8"));
const TOTAL = meta.total_sec;
mkdirSync("dist/fonts", { recursive: true });
mkdirSync("dist/katex", { recursive: true });
const nm = "app/node_modules";
const FONTS = [
  ["poppins", "poppins-latin-500-normal"],
  ["poppins", "poppins-latin-600-normal"],
  ["poppins", "poppins-latin-700-normal"],
  ["inter", "inter-greek-500-normal"],
  ["inter", "inter-greek-600-normal"],
];
for (const [p, f] of FONTS)
  cpSync(`${nm}/@fontsource/${p}/files/${f}.woff2`, `dist/fonts/${f}.woff2`);
cpSync(`${nm}/katex/dist/katex.min.css`, "dist/katex/katex.min.css");
cpSync(`${nm}/katex/dist/fonts`, "dist/katex/fonts", { recursive: true });
cpSync(`${nm}/gsap/dist/gsap.min.js`, "dist/gsap.min.js");
// brand assets: assets/brand/logo.png and assets/brand/cover.webp (page 1 of the book, 300 DPI)
mkdirSync("dist/brand", { recursive: true });
const COVER = existsSync("assets/brand/cover.webp");
if (!existsSync("assets/brand/logo.png")) throw new Error("assets/brand/logo.png is missing");
cpSync("assets/brand/logo.png", "dist/brand/logo.png");
if (COVER) cpSync("assets/brand/cover.webp", "dist/brand/cover.webp");
else
  console.warn(
    "WARNING: assets/brand/cover.webp is missing, the title card shows a placeholder (final export refuses this)",
  );
execSync(
  "bun build app/src/entry.js --outfile dist/app.js --target browser --format iife --define __HAS_COVER__=" +
    COVER +
    (process.env.MIN === "0" ? "" : " --minify"),
  { stdio: "inherit" },
);
const css = `
@font-face{font-family:Poppins;font-weight:500;src:url(fonts/poppins-latin-500-normal.woff2)}
@font-face{font-family:Poppins;font-weight:600;src:url(fonts/poppins-latin-600-normal.woff2)}
@font-face{font-family:Poppins;font-weight:700;src:url(fonts/poppins-latin-700-normal.woff2)}
@font-face{font-family:PGreek;font-weight:500;src:url(fonts/inter-greek-500-normal.woff2)}
@font-face{font-family:PGreek;font-weight:600 700;src:url(fonts/inter-greek-600-normal.woff2)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1920px;height:1080px;overflow:hidden;background:#F8FAFC;font-family:Poppins,PGreek,sans-serif;font-weight:500;color:#0F172A}
#root{position:relative;width:1920px;height:1080px;background:#F8FAFC;overflow:hidden}
#gl,#lbl,#ov{position:absolute;left:0;top:0;width:1920px;height:1080px}#gl canvas{display:block}
#lbl,#ov{pointer-events:none}
sub{font-size:.68em;vertical-align:baseline;position:relative;top:.28em;letter-spacing:0;line-height:0}
.lb{position:absolute;left:0;top:0;white-space:nowrap;font-size:24px;font-weight:700;line-height:1.2;padding:4px 14px 5px;border:1.5px solid rgba(15,23,42,.14);border-radius:999px;background:rgba(255,255,255,.95);box-shadow:0 3px 10px rgba(15,23,42,.14)}
.lb.an{border-color:currentColor}.lb .sep{font-style:normal}
.lb.big{font-size:28px;padding:7px 22px 8px}
#mode{position:absolute;left:36px;top:30px;padding:9px 20px 10px;border-radius:999px;background:#0F172A;color:#fff;font-size:19px;font-weight:600;letter-spacing:.06em;box-shadow:0 6px 18px rgba(15,23,42,.18);white-space:nowrap}
#mode b{color:#38BDF8;padding:0 3px}#mode sub{letter-spacing:0}
#wipe{position:absolute;left:0;top:0;width:80px;height:1080px;opacity:0;background:linear-gradient(90deg,rgba(14,165,233,0) 0,rgba(14,165,233,.28) 49%,#0EA5E9 49%,#0EA5E9 51%,rgba(14,165,233,.28) 51%,rgba(14,165,233,0) 100%)}
#cap{position:absolute;left:50%;bottom:28px;transform:translateX(-50%);max-width:1280px;width:max-content;text-align:center;font-size:28px;line-height:1.38;font-weight:500;padding:14px 28px;border-radius:18px;background:rgba(15,23,42,.90);border:1px solid rgba(255,255,255,.12);color:#fff;opacity:0;text-wrap:balance}
#cap span{white-space:nowrap}
.card{background:rgba(255,255,255,.84);backdrop-filter:blur(16px);border:1px solid rgba(15,23,42,.10);border-radius:16px;box-shadow:0 12px 32px rgba(15,23,42,.08),0 2px 6px rgba(15,23,42,.05);padding:22px 28px 24px;font-size:26px}
.ct{font-weight:600;font-size:18px;letter-spacing:.07em;text-transform:uppercase;color:#0369A1;margin-bottom:12px;display:flex;justify-content:space-between;gap:16px;white-space:nowrap}
.ct em{font-style:normal;color:#B45309;letter-spacing:0;text-transform:none}
.ln{padding:7px 14px;margin:0 -14px;border-radius:8px;white-space:nowrap}
.katex{font-size:1.1em;line-height:1.2;text-transform:none;letter-spacing:0}
.lb .katex .mathnormal,.lb .katex .mathit{font-family:KaTeX_Math;font-weight:700;font-style:italic}
#cap .katex,#mode .katex{line-height:1}#mode .katex{font-size:1.2em}
#wm{position:absolute;top:22px;right:28px;z-index:90;width:88px;height:68px;border-radius:20px;overflow:hidden;opacity:0;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.52);backdrop-filter:blur(18px) saturate(170%);border:1px solid rgba(255,255,255,.78);box-shadow:inset 0 1px 1px rgba(255,255,255,.9),0 0 0 1px rgba(15,23,42,.06),0 8px 22px rgba(15,23,42,.14)}
#wm img{height:50px;display:block;position:relative}
#wm_liq{position:absolute;inset:-20px;opacity:0;background:radial-gradient(circle at 35% 40%,rgba(186,230,253,.75),rgba(186,230,253,0) 45%),radial-gradient(circle at 68% 62%,rgba(221,214,254,.65),rgba(221,214,254,0) 42%);filter:blur(5px)}
#wm_iri{position:absolute;inset:-10px 0;opacity:0;background:linear-gradient(90deg,rgba(255,255,255,0) 20%,rgba(186,230,253,.55) 40%,rgba(255,255,255,.98) 50%,rgba(251,207,232,.5) 60%,rgba(255,255,255,0) 80%)}
.split{position:absolute;left:959px;top:96px;width:2px;height:812px;background:linear-gradient(180deg,rgba(3,105,161,0),rgba(3,105,161,.45) 12%,rgba(3,105,161,.45) 88%,rgba(3,105,161,0))}
.free{font-weight:600}
.eqn{font-size:28px;white-space:nowrap}
.num{font-variant-numeric:tabular-nums}
.dim{color:#475569}
table.dh{border-collapse:collapse;width:100%;font-size:27px;text-align:center}
table.dh th{color:#334155;font-weight:500;padding:9px 6px;border-bottom:2px solid #CBD5E1;position:relative}
table.dh td{padding:9px 6px;border-bottom:1px solid rgba(15,23,42,.09);position:relative;border-radius:8px}
table.dh tr:last-child td{border-bottom:0}
table.dh i{position:absolute;inset:0;border:3px solid #F59E0B;border-radius:14px;opacity:0;pointer-events:none}
.mx{display:inline-grid;position:relative;gap:14px 26px;padding:12px 24px;justify-items:center;align-items:center;white-space:nowrap}
.mx::before,.mx::after{content:"";position:absolute;top:0;bottom:0;width:13px;border:3px solid #0F172A}
.mx::before{left:0;border-right:0}.mx::after{right:0;border-left:0}
.mbox{align-self:stretch;justify-self:stretch;margin:-6px -11px;border:3px solid;border-radius:10px;opacity:0}
`;
writeFileSync("dist/style.css", css);
writeFileSync(
  "index.html",
  `<!doctype html>
<html lang="en" dir="ltr"><head><meta charset="UTF-8"><meta name="viewport" content="width=1920, height=1080"><title>Forward Kinematics of Robotic Manipulators</title>
<link rel="stylesheet" href="dist/katex/katex.min.css"><link rel="stylesheet" href="dist/style.css"><script src="dist/gsap.min.js"></script></head>
<body><div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1920" data-height="1080" data-fps="60">
<div id="gl"></div><div id="lbl"></div><div id="wipe" data-layout-allow-overflow></div><div id="ov"></div><div id="mode"></div>
<audio id="vo" class="clip" data-start="0" data-duration="${TOTAL}" data-track-index="2" data-volume="1" src="assets/audio/master_vo_v4.wav"></audio>
</div><script src="dist/app.js"></script>
<script>
// single paused root timeline: seeking it calls the pure function render(t)
window.__timelines = window.__timelines || {};
const S = { t: 0 }, tl = gsap.timeline({ paused: true });
tl.to(S, { t: ${TOTAL}, duration: ${TOTAL}, ease: "none", onUpdate: () => window.__render?.(S.t) }, 0);
window.__timelines["main"] = tl;
</script></body></html>
`,
);
console.log("built index.html, total", TOTAL, "s");
