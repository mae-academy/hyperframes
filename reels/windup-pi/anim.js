// Timeline for "INTEGRAL WINDUP" (18.0 s, a seamless loop).
// Two scopes (plain PI in red, clamped PI in blue) and their gauges are drawn on a canvas from the time alone (hf-seek protocol) under a moving camera; the captions are GSAP.
(function () {
  const CFG = window.__CFG;
  const { DUR, FS, KP, R0, R1, UP, DN, yP, IP, yA, IA, POSES, HOLDS, MOVES, DRIFT, SWAPS, PA } =
    CFG;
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
  const wrap = (t) => ((t % DUR) + DUR) % DUR;
  const baseCam = (t) => {
    const x = wrap(t);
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
  const rOf = (t) => {
    const x = wrap(t);
    return R0 + (R1 - R0) * (ez((x - UP[0]) / (UP[1] - UP[0])) - ez((x - DN[0]) / (DN[1] - DN[0])));
  };
  const rd = (arr, t) => {
    const x = wrap(t) * FS,
      i = Math.min(Math.floor(x), arr.length - 2),
      f = x - i;
    return arr[i] * (1 - f) + arr[i + 1] * f;
  };
  const uRaw = (y, I, t) => KP * (rOf(t) - y) + I;

  // ================================================================ the drawing (world = canvas pixels)
  const SX0 = 130,
    SX1 = 720,
    HIST = 3.0; // the scope shows the last 3 s
  const ROW = [400, 700]; // top of the two scopes (240 px high)
  const SH = 240;
  const vy = (row, v) => ROW[row] + SH - 12 - (v / 2.2) * (SH - 30);
  const GU = 790,
    GI = 870; // gauge columns
  const UMAX = 3,
    IMAX = 16;
  function scope(row, ys, Is, color, label, t, w1) {
    const y0 = ROW[row];
    // frame and grid
    line(
      [
        [SX0, y0],
        [SX1, y0],
        [SX1, y0 + SH],
        [SX0, y0 + SH],
        [SX0, y0],
      ],
      WHITE,
      1.5 * w1,
      0.18,
      0,
    );
    for (const g of [0, 1, 2]) {
      line(
        [
          [SX0, vy(row, g)],
          [SX1, vy(row, g)],
        ],
        WHITE,
        1.5 * w1,
        g === 1 ? 0.0 : 0.12,
        0,
      );
      numText(String(g), "", SX0 - 16, vy(row, g), 20, WHITE, 0.7, "right");
    }
    // the reachable limit y = 1 (the plant gain times the actuator limit)
    line(
      [
        [SX0, vy(row, 1)],
        [SX1, vy(row, 1)],
      ],
      PURPLE,
      2.5 * w1,
      0.6,
      6,
      [9, 9],
    );
    // setpoint and output history
    const rp = [],
      yp = [];
    for (let k = 0; k <= 180; k++) {
      const s = HIST * (1 - k / 180);
      const x = SX0 + ((SX1 - SX0) * k) / 180;
      rp.push([x, vy(row, rOf(t - s))]);
      yp.push([x, vy(row, rd(ys, t - s))]);
    }
    line(rp, WHITE, 3 * w1 + 0.5, 0.75, 0, [10, 8]);
    line(yp, color, 5 * w1 + 0.5, 0.95, 14);
    dot(SX1, vy(row, rOf(t)), 6, WHITE, 0.9, 6);
    dot(SX1, vy(row, rd(ys, t)), 9, color, 1, 14);
    glyph(label, SX0 + 56, y0 + 28, 34, color, 1);
    // gauges: u (blue up to its limit, red beyond), I (purple)
    const y = rd(ys, t),
      I = rd(Is, t);
    const u = uRaw(y, I, t);
    const gh = SH - 30,
      base = y0 + SH - 12;
    const uc = Math.min(UMAX, Math.max(0, u));
    const ul = Math.min(uc, 1);
    line(
      [
        [GU, base],
        [GU, base - (gh * ul) / UMAX],
      ],
      BLUE,
      20,
      0.95,
      10,
    );
    if (uc > 1)
      line(
        [
          [GU, base - gh / UMAX],
          [GU, base - (gh * uc) / UMAX],
        ],
        RED,
        20,
        0.95,
        12,
      );
    line(
      [
        [GU - 22, base - gh / UMAX],
        [GU + 22, base - gh / UMAX],
      ],
      WHITE,
      2.5 * w1,
      0.85,
      0,
    );
    line(
      [
        [GU - 16, base],
        [GU + 16, base],
      ],
      WHITE,
      2 * w1,
      0.4,
      0,
    );
    const ic = Math.min(IMAX, Math.max(0, I));
    if (ic > 0.02)
      line(
        [
          [GI, base],
          [GI, base - (gh * ic) / IMAX],
        ],
        PURPLE,
        20,
        0.95,
        10,
      );
    line(
      [
        [GI - 16, base],
        [GI + 16, base],
      ],
      WHITE,
      2 * w1,
      0.4,
      0,
    );
    glyph("u", GU, y0 + 2, 34, WHITE, 0.9);
    glyph("I", GI, y0 + 2, 34, WHITE, 0.9);
  }
  function drawWorld(t, z) {
    const w1 = 1 / z;
    const cm_ = cam(t);
    const hx = 450 / cm_[2] + 80,
      hy = 380 / cm_[2] + 80;
    const gx0 = Math.floor((cm_[0] - hx) / 60) * 60,
      gy0 = Math.floor((cm_[1] - hy) / 60) * 60;
    for (let gx = gx0; gx < cm_[0] + hx; gx += 60)
      for (let gy = gy0; gy < cm_[1] + hy; gy += 60) dot(gx, gy, 2.2 * w1, WHITE, 0.14, 0);
    scope(0, yP, IP, RED, "PI", t, w1);
    scope(1, yA, IA, BLUE, "PI+AW", t, w1);
  }
  // the three readouts: the setpoint and the two integrals
  function drawNumbers(t0) {
    const t = wrap(t0);
    numText(rOf(t).toFixed(2), "", 240, 1200, 46, WHITE, 1);
    numText(rd(IP, t).toFixed(1), "", 540, 1200, 46, RED, 1);
    numText(rd(IA, t).toFixed(1), "", 840, 1200, 46, BLUE, 1);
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

  window.__state = (t) => ({ cam: cam(t) });
  window.__SCHED = { DUR };
  window.__draw = draw;
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
  window.addEventListener("hf-seek", (ev) => draw(ev.detail.time));
  draw(0);
})();
