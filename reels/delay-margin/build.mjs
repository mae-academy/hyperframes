// DELAY MARGIN: same K, same plant, |L(jw)| identical; only T_d differs. All curves come from physics.mjs (checked in verify.mjs).
import { K, TD, TD_CRIT, yExact, pmDeg } from "./physics.mjs";
import { build } from "../_dark/page.mjs";
const DUR = 13,
  SPAN = 1.4,
  N = 800;
const T = { playEnd: 10.2, ans: 10.3, reset: 12.4 };
const DATA = TD.map((Td) =>
  Array.from({ length: N + 1 }, (_, i) => +yExact((i * SPAN) / N, Td).toFixed(4)),
);
const cfg = {
  T,
  SPAN,
  DATA: Object.assign(
    {
      td: TD,
      tc: TD_CRIT,
      crit: Array.from({ length: N + 1 }, (_, i) => +yExact((i * SPAN) / N, TD_CRIT).toFixed(4)),
    },
    DATA,
  ),
};
if (
  Math.round(pmDeg(0.1)) !== 33 ||
  Math.round(pmDeg(0.2)) !== -25 ||
  Math.round(TD_CRIT * 1000) !== 157 ||
  K !== 10
)
  throw new Error("on-screen numbers");
if (!(T.ans > 10 && T.reset - T.ans >= 1.5)) throw new Error("timeline");
build({ dir: import.meta.url, title: "Delay margin", DUR, cfg });
