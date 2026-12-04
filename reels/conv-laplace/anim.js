// Timeline for "CONVOLUTION VS LAPLACE: AN INTEGRAL BECOMES A PRODUCT" (18.0 s, a seamless loop).
// The slider p(t) is a sine ease forward and back; both routes (the overlap area and the inverse transform) are drawn on a canvas from the time alone
// (hf-seek protocol); the captions and the label of the second route are GSAP.
(function () {
  const CFG = window.__CFG;
  const { DUR, P, SWAPS, G, RAMP } = CFG;
  const tl = gsap.timeline({ paused: true });
  const ft = (target, from, to, at) =>
    tl.fromTo(target, from, Object.assign({ immediateRender: false }, to), at);
  const CUES = CFG.CUES.map((c) => [c[0], c[1]]);
  const EXPORT = [];
  const used = new Set();
  function hit(t, kind, sel) {
    const i = CUES.findIndex((c) => c[0] === t && c[1] === kind);
    if (i < 0) throw new Error(`visual event at ${t}s (${kind}) has no CUES entry`);
    used.add(i);
    EXPORT.push({ t, kind, sel });
    return t;
  }
  let curBanner = "#bn1",
    curCount = "#c1",
    curForm = "#f1";
  function bnSwap(n, t) {
    ft(curBanner, { opacity: 1 }, { opacity: 0, duration: 0.2, ease: "power1.in" }, t);
    ft(n, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power1.out" }, t + 0.08);
    curBanner = n;
  }
  function cswap(n, t) {
    ft(curCount, { opacity: 1 }, { opacity: 0, duration: 0.12, ease: "power1.in" }, t);
    ft(
      n,
      { opacity: 0, scale: 1.12 },
      { opacity: 1, scale: 1, duration: 0.4, ease: "power3.out" },
      t,
    );
    curCount = n;
  }
  function fswap(n, t) {
    ft(curForm, { opacity: 1 }, { opacity: 0, duration: 0.18, ease: "power1.in" }, t);
    ft(n, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power1.out" }, t + 0.08);
    curForm = n;
  }
  for (const [t, g] of SWAPS) {
    hit(t, "click", "#bn" + g);
    bnSwap("#bn" + g, t);
    const tc = Math.round((t + 0.2) * 10) / 10;
    hit(tc, "snap", "#c" + g);
    cswap("#c" + g, tc);
    fswap("#f" + g, tc + 0.3);
  }
  ft("#lN2", { opacity: 0 }, { opacity: 1, duration: 0.6, ease: "power1.out" }, RAMP.up0);
  ft("#lN2", { opacity: 1 }, { opacity: 0, duration: 0.6, ease: "power1.in" }, RAMP.dn0);
  tl.to({}, { duration: 0.0001 }, DUR - 0.0001);
  if (used.size !== CUES.length) throw new Error("some CUES entries have no visual event");
  window.__CUES = EXPORT.sort((a, b) => a.t - b.t || a.kind.localeCompare(b.kind));

  // ================================================================ canvas
  const cvs = document.getElementById("cv");
  const ctx = cvs.getContext("2d");
  const DPR = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  cvs.width = Math.round(1080 * DPR);
  cvs.height = Math.round(1920 * DPR);
  const BLUE = "#0088FF",
    RED = "#FF0044",
    PURPLE = "#B026FF",
    WHITE = "#FFFFFF";
  const TWO_PI = 2 * Math.PI;

  function line(pts, color, width, alpha, blur, dash) {
    if (pts.length < 2 || alpha <= 0.001) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (dash) ctx.setLineDash(dash);
    if (blur) {
      ctx.shadowColor = color;
      ctx.shadowBlur = blur;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
    ctx.restore();
  }
  function dot(x, y, r, color, alpha, blur) {
    if (alpha <= 0.001 || r <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = blur === undefined ? 14 : blur;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }
  function numText(num, unit, x, y, size, color, a, align) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.font = `${size}px KaTeX_Main`;
    const wn = ctx.measureText(num).width;
    let wu = 0;
    if (unit) {
      ctx.font = `italic ${size * 0.8}px KaTeX_Math`;
      wu = ctx.measureText(unit).width + size * 0.2;
    }
    const total = wn + wu;
    const x0 = align === "right" ? x - total : align === "left" ? x : x - total / 2;
    ctx.textAlign = "left";
    ctx.font = `${size}px KaTeX_Main`;
    ctx.fillText(num, x0, y);
    if (unit) {
      ctx.font = `italic ${size * 0.8}px KaTeX_Math`;
      ctx.fillText(unit, x0 + wn + size * 0.2, y);
    }
    ctx.restore();
  }
  function glyph(ch, x, y, size, color, a) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.font = `italic ${size}px KaTeX_Math`;
    ctx.fillText(ch, x, y);
    ctx.restore();
  }

  // ---------------------------------------------------------------- the maths of the picture (the same formulas as the build)
  const ez = (x) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2;
  const p = (t) => P.C0 - P.R * Math.cos((TWO_PI * (t - P.TMIN)) / DUR);
  const aL = (t) =>
    ez((t - RAMP.up0) / (RAMP.up1 - RAMP.up0)) - ez((t - RAMP.dn0) / (RAMP.dn1 - RAMP.dn0));
  const aS = (t) =>
    ez((t - RAMP.s0) / (RAMP.s1 - RAMP.s0)) - ez((t - RAMP.e0) / (RAMP.e1 - RAMP.e0));
  const gStep = (t) => (t > 0 ? 1 - Math.exp(-t) : 0);
  const yConv = (t) =>
    t <= 0 ? 0 : t <= 1 ? 1 - Math.exp(-t) : (1 - Math.exp(-1)) * Math.exp(-(t - 1));
  const yLap = (t) => gStep(t) - gStep(t - 1);
  const gx = (u) => G.x0 + (u - G.lo) * G.ppu;
  const Y1 = (v) => G.y1 - G.s1 * v;
  const Y2 = (v) => G.y2 - G.s2 * v;

  function poly(fn, u0, u1, step, ymap) {
    const pts = [];
    for (let u = u0; u < u1 - 1e-9; u += step) pts.push([gx(u), ymap(fn(u))]);
    pts.push([gx(u1), ymap(fn(u1))]);
    return pts;
  }
  function fillPoly(pts, color, alpha) {
    if (pts.length < 3 || alpha <= 0.001) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  function tick(u, y, label, size) {
    line(
      [
        [gx(u), y - 6],
        [gx(u), y + 6],
      ],
      WHITE,
      2,
      0.6,
      0,
    );
    numText(label, "", gx(u), y + 26, size || 20, WHITE, 0.85);
  }

  function drawPlot1(t) {
    const pp = p(t);
    // axis and ticks
    line(
      [
        [gx(G.lo), G.y1],
        [gx(G.hi), G.y1],
      ],
      WHITE,
      3,
      0.5,
      0,
    );
    tick(0, G.y1, "0");
    tick(1, G.y1, "1");
    glyph("τ", gx(G.hi) - 4, G.y1 - 22, 26, WHITE, 0.9);
    // the overlap area (the product x(tau) h(t - tau) is the kernel where the pulse is on)
    if (pp > 0) {
      const u1 = Math.min(1, pp);
      const top = poly((u) => Math.exp(-(pp - u)), 0, u1, 0.01, Y1);
      fillPoly([[gx(0), G.y1], ...top, [gx(u1), G.y1]], PURPLE, 0.62);
    }
    // the pulse x(tau), blue
    fillPoly(
      [
        [gx(0), G.y1],
        [gx(0), Y1(1)],
        [gx(1), Y1(1)],
        [gx(1), G.y1],
      ],
      BLUE,
      0.16,
    );
    line(
      [
        [gx(G.lo), G.y1],
        [gx(0), G.y1],
        [gx(0), Y1(1)],
        [gx(1), Y1(1)],
        [gx(1), G.y1],
        [gx(G.hi), G.y1],
      ],
      BLUE,
      5,
      1,
      12,
    );
    // the flipped kernel h(t - tau), red: a decaying curve to the left of tau = t
    const kp = poly((u) => Math.exp(-(pp - u)), G.lo, pp, 0.02, Y1);
    line([...kp, [gx(pp), G.y1]], RED, 5, 1, 12);
    dot(gx(pp), G.y1, 8, RED, 1, 14);
    glyph("t", gx(pp), G.y1 + 34, 26, RED, 0.95);
  }

  function drawPlot2(t) {
    const pp = p(t),
      al = aL(t);
    line(
      [
        [gx(G.lo), G.y2],
        [gx(G.hi), G.y2],
      ],
      WHITE,
      3,
      0.5,
      0,
    );
    line(
      [
        [gx(0), G.y2 - 300],
        [gx(0), G.y2 + 6],
      ],
      WHITE,
      3,
      0.35,
      0,
    );
    tick(0, G.y2, "0");
    tick(1, G.y2, "1");
    glyph("t", gx(G.hi) - 4, G.y2 - 22, 26, WHITE, 0.9);
    // the whole answer, dim: where the trace is going
    line(poly(yConv, 0, G.hi, 0.02, Y2), WHITE, 3, 0.14, 0, [6, 10]);
    // route 1: the area so far
    line(poly(yConv, G.lo, pp, 0.02, Y2), PURPLE, 7, 1, 16);
    dot(gx(pp), Y2(yConv(pp)), 11, PURPLE, 1, 18);
    // route 2: the inverse transform, dashed white on top of it
    if (al > 0.001) {
      line(poly(yLap, G.lo, pp, 0.02, Y2), WHITE, 4, al, 0, [14, 12]);
      ctx.save();
      ctx.globalAlpha = al;
      ctx.strokeStyle = WHITE;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(gx(pp), Y2(yLap(pp)), 19, 0, TWO_PI);
      ctx.stroke();
      ctx.restore();
    }
    // the peak at t = 1 gets a small marker once the area has passed it
    if (pp > 1) {
      dot(gx(1), Y2(yConv(1)), 6, WHITE, 0.9, 8);
    }
  }

  function drawStrip(t) {
    const s = aS(t);
    if (s <= 0.001) return;
    ctx.save();
    ctx.globalAlpha = s;
    ctx.strokeStyle = PURPLE;
    ctx.shadowColor = PURPLE;
    ctx.shadowBlur = 18;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(100, 1120, 880, 130, 22);
    ctx.stroke();
    ctx.restore();
  }

  function drawNumbers(t) {
    const pp = p(t),
      al = aL(t);
    numText(yConv(pp).toFixed(3), "", 810, 800, 46, PURPLE, 1);
    numText(yLap(pp).toFixed(3), "", 810, 920, 46, WHITE, al);
  }

  function draw(t) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, 1080, 1920);
    drawPlot1(t);
    drawPlot2(t);
    drawStrip(t);
    drawNumbers(t);
  }

  window.__SCHED = { DUR };
  window.__draw = draw;
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
  window.addEventListener("hf-seek", (ev) => draw(ev.detail.time));
  draw(0);
})();
