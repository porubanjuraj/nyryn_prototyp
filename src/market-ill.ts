/**
 * Marketplace illustrations: the Figma SVG exports are inlined (ids prefixed per card, so the six files can share
 * one document) so their layers can move on hover. The motion itself lives in styles/market-ill.css.
 */
export function initMarketIll() {
  document.querySelectorAll<HTMLImageElement>("img.mcard__ill").forEach(async img => {
    const key = img.src.split("/").pop()!.replace(".svg", "");
    try {
      const txt = await (await fetch(img.src)).text();
      const doc = new DOMParser().parseFromString(txt, "image/svg+xml");
      const svg = doc.documentElement as unknown as SVGSVGElement;
      if (svg.nodeName !== "svg") return;
      const map = new Map<string, string>();
      svg.querySelectorAll("[id]").forEach(el => { const n = `${key}-${el.id.replace(/[^\w-]/g, "_")}`; map.set(el.id, n); el.id = n; });
      svg.querySelectorAll("*").forEach(el => {
        for (const a of Array.from(el.attributes)) {
          if (!a.value.includes("#")) continue;
          a.value = a.value.replace(/url\(#([^)]+)\)/g, (m, id) => map.has(id) ? `url(#${map.get(id)})` : m)
            .replace(/^#(.+)$/, (m, id) => map.has(id) ? "#" + map.get(id) : m);
        }
      });
      svg.setAttribute("class", `mcard__ill mill mill--${key}`);
      svg.setAttribute("aria-hidden", "true");
      svg.removeAttribute("width"); svg.removeAttribute("height");
      img.replaceWith(document.importNode(svg, true));
    } catch { /* keep the <img> */ }
  });
}
