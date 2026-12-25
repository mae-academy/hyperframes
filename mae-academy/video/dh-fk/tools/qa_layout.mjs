// usage: node tools/qa_layout.mjs out_dir step [t0 t1]  -> frames + DOM layout findings (label overlaps, panel overlaps/overflow, viewport clipping of labels)
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const [out, step = "1.5", a = "0", b = "391"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const br = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
const p = await br.newPage({ viewport: { width: 1920, height: 1080 } });
p.on("pageerror", (e) => console.log("PAGEERR", e.message));
await p.goto("file://" + resolve("index.html"));
await p.waitForFunction(() => window.__render, null, { timeout: 30000 });
await p.evaluate(() => document.fonts.ready);
const findings = [];
for (let t = +a; t <= +b; t += +step) {
  const r = await p.evaluate((t) => {
    window.__render(t);
    const vis = (e) =>
      +getComputedStyle(e).opacity > 0.15 && getComputedStyle(e).visibility !== "hidden";
    const R = (e) => e.getBoundingClientRect();
    const hit = (A, B, pad = 2) =>
      A.left < B.right - pad &&
      B.left < A.right - pad &&
      A.top < B.bottom - pad &&
      B.top < A.bottom - pad;
    const f = [];
    const lbs = [...document.querySelectorAll(".lb")].filter(vis);
    for (let i = 0; i < lbs.length; i++)
      for (let j = i + 1; j < lbs.length; j++)
        if (hit(R(lbs[i]), R(lbs[j])))
          f.push([
            "label-overlap",
            lbs[i].textContent.slice(0, 12),
            lbs[j].textContent.slice(0, 12),
          ]);
    const cap = [...document.querySelectorAll("#vp > div")].find((e) => e.style.maxWidth === "72%");
    if (cap && +cap.style.opacity > 0.5)
      for (const l of lbs)
        if (hit(R(l), R(cap), 0)) f.push(["label-under-caption", l.textContent.slice(0, 12)]);
    for (const l of lbs) {
      const q = R(l);
      if (q.left < 0 || q.right > 1300 || q.top < 0 || q.bottom > 1080)
        f.push(["label-clipped", l.textContent.slice(0, 12)]);
    }
    const panel = document.getElementById("panel"),
      pr = R(panel);
    const kids = [...panel.children].filter(vis);
    for (const k of kids) {
      const q = R(k);
      if (
        q.left < pr.left - 1 ||
        q.right > pr.right + 1 ||
        q.top < pr.top - 1 ||
        q.bottom > pr.bottom + 1
      )
        f.push(["panel-overflow", k.id || k.className, Math.round(q.bottom - pr.bottom)]);
      if (k.scrollWidth > k.clientWidth + 2)
        f.push(["panel-hclip", k.id, k.scrollWidth - k.clientWidth]);
    }
    for (let i = 0; i < kids.length; i++)
      for (let j = i + 1; j < kids.length; j++)
        if (hit(R(kids[i]), R(kids[j]), 3))
          f.push(["panel-overlap", kids[i].id || "step", kids[j].id || "step"]);
    const ov = [...document.querySelectorAll("#ov > div")].filter(vis);
    for (const e of ov) {
      const q = R(e);
      if (q.right > 1300 || q.left < 0) f.push(["ov-clipped", e.id || e.className]);
    }
    return f;
  }, t);
  await p.screenshot({ path: `${out}/t${t.toFixed(1).replace(".", "_")}.png` });
  for (const x of r) findings.push({ t, x });
}
await br.close();
writeFileSync(`${out}/layout.json`, JSON.stringify(findings, null, 1));
const by = {};
for (const f of findings) by[f.x[0]] = (by[f.x[0]] || 0) + 1;
console.log("findings", findings.length, by);
