// Timeline for "WIDE OR NARROW, NOT BOTH: A PULSE AND ITS SPECTRUM" (18.0 s, a seamless loop).
// The pulse x(t) and its spectrum X(f), the nulls and the 2/tau bracket are drawn on a canvas from the time alone (hf-seek protocol) under a moving camera; the captions are GSAP.
(function () {
  const CFG = window.__CFG;
  const { DUR, TA, TSEG, TIME, FREQ, POSES, HOLDS, MOVES, DRIFT, SWAPS, PA } = CFG;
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
    ft(curForm, { opacity: 1 }, { opacity: 0, duration: 0.15, ease: "power1.in" }, t);
    ft(n, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power1.out" }, t + 0.16);
    curForm = n;
  }
  for (const [t, g] of SWAPS) {
    hit(t, "click", "#bn" + g);
    bnSwap("#bn" + g, t);
    const tc = Math.round((t + 0.2) * 10) / 10;
    hit(tc, "snap", "#c" + g);
    cswap("#c" + g, tc);
    fswap("#f" + g, tc);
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
  // ================================================================ the maths (mirrors build.mjs) and the camera
  const ez = (x) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2;
  const ezE = (x) => {
    const g = (u) => (u < 0.5 ? Math.pow(2, 12 * u - 6) / 2 : 1 - Math.pow(2, -12 * u + 6) / 2);
    const u = Math.min(1, Math.max(0, x));
    return (g(u) - g(0)) / (g(1) - g(0));
  };
  const EASE = { ez, ezE };
  const tauOf = (t) => {
    const x = ((t % DUR) + DUR) % DUR;
    let level = TA;
    for (const [t0, t1, a, b] of TSEG) {
      if (x >= t1) level = b;
      else if (x > t0)
        return Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * ez((x - t0) / (t1 - t0)));
    }
    return level;
  };
  const sinc = (x) => (Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
  const Xf = (tau, f) => tau * sinc(tau * f);

  const baseCam = (t) => {
    const x = ((t % DUR) + DUR) % DUR;
    for (const [a, b, t0, t1, f] of MOVES)
      if (x >= t0 && x < t1) {
        const e = EASE[f]((x - t0) / (t1 - t0));
        return POSES[a].map((v, i) => v + (POSES[b][i] - v) * e);
      }
    for (const [p, t0, t1] of HOLDS) if (x >= t0 && x <= t1) return POSES[p].slice();
    return POSES.wide.slice();
  };
  const cam = (t) => {
    const b = baseCam(t);
    return [
      b[0] + DRIFT.ax * Math.sin((TWO_PI * DRIFT.fx * t) / DUR + DRIFT.px),
      b[1] + DRIFT.ay * Math.sin((TWO_PI * DRIFT.fy * t) / DUR + DRIFT.py),
      b[2] * (1 + DRIFT.az * Math.sin((TWO_PI * DRIFT.fz * t) / DUR + DRIFT.pz)),
    ];
  };

  const tx_ = (t) => TIME.x0 + TIME.w / 2 + TIME.per * t; // pulse: time in seconds to canvas x
  const ty_ = (v) => TIME.y0 - TIME.sc * v;
  const fx_ = (f) => FREQ.x0 + FREQ.w / 2 + FREQ.per * f; // spectrum: frequency in hertz to canvas x
  const fy_ = (v) => FREQ.y0 - FREQ.sc * v;
  function tick(txt, x, y, color, a) {
    ctx.save();
    ctx.globalAlpha = a === undefined ? 0.75 : a;
    ctx.fillStyle = color || WHITE;
    ctx.font = "22px KaTeX_Main";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(txt, x, y);
    ctx.restore();
  }
  function dim(xa, xb, y, color, w1, alpha) {
    // a dimension line with end ticks
    line(
      [
        [xa, y],
        [xb, y],
      ],
      color,
      3 * w1,
      alpha,
      6,
    );
    line(
      [
        [xa, y - 9 * w1],
        [xa, y + 9 * w1],
      ],
      color,
      3 * w1,
      alpha,
      6,
    );
    line(
      [
        [xb, y - 9 * w1],
        [xb, y + 9 * w1],
      ],
      color,
      3 * w1,
      alpha,
      6,
    );
  }
  const NF = 420;
  function drawWorld(t, z) {
    const w1 = 1 / z; // one screen pixel in world units
    const cm_ = cam(t);
    const hx = 450 / cm_[2] + 80,
      hy = 380 / cm_[2] + 80;
    const gx0 = Math.floor((cm_[0] - hx) / 60) * 60,
      gy0 = Math.floor((cm_[1] - hy) / 60) * 60;
    for (let gx = gx0; gx < cm_[0] + hx; gx += 60)
      for (let gy = gy0; gy < cm_[1] + hy; gy += 60) dot(gx, gy, 2.2 * w1, WHITE, 0.14, 0);
    const tau = tauOf(t);
    const xl = TIME.x0,
      xr = TIME.x0 + TIME.w;
    // ---- the pulse x(t): axes, the ghost of the 1 s pulse, the live pulse (filled), its width
    for (let s = -2; s <= 2; s++)
      line(
        [
          [tx_(s), ty_(1.15)],
          [tx_(s), ty_(0) + 8],
        ],
        WHITE,
        1.5 * w1,
        s === 0 ? 0.3 : 0.1,
        0,
      );
    line(
      [
        [xl, ty_(0)],
        [xr, ty_(0)],
      ],
      WHITE,
      2.5 * w1,
      0.45,
      0,
    );
    line(
      [
        [xl, ty_(1)],
        [xr, ty_(1)],
      ],
      WHITE,
      1.5 * w1,
      0.12,
      0,
      [8 * w1, 8 * w1],
    );
    for (let s = -2; s <= 2; s++)
      tick(String(s).replace("-", "−"), tx_(s), ty_(0) + 26, WHITE, 0.6);
    tick("1", xl - 22, ty_(1), WHITE, 0.6);
    tick("0", xl - 22, ty_(0), WHITE, 0.6);
    glyph("x(t)", xl + 36, TIME.top + 12, 28, WHITE, 0.9);
    glyph("t", xr + 24, ty_(0), 28, WHITE, 0.9);
    line(
      [
        [tx_(-2.5), ty_(0)],
        [tx_(-TA / 2), ty_(0)],
        [tx_(-TA / 2), ty_(1)],
        [tx_(TA / 2), ty_(1)],
        [tx_(TA / 2), ty_(0)],
        [tx_(2.5), ty_(0)],
      ],
      PURPLE,
      2.5 * w1,
      0.4,
      0,
      [9 * w1, 9 * w1],
    );
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = BLUE;
    ctx.fillRect(tx_(-tau / 2), ty_(1), TIME.per * tau, TIME.sc);
    ctx.restore();
    line(
      [
        [tx_(-2.5), ty_(0)],
        [tx_(-tau / 2), ty_(0)],
        [tx_(-tau / 2), ty_(1)],
        [tx_(tau / 2), ty_(1)],
        [tx_(tau / 2), ty_(0)],
        [tx_(2.5), ty_(0)],
      ],
      BLUE,
      6 * w1,
      1,
      12,
    );
    dim(tx_(-tau / 2), tx_(tau / 2), ty_(1) - 26, WHITE, w1, 0.75);
    glyph("τ", tx_(0), ty_(1) - 52, 30, WHITE, 0.95);
    // ---- the spectrum X(f): axes, the ghost of the 1 s spectrum, the live spectrum, the main lobe filled, the nulls and the 2/tau bracket
    for (let f = -4; f <= 4; f += 2)
      line(
        [
          [fx_(f), fy_(2.05)],
          [fx_(f), fy_(0) + 40],
        ],
        WHITE,
        1.5 * w1,
        f === 0 ? 0.3 : 0.1,
        0,
      );
    line(
      [
        [xl, fy_(0)],
        [xr, fy_(0)],
      ],
      WHITE,
      2.5 * w1,
      0.45,
      0,
    );
    line(
      [
        [xl, fy_(1)],
        [xr, fy_(1)],
      ],
      WHITE,
      1.5 * w1,
      0.12,
      0,
      [8 * w1, 8 * w1],
    );
    for (let f = -4; f <= 4; f += 2)
      tick(String(f).replace("-", "−"), fx_(f), fy_(0) + 62, WHITE, 0.6);
    tick("1", xl - 22, fy_(1), WHITE, 0.6);
    tick("2", xl - 22, fy_(2), WHITE, 0.6);
    tick("0", xl - 22, fy_(0), WHITE, 0.6);
    glyph("X(f)", xl + 40, FREQ.top - 2, 28, WHITE, 0.9);
    glyph("f", xr + 24, fy_(0), 28, WHITE, 0.9);
    const ghost = [];
    const live = [];
    const lobe = [];
    for (let i = 0; i <= NF; i++) {
      const f = -5 + (10 * i) / NF;
      ghost.push([fx_(f), fy_(Xf(TA, f))]);
      live.push([fx_(f), fy_(Xf(tau, f))]);
      if (Math.abs(f) <= 1 / tau) lobe.push([fx_(f), fy_(Xf(tau, f))]);
    }
    line(ghost, PURPLE, 2.5 * w1, 0.4, 0, [9 * w1, 9 * w1]);
    if (lobe.length > 2) {
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = PURPLE;
      ctx.beginPath();
      ctx.moveTo(lobe[0][0], fy_(0));
      for (const p of lobe) ctx.lineTo(p[0], p[1]);
      ctx.lineTo(lobe[lobe.length - 1][0], fy_(0));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    line(live, PURPLE, 6 * w1, 1, 12);
    const n = 1 / tau;
    for (const sgn of [-1, 1]) {
      line(
        [
          [fx_(sgn * n), fy_(0) - 26 * w1],
          [fx_(sgn * n), FREQ.top - 22],
        ],
        WHITE,
        2 * w1,
        0.35,
        0,
        [6 * w1, 7 * w1],
      );
      dot(fx_(sgn * n), fy_(0), 9 * w1, WHITE, 1, 14);
      dot(fx_(sgn * n), fy_(0), 4.5 * w1, RED, 1, 0);
    }
    dim(fx_(-n), fx_(n), FREQ.top - 22, WHITE, w1, 0.75);
    glyph("2/τ", fx_(0), FREQ.top - 48, 28, WHITE, 0.95);
    dot(fx_(0), fy_(tau), 8 * w1, WHITE, 1, 12);
  }

  function drawNumbers(t) {
    const tau = tauOf(t);
    numText(tau.toFixed(2), "s", 240, 1200, 46, WHITE, 1);
    numText((1 / tau).toFixed(2), "Hz", 540, 1200, 46, PURPLE, 1);
    numText((tau * (1 / tau)).toFixed(2), "", 840, 1200, 46, WHITE, 1);
  }

  function draw(t) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, 1080, 1920);
    const c = cam(t);
    ctx.save();
    ctx.beginPath();
    ctx.rect(PA[0] + 2, PA[1] + 2, PA[2] - 4, PA[3] - 4);
    ctx.clip();
    ctx.translate(PA[0] + PA[2] / 2, PA[1] + PA[3] / 2);
    ctx.scale(c[2], c[2]);
    ctx.translate(-c[0], -c[1]);
    drawWorld(t, c[2]);
    ctx.restore();
    drawNumbers(t);
  }

  window.__state = (t) => ({ cam: cam(t), tau: tauOf(t) });
  window.__SCHED = { DUR };
  window.__draw = draw;
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
  window.addEventListener("hf-seek", (ev) => draw(ev.detail.time));
  draw(0);
})();
