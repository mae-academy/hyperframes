import { ROBOTS } from "./kin.js";
export const ROWS = {
  R3: [
    ["0", "0", "0", "\\theta_1"],
    ["0", "L_1", "0", "\\theta_2"],
    ["0", "L_2", "0", "\\theta_3"],
  ],
  R4: [
    ["0", "0", "0", "\\theta_1"],
    ["0", "L_1", "0", "\\theta_2"],
    ["0", "L_2", "0", "\\theta_3"],
    ["0", "L_3", "0", "\\theta_4"],
  ],
  SCARA: [
    ["0", "0", "L_1", "\\theta_1"],
    ["0", "L_2", "0", "\\theta_2"],
    ["\\pi", "L_3", "d_3", "0"],
    ["\\pi", "0", "0", "\\theta_4"],
  ],
  PUMA: [
    ["0", "0", "0", "\\theta_1"],
    ["-\\pi/2", "0", "0", "\\theta_2"],
    ["0", "a_2", "d_3", "\\theta_3"],
    ["-\\pi/2", "a_3", "d_4", "\\theta_4"],
    ["\\pi/2", "0", "0", "\\theta_5"],
    ["-\\pi/2", "0", "0", "\\theta_6"],
  ],
};
// numeric values used in the film (same as Scene 10), appended to symbolic entries
const NUM = {
  R3: { L_1: "1.0", L_2: "0.8" },
  R4: { L_1: "1.0", L_2: "0.8", L_3: "0.6" },
  SCARA: { L_1: "0.40", L_2: "0.50", L_3: "0.40" },
  PUMA: { a_2: "1.0", a_3: "0.1", d_3: "0.3", d_4: "1.0" },
};
export const rowLedger = (key, i) => {
  const r = ROWS[key][i - 1],
    v = ROBOTS[key].rows[i - 1].v,
    n = NUM[key];
  const val = (s) => (n[s] ? `${s} = ${n[s]}\\ \\mathrm{m}` : s);
  return [
    `\\alpha_{${i - 1}} = ${r[0]}`,
    `a_{${i - 1}} = ${val(r[1])}`,
    `d_{${i}} = ${v === "d" ? "\\text{varies}" : val(r[2])}`,
    `\\theta_{${i}} = ${v === "th" ? "\\text{varies}" : r[3]}`,
  ];
};
