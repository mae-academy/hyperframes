// Burned-in subtitles: clean script text (never ASR strings), typeset math, aligned word-by-word to timeline_sync.json.
// Token syntax: text*n = this token covers n spoken words (default 1); $...$ is KaTeX (no spaces inside).
import { meta } from "./sync.js";
import { ptx } from "./world.js";
export const LINES = [
  "Kinematics is motion without forces or torques.",
  "Joint values go in; one position and orientation come out.",
  "Chapter 3: links, frames, D-H*2 parameters, transforms, verified two ways.",
  "Revolute joints rotate; prismatic joints translate.",
  "Joint $i$ connects link $i−1$*3 to link $i$, from base link $0$ to link $n$.",
  "Between two axes, the common perpendicular is unique, double if they intersect, infinite if parallel.",
  "$Z_{i-1}$*4 lies on joint axis $i-1$;*3 $X_{i-1}$*4 is perpendicular toward axis $i$; $Y_{i-1}$*4 follows the right-hand*2 rule.",
  "$90°$*2 at both ends.",
  "Four parameters carry frame $\\{i−1\\}$*3 onto frame $\\{i\\}$: $a_{i-1}$*4 and $\\alpha_{i-1}$*4 for the $Z$ axes; $d_i$*2 and $\\theta_i$*2 for the $X$ axes.",
  "Down $X_{i-1}$.*4",
  "$\\alpha_{i-1}$*4 is a true angle, $Z_{i-1}$*4 to $Z_i$,*2 counterclockwise positive.",
  "$d_i$*2 is in true length.",
  "$a_{i-1}$*4 points at your eye.",
  "Down $Z_i$.*2",
  "$\\theta_i$*2 is a true angle, $X_{i-1}$*4 to $X_i$.*2",
  "$a_{i-1}$*4 is in true length, never negative.",
  "Revolute: $\\theta_i$*2 varies; $a_{i-1}$,*4 $\\alpha_{i-1}$*4 and $d_i$*2 are fixed.",
  "Prismatic: $d_i$*2 varies; $a_{i-1}$,*4 $\\alpha_{i-1}$*4 and $\\theta_i$*2 are fixed.",
  "Assign frames with all joint variables zero.",
  "Frame $\\{0\\}$ matches frame $\\{1\\}$; $X_n$*2 follows $X_{n-1}$;*4 frame $\\{n+1\\}$*3 closes the last link.",
  "$3\\mathrm{R}$*2 planar: two links, $L_1$*2 and $L_2$.*2",
  "Joint $3$ sits at the end of $L_2$.*2",
  "All $Z$ axes point out of the plane.",
  "$\\alpha_0$,*2 $a_0$*2 and $d_1$*2 are zero; $\\theta_1$*2 varies.",
  "$\\alpha_1$*2 and $d_2$*2 are zero.",
  "$a_1$*2 is $L_1$;*2 $\\theta_2$*2 varies.",
  "$\\alpha_2$*2 is zero, $a_2$*2 is $L_2$,*2 $d_3$*2 is zero.",
  "$\\theta_3$*2 turns the end effector but does not move it.",
  "$4\\mathrm{R}$*2 adds one row: $\\alpha_3$*2 zero, $a_3$*2 is $L_3$,*2 $d_4$*2 zero, $\\theta_4$.*2",
  "For $N\\mathrm{R}$,*2 every $\\alpha_{i-1}$*4 and $d_i$*2 is zero; $a_1$*2 to $a_{N-1}$*4 are $L_1$*2 to $L_{N-1}$.*4",
  "SCARA: five links, four joints, RRPR.*4",
  "Frames $\\{0\\}$ and $\\{1\\}$ do not coincide.",
  "$\\alpha_0$*2 and $a_0$*2 are zero.",
  "$d_1$*2 is $L_1$;*2 $\\theta_1$*2 varies.",
  "$\\alpha_1$*2 is zero, $a_1$*2 is $L_2$,*2 $d_2$*2 is zero, $\\theta_2$*2 varies.",
  "Joint $3$ is prismatic.",
  "$Z_3$*2 points down: $\\alpha_2$*2 is $\\pi$.",
  "$d_3$*2 varies, positive downward.",
  "$a_2$*2 is $L_3$;*2 $\\theta_3$*2 is zero.",
  "$Z_4$*2 points up again: $\\alpha_3$*2 is $\\pi$, $a_3$*2 and $d_4$*2 are zero, $\\theta_4$*2 varies.",
  "PUMA 560:*2 seven links, six revolute joints.",
  "$\\alpha_0$,*2 $a_0$*2 and $d_1$*2 are zero; $\\theta_1$*2 varies.",
  "The shoulder.",
  "$\\alpha_1$*2 is $−\\pi/2$.*4",
  "$a_1$*2 and $d_2$*2 are zero; $\\theta_2$*2 varies.",
  "The elbow.",
  "$\\alpha_2$*2 is zero.",
  "$d_3$*2 is the lateral offset.",
  "$a_2$*2 is the upper arm; $\\theta_3$*2 varies.",
  "$\\alpha_3$*2 is $−\\pi/2$;*4 $d_4$*2 runs down the forearm.",
  "$a_3$*2 is the elbow offset; $\\theta_4$*2 varies.",
  "$\\alpha_4$*2 is $+\\pi/2$;*4 $\\alpha_5$*2 is $−\\pi/2$.*4",
  "$a_4$,*2 $a_5$,*2 $d_5$*2 and $d_6$*2 are zero.",
  "$\\theta_5$*2 and $\\theta_6$*2 vary.",
  "Axes $4$, $5$ and $6$ meet at one point: the spherical wrist.",
  "Frame $\\{R\\}$: rotate $\\alpha_{i-1}$*4 about $X$.",
  "Frame $\\{Q\\}$: translate $a_{i-1}$.*4",
  "Frame $\\{P\\}$: rotate $\\theta_i$*2 about $Z$.",
  "Translate $d_i$*2 to reach frame $\\{i\\}$.",
  "Post-multiply*2 in that order.",
  "Rotation fills the upper left block; position fills the last column.",
  "Equation 3.9*3 chains the transforms from $0$ to $N$.",
  "Planar arms: sum link vectors, add angles.",
  "SCARA height: $L_1$*2 minus $d_3$.*2",
  "PUMA position: $\\theta_1$,*2 $\\theta_2$ and $\\theta_3$ only.",
  "Base, Wrist, Station, Tool, Goal.",
  "Two paths give Tool in Base, so we solve for Tool in Station.",
  "At the goal, Tool meets Goal.",
  "Path 2 uses no matrix multiplication.",
  "Add the link vectors, lower the quill, add the angles.",
  "Same position.",
  "Same orientation.",
  "The PUMA agrees as well.",
  "The simulation checks the numbers; the trigonometric identities prove them for every $q$.",
  "Frames, parameters, forward kinematics.",
  "Next, the reverse: task space to joint space.",
];
const TOK = /^(.*?)(?:\*(\d+))?$/;
export const SEN = meta.sentences.map((s, k) => {
  const ws = meta.words.filter(
      (w) => w.block === s.block && w.t0 >= s.start_sec - 0.001 && w.t1 <= s.end_sec + 0.001,
    ),
    tk = LINES[k].split(" ").map((x) => {
      const m = x.match(TOK);
      return { h: m[1].includes("$") ? ptx(m[1]) : m[1], n: +(m[2] ?? 1) };
    }),
    tot = tk.reduce((a, x) => a + x.n, 0);
  if (tot !== ws.length) throw new Error(`caption ${k}: ${tot} words mapped, ${ws.length} spoken`);
  let i = 0;
  for (const x of tk) {
    x.t0 = ws[i].t0;
    i += x.n;
    x.t1 = ws[i - 1].t1;
  }
  return { t0: s.start_sec, t1: s.end_sec, tk };
});
if (LINES.length !== SEN.length) throw new Error("caption count mismatch");
SEN.forEach((s, k) => {
  // hold until the next sentence starts, at most 0.6 s after the last word
  s.off = Math.min(s.t1 + 0.6, (SEN[k + 1]?.t0 ?? 1e9) - 0.1);
});
export function mountCaptions(host) {
  const cap = document.createElement("div");
  cap.id = "cap";
  host.appendChild(cap);
  let cs = -1,
    cur = -2;
  return (t) => {
    const k = SEN.findIndex((s) => t >= s.t0 - 0.06 && t <= s.off);
    if (k !== cs) {
      cs = k;
      cur = -2;
      cap.innerHTML = k < 0 ? "" : SEN[k].tk.map((x) => `<span>${x.h}</span>`).join(" ");
      cap.style.width = "max-content";
      if (k >= 0) {
        // shrink-wrap the pill around the balanced lines
        const r = document.createRange();
        r.selectNodeContents(cap);
        cap.style.width = Math.ceil(r.getBoundingClientRect().width) + 60 + "px";
      }
      cap.style.opacity = k < 0 ? 0 : 1;
    }
    if (k < 0) return;
    const c = SEN[k].tk.findIndex((x) => t >= x.t0 - 0.02 && t < x.t1 + 0.02);
    if (c === cur) return;
    cur = c;
    [...cap.children].forEach((n, j) => (n.style.color = j === c ? "#FBBF24" : "#FFFFFF"));
  };
}
