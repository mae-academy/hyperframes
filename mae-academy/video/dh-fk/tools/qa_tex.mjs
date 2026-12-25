// Gate C (code part): no mathematical symbol may be plain text. Walks every text node of the page over the whole film
// (cards, 3D pills, captions, camera badge, inset SVGs) and lists symbols found outside KaTeX.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const err = [];
p.on("pageerror", (e) => err.push(e.message));
await p.goto(pathToFileURL(resolve("index.html")).href);
await p.waitForFunction(() => window.__render).catch(() => {});
if (err.length) {
  console.log("PAGE ERROR", err);
  process.exit(1);
}
const r = await p.evaluate(() => {
  window.__noDraw = true;
  const bad = new Map(),
    // allowed: D-H, D-H lettering, VIEW A/B/C, 3D, "a" as an article, R.P.Y inside words
    strip = (s) =>
      s
        .replace(/D-H/g, "")
        .replace(/VIEW [ABC]/g, "")
        .replace(/3D/g, "")
        .replace(/Eq\. [\d.]+[ab]?/g, "")
        .replace(/^\s*m,?\s*$/, "") /* unit: metre */
        .replace(/©|·/g, " "),
    sym = /[α-ωΑ-Ω⊥∥⊙⊗≈≡]|\{[^}]*\}|(?<![A-Za-z.])[B-Zb-z](?![A-Za-z.])|[₀-₉ᵢ]/;
  let n = 0,
    katex = 0;
  const scan = (t) => {
    const w = document.createTreeWalker(document.getElementById("root"), NodeFilter.SHOW_TEXT);
    for (let e; (e = w.nextNode()); ) {
      if (e.parentElement.closest(".katex")) {
        katex++;
        continue;
      }
      if (e.parentElement.closest("script,style")) continue;
      n++;
      const s = strip(e.data);
      const el = e.parentElement;
      if (el.tagName === "sub" || el.tagName === "SUB" || sym.test(s)) {
        const k = (el.closest("[id]")?.id ?? "?") + " | " + e.data.trim().slice(0, 70);
        if (!bad.has(k)) bad.set(k, t);
      }
    }
    if (document.querySelector(".katex-error")) bad.set("katex-error", t);
  };
  for (let t = 0; t < 391.3; t += 0.5) {
    window.__render(t);
    scan(t);
  }
  return { nodes: n, katex, bad: [...bad].map(([k, t]) => [t, k]) };
});
writeFileSync("qa/latex.json", JSON.stringify(r, null, 1));
console.log(
  `text nodes checked ${r.nodes}, KaTeX nodes ${r.katex}, plain-text math ${r.bad.length}`,
);
r.bad.forEach((x) => console.log("  ", x.join("  ")));
await b.close();
process.exit(r.bad.length || err.length ? 1 : 0);
