/** Text reveals, hero intro and micro-interaction markup (CSS in styles/motion.css). */

/** Wrap every word of a heading in a mask so the words can rise in one after another. */
function split(el: HTMLElement) {
  if (el.classList.contains("split")) return;
  const label = el.innerHTML.replace(/<br[^>]*>/gi, " ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  let i = 0;
  const walk = (node: Node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = child.textContent!.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        for (const p of parts) {
          if (!p) continue;
          if (/^\s+$/.test(p)) { frag.append(" "); continue; }
          const w = document.createElement("span"); w.className = "w";
          const inner = document.createElement("span"); inner.textContent = p; inner.style.setProperty("--i", String(i++));
          w.append(inner); frag.append(w);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && (child as Element).tagName !== "BR") walk(child);
    }
  };
  walk(el);
  el.classList.add("split");
  el.setAttribute("aria-label", label);
}

export function initMotion() {
  const motion = document.documentElement.classList.contains("motion");

  // 1. section heads: heading words rise, the rest of the block follows (replaces the block-level fade)
  document.querySelectorAll<HTMLElement>("[data-reveal]").forEach(box => {
    const h = box.querySelector<HTMLElement>(":scope > h1, :scope > h2, :scope > h3");
    if (!h) return;
    box.removeAttribute("data-reveal");
    let k = 0;
    for (const c of [...box.children] as HTMLElement[]) {
      if (c === h) { split(c); c.dataset.splitObs = ""; continue; }
      c.dataset.rise = ""; c.style.setProperty("--d", (0.08 * k++ + (c.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_PRECEDING ? 0.3 : 0)).toFixed(2) + "s");
    }
  });
  // headings inside cards
  document.querySelectorAll<HTMLElement>(".fcard h3, .aicard h3, .mcard h3, .case__title, .story__title").forEach(h => { split(h); h.dataset.splitObs = ""; });

  // 2. hero: title words, then text, buttons, numbers; the ad pops onto the device after (CSS)
  const hero = document.getElementById("hero")!;
  const title = hero.querySelector<HTMLElement>(".hero__title")!;
  split(title);
  hero.querySelectorAll<HTMLElement>(".hero__lead > p, .hero__lead > .actions, .hero__stats").forEach(el => (el.dataset.rise = ""));
  const intro = () => requestAnimationFrame(() => {
    hero.classList.add("is-intro"); title.classList.add("is-in");
    hero.querySelectorAll("[data-rise]").forEach(el => el.classList.add("is-in"));
  });
  const poster = hero.querySelector<HTMLImageElement>(".hero__poster, .hero__poster-m");
  Promise.race([
    Promise.all([document.fonts.ready, poster?.decode().catch(() => {})]),
    new Promise(r => setTimeout(r, 1200)),
  ]).then(intro);

  // 3. observe the rest
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add("is-in"); io.unobserve(e.target);
  }), { rootMargin: "0px 0px -10% 0px", threshold: 0.05 });
  document.querySelectorAll("[data-split-obs], [data-rise]").forEach(el => { if (!hero.contains(el)) io.observe(el); });
  if (!motion) document.querySelectorAll(".split, [data-rise]").forEach(el => el.classList.add("is-in"));

  // 4. buttons: duplicate the label so it can roll (Area Print pattern)
  document.querySelectorAll<HTMLElement>(".btn").forEach(b => {
    if (b.querySelector(".btn__label") || b.children.length) return;
    const t = b.textContent!.trim();
    b.innerHTML = `<span class="btn__label"><span class="btn__roll"><span>${t}</span><span aria-hidden="true">${t}</span></span></span>`;
  });

  // 5. round arrows leave through a corner, a new one comes in
  document.querySelectorAll<HTMLElement>(".case__arrow, .fnav__arrow").forEach(a => {
    const img = a.querySelector("img"); if (!img) return;
    a.classList.add("arrowbox"); if (a.classList.contains("fnav__arrow")) a.classList.add("is-right");
    a.style.setProperty("--arrow-img", `url("${img.getAttribute("src")}")`);
    a.style.setProperty("--arrow-w", img.getAttribute("width")!);
  });
}
