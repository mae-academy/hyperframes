// Three identical loops (same K, same plant, same magnitude), three delays. Curves are exact (method of steps), sampled at build time.
(() => {
  const V = DK(),
    { C, clamp, seg, ctx, text, line, dot } = V;
  const { DUR, T, DATA, SPAN } = window.__CFG;
  const LANES = [{ y: 490 }, { y: 720 }, { y: 950 }];
  const X0 = 90,
    X1 = 990,
    H = 180,
    YMIN = -1.2,
    YMAX = 4; // lane plot: same scale for all three, setpoint = 1
  const X = (t) => X0 + ((X1 - X0) * t) / SPAN,
    Y = (L, v) => L.y + H - (H * (v - YMIN)) / (YMAX - YMIN);
  // phase panel: -90 deg - w*Td, w in [0, 20] rad/s, phase axis -90 .. -330 deg
  const PX = (w) => 200 + (810 * w) / 20,
    PY = (ph) => 1230 + ((-90 - ph) / 240) * 140;
  const phase = (Td, wMax = 20) => {
    const o = [];
    for (let i = 0; i <= 100; i++) {
      const w = (wMax * i) / 100;
      o.push([PX(w), PY(-90 - (180 / Math.PI) * w * Td)]);
    }
    return o;
  };
  V.run((t) => {
    const reset = seg(t, T.reset, DUR); // 1 -> back to the frame-0 state
    const play = t < T.reset ? clamp(t / T.playEnd) * SPAN : 0; // simulation time under the playhead
    const bright = 1 - reset; // drawn-over curves fade back to the ghost
    const ans = seg(t, T.ans, T.ans + 0.3) * (1 - reset);
    const punch = 1 + 0.05 * (1 - seg(t, 0, 0.5)) + 0.05 * seg(t, DUR - 0.5, DUR);
    ctx.save();
    ctx.translate(540, 300);
    ctx.scale(punch, punch);
    ctx.translate(-540, -300);
    text(
      [
        ["Same gain. ", "b"],
        ["Only delay changes.", "b"],
      ],
      540,
      300,
      64,
      C.white,
    );
    ctx.restore();
    text(
      [
        ["L", "i"],
        ["(", ""],
        ["s", "i"],
        [") = 10 ", ""],
        ["e", "i"],
        ["−sT", "isup"],
        ["d", "isupsub"],
        [" / ", ""],
        ["s", "i"],
      ],
      540,
      390,
      58,
      C.white,
    );
    // one lane: label, ghost of the whole curve, bright part up to the playhead, live marker and output bar
    const lane = (L, d, col, td, pm, up, alpha) => {
      if (alpha <= 0.002) return;
      const curve = (upto) => {
        const n = Math.round((upto / SPAN) * (d.length - 1));
        const o = [];
        for (let i = 0; i <= n; i++) o.push([X((i * SPAN) / (d.length - 1)), Y(L, d[i])]);
        return o;
      };
      text(
        [
          ["T", "i"],
          ["d", "isub"],
          [" = " + td, ""],
        ],
        X0,
        L.y - 18,
        46,
        col,
        alpha,
        "left",
      );
      text("PM " + pm, X1, L.y - 18, 46, col, alpha, "right");
      ctx.save();
      ctx.beginPath();
      ctx.rect(X0 - 14, L.y + 8, X1 - X0 + 28, H + 8);
      ctx.clip();
      line(curve(SPAN), col, 3, 0.3 * alpha);
      line(curve(up), col, 7, bright * alpha, 14);
      const v = d[Math.round((up / SPAN) * (d.length - 1))];
      dot(X(up), Y(L, v), 13, col, alpha, 24);
      dot(X(up), Y(L, v), 5, C.white, alpha);
      ctx.restore();
      line(
        [
          [1022, Y(L, 0)],
          [1022, Math.min(L.y + H + 16, Math.max(L.y + 8, Y(L, v)))],
        ],
        col,
        14,
        0.9 * alpha,
      );
    };
    LANES.forEach((L) => {
      line(
        [
          [X0, Y(L, 1)],
          [X1, Y(L, 1)],
        ],
        C.white,
        2,
        0.45,
        0,
        [10, 10],
      );
      line(
        [
          [X0, Y(L, 0)],
          [X1, Y(L, 0)],
        ],
        C.grid,
        2,
      );
    });
    lane(LANES[0], DATA[0], C.blue, "0 ms", "90°", play, 1);
    lane(LANES[1], DATA[1], C.purple, "100 ms", "33°", play, 1);
    lane(
      LANES[2],
      DATA[2],
      C.red,
      "200 ms",
      "−25°",
      play,
      t < T.ans
        ? 1
        : t < T.reset
          ? 1 - seg(t, T.ans, T.ans + 0.12)
          : seg(t, T.reset + 0.12, T.reset + 0.35),
    );
    const upc = clamp((t - T.ans - 0.15) / (T.reset - T.ans - 0.3)) * SPAN;
    lane(
      LANES[2],
      DATA.crit,
      C.white,
      "157 ms",
      "0°",
      upc,
      t < T.ans ? 0 : seg(t, T.ans + 0.12, T.ans + 0.25) * (1 - seg(t, T.reset, T.reset + 0.12)),
    );
    line(
      [
        [X(play), 500],
        [X(play), 1138],
      ],
      C.white,
      2,
      0.25,
    );
    // phase panel
    text("Same magnitude. Different phase.", 540, 1188, 46, C.white);
    line(
      [
        [PX(0), PY(-180)],
        [PX(20), PY(-180)],
      ],
      C.red,
      2,
      0.8,
      0,
      [8, 8],
    );
    text("−180°", 182, PY(-180), 44, C.red, 1, "right");
    line(
      [
        [PX(0), PY(-90)],
        [PX(0), PY(-330)],
      ],
      C.grid,
      2,
    );
    line(
      [
        [PX(10), PY(-90)],
        [PX(10), PY(-330)],
      ],
      C.dim,
      2,
      0.8,
      0,
      [6, 8],
    );
    text(
      [
        ["ω", "i"],
        ["c", "sub"],
        [" = 10 rad/s", ""],
      ],
      PX(10) - 18,
      1330,
      44,
      C.dim,
      1,
      "right",
    );
    const COLS = [C.blue, C.purple, C.red];
    COLS.forEach((c, k) => line(phase(DATA.td[k]), c, 5, 0.95));
    // frequency marker sweeping the three phase curves (loops exactly over DUR)
    const wm = 10 - 8 * Math.cos((2 * Math.PI * 2 * t) / DUR);
    COLS.forEach((c, k) => dot(PX(wm), PY(-90 - (180 / Math.PI) * wm * DATA.td[k]), 9, c, 1, 16));
    // the answer: the critical curve draws itself and crosses -180 exactly at the crossover
    if (ans > 0.002) {
      line(phase(DATA.tc, 20 * seg(t, T.ans, T.ans + 0.9)), C.white, 7, 1 - reset, 18);
      dot(
        PX(10),
        PY(-180),
        12 + 6 * (1 - seg(t, T.ans + 0.45, T.ans + 1.2)),
        C.white,
        ans * seg(t, T.ans + 0.4, T.ans + 0.5),
        22,
      );
    }
    const q = t < T.reset ? 1 - seg(t, T.ans - 0.25, T.ans) : seg(t, T.reset + 0.25, DUR);
    text([["How much delay breaks it?", "b"]], 540, 1415, 60, C.white, q);
    if (ans > 0)
      text(
        [
          ["T", "i"],
          ["d,max", "isub"],
          [" = π / 2", ""],
          ["K", "i"],
          [" = 157 ms", ""],
        ],
        540,
        1415,
        64,
        C.white,
        seg(t, T.ans, T.ans + 0.3) * (1 - seg(t, T.reset, T.reset + 0.25)),
      );
    text("@MAE.Academy", 540, 1479, 34, C.dim, 0.8);
  });
})();
