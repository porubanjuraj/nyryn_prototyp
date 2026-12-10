/**
 * Live UI of the Story keyframes. A frame is "live" while it is on screen (holding or fading in); going live
 * restarts its CSS animations and runs the scripted bits (chat typing, cart count-up, toggle geometry).
 * Leaving resets it, so every pass through the section plays the moment again — like the future videos.
 */
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const eur = (v: number) => "€" + Math.round(v).toLocaleString("en-US");

export function initStoryUI(kfs: HTMLElement[]) {
  const motion = document.documentElement.classList.contains("motion") && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const token = new Map<number, number>();
  let live = new Set<number>();

  // view toggle: the pill slides from "Today" to "After completion"
  const toggleGeom = () => kfs.forEach(k => k.querySelectorAll<HTMLElement>(".su-toggle").forEach(t => {
    const [a, b] = t.querySelectorAll<HTMLElement>("span");
    t.style.setProperty("--x0", a.offsetLeft + "px"); t.style.setProperty("--w0", a.offsetWidth + "px");
    t.style.setProperty("--x1", b.offsetLeft + "px"); t.style.setProperty("--w1", b.offsetWidth + "px");
  }));
  toggleGeom(); addEventListener("resize", toggleGeom);

  // chat: the question is typed into the input, sent, three dots, then the answer
  kfs.forEach(k => k.querySelectorAll(".su-chat").forEach(c => c.classList.add("is-armed")));
  // the mobile UI is drawn at the Figma frame size (340 × 425) and scaled to the card
  const card = document.getElementById("story-card")!;
  const fitM = () => card.style.setProperty("--ks", String(card.clientWidth / 340));
  fitM(); new ResizeObserver(() => { fitM(); toggleGeom(); }).observe(card);
  async function chat(c: HTMLElement, alive: () => boolean) {
    const q = c.querySelector<HTMLElement>(".aichat__q")!, a = c.querySelector<HTMLElement>(".aichat__a")!;
    const ph = c.querySelector<HTMLElement>(".aichat__input > span:first-child")!;
    const placeholder = "Ask anything…", text = q.textContent!;
    if (!a.querySelector(".aichat__typing")) { const d = document.createElement("span"); d.className = "aichat__typing"; d.innerHTML = "<i></i><i></i><i></i>"; a.append(d); }
    await wait(900); if (!alive()) return;
    ph.classList.remove("o40");
    for (let i = 1; i <= text.length; i++) { ph.textContent = text.slice(0, i); await wait(26 + Math.random() * 34); if (!alive()) return; }
    await wait(300); if (!alive()) return;
    c.classList.add("is-sent"); ph.textContent = placeholder; ph.classList.add("o40");
    await wait(450); if (!alive()) return;
    c.classList.add("is-thinking");
    await wait(1200); if (!alive()) return;
    c.classList.remove("is-thinking"); c.classList.add("is-answered");
  }
  const resetChat = (c: HTMLElement) => {
    c.classList.remove("is-sent", "is-thinking", "is-answered");
    const ph = c.querySelector<HTMLElement>(".aichat__input > span:first-child")!; ph.textContent = "Ask anything…"; ph.classList.add("o40");
  };

  // cart price counts up when the sofa is added
  async function count(el: HTMLElement, alive: () => boolean) {
    const from = +el.dataset.from!, to = +el.dataset.to!;
    el.textContent = eur(from);
    await wait(+el.dataset.at!); if (!alive()) return;
    const t0 = performance.now(), D = 900;
    const tick = (t: number) => {
      if (!alive()) return;
      const p = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - p, 3);
      el.textContent = eur(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  const start = (i: number) => {
    const k = kfs[i], id = (token.get(i) ?? 0) + 1; token.set(i, id);
    const alive = () => token.get(i) === id;
    k.classList.remove("is-live"); void k.offsetWidth; k.classList.add("is-live");
    k.querySelectorAll<HTMLElement>(".su-chat").forEach(c => { resetChat(c); chat(c, alive); });
    k.querySelectorAll<HTMLElement>(".su-count").forEach(el => count(el, alive));
  };
  const stop = (i: number) => {
    const k = kfs[i]; token.set(i, (token.get(i) ?? 0) + 1);
    k.classList.remove("is-live");
    k.querySelectorAll<HTMLElement>(".su-chat").forEach(c => c.classList.add("is-sent", "is-answered"));   // final state
    k.querySelectorAll<HTMLElement>(".su-count").forEach(el => (el.textContent = eur(+el.dataset.to!)));
  };
  // non-motion / mobile: everything in its final state
  kfs.forEach((_, i) => stop(i));

  return (next: Set<number>) => {
    if (!motion) { if (live.size) { live.forEach(stop); live = new Set(); } return; }
    live.forEach(i => { if (!next.has(i)) stop(i); });
    next.forEach(i => { if (!live.has(i)) start(i); });
    live = next;
  };
}
