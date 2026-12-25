import { tex, ptx, typeset } from "./world.js";
const sid = (s) => s.replace(/[^\w-]/g, "_");
const px = (v) => (typeof v === "number" ? v + "px" : v);
// Floating spatial UI: frosted-glass cards that enter (rise + fade + 0.96 -> 1 scale) only while referenced.
export class UI {
  constructor(T, host) {
    Object.assign(this, { T, host, els: new Map(), tbl: {}, texts: [], lists: [] });
  }
  el(id, html, css = "", cls = "") {
    const e = document.createElement("div");
    e.id = sid(id);
    e.className = cls;
    e.style.cssText = "position:absolute;" + css + ";opacity:0;visibility:hidden";
    e.innerHTML = typeset(html);
    this.host.appendChild(e);
    this.els.set(id, e);
    this.T.def(id + ".o", 0);
    return e;
  }
  // o: {x | r (right inset), y | b, w, t (title), c (extra class), css}
  card(id, html, o = {}) {
    // the top 96 px on the right belong to the logo
    const right =
      o.x === undefined || o.w === undefined || px(o.x).endsWith("%") || o.x + o.w > 1780;
    if (right && o.b === undefined) o = { ...o, y: Math.max(o.y ?? 104, 104) };
    const pos = [
      o.x !== undefined ? `left:${px(o.x)}` : `right:${px(o.r ?? 48)}`,
      o.b !== undefined ? `bottom:${px(o.b)}` : `top:${px(o.y ?? 96)}`,
      o.w ? `width:${px(o.w)}` : "",
      o.css ?? "",
    ];
    return this.el(
      id,
      (o.t
        ? `<div class="ct">${o.t.replace(/^(?!<span)(.*?)(?=<em|$)/, "<span>$1</span>")}</div>`
        : "") + html,
      pos.join(";"),
      "card " + (o.c ?? ""),
    );
  }
  // DH table card; rows = [alpha, a, d, theta] TeX strings
  table(id, rows, o = {}) {
    const hdr = ["i", "\\alpha_{i-1}", "a_{i-1}", "d_{i}", "\\theta_{i}"],
      cell = (tag, i, k, h) => `<${tag} id="${sid(id)}_c${i}_${k}"><i></i>${h}</${tag}>`;
    const h = `<table class="dh"><thead><tr>${hdr.map((x, k) => cell("th", 0, k, tex(x))).join("")}</tr></thead><tbody>${rows
      .map(
        (r, i) =>
          `<tr id="${sid(id)}_r${i + 1}">${cell("td", i + 1, 0, tex(o.labels ? o.labels[i] : String(i + 1)))}${r.map((c, k) => cell("td", i + 1, k + 1, tex(c))).join("")}</tr>`,
      )
      .join("")}</tbody></table>`;
    const e = this.card(id, h, { w: 560, ...o });
    this.tbl[id] = { n: rows.length, e };
    for (let i = 1; i <= rows.length; i++) this.T.def(`${id}.row${i}`, o.shown ? 1 : 0);
    return e;
  }
  // card of lines that slide in one by one (.l0, .l1 ... tracks) and can be highlighted (.h0 ...)
  list(id, lines, o = {}) {
    const e = this.card(
      id,
      lines.map((x, k) => `<div class="ln" id="${sid(id)}_l${k}">${x}</div>`).join(""),
      o,
    );
    this.lists.push({ id, n: lines.length, e });
    lines.forEach((_, k) => this.T.def(`${id}.l${k}`, o.shown ? 1 : 0));
    return e;
  }
  line(id, k, t, t1, hold = 0.6) {
    const T = this.T;
    if (T.last(`${id}.l${k}`) < 1) T.to(`${id}.l${k}`, t - 0.12, t + 0.2, 1, "cb");
    if (t1 === undefined || T.lastT(`${id}.h${k}`) > t - 0.05) return;
    T.to(`${id}.h${k}`, t - 0.03, t + 0.08, 1, "lin");
    T.to(`${id}.h${k}`, t1 + hold, t1 + hold + 0.35, 0);
  }
  // text that changes on a schedule: [[t, html], ...]
  text(elId, sched) {
    this.texts.push({ elId: sid(elId), s: sched.sort((a, b) => a[0] - b[0]), cur: null });
  }
  // rectangles of the cards currently on screen (label keep-out zones)
  zones() {
    const z = [];
    for (const e of this.els.values())
      if (e._o > 0.3 && !e.classList.contains("free"))
        z.push([e.offsetLeft - 8, e.offsetTop - 8, e.offsetWidth + 16, e.offsetHeight + 16]);
    return z;
  }
  update(t) {
    const T = this.T;
    for (const [id, e] of this.els) {
      const o = T.get(id + ".o", t, 0);
      if (e._o !== o) {
        e._o = o;
        e.style.opacity = o;
        e.style.visibility = o < 0.003 ? "hidden" : "visible";
        if (!e.classList.contains("free"))
          e.style.transform =
            o < 0.999
              ? `translateY(${((1 - o) * 22).toFixed(2)}px) scale(${(0.96 + 0.04 * o).toFixed(4)})`
              : "none";
      }
    }
    for (const x of this.texts) {
      let h = "";
      for (const [a, b] of x.s) if (t >= a) h = b;
      if (h !== x.cur) {
        x.cur = h;
        document.getElementById(x.elId).innerHTML = h;
      }
    }
    for (const { id, n, e } of this.lists) {
      if (!(e._o > 0)) continue;
      for (let k = 0; k < n; k++) {
        const l = document.getElementById(`${sid(id)}_l${k}`),
          o = T.get(`${id}.l${k}`, t, 0),
          h = T.get(`${id}.h${k}`, t, 0);
        l.style.opacity = o;
        l.style.transform = o < 0.999 ? `translateX(${((1 - o) * 24).toFixed(1)}px)` : "none";
        l.style.background = `rgba(245,158,11,${(0.22 * h).toFixed(3)})`;
        l.style.boxShadow = `inset 4px 0 0 rgba(217,119,6,${h.toFixed(3)})`;
      }
    }
    for (const id in this.tbl) {
      const { n, e } = this.tbl[id];
      if (!(e._o > 0)) continue;
      for (let i = 0; i <= n; i++) {
        if (i > 0) {
          const ro = T.get(`${id}.row${i}`, t, 0),
            r = document.getElementById(`${sid(id)}_r${i}`);
          r.style.opacity = ro;
          r.style.transform = ro < 0.999 ? `translateX(${((1 - ro) * 24).toFixed(1)}px)` : "none";
        }
        for (let k = 0; k < 5; k++) {
          const c = document.getElementById(`${sid(id)}_c${i}_${k}`),
            hl = T.get(`${id}.hl${i}_${k}`, t, 0),
            pu = T.get(`${id}.pu${i}_${k}`, t, 0),
            s = hl.toFixed(3) + pu.toFixed(3);
          if (c._s === s) continue;
          c._s = s;
          c.style.background =
            hl > 0.003 ? `rgba(245,158,11,${(0.26 * hl).toFixed(3)})` : "transparent";
          c.style.boxShadow =
            hl > 0.003 ? `inset 0 0 0 2.5px rgba(217,119,6,${hl.toFixed(3)})` : "none";
          const ring = c.firstChild; // pulse ring when the parameter locks into its cell
          ring.style.opacity = pu > 0.003 && pu < 0.997 ? (1 - pu) * 0.9 : 0;
          ring.style.inset = `${(-16 * pu).toFixed(1)}px`;
        }
      }
    }
  }
}
const NUM = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 },
  COLI = { alpha: 1, a: 2, d: 3, theta: 4 };
// highlight + pulse one cell at time t, release after hold
export function cellAt(T, id, row, col, t, t1, hold = 1.0) {
  const k = `${id}.hl${row}_${col}`;
  if (T.lastT(k) > t - 0.05) return;
  T.to(k, t - 0.03, t + 0.06, 1, "lin");
  T.to(k, t1 + hold, t1 + hold + 0.4, 0);
  T.to(`${id}.pu${row}_${col}`, t, t + 0.6, 1, "out");
}
// table rows / cells fire exactly at the onset of each spoken parameter
export function autoTable(T, id, plist, o = {}) {
  const seen = new Set();
  for (const p of plist) {
    const m = p.spoken.match(
      /^(alpha|a|d|theta) (zero|one|two|three|four|five|six|i minus one|i)$/,
    );
    if (!m) continue;
    const col = COLI[m[1]],
      idx = NUM[m[2]];
    if (idx === undefined) {
      if (o.generic) cellAt(T, id, o.generic, col, p.start_sec, p.end_sec);
      continue;
    }
    const row = col <= 2 ? idx + 1 : idx;
    if (!seen.has(row) && T.last(`${id}.row${row}`) < 1) {
      seen.add(row);
      T.to(`${id}.row${row}`, p.start_sec - 0.25, p.start_sec + 0.08, 1, "cb");
    }
    cellAt(T, id, row, col, p.start_sec, p.end_sec);
  }
}
// bracketed matrix built on a CSS grid so block highlight boxes can span cells exactly. boxes: [{id, r0, c0, r1, c1, col}]
export function matrix(rows, o = {}) {
  const box = (o.boxes ?? [])
    .map(
      (b) =>
        `<span id="${sid(b.id)}" class="mbox" style="grid-area:${b.r0}/${b.c0}/${b.r1 + 1}/${b.c1 + 1};border-color:${b.col};background:${b.col}1f"></span>`,
    )
    .join("");
  return `<div class="mx" style="grid-template-columns:repeat(${rows[0].length},auto);${o.css ?? ""}">${rows
    .map((r, i) =>
      r.map((c, j) => `<span style="grid-area:${i + 1}/${j + 1}">${tex(c)}</span>`).join(""),
    )
    .join("")}${box}</div>`;
}
export { tex, ptx, sid };
