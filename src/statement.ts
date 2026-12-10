/**
 * Statement · "Showroom closes at 6." → "Nyryn never does." (Figma states 110:88291: 9:00 open → 14:00 → 18:00 closed → dark orb)
 * Pinned scroll scene, all state lives in CSS custom properties on the section:
 *   --arc  0..1  arc 9 a.m. → 6 p.m.         --hx/--hy  head dot (design px inside the 600 clock)
 *   --dark 0..1  page turns ink               --orb      compound orb grows into the circle
 *   --swap 0..1  text + chip swap             --fit      frame scale so 1280×832 fits the viewport height
 */
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const ease = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

export function initStatement() {
  const sec = document.getElementById("statement")!;
  const frame = sec.querySelector<HTMLElement>(".statement__frame")!;
  const now = sec.querySelector<HTMLElement>(".statement__lbl--now")!;
  const mobile = () => matchMedia("(max-width: 1023.98px)").matches;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let lastHour = -1;

  const fit = () => {
    // frame is 832 design px tall (mobile: 560) → scale so it fits the viewport
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    const fh = (mobile() ? 560 : 832) * rem, fw = (mobile() ? 390 : 1280) * rem;
    // keep air under the chip: the frame plus 64 px top and bottom must fit
    const k = Math.min(1, innerHeight / (fh + 128 * rem), mobile() ? innerWidth / fw : 1);
    sec.style.setProperty("--fit", k.toFixed(4));
  };

  const render = (p: number) => {
    const t = ease(seg(p, 0.08, 0.5));                 // 9 a.m. → 6 p.m.
    const end = seg(p, 0.48, 0.52);
    const dark = ease(seg(p, 0.6, 0.8));
    const orb = ease(seg(p, 0.66, 0.86));
    const swap = ease(seg(p, 0.72, 0.86));
    const ang = Math.PI + t * 1.5 * Math.PI;         // left → top → right → bottom (y down)
    const hx = 300 + 300 * Math.cos(ang), hy = 300 + 300 * Math.sin(ang);
    const st = sec.style;
    st.setProperty("--arc", t.toFixed(4));
    st.setProperty("--hx", hx.toFixed(2)); st.setProperty("--hy", hy.toFixed(2));
    st.setProperty("--head", String(t > 0.002 ? 1 : 0));
    st.setProperty("--end", end.toFixed(3));
    st.setProperty("--now", String(t > 0.03 && t < 0.97 ? 1 : 0));
    // label sits outside the circle
    st.setProperty("--lx", (Math.cos(ang) * 30 - 18).toFixed(1));
    st.setProperty("--ly", (Math.sin(ang) * 24 - 8).toFixed(1));
    st.setProperty("--dark", dark.toFixed(4));
    st.setProperty("--orb", orb.toFixed(4));
    st.setProperty("--swap", swap.toFixed(4));
    sec.classList.toggle("is-dark", dark > 0.5);
    document.documentElement.classList.toggle("on-dark", dark > 0.5 && sec.getBoundingClientRect().top <= 0 && sec.getBoundingClientRect().bottom > innerHeight * 0.5);
    const hour = Math.round(9 + t * 9);
    if (hour !== lastHour) { lastHour = hour; now.textContent = hour === 12 ? "12 p.m." : hour > 12 ? `${hour - 12} p.m.` : `${hour} a.m.`; }
  };

  const update = () => {
    const r = sec.getBoundingClientRect();
    const travel = sec.offsetHeight - innerHeight;
    render(reduce ? 1 : clamp(-r.top / Math.max(1, travel)));
  };
  fit(); update();
  addEventListener("resize", () => { fit(); update(); });
  addEventListener("scroll", update, { passive: true });
  void frame;
}
