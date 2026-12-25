// QA A3 (code part): camera moves vs speech, highlight onsets vs manifest. Reads the actual tracks the renderer plays.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
const SIL = JSON.parse(readFileSync("assets/audio/silences.json"));
import { resolve } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const M = JSON.parse(readFileSync("assets/audio/timeline_sync.json"));
const b = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto("file://" + resolve("index.html"));
await p.waitForFunction(() => window.__T, null, { timeout: 30000 });
const tracks = await p.evaluate(() =>
  Object.fromEntries(
    [...window.__T.m.entries()].map(([k, v]) => [
      k,
      v.filter((x) => x[0] > -1e8).map((x) => [x[0], Array.isArray(x[1]) ? x[1] : x[1]]),
    ]),
  ),
);
await b.close();
const res = { moves: [], speechInMove: [], hl: { keys: 0, offManifest: [], uncovered: [] } };
// camera moves: intervals between consecutive keys whose value changes, on cam.q / cam.tgt / cam.h
const same = (a, b) =>
  Array.isArray(a) ? a.every((x, i) => Math.abs(x - b[i]) < 1e-9) : Math.abs(a - b) < 1e-9;
const iv = [];
for (const k of ["cam.q", "cam.tgt", "cam.h", "cam.p"]) {
  const ks = tracks[k] || [];
  for (let i = 1; i < ks.length; i++)
    if (!same(ks[i][1], ks[i - 1][1]) && ks[i][0] > ks[i - 1][0] + 1e-6)
      iv.push([ks[i - 1][0], ks[i][0], k]);
}
iv.sort((a, b) => a[0] - b[0]);
const merged = [];
for (const [a, bb] of iv) {
  const l = merged[merged.length - 1];
  if (l && a <= l[1] + 1e-6) l[1] = Math.max(l[1], bb);
  else merged.push([a, bb]);
}
res.moves = merged.map(([a, bb]) => [+a.toFixed(3), +bb.toFixed(3)]);
const long = merged.filter(([a, bb]) => bb - a > 3);
res.notSilent = [];
for (const [a, bb] of merged) {
  if (bb - a > 3) continue; // slow orbits specified by the script, not ◆ snaps
  let cov = 0;
  for (const [sa, sb] of SIL) cov += Math.max(0, Math.min(bb, sb) - Math.max(a, sa));
  if (bb - a - cov > 0.02)
    res.notSilent.push({
      t0: +a.toFixed(2),
      t1: +bb.toFixed(2),
      speechOverlap_s: +(bb - a - cov).toFixed(2),
    });
}
for (const [a, bb] of merged) {
  const hits = M.words.filter((w) => w.t0 < bb - 0.01 && w.t1 > a + 0.01);
  if (hits.length)
    res.speechInMove.push({
      t0: +a.toFixed(2),
      t1: +bb.toFixed(2),
      words: hits.map((w) => w.word).join(" "),
    });
}
// highlights: any track ".hl" key onset must coincide with a manifest parameter start (+-50 ms); every parameter in a table scene should have one
const onsets = [];
for (const [k, ks] of Object.entries(tracks))
  if (/\.hl\d+_\d+$/.test(k))
    for (let i = 1; i < ks.length; i++)
      if (ks[i][1] > 0.5 && ks[i - 1][1] <= 0.5) onsets.push(ks[i][0] - 0.06); // cells reach full highlight 60 ms after the spoken onset
res.hl.keys = onsets.length;
const starts = M.parameters.map((p) => p.start_sec);
for (const t of onsets)
  if (!starts.some((s) => Math.abs(s - t) < 0.06)) res.hl.offManifest.push(+t.toFixed(3));
for (const pr of M.parameters)
  if (!onsets.some((t) => Math.abs(t - pr.start_sec) < 0.06))
    res.hl.uncovered.push({ block: pr.block, spoken: pr.spoken, t: +pr.start_sec.toFixed(2) });
writeFileSync("qa/qa_sync.json", JSON.stringify(res, null, 1));
console.log(
  "camera moves:",
  res.moves.length,
  "long (>3 s, orbits):",
  long.map((x) => x.map((y) => +y.toFixed(1)).join("-")).join(", "),
);
console.log(
  "moves (<=3 s) with audible speech inside window (energy map):",
  res.notSilent.length,
  JSON.stringify(res.notSilent),
);
console.log("moves overlapping PocketSphinx word spans:", res.speechInMove.length);
res.speechInMove.forEach((x) => console.log("  ", x.t0, x.t1, x.words));
console.log(
  "highlight onsets:",
  res.hl.keys,
  "off-manifest:",
  res.hl.offManifest.length,
  "parameters without highlight:",
  res.hl.uncovered.length,
);
