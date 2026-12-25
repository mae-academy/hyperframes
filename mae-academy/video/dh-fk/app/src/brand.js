// Co-branding: logo lockup, book cover, persistent liquid-glass watermark (top right, above the 96 px safe zone).
export const HAS_COVER = __HAS_COVER__; // set by tools/build.mjs from assets/brand/cover.webp
export const LOGO = "dist/brand/logo.png";
export const lockup = (h, fs) =>
  `<div style="display:inline-flex;align-items:center;gap:${fs * 0.62}px;white-space:nowrap;font-size:${fs}px;font-weight:600"><img src="${LOGO}" style="height:${h}px;display:block"><span>MAE Academy</span><span style="color:#0369A1;font-weight:500">×</span><span>Prof. Zaer S. Abu Hammour</span></div>`;
// hardcover mock-up in CSS 3D: front board, page block, spine shade, moving gloss
export const book = () =>
  `<div style="perspective:1700px;width:520px;height:680px;position:relative"><div style="position:absolute;left:40px;right:20px;bottom:-26px;height:52px;border-radius:50%;background:radial-gradient(closest-side,rgba(15,23,42,.38),rgba(15,23,42,0))"></div><div style="position:absolute;left:50px;top:10px;width:453px;height:640px;transform-style:preserve-3d;transform:rotateY(24deg) rotateX(2deg)"><div style="position:absolute;left:0;top:0;width:44px;height:640px;transform-origin:left center;transform:rotateY(90deg);background:linear-gradient(90deg,#1E293B,#475569 50%,#1E293B)"></div><div style="position:absolute;inset:0;border-radius:3px 8px 8px 3px;overflow:hidden;box-shadow:0 24px 50px rgba(15,23,42,.28);background:#fff">${
    HAS_COVER
      ? `<img src="dist/brand/cover.webp" style="width:100%;height:100%;display:block">`
      : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;border:4px dashed #94A3B8;color:#64748B;font-size:28px;text-align:center">cover image<br>pending</div>`
  }<div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(15,23,42,.30),rgba(255,255,255,.22) 3%,rgba(15,23,42,.14) 6%,rgba(255,255,255,0) 10%)"></div><div id="bk_gloss" style="position:absolute;top:-20%;left:0;width:46%;height:140%;background:linear-gradient(100deg,rgba(255,255,255,0),rgba(255,255,255,.42) 50%,rgba(255,255,255,0));transform:translateX(-160%) rotate(12deg)"></div></div></div></div>`;
export function watermark(T, host, t0, t1, pulses) {
  const w = document.createElement("div");
  w.id = "wm";
  w.innerHTML = `<div id="wm_liq"></div><img src="${LOGO}"><div id="wm_iri"></div>`;
  host.appendChild(w);
  const [liq, img, iri] = w.children,
    D = 0.85;
  T.def("wm.o", 0);
  T.to("wm.o", t0, t0 + 0.6, 1, "cb");
  T.to("wm.o", t1 - 0.6, t1 - 0.05, 0);
  return (t) => {
    const o = T.get("wm.o", t, 0),
      p = pulses.find((x) => t >= x && t < x + D),
      u = p === undefined ? 0 : (t - p) / D,
      s = Math.sin(Math.PI * u) ** 2;
    w.style.opacity = o;
    w.style.transform = `translateY(${((1 - o) * -14).toFixed(2)}px) scale(${(1 + 0.03 * s).toFixed(4)})`;
    img.style.filter = s > 0.001 ? `blur(${(2.2 * s).toFixed(2)}px)` : "none";
    liq.style.opacity = s.toFixed(3);
    liq.style.transform = `translate(${(-22 + 44 * u).toFixed(1)}px,${(10 * Math.sin(2 * Math.PI * u)).toFixed(1)}px) scale(${(1 + 0.25 * s).toFixed(3)})`;
    iri.style.opacity = p === undefined ? 0 : 1;
    iri.style.transform = `translateX(${(-130 + 260 * u).toFixed(1)}%) skewX(-20deg)`;
  };
}
