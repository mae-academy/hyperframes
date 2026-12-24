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
  const H = (x) => `\\textcolor{#F5B83D}{${x}}`;
  const R = (x) => (hl === "rot" ? H(x) : x),
    P = (x) => (hl === "pos" ? H(x) : x);
  return `\\begin{bmatrix}${R(c)}&${R("-" + s)}&${R("0")}&${P(a)}\\\\${R(s + ca)}&${R(c + ca)}&${R("-" + sa)}&${P("-" + sa + d)}\\\\${R(s + sa)}&${R(c + sa)}&${R(ca)}&${P(ca + d)}\\\\0&0&0&1\\end{bmatrix}`;
};
