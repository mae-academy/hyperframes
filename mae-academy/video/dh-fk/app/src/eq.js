// Single source for every displayed equation (Path 1 chapter 3 equations). Diffed against the SymPy oracle by tools/check_equations.mjs.
export const EQ = {
  e32: "{}^{i-1}_{i}T=R_X(\\alpha_{i-1})\\,D_X(a_{i-1})\\,R_Z(\\theta_i)\\,D_Z(d_i)",
  e34: "{}^{i-1}_{R}T=R_X(\\alpha_{i-1})",
  e35: "{}^{R}_{Q}T=D_X(a_{i-1})",
  e36: "{}^{Q}_{P}T=R_Z(\\theta_i)",
  e37: "{}^{P}_{i}T=D_Z(d_i)",
  e39: "{}^{B}_{W}T={}^{0}_{1}T\\,{}^{1}_{2}T\\cdots{}^{N-1}_{N}T",
  e310a: "{}^{B}_{S}T\\,{}^{S}_{T}T={}^{B}_{W}T\\,{}^{W}_{T}T",
  e310b: "{}^{S}_{T}T=\\left({}^{B}_{S}T\\right)^{-1}{}^{B}_{W}T\\,{}^{W}_{T}T",
  planar:
    "p=\\sum_k L_k\\begin{bmatrix}\\cos\\Sigma_k\\\\\\sin\\Sigma_k\\end{bmatrix},\\quad \\phi=\\sum_i\\theta_i",
  scara: "z=L_1-d_3,\\quad \\phi=\\theta_1+\\theta_2+\\theta_4",
  puma: "p=p(\\theta_1,\\theta_2,\\theta_3)",
};
// matrix 3.8, entries as TeX; hl = "rot" | "pos" | null
export const e38 = (hl = null) => {
  const c = "c\\theta_i",
    s = "s\\theta_i",
    ca = "c\\alpha_{i-1}",
    sa = "s\\alpha_{i-1}",
    a = "a_{i-1}",
    d = "d_i";
  const H = (x) => `\\textcolor{#B45309}{${x}}`;
  const R = (x) => (hl === "rot" ? H(x) : x),
    P = (x) => (hl === "pos" ? H(x) : x);
  return `\\begin{bmatrix}${R(c)}&${R("-" + s)}&${R("0")}&${P(a)}\\\\${R(s + ca)}&${R(c + ca)}&${R("-" + sa)}&${P("-" + sa + d)}\\\\${R(s + sa)}&${R(c + sa)}&${R(ca)}&${P(ca + d)}\\\\0&0&0&1\\end{bmatrix}`;
};

// Displayed closed forms (Scenes 8 and 9). tools/qa_code.mjs parses these exact strings and checks them against the matrix chain.
export const E38 = [
  ["c\\theta_i", "-s\\theta_i", "0", "a_{i-1}"],
  [
    "s\\theta_i\\,c\\alpha_{i-1}",
    "c\\theta_i\\,c\\alpha_{i-1}",
    "-s\\alpha_{i-1}",
    "-s\\alpha_{i-1}\\,d_i",
  ],
  [
    "s\\theta_i\\,s\\alpha_{i-1}",
    "c\\theta_i\\,s\\alpha_{i-1}",
    "c\\alpha_{i-1}",
    "c\\alpha_{i-1}\\,d_i",
  ],
  ["0", "0", "0", "1"],
];
export const SCARA_T = [
  ["c_{124}", "-s_{124}", "0", "L_2c_1+L_3c_{12}"],
  ["s_{124}", "c_{124}", "0", "L_2s_1+L_3s_{12}"],
  ["0", "0", "1", "L_1-d_3"],
  ["0", "0", "0", "1"],
];
export const PUMA_T = {
  "r_{11}": "c_1[c_{23}(c_4c_5c_6-s_4s_6)-s_{23}s_5c_6]+s_1(s_4c_5c_6+c_4s_6)",
  "r_{12}": "c_1[c_{23}(-c_4c_5s_6-s_4c_6)+s_{23}s_5s_6]-s_1(s_4c_5s_6-c_4c_6)",
  "r_{22}": "s_1[c_{23}(-c_4c_5s_6-s_4c_6)+s_{23}s_5s_6]+c_1(s_4c_5s_6-c_4c_6)",
  "r_{32}": "-s_{23}(-c_4c_5s_6-s_4c_6)+c_{23}s_5s_6",
  "r_{13}": "-c_1(c_{23}c_4s_5+s_{23}c_5)-s_1s_4s_5",
  p_x: "c_1(a_2c_2+a_3c_{23}-d_4s_{23})-s_1d_3",
  p_y: "s_1(a_2c_2+a_3c_{23}-d_4s_{23})+c_1d_3",
  p_z: "-a_2s_2-a_3s_{23}-d_4c_{23}",
};
