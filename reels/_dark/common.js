// Canvas helpers for the dark reels. Every text box is recorded in window.__TB (read by the layout precheck).
// oxlint-disable-next-line no-unused-vars -- global: inlined before the reel's anim.js, which calls it
function DK() {
  const C = {
    bg: "#0A0A10",
    blue: "#0088FF",
    red: "#FF0044",
    purple: "#B026FF",
    white: "#FFFFFF",
    dim: "#9AA0B4",
    grid: "#23232F",
  };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ez = (x) => (1 - Math.cos(Math.PI * clamp(x))) / 2;
  const seg = (t, a, b) => ez((t - a) / (b - a));
  const cvs = document.getElementById("cv"),
    ctx = cvs.getContext("2d");
  const DPR = Math.max(1, window.devicePixelRatio || 1);
  cvs.width = 1080 * DPR;
  cvs.height = 1920 * DPR;
  const TB = [];
  window.__TB = TB;
  // run = array of [string, style] where style: "" upright, "i" math italic, "b" bold, "sub" subscript, "sup" superscript, "supsub" subscript of a superscript
  function text(run, x, y, size, color, a = 1, align = "center") {
    if (a <= 0.002) return 0;
    const parts = typeof run === "string" ? [[run, ""]] : run;
    const font = (st) => {
      const s = st.includes("supsub") ? size * 0.5 : st.includes("su") ? size * 0.68 : size;
      return `${st.includes("i") ? "italic " : ""}${st.includes("b") && !st.includes("su") ? "bold " : ""}${s}px ${st.includes("i") ? "KaTeX_Math" : "KaTeX_Main"}`;
    };
    ctx.save();
    const ws = parts.map(([s, st]) => {
      ctx.font = font(st);
      return ctx.measureText(s).width;
    });
    const w = ws.reduce((p, q) => p + q, 0);
    let px = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
    const x0 = px;
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    parts.forEach(([s, st], i) => {
      ctx.font = font(st);
      ctx.fillText(
        s,
        px,
        y +
          (st.includes("supsub")
            ? -size * 0.24
            : st.includes("sub")
              ? size * 0.22
              : st.includes("sup")
                ? -size * 0.36
                : 0),
      );
      px += ws[i];
    });
    ctx.restore();
    TB.push({
      s: parts.map((p) => p[0]).join(""),
      a,
      x0,
      x1: x0 + w,
      y0: y - size / 2,
      y1: y + size / 2,
    });
    return w;
  }
  function line(pts, color, w, a = 1, glow = 0, dash) {
    if (a <= 0.002 || pts.length < 2) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (dash) ctx.setLineDash(dash);
    if (glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = glow;
    }
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
    ctx.restore();
  }
  function dot(x, y, r, color, a = 1, glow = 0) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    if (glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = glow;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  }
  function run(content) {
    const tl = gsap.timeline({ paused: true });
    tl.to({}, { duration: window.__CFG.DUR });
    let cur = 0;
    const draw = (t) => {
      TB.length = 0;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, 1080, 1920);
      content(t);
    };
    window.__timelines = window.__timelines || {};
    window.__timelines.main = tl;
    window.addEventListener("hf-seek", (ev) => {
      cur = ev.detail.time;
      draw(cur);
    });
    Promise.all(
      ["40px KaTeX_Main", "bold 40px KaTeX_Main", "italic 40px KaTeX_Math"].map((f) =>
        document.fonts.load(f),
      ),
    ).then(() => draw(cur));
    draw(0);
  }
  return { C, clamp, ez, seg, ctx, text, line, dot, run };
}
