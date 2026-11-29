// Timeline for "MAXIMUM POWER TRANSFER" (24.4 s): a source with an internal resistance feeds a load. The circuit, the power curve, where
// the power goes and the efficiency are drawn on a canvas from the load resistance alone (hf-seek protocol). Text, counters and cards are
// GSAP. Everything is a pure function of timeline time: no callbacks, no clocks, no randomness.
(function () {
  const CFG = window.__CFG;
  const { T, CIR, GRA, BAR, DK, V, RS } = CFG;
  const tl = gsap.timeline({ paused: true });
  const ft = (target, from, to, at) =>
    tl.fromTo(target, from, Object.assign({ immediateRender: false }, to), at);

  // @CUES-BEGIN
  const CUES = [
    [0.0, "thump"], // opening impact on the finished picture
    [1.6, "snap"], // rewind
    [2.4, "click"], // a real battery
    [2.6, "snap"], // it has its own resistance
    [2.8, "click"], // where the power goes
    [4.4, "click"], // a tiny load
    [4.6, "snap"],
    [6.6, "click"], // a huge load
    [6.8, "snap"],
    [9.0, "click"], // somewhere in between
    [9.2, "snap"],
    [11.2, "click"], // the top of the hill
    [11.4, "snap"],
    [11.6, "click"], // the slope readout
    [13.8, "click"], // the rule
    [14.0, "snap"], // R_L = R_s
    [16.2, "click"], // the price
    [16.4, "snap"],
    [16.6, "click"], // the efficiency curve
    [18.2, "click"], // choose
    [18.4, "snap"],
    [19.8, "thump"], // lock
    [20.6, "click"], // match the load
    [21.8, "snap"], // CTA reveal
    [23.4, "click"], // engagement pulse
  ];
  // @CUES-END
  const EXPORT = [];
  const used = new Set();
  /** every cue is tied to the element that visibly appears at that instant (probed by verify.mjs) */
  function hit(t, kind, sel) {
    const i = CUES.findIndex((c) => c[0] === t && c[1] === kind);
    if (i < 0) throw new Error(`visual event at ${t}s (${kind}) has no CUES entry`);
    used.add(i);
    EXPORT.push({ t, kind, sel });
    return t;
  }
  let curBanner = "#bn0",
    curCount = "#c0",
    curForm = "#fm0";
  function bnSwap(n, t) {
    ft(curBanner, { opacity: 1 }, { opacity: 0, duration: 0.2, ease: "power1.in" }, t);
    ft(n, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power1.out" }, t + 0.08);
    curBanner = n;
  }
  function cswap(n, t, pop) {
    if (curCount)
      ft(
        curCount,
        { opacity: 1 },
        { opacity: 0, duration: pop ? 0.12 : 0.05, ease: "power1.in" },
        t,
      );
    ft(
      n,
      { opacity: 0, scale: pop ? 1.18 : 1.05 },
      { opacity: 1, scale: 1, duration: pop ? 0.4 : 0.12, ease: pop ? "power3.out" : "power2.out" },
      t,
    );
    curCount = n;
  }
  function fswap(n, t) {
    if (curForm) ft(curForm, { opacity: 1 }, { opacity: 0, duration: 0.18, ease: "power1.in" }, t);
    ft(n, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power1.out" }, t + 0.08);
    curForm = n;
  }
  const pop = (sel, at, y) =>
    ft(
      sel,
      { opacity: 0, y: y === undefined ? 10 : y },
      { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" },
      at,
    );
  const fade = (sel, at, d) =>
    ft(sel, { opacity: 1 }, { opacity: 0, duration: d || 0.25, ease: "power1.in" }, at);

  // ---------------------------------------------------------------- 0.0 - 2.4  the finished picture (the best load), then the rewind
  gsap.set(["#lBw", "#lBd"], { opacity: 1 });
  hit(0.0, "thump", "#flash0");
  ft("#flash0", { opacity: 0.6 }, { opacity: 0, duration: 0.7, ease: "power2.out" }, 0);
  hit(T.rewind0, "snap", "#rw");
  ft("#rw", { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power2.out" }, T.rewind0);
  tl.fromTo(
    "#rw",
    { opacity: 1 },
    { opacity: 0, duration: 0.7, ease: "power2.in", immediateRender: false },
    T.rewind0 + 0.4,
  );
  fade("#c0", T.rewind0, 0.3);
  fade("#fm0", T.rewind0, 0.3);
  ["#lBw", "#lBd"].forEach((s) => fade(s, T.rewind0, 0.3));
  curCount = null;
  curForm = null;

  /** one beat: the counter and the formula (the picture moves in the canvas) */
  function beat(ci, at) {
    hit(at, "snap", "#c" + ci);
    cswap("#c" + ci, at, true);
    fswap("#f" + ci, at + 0.3);
  }
  const bannerAt = (k) => {
    hit(T.st[k], "click", "#bn" + (k + 1));
    bnSwap("#bn" + (k + 1), T.st[k]);
  };
  bannerAt(0);
  beat(1, T.sw[0]);
  hit(T.pops[0], "click", "#lBw");
  pop("#lBw", T.pops[0], 8);
  pop("#lBd", T.pops[0], 8);
  bannerAt(1);
  beat(2, T.sw[1]);
  bannerAt(2);
  beat(3, T.sw[2]);
  bannerAt(3);
  beat(4, T.sw[3]);
  bannerAt(4);
  beat(5, T.sw[4]);
  hit(T.pops[1], "click", "#lSl");
  pop("#lSl", T.pops[1], 8);
  fade("#lSl", T.st[5] - 0.1, 0.25);
  bannerAt(5);
  beat(6, T.sw[5]);
  bannerAt(6);
  beat(7, T.sw[6]);
  hit(T.pops[2], "click", "#lEta");
  pop("#lEta", T.pops[2], 8);
  bannerAt(7);
  beat(8, T.sw[7]);

  // ---------------------------------------------------------------- the lock
  const LK = T.lock;
  hit(LK, "thump", "#glow");
  ft("#glow", { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power2.out" }, LK);
  tl.fromTo(
    "#glow",
    { opacity: 1 },
    { opacity: 0, duration: 1.0, ease: "power2.inOut", immediateRender: false },
    LK + 0.2,
  );
  cswap("#cfin", LK + 0.3, true);
  fswap("#f9", LK + 0.6);
  hit(T.banF, "click", "#bnF");
  bnSwap("#bnF", T.banF);

  // ---------------------------------------------------------------- CTA
  hit(T.card, "snap", "#card");
  ft(curBanner, { opacity: 1 }, { opacity: 0, duration: 0.2, ease: "power1.in" }, T.card - 0.1);
  ft("#banner", { opacity: 1 }, { opacity: 0, duration: 0.2, ease: "power1.in" }, T.card - 0.1);
  ft("#card", { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power1.out" }, T.card);
  ft("#ct1", { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power2.out" }, T.card + 0.1);
  ft("#ct2", { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power2.out" }, T.card + 0.4);
  ft("#ct2b", { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power2.out" }, T.card + 0.7);
  ft("#ct3", { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power2.out" }, T.card + 1.1);
  hit(T.pulse, "click", "#ctaglow");
  ft("#ctaglow", { opacity: 0 }, { opacity: 0.45, duration: 0.25, ease: "power2.out" }, T.pulse);
  tl.fromTo(
    "#ctaglow",
    { opacity: 0.45 },
    { opacity: 0, duration: 0.6, ease: "power2.in", immediateRender: false },
    T.pulse + 0.35,
  );

  tl.to({}, { duration: 0.0001 }, 24.3999);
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
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const smooth = (v) => {
    v = clamp01(v);
    return v * v * (3 - 2 * v);
  };
  const easeOut = (v) => 1 - Math.pow(1 - clamp01(v), 3);
  const box = (t, a, b, fi, fo) => smooth((t - a) / fi) * (1 - smooth((t - b) / fo));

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
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  }
  function arrowHead(x, y, ang, color, alpha, size) {
    if (alpha <= 0.001) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.8, -size * 0.7);
    ctx.lineTo(-size * 0.8, size * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  const hookA = (t) => (t < T.rewind0 ? 1 : 1 - smooth((t - T.rewind0) / 0.5));
  /** alpha of something that is on screen in the finished picture, leaves with the rewind and returns at `start` */
  const stageA = (t, start, fi) => (t < 2.1 ? hookA(t) : smooth((t - start) / (fi || 0.3)));

  /** a number in the KaTeX digits followed by its unit in math italic */
  function numText(num, unit, x, y, size, color, a, align) {
    if (a <= 0.01) return;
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
      ctx.font = `italic ${size}px KaTeX_Math`;
      wu = ctx.measureText(unit).width + size * 0.15;
    }
    const total = wn + wu;
    const x0 = align === "right" ? x - total : align === "left" ? x : x - total / 2;
    ctx.textAlign = "left";
    ctx.font = `${size}px KaTeX_Main`;
    ctx.fillText(num, x0, y);
    if (unit) {
      ctx.font = `italic ${size}px KaTeX_Math`;
      ctx.fillText(unit, x0 + wn + size * 0.15, y);
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- the load resistance: a monotone cubic through the keyframes
  function monoEval(keys, t) {
    const n = keys.length,
      m = keys[0].length - 1;
    if (t <= keys[0][0]) return keys[0].slice(1);
    if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
    let i = 0;
    while (keys[i + 1][0] <= t) i++;
    const t0 = keys[i][0],
      t1 = keys[i + 1][0],
      dt = t1 - t0,
      u = (t - t0) / dt;
    const h00 = (1 + 2 * u) * (1 - u) * (1 - u),
      h10 = u * (1 - u) * (1 - u),
      h01 = u * u * (3 - 2 * u),
      h11 = u * u * (u - 1);
    const out = [];
    for (let c = 1; c <= m; c++) {
      const sl = (a, b) => (keys[b][c] - keys[a][c]) / (keys[b][0] - keys[a][0]);
      const tang = (k) => {
        if (k === 0 || k === n - 1) return 0;
        const s0 = sl(k - 1, k),
          s1 = sl(k, k + 1);
        return s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1);
      };
      out.push(
        h00 * keys[i][c] + h10 * dt * tang(i) + h01 * keys[i + 1][c] + h11 * dt * tang(i + 1),
      );
    }
    return out;
  }
  const rlAt = (t) => monoEval(DK, t)[0];
  const Pw = (rl) => (V * V * rl) / ((RS + rl) * (RS + rl));
  const slope = (rl) => (V * V * (RS - rl)) / Math.pow(RS + rl, 3);

  // tables: the range of load values visited so far (the recorded curve) and the charge that has flowed (the position of the dots)
  const DT = 0.01,
    NT = Math.ceil(24.4 / DT) + 5;
  const VMIN = new Float64Array(NT),
    VMAX = new Float64Array(NT),
    PH = new Float64Array(NT);
  {
    let lo = 1e9,
      hi = -1e9,
      ph = 0;
    for (let i = 0; i < NT; i++) {
      const tt = i * DT,
        rl = rlAt(tt);
      if (tt >= T.st[0]) {
        lo = Math.min(lo, rl);
        hi = Math.max(hi, rl);
      }
      VMIN[i] = lo;
      VMAX[i] = hi;
      PH[i] = ph;
      ph += (V / (RS + rl)) * DT;
    }
  }
  const tab = (arr, t) => {
    const f = Math.max(0, t) / DT,
      i = Math.min(NT - 2, Math.floor(f));
    return arr[i] + (arr[i + 1] - arr[i]) * (f - i);
  };

  // ---------------------------------------------------------------- DOM labels that follow a point
  const EL = {};
  ["lPk"].forEach((id) => (EL[id] = document.getElementById(id)));
  const VIEW0 = [540, 760];
  function labelAt(id, p, a, dx, dy) {
    if (!EL[id]) return;
    EL[id].style.opacity = String(Math.max(0, Math.min(1, 3.6 * a)));
    EL[id].style.transform =
      `translate(${(p[0] - VIEW0[0] + (dx || 0)).toFixed(1)}px,${(p[1] - VIEW0[1] + (dy || 0)).toFixed(1)}px)`;
  }

  // ================================================================ the circuit
  const loop = [
    [CIR.xl, CIR.yt],
    [CIR.xr, CIR.yt],
    [CIR.xr, CIR.yb],
    [CIR.xl, CIR.yb],
  ];
  const segLen = loop.map((p, i) => {
    const q = loop[(i + 1) % 4];
    return Math.hypot(q[0] - p[0], q[1] - p[1]);
  });
  const PER = segLen.reduce((a, b) => a + b, 0);
  /** the point at distance s along the loop (clockwise from the top left corner) */
  function onLoop(s) {
    s = ((s % PER) + PER) % PER;
    for (let i = 0; i < 4; i++) {
      if (s <= segLen[i]) {
        const p = loop[i],
          q = loop[(i + 1) % 4],
          u = s / segLen[i];
        return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
      }
      s -= segLen[i];
    }
    return loop[0];
  }
  function zigzag(x0, y0, x1, y1, amp, teeth) {
    const pts = [[x0, y0]];
    const dx = x1 - x0,
      dy = y1 - y0,
      len = Math.hypot(dx, dy),
      nx = -dy / len,
      ny = dx / len;
    for (let i = 0; i < teeth; i++) {
      const u = (i + 0.5) / teeth,
        sgn = i % 2 ? 1 : -1;
      pts.push([x0 + dx * u + nx * amp * sgn, y0 + dy * u + ny * amp * sgn]);
    }
    pts.push([x1, y1]);
    return pts;
  }

  function drawCircuit(t, rl) {
    const I = V / (RS + rl),
      pw = I * I * RS,
      pl = I * I * rl;
    const a = 1;
    // wires
    const wire = (pts) => line(pts, WHITE, 4, 0.85 * a, 6);
    wire([
      [CIR.xl, 470],
      [CIR.xl, CIR.yt],
      [CIR.rs0, CIR.yt],
    ]);
    wire([
      [CIR.rs1, CIR.yt],
      [CIR.xr, CIR.yt],
      [CIR.xr, CIR.rl0],
    ]);
    wire([
      [CIR.xr, CIR.rl1],
      [CIR.xr, CIR.yb],
      [CIR.xl, CIR.yb],
      [CIR.xl, 530],
    ]);
    // the battery: two cells, the long plate is the positive terminal (top)
    for (const [y, half] of [
      [478, 30],
      [492, 17],
      [508, 30],
      [522, 17],
    ])
      line(
        [
          [CIR.xl - half, y],
          [CIR.xl + half, y],
        ],
        BLUE,
        y === 478 || y === 508 ? 5 : 8,
        1,
        8,
      );
    line(
      [
        [CIR.xl, 492],
        [CIR.xl, 508],
      ],
      WHITE,
      4,
      0.85,
      0,
    );
    line(
      [
        [CIR.xl, 470],
        [CIR.xl, 478],
      ],
      WHITE,
      4,
      0.85,
      0,
    );
    line(
      [
        [CIR.xl, 522],
        [CIR.xl, 530],
      ],
      WHITE,
      4,
      0.85,
      0,
    );
    numText("+", "", CIR.xl + 52, 478, 30, WHITE, 0.9, "center");
    numText("−", "", CIR.xl + 52, 522, 30, WHITE, 0.9, "center");
    // the internal resistance Rs (red) and the load RL (blue): the glow is the heat, it grows with the power in each
    const heatS = clamp01(pw / 36),
      heatL = clamp01(pl / 9);
    line(zigzag(CIR.rs0, CIR.yt, CIR.rs1, CIR.yt, 15, 7), RED, 5, 1, 6 + 34 * heatS);
    line(zigzag(CIR.xr, CIR.rl0, CIR.xr, CIR.rl1, 15, 7), BLUE, 5, 1, 6 + 34 * heatL);
    // the arrow through the load: it is a variable resistor
    line(
      [
        [CIR.xr - 36, CIR.rl1 - 6],
        [CIR.xr + 36, CIR.rl0 + 6],
      ],
      WHITE,
      3,
      0.8,
      0,
    );
    arrowHead(CIR.xr + 36, CIR.rl0 + 6, Math.atan2(-(CIR.rl1 - CIR.rl0 - 12), 72), WHITE, 0.8, 11);
    // the current: dots that travel round the loop, their speed is the current
    const phase = tab(PH, t) * 110;
    const gap = 37,
      n = Math.round(PER / gap);
    for (let j = 0; j < n; j++) {
      const p = onLoop(phase + (j * PER) / n);
      // not inside the battery's plates (they would hide the plates): skip a short stretch there
      if (Math.abs(p[0] - CIR.xl) < 2 && p[1] > 470 && p[1] < 530) continue;
      dot(p[0], p[1], 4.6, WHITE, 0.95, 10);
    }
    // numbers
    numText(I.toFixed(2), "A", 700, 365, 30, WHITE, 1, "left");
    numText(rl.toFixed(1), "Ω", 885, 512, 30, BLUE, 1);
  }

  // ================================================================ the power curve
  const GX = (rl) => GRA.x0 + (rl / GRA.rmax) * (GRA.x1 - GRA.x0);
  const GY = (p) => GRA.y0 - (p / GRA.pmax) * (GRA.y0 - GRA.y1);
  function drawGraph(t, rl) {
    // axes, grid, ticks
    for (const p of [3, 6, 9]) {
      line(
        [
          [GRA.x0, GY(p)],
          [GRA.x1, GY(p)],
        ],
        "rgba(255,255,255,0.10)",
        2,
        1,
        0,
      );
      numText(String(p), "", GRA.x0 - 22, GY(p), 22, "rgba(255,255,255,0.8)", 1, "center");
    }
    line(
      [
        [GRA.x0, GY(0)],
        [GRA.x1 + 6, GY(0)],
      ],
      WHITE,
      3,
      0.7,
      0,
    );
    line(
      [
        [GRA.x0, GY(0)],
        [GRA.x0, GY(10) - 6],
      ],
      WHITE,
      3,
      0.7,
      0,
    );
    for (const r of [0, 4, 8, 12, 16, 20])
      numText(String(r), "", GX(r), GRA.y0 + 22, 22, "rgba(255,255,255,0.8)", 1, "center");

    // the recorded curve: only the load values the dot has visited so far, then the whole curve once the picture is complete
    const hook = t < 2.1;
    const full = hook ? hookA(t) : smooth((t - T.st[3]) / 0.4);
    const lo = hook ? 0.02 : tab(VMIN, t),
      hi = hook ? 20 : tab(VMAX, t);
    const curve = (a, b, step) => {
      const pts = [];
      for (let r = a; r <= b + 1e-9; r += step) pts.push([GX(r), GY(Pw(r))]);
      return pts;
    };
    const aVis = hook ? hookA(t) : stageA(t, T.st[0] + 0.1, 0.3);
    line(curve(Math.max(0.02, lo), Math.min(20, hi), 0.1), BLUE, 5, aVis, 14);
    if (!hook && full > 0.01) {
      line(curve(0.02, 20, 0.1), BLUE, 5, full * 0.9, 14);
    }

    // the peak: a star at R_L = R_s with dashed guides, and its label
    const aPk = hook ? hookA(t) : smooth((t - (T.sw[3] + 1.2)) / 0.35);
    if (aPk > 0.01) {
      const px = GX(RS),
        py = GY(Pw(RS));
      line(
        [
          [px, py],
          [px, GY(0)],
        ],
        WHITE,
        2,
        0.45 * aPk,
        0,
        [7, 7],
      );
      line(
        [
          [GRA.x0, py],
          [px, py],
        ],
        WHITE,
        2,
        0.45 * aPk,
        0,
        [7, 7],
      );
      const flare = box(t, T.sw[3] + 1.2, T.sw[3] + 2.0, 0.1, 0.6);
      dot(px, py, 9 + 12 * flare, WHITE, aPk, 16);
      dot(px, py, 5, BLUE, aPk, 0);
      labelAt("lPk", [px, py], aPk, 150, -44);
    } else labelAt("lPk", [GX(RS), GY(9)], 0, 150, -44);

    // the efficiency curve (from the price stage): 0 .. 100 % over the same height
    const aEta = stageA(t, T.pops[2], 0.35);
    if (aEta > 0.01) {
      const pts = [];
      for (let r = 0.02; r <= 20; r += 0.1) pts.push([GX(r), GY((r / (RS + r)) * GRA.pmax)]);
      line(pts, PURPLE, 5, aEta, 12);
      line(
        [
          [GRA.x0, GY(5)],
          [GRA.x1, GY(5)],
        ],
        PURPLE,
        2,
        0.4 * aEta,
        0,
        [8, 8],
      );
      const eta = rl / (RS + rl);
      dot(GX(rl), GY(eta * GRA.pmax), 8, WHITE, aEta, 12);
      dot(GX(rl), GY(eta * GRA.pmax), 4, PURPLE, aEta, 0);
      numText(String(Math.round(eta * 100)), "%", 930, 800, 34, PURPLE, aEta, "right");
    }

    // the dot on the power curve: the load now
    const p = Pw(rl);
    const aDot = hook ? hookA(t) : stageA(t, T.st[0], 0.3);
    line(
      [
        [GX(rl), GY(p)],
        [GX(rl), GY(0)],
      ],
      WHITE,
      2,
      0.5 * aDot,
      0,
      [6, 6],
    );
    // the tangent (slope) while the top of the hill is examined
    const aTan = box(t, T.st[4], T.st[5], 0.3, 0.3);
    if (aTan > 0.01) {
      const m = slope(rl),
        k = (-m * ((GRA.y0 - GRA.y1) / GRA.pmax)) / ((GRA.x1 - GRA.x0) / GRA.rmax);
      const L = 120;
      const col = Math.abs(m) < 0.03 ? WHITE : m > 0 ? BLUE : RED;
      line(
        [
          [GX(rl) - L, GY(p) - k * L],
          [GX(rl) + L, GY(p) + k * L],
        ],
        col,
        5,
        0.95 * aTan,
        12,
      );
      numText(
        (m >= 0.005 ? "+" : m <= -0.005 ? "−" : "") + Math.abs(m).toFixed(2),
        "",
        880,
        700,
        30,
        col,
        aTan,
        "center",
      );
    }
    dot(GX(rl), GY(p), 11, WHITE, aDot, 14);
    dot(GX(rl), GY(p), 5.5, BLUE, aDot, 0);
    numText(p.toFixed(1), "W", 930, 760, 34, BLUE, aDot, "right");
  }

  // ================================================================ where the power goes
  function drawBar(t, rl) {
    const I = V / (RS + rl),
      pw = I * I * RS,
      pl = I * I * rl;
    const a = t < 2.1 ? hookA(t) : stageA(t, T.pops[0], 0.3);
    if (a <= 0.01) return;
    const k = (BAR.x1 - BAR.x0) / BAR.pmax;
    line(
      [
        [BAR.x0, (BAR.y0 + BAR.y1) / 2],
        [BAR.x1, (BAR.y0 + BAR.y1) / 2],
      ],
      "rgba(255,255,255,0.14)",
      BAR.y1 - BAR.y0 + 8,
      a,
      0,
    );
    const yc = (BAR.y0 + BAR.y1) / 2;
    line(
      [
        [BAR.x0, yc],
        [BAR.x0 + pw * k, yc],
      ],
      RED,
      BAR.y1 - BAR.y0,
      a,
      12,
    );
    line(
      [
        [BAR.x0 + pw * k, yc],
        [BAR.x0 + (pw + pl) * k, yc],
      ],
      BLUE,
      BAR.y1 - BAR.y0,
      a,
      12,
    );
    numText(pw.toFixed(1), "W", 300, 1232, 32, RED, a);
    numText(pl.toFixed(1), "W", 740, 1232, 32, BLUE, a);
  }

  function drawLock(t) {
    const u = t - T.lock;
    if (u < 0 || u > 1.3) return;
    const cx = 540,
      cy = 800;
    if (u < 0.5) {
      const g = ctx.createRadialGradient(cx, cy, 20, cx, cy, 700);
      g.addColorStop(0, "rgba(176,38,255," + (0.3 * (1 - u / 0.5)).toFixed(3) + ")");
      g.addColorStop(1, "rgba(176,38,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1080, 1920);
    }
    if (u < 0.6) {
      const x = 90 + 900 * easeOut(u / 0.55);
      ctx.save();
      ctx.globalAlpha = 1 - smooth((u - 0.45) / 0.15);
      ctx.shadowColor = PURPLE;
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.moveTo(x, 340);
      ctx.lineTo(x, 1250);
      ctx.strokeStyle = PURPLE;
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.restore();
    }
    [
      [90, 340],
      [990, 340],
      [90, 1250],
      [990, 1250],
    ].forEach(([x, y], i) => {
      const v = clamp01((u - 0.1 - i * 0.05) / 0.5);
      if (v <= 0 || v >= 1) return;
      const r = 20 * Math.sin(Math.PI * v) + 4;
      ctx.save();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.shadowColor = "#fff";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.lineTo(x + r, y);
      ctx.moveTo(x, y - r);
      ctx.lineTo(x, y + r);
      ctx.stroke();
      ctx.restore();
    });
    [
      [PURPLE, 660, 0, 0.7],
      [RED, 520, 0.1, 0.6],
    ].forEach(([c, R, d0, dur]) => {
      const v = clamp01((u - d0) / dur);
      if (v <= 0 || v >= 1) return;
      ctx.save();
      ctx.globalAlpha = 1 - v;
      ctx.strokeStyle = c;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, 10 + R * easeOut(v), 0, 2 * Math.PI);
      ctx.stroke();
      ctx.restore();
    });
    CFG.spark.forEach((sp, i) => {
      const v = clamp01((u - 0.05) / 0.8);
      if (v <= 0 || v >= 1) return;
      ctx.save();
      ctx.globalAlpha = 1 - v;
      ctx.fillStyle = i % 3 === 0 ? RED : i % 3 === 1 ? PURPLE : "#fff";
      ctx.beginPath();
      ctx.arc(
        cx + Math.cos(sp.a) * sp.d * easeOut(v),
        cy + Math.sin(sp.a) * sp.d * easeOut(v),
        sp.r,
        0,
        2 * Math.PI,
      );
      ctx.fill();
      ctx.restore();
    });
  }

  function draw(t) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, 1080, 1920);
    const rl = rlAt(t);
    drawCircuit(t, rl);
    drawGraph(t, rl);
    drawBar(t, rl);
    drawLock(t);
  }

  window.__SCHED = T;
  window.__draw = draw;
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
  window.addEventListener("hf-seek", (ev) => draw(ev.detail.time));
  draw(0);
})();
