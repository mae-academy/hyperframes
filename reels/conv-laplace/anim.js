// Timeline for "CONVOLUTION VS LAPLACE: ONE RED KERNEL, FIVE BLUE SHAPES" (18.0 s, a seamless loop).
// The red kernel walks once round a ring of five blue shapes at a constant speed; both routes (the overlap area and the inverse transform) are drawn on a
// canvas from the time alone (hf-seek protocol); the captions and the Laplace strip are GSAP.
(function () {
  const CFG = window.__CFG;
  const { DUR, PER, P0, V, SHAPES, ORIG, SWAPS, G } = CFG;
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
  let curStrip = "#lS1";
  function sswap(n, t) {
    ft(curStrip, { opacity: 1 }, { opacity: 0, duration: 0.18, ease: "power1.in" }, t);
    ft(n, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power1.out" }, t + 0.08);
    curStrip = n;
  }
  for (const [t, g] of SWAPS) {
    hit(t, "click", "#bn" + g);
    bnSwap("#bn" + g, t);
    const tc = Math.round((t + 0.2) * 10) / 10;
    hit(tc, "snap", "#c" + g);
    cswap("#c" + g, tc);
    fswap("#f" + g, tc + 0.3);
    sswap("#lS" + g, tc + 0.3);
  }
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
  const pos = (t) => (((P0 + V * t) % PER) + PER) % PER;
  const gS = (t) => (t > 0 ? 1 - Math.exp(-t) : 0);
  const rR = (t) => (t > 0 ? t - 1 + Math.exp(-t) : 0);
  const resp = [
    (t, o) => (t > o ? Math.exp(-(t - o)) : 0),
    (t, o) => gS(t - o) - gS(t - o - 0.6),
    (t, o) => gS(t - o) - gS(t - o - 1.5),
    (t, o) => rR(t - o) - 2 * rR(t - o - 1) + rR(t - o - 2),
    (t, o) => gS(t - o) - gS(t - o - 0.4) + gS(t - o - 0.9) - gS(t - o - 1.3),
  ];
  const areaRaw = (sh, u) => {
    let s = 0;
    for (const [t0, A] of sh.deltas) if (u > t0) s += A * Math.exp(-(u - t0));
    for (const [a, b, al, be] of sh.pieces) {
      if (u <= a) continue;
      const c = Math.min(b, u);
      const F = (tau) => Math.exp(tau) * (al + be * tau - be);
      s += Math.exp(-u) * (F(c) - F(a));
    }
    return s;
  };
  const yConv = (u) => {
    let s = 0;
    for (const sh of SHAPES) for (let k = 0; k <= 3; k++) s += areaRaw(sh, u + k * PER);
    return s;
  };
  const yLap = (u) => {
    let s = 0;
    for (let k = 0; k <= 3; k++) for (let i = 0; i < 5; i++) s += resp[i](u + k * PER, ORIG[i]);
    return s;
  };
  const gx = (u) => G.x0 + u * G.ppu;
  const Y1 = (v) => G.y1 - G.s1 * v;
  const Y2 = (v) => G.y2 - G.s2 * v;
  // the input x(tau) of the pieces at tau in the window
  const xAt = (tau) => {
    let v = 0;
    for (const sh of SHAPES)
      for (const [a, b, al, be] of sh.pieces) if (tau >= a && tau <= b) v += al + be * tau;
    return v;
  };
  // the periodic kernel at tau when the walker is at p: e^-((p - tau) mod PER)
  const kern = (p, tau) => Math.exp(-((((p - tau) % PER) + PER) % PER));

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
  function tick(u, y) {
    line(
      [
        [gx(u), y - 6],
        [gx(u), y + 6],
      ],
      WHITE,
      2,
      0.55,
      0,
    );
  }

  // the ring is cut open at tau = 0 = PER: everything is drawn three times, shifted by -PER, 0 and +PER, and clipped to the window, so that what leaves
  // on the right comes in on the left in the same frame (the wrap is seamless)
  function ringed(fn) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(gx(0), 0, PER * G.ppu, 1920);
    ctx.clip();
    for (const off of [-PER, 0, PER]) {
      ctx.save();
      ctx.translate(off * G.ppu, 0);
      fn();
      ctx.restore();
    }
    ctx.restore();
  }
  function drawPlot1(t) {
    line(
      [
        [gx(0), G.y1],
        [gx(PER), G.y1],
      ],
      WHITE,
      3,
      0.5,
      0,
    );
    for (let u = 0; u <= PER + 1e-9; u += 1) tick(u, G.y1);
    glyph("τ", gx(PER) + 14, G.y1 - 4, 26, WHITE, 0.9);
    ringed(() => content1(t));
  }
  function content1(t) {
    const p = pos(t);
    // the purple product x(tau) h(p - tau) under every shape, the area of which is the output
    for (const sh of SHAPES) {
      for (const [a, b] of sh.pieces) {
        const pts = [];
        for (let u = a; u < b - 1e-9; u += 0.02) pts.push([gx(u), Y1(xAt(u + 1e-9) * kern(p, u))]);
        pts.push([gx(b), Y1(xAt(b - 1e-9) * kern(p, b))]);
        fillPoly([[gx(a), G.y1], ...pts, [gx(b), G.y1]], PURPLE, 0.7);
      }
      for (const [t0, A] of sh.deltas) {
        const hh = A * kern(p, t0);
        line(
          [
            [gx(t0), G.y1],
            [gx(t0), Y1(hh)],
          ],
          PURPLE,
          12,
          0.85,
          0,
        );
      }
    }
    // the blue inputs
    for (const sh of SHAPES) {
      for (const [a, b, al, be] of sh.pieces) {
        const pts = [[gx(a), G.y1]];
        pts.push([gx(a), Y1(al + be * a)]);
        pts.push([gx(b), Y1(al + be * b)]);
        pts.push([gx(b), G.y1]);
        fillPoly(pts, BLUE, 0.16);
        line(pts, BLUE, 5, 1, 12);
      }
      for (const [t0, A] of sh.deltas) {
        line(
          [
            [gx(t0), G.y1],
            [gx(t0), Y1(A)],
          ],
          BLUE,
          5,
          1,
          12,
        );
        line(
          [
            [gx(t0) - 11, Y1(A) + 20],
            [gx(t0), Y1(A)],
            [gx(t0) + 11, Y1(A) + 20],
          ],
          BLUE,
          5,
          1,
          12,
        );
      }
    }
    // the red flipped kernel: the periodic curve e^-((p - tau) mod PER), broken at tau = p
    const left = [],
      right = [];
    for (let u = 0; u <= p + 1e-9; u += 0.02) left.push([gx(u), Y1(kern(p, Math.min(u, p)))]);
    left.push([gx(p), Y1(1)]);
    for (let u = p; u <= PER + 1e-9; u += 0.05)
      right.push([gx(u), Y1(kern(p, Math.max(u, p + 1e-6)))]);
    line(left, RED, 5, 1, 12);
    line(right, RED, 5, 1, 12);
    line(
      [
        [gx(p), Y1(1)],
        [gx(p), G.y1],
      ],
      RED,
      5,
      1,
      12,
    );
    dot(gx(p), G.y1, 8, RED, 1, 14);
  }

  function drawPlot2(t) {
    const p = pos(t);
    line(
      [
        [gx(0), G.y2],
        [gx(PER), G.y2],
      ],
      WHITE,
      3,
      0.5,
      0,
    );
    for (let u = 0; u <= PER + 1e-9; u += 1) tick(u, G.y2);
    glyph("t", gx(PER) + 14, G.y2 - 4, 26, WHITE, 0.9);
    // the output round the ring: a comet, bright behind the head and fading with the distance it has run since
    const NS = 220,
      step = PER / NS;
    for (let i = 0; i < NS; i++) {
      const u0 = i * step,
        u1 = (i + 1) * step;
      const age = ((((p - (u0 + u1) / 2) % PER) + PER) % PER) / PER; // 0 at the head, 1 just ahead of it
      const al = 0.14 + 0.86 * Math.pow(1 - age, 2.2);
      line(
        [
          [gx(u0), Y2(yConv(u0))],
          [gx(u1), Y2(yConv(u1))],
        ],
        PURPLE,
        7,
        al,
        0,
      );
      // route 2 (the inverse transform) dashed white right on top of it
      line(
        [
          [gx(u0), Y2(yLap(u0))],
          [gx(u1), Y2(yLap(u1))],
        ],
        WHITE,
        3,
        al * 0.9,
        0,
        i % 4 < 2 ? undefined : [0, 0],
      );
    }
    ringed(() => {
      dot(gx(p), Y2(yConv(p)), 11, PURPLE, 1, 18);
      ctx.save();
      ctx.strokeStyle = WHITE;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(gx(p), Y2(yLap(p)), 19, 0, TWO_PI);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawNumbers(t) {
    const p = pos(t);
    numText(yConv(p).toFixed(3), "", 270, 760, 46, PURPLE, 1);
    numText(yLap(p).toFixed(3), "", 810, 760, 46, WHITE, 1);
  }

  function draw(t) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, 1080, 1920);
    drawPlot1(t);
    drawPlot2(t);
    drawNumbers(t);
  }

  window.__yPair = (t) => [yConv(pos(t)), yLap(pos(t))];
  window.__SCHED = { DUR };
  window.__draw = draw;
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
  window.addEventListener("hf-seek", (ev) => draw(ev.detail.time));
  draw(0);
})();
