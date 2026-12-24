import { tex } from "./world.js";
export class UI {
  constructor(T, vpOv, panel) {
    this.T = T;
    this.vp = vpOv;
    this.panel = panel;
    this.els = new Map();
    this.cells = [];
  }
  // generic tracked element; opacity from track `${id}.o`, optional translate from `${id}.y`
  el(id, html, css = "", parent = null, cls = "") {
    const e = document.createElement("div");
    e.id = id.replace(/[^\w-]/g, "_");
    e.className = cls;
    e.style.cssText = css + ";opacity:0";
    e.innerHTML = html;
    (parent ?? this.vp).appendChild(e);
    this.els.set(id, e);
    return e;
  }
  pel(id, html, css = "", cls = "") {
    return this.el(id, html, "position:absolute;" + css, this.panel, cls);
  }
  // DH table. rows: array of [alpha, a, d, theta] TeX strings, header generic or specific
  table(id, rows, css = "", o = {}) {
    const hdr = o.hdr ?? ["i", "\\alpha_{i-1}", "a_{i-1}", "d_{i}", "\\theta_{i}"];
    let h = `<table class="dh"><thead><tr>${hdr.map((x, k) => `<th id="${id}_h${k}">${tex(x)}</th>`).join("")}</tr></thead><tbody>`;
    rows.forEach((r, i) => {
      h += `<tr id="${id}_row${i + 1}"><td class="ri" id="${id}_c${i + 1}_0">${tex(o.labels ? o.labels[i] : String(i + 1))}</td>${r.map((c, k) => `<td id="${id}_c${i + 1}_${k + 1}">${tex(c)}</td>`).join("")}</tr>`;
    });
    h += "</tbody></table>";
    const e = this.pel(id, h, css);
    this.tbl = this.tbl || {};
    this.tbl[id] = { n: rows.length, cols: hdr.length };
    return e;
  }
  update(t) {
    const T = this.T;
    for (const [id, e] of this.els) {
      const o = T.get(id + ".o", t, 0);
      e.style.opacity = o;
      e.style.visibility = o < 0.003 ? "hidden" : "visible";
      const y = T.get(id + ".y", t, 0),
        x = T.get(id + ".x", t, 0);
      e.style.transform = x || y ? `translate(${x}px,${y}px)` : "";
    }
    for (const l of this.led || [])
      for (let k = 0; k < l.n; k++)
        document.getElementById(`${l.id}_l${k}`).style.opacity = T.get(`${l.id}.l${k}`, t, 0);
    for (const id in this.tbl || {}) {
      const { n, cols } = this.tbl[id];
      for (let i = 1; i <= n; i++) {
        const ro = T.get(`${id}.row${i}`, t, 1);
        const r = document.getElementById(`${id}_row${i}`);
        r.style.opacity = ro;
        r.style.visibility = ro < 0.003 ? "hidden" : "visible";
        for (let k = 0; k < cols; k++) {
          const c = document.getElementById(`${id}_c${i}_${k}`);
          const hl = T.get(`${id}.hl${i}_${k}`, t, 0);
          c.style.background =
            hl > 0.003 ? `rgba(245,184,61,${(0.3 * hl).toFixed(3)})` : "transparent";
          c.style.boxShadow =
            hl > 0.003 ? `inset 0 0 0 2px rgba(245,184,61,${hl.toFixed(3)})` : "none";
          c.style.color = hl > 0.5 ? "#FFE3A3" : "";
        }
      }
      for (let k = 0; k < cols; k++) {
        const c = document.getElementById(`${id}_h${k}`);
        const hl = T.get(`${id}.hh${k}`, t, 0);
        c.style.background =
          hl > 0.003 ? `rgba(245,184,61,${(0.3 * hl).toFixed(3)})` : "transparent";
        c.style.boxShadow =
          hl > 0.003 ? `inset 0 0 0 2px rgba(245,184,61,${hl.toFixed(3)})` : "none";
      }
    }
  }
}
const NUM = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const COLI = { alpha: 1, a: 2, d: 3, theta: 4 };
// highlight table cells exactly at the onset of each spoken parameter (times come straight from timeline_sync)
export function autoHL(T, tblId, plist, o = {}) {
  const hold = o.hold ?? 1.1;
  for (const p of plist) {
    const m = p.spoken.match(
      /^(alpha|a|d|theta) (zero|one|two|three|four|five|six|i minus one|i|n minus one)$/,
    );
    if (!m) continue;
    const col = COLI[m[1]];
    let idx = NUM[m[2]];
    if (idx === undefined) {
      if (!o.generic) continue;
      idx = null;
    }
    const row = idx === null ? null : col <= 2 ? idx + 1 : idx;
    const key = idx === null ? `${tblId}.hh${col}` : `${tblId}.hl${row}_${col}`;
    if (T.lastT(key) > p.start_sec - 0.05) continue;
    T.to(key, p.start_sec - 0.03, p.start_sec + 0.02, 1, "lin");
    T.to(key, p.end_sec + hold, p.end_sec + hold + 0.5, o.keep ? 0.5 : 0, "io");
  }
}
