/** Small page behaviours: header, smooth scroll, reveals, tabs, sliders + dots, count-up, local time. */
import Lenis from "lenis";

export function initSmoothScroll() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    addEventListener("nyryn:scrollto", (e: Event) => scrollTo({ top: (e as CustomEvent<number>).detail }));
    return;
  }
  const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true, syncTouch: false });
  const raf = (t: number) => { lenis.raf(t); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
  addEventListener("nyryn:scrollto", (e: Event) => lenis.scrollTo((e as CustomEvent<number>).detail, { duration: 1.1 }));
}

/** Header scrolls away with the page and slides back in when the user scrolls up (brief, 9. 12.). */
export function initHeader() {
  const header = document.getElementById("header")!;
  // In the page flow at the top; further down it is the floating pill (Figma Afterscroll), shown only on scroll up.
  let ticking = false, last = scrollY;
  const update = () => {
    ticking = false;
    const y = scrollY, top = header.offsetHeight + 80, fixed = header.classList.contains("is-fixed");
    // past the top it becomes the floating pill, shown only while scrolling up (hidden while reading down)
    if (y <= top) { if (fixed) header.classList.remove("is-fixed", "is-hidden"); }
    else if (!fixed) { header.classList.add("is-fixed", "is-hidden"); }
    else if (y < last - 4) header.classList.remove("is-hidden");
    else if (y > last + 4) header.classList.add("is-hidden");
    last = y;
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  // mobile menu toggle (menu itself is a TODO, Figma has no open state)
  const menu = header.querySelector<HTMLButtonElement>(".header__menu");
  menu?.addEventListener("click", () => {
    const open = menu.getAttribute("aria-expanded") !== "true";
    menu.setAttribute("aria-expanded", String(open)); header.classList.toggle("is-open", open);
  });
}

export function initReveal() {
  const els = document.querySelectorAll<HTMLElement>("[data-reveal], [data-reveal-stagger], .stats");
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add("is-in"); io.unobserve(e.target);
    if (e.target.classList.contains("stats")) countUp(e.target as HTMLElement);
  }), { rootMargin: "0px 0px -12% 0px", threshold: 0.05 });
  els.forEach(el => io.observe(el));
}

function countUp(root: HTMLElement) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  root.querySelectorAll<HTMLElement>("[data-count]").forEach(el => {
    const to = Number(el.dataset.count), t0 = performance.now(), D = 1400;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(to * e));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** Horizontal sliders (mobile): scroll-snap + dots that follow. */
export function initSliders() {
  document.querySelectorAll<HTMLElement>(".dots[data-dots-for]").forEach(d => {
    const slider = document.getElementById(d.dataset.dotsFor!); if (!slider) return;
    const dots = [...d.children] as HTMLElement[];
    const items = [...slider.querySelectorAll<HTMLElement>(".slider__item")];
    const update = () => {
      const x = slider.scrollLeft + slider.clientWidth / 2;
      let best = 0, bd = Infinity;
      items.forEach((it, k) => { const c = it.offsetLeft + it.offsetWidth / 2; const dd = Math.abs(c - x); if (dd < bd) { bd = dd; best = k; } });
      if (slider.scrollLeft + slider.clientWidth >= slider.scrollWidth - 2) best = items.length - 1;
      dots.forEach((el, k) => el.classList.toggle("is-active", k === best));
      slider.dispatchEvent(new CustomEvent("nyryn:slide", { detail: best }));
    };
    slider.addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
  });
}

/** Teams: tabs switch the card on desktop; on mobile tabs scroll the slider and follow it. */
export function initTabs() {
  const tabs = [...document.querySelectorAll<HTMLButtonElement>(".teams .tab")];
  const cards = [...document.querySelectorAll<HTMLElement>(".teams .tcard")];
  const slider = document.getElementById("teams-slider")!;
  const mobile = () => matchMedia("(max-width: 1023.98px)").matches;
  const activate = (i: number, fromSlider = false) => {
    tabs.forEach((t, k) => { const on = k === i; t.classList.toggle("is-active", on); t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; });
    cards.forEach((c, k) => c.classList.toggle("is-active", k === i));
    if (mobile()) {
      tabs[i].scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
      if (!fromSlider) slider.scrollTo({ left: cards[i].offsetLeft - (slider.clientWidth - cards[i].offsetWidth) / 2, behavior: "smooth" });
    }
  };
  tabs.forEach((t, k) => {
    t.addEventListener("click", () => activate(k));
    t.addEventListener("keydown", e => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return;
      const n = (k + d + tabs.length) % tabs.length; tabs[n].focus(); activate(n);
    });
  });
  slider.addEventListener("nyryn:slide", (e: Event) => { const i = (e as CustomEvent<number>).detail; if (mobile() && !tabs[i].classList.contains("is-active")) activate(i, true); });
}

/** Footer "Still selling · 11:04 p.m. your time": the visitor's live time. */
export function initLocalTime() {
  const el = document.getElementById("local-time"); if (!el) return;
  const fmt = () => {
    const d = new Date(); let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, "0");
    const ap = h >= 12 ? "p.m." : "a.m."; h = h % 12 || 12;
    el.textContent = `${h}:${m} ${ap} your time`;
  };
  fmt(); setInterval(fmt, 30000);
}

/** Marquee: duplicate the logos once so the loop is seamless. */
export function initMarquee() {
  document.querySelectorAll<HTMLElement>(".marquee__track").forEach(t => {
    [...t.children].forEach(c => { const n = c.cloneNode(true) as HTMLElement; n.setAttribute("aria-hidden", "true"); t.appendChild(n); });
  });
}
