import M from "../../assets/audio/timeline_sync.json";
export const meta = M;
export const TOTAL = M.total_sec;
export const scene = (s) => M.scenes.find((x) => x.scene === s);
export const blk = (id) => M.blocks.find((b) => b.block === id);
export const words = (id) => M.words.filter((w) => w.block === id);
export const params = (id) => M.parameters.filter((p) => p.block === id);
export const snaps = (id) =>
  M.pauses
    .filter((p) => p.block === id && p.snap.length)
    .map((p) => ({ t0: p.snap_t0, t1: p.snap_t1 }))
    .sort((a, b) => a.t0 - b.t0);
// V4 re-order: absolute times in the scenes are written on the V3.5 clock; clock("S7")(287.16) is that instant now.
// Shifts are whole frames and come from the audio manifest, so picture and voice always move together.
export const clock = (s) => (t) => t + M.shift_frames[s] / M.fps;
// start time of picture cut "02b", "03b", ...
export const cutAt = (id) => M.cuts.find((c) => c[0] === id)[1];
const tk = (s) => s.toLowerCase().split(/\s+/).filter(Boolean);
// first time a spoken phrase (consecutive words in a block) starts; nth occurrence
export function phrase(id, text, nth = 0) {
  const ws = words(id),
    p = tk(text);
  let c = 0;
  for (let i = 0; i + p.length <= ws.length; i++) {
    if (p.every((w, j) => ws[i + j].word === w)) {
      if (c++ === nth) return { t0: ws[i].t0, t1: ws[i + p.length - 1].t1 };
    }
  }
  throw new Error(`phrase "${text}" #${nth} not in ${id}`);
}
import SIL from "../../assets/audio/silences.json";
export const SHORT = []; // camera moves that had to use a natural pause shorter than the nominal 0.6 s (no marked diamond in the PDF)
// a camera-move window inside measured silence, starting at/after tMin and ending before tMax; shrinks (>=0.2 s) to fit short natural pauses
export function win(tMin, dur = 0.6, tMax = 1e9) {
  let best = null;
  for (const [a, b] of SIL) {
    const s = Math.max(a + 0.03, tMin),
      e = Math.min(b - 0.03, tMax);
    if (e - s >= dur) return { t0: s, t1: s + dur };
    if (e - s >= 0.2 && !best) best = { t0: s, t1: e };
  }
  if (best) {
    SHORT.push({ tMin, got: +(best.t1 - best.t0).toFixed(2) });
    return best;
  }
  throw new Error(`no silent window >=0.2s in [${tMin}, ${tMax}]`);
}
