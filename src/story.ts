/**
 * Story (Anywhere 24/7): title + row stay sticky while the page scrolls through the 10 storyboard keyframes
 * (Figma 138:1065): step 1 = 2 frames, step 2 = 3, step 3 = 2, step 4 = 3. One scroll beat = one frame.
 * The text, dots and time chip change per step; the frames crossfade and the active one drifts slowly (camera).
 * Mobile: the same, plus swipe on the card (next/previous frame) and dots (first frame of a step).
 */
const GROUPS = [2, 3, 2, 3];
const TIMES = ["11:04 p.m.", "11:04 p.m.", "11:07 p.m.", "11:07 p.m.", "11:07 p.m.", "11:18 p.m.", "11:18 p.m.", "11:47 p.m.", "11:47 p.m.", "8:30 a.m."];
const FILL = [0, 15, 60, 90, 120].map(v => v / 120); // chip progress at the end of each step (0 = before step 1)
// where each frame's camera drifts to (transform-origin of the slow push-in)
const ORIGIN = ["30% 80%", "50% 60%", "50% 40%", "55% 50%", "45% 55%", "60% 50%", "50% 50%", "40% 50%", "50% 45%", "50% 50%"];
// the first frame holds longer so the heading can be read
const WEIGHT = [1.8, 1, 1, 1, 1, 1, 1, 1, 1, 1.2];

import { initStoryUI } from "./story-ui";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function initStory() {
  const story = document.getElementById("story")!;
  const pin = story.querySelector<HTMLElement>(".story__pin")!;
  const sticky = story.querySelector<HTMLElement>(".story__sticky")!;
  const row = story.querySelector<HTMLElement>(".story__row")!;
  const kfs = [...story.querySelectorAll<HTMLElement>(".kf")];
  const texts = [...story.querySelectorAll<HTMLElement>(".story__text")];
  const dots = [...story.querySelectorAll<HTMLElement>(".story__dots span")];
  const chip = story.querySelector<HTMLElement>(".timechip")!;
  const time = story.querySelector<HTMLElement>(".timechip__time")!;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobile = () => matchMedia("(max-width: 1023.98px)").matches;
  const N = kfs.length;
  const groupOf: number[] = [], subOf: number[] = [], firstOf: number[] = [];
  GROUPS.forEach((n, g) => { firstOf.push(groupOf.length); for (let k = 0; k < n; k++) { groupOf.push(g); subOf.push(k); } });
  const cum: number[] = [0]; WEIGHT.forEach(w => cum.push(cum[cum.length - 1] + w));
  const W = cum[N];
  kfs.forEach((k, i) => k.style.setProperty("--o", ORIGIN[i]));

  let cur = -1, curG = -1;
  const set = (i: number) => {
    if (i === cur) return;
    const prev = cur; cur = i;
    kfs.forEach((k, j) => { k.classList.toggle("is-active", j === i); k.classList.toggle("is-prev", j === prev); });
    // preload the next frames
    for (const j of [i + 1, i + 2]) kfs[j]?.querySelectorAll("img").forEach(im => im.setAttribute("loading", "eager"));
    const g = groupOf[i];
    time.textContent = TIMES[i];
    chip.style.setProperty("--p", String(FILL[g] + (FILL[g + 1] - FILL[g]) * (subOf[i] + 1) / GROUPS[g]));
    chip.classList.toggle("is-end", i === N - 1);
    if (g !== curG) {
      curG = g;
      texts.forEach((t, k) => { t.classList.toggle("is-active", k === g); t.setAttribute("aria-hidden", String(k !== g)); });
      dots.forEach((d, k) => d.classList.toggle("is-active", k === g));
    }
  };
  set(0);
  const setLive = initStoryUI(kfs);

  // progress = how far the sticky block has travelled through the pin
  // desktop: the whole sticky block (title + row); mobile: only the row sticks (the title scrolls away above it)
  const box = () => (mobile() ? row : sticky);
  // natural offset of the row inside the pin (offsetTop of a stuck sticky element reports the stuck position)
  const title = story.querySelector<HTMLElement>(".story__title")!;
  const off = () => (mobile() ? title.offsetTop + title.offsetHeight + (parseFloat(getComputedStyle(title).marginBottom) || 0) : 0);
  const travel = () => pin.offsetHeight - off() - box().offsetHeight;
  const progress = () => {
    const t = travel(); if (t <= 0) return 0;
    const top = parseFloat(getComputedStyle(box()).top) || 0;
    return clamp((top - pin.getBoundingClientRect().top - off()) / t);
  };
  // Scrubbed like a video: each frame holds for the first part of its scroll range and then dissolves into the
  // next one (opacity follows the scroll, no timed fade), while the camera keeps a slow continuous push-in.
  const HOLD = 0.7;   // 70 % of each frame's range it just holds, the dissolve takes the last 30 %
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const update = () => {
    const u = progress() * W;
    let i = 0; while (i < N - 1 && u >= cum[i + 1]) i++;
    const t = clamp((u - cum[i]) / WEIGHT[i]);
    const mix = i < N - 1 ? smooth(clamp((t - HOLD) / (1 - HOLD))) : 0;
    kfs.forEach((k, j) => {
      k.style.opacity = j === i ? "1" : j === i + 1 ? mix.toFixed(3) : "0";
      k.style.zIndex = j === i + 1 ? "2" : j === i ? "1" : "0";
    });
    // camera: frame i runs 0 → 1 over its range, the incoming one starts where it fades in
    kfs[i].style.setProperty("--z", (0.25 + 0.75 * t).toFixed(3));
    if (kfs[i + 1]) kfs[i + 1].style.setProperty("--z", (0.25 * mix).toFixed(3));
    set(mix > 0.5 ? i + 1 : i);
    // the UI of a frame plays while it is on screen: the holding one and the one fading in
    const on = new Set([i]); if (mix > 0.001) on.add(i + 1);
    setLive(on);
  };
  const size = () => pin.style.setProperty("--row-h", off() + box().offsetHeight + "px");
  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", () => { size(); update(); });
  size(); update();

  // swipe / dots: scroll the page to the middle of a frame
  const goto = (i: number) => {
    const top = parseFloat(getComputedStyle(box()).top) || 0;
    const y = scrollY + pin.getBoundingClientRect().top + off() - top + travel() * ((cum[i] + WEIGHT[i] * 0.35) / W);
    window.dispatchEvent(new CustomEvent("nyryn:scrollto", { detail: y }));
    if (reduce) set(i);
  };
  dots.forEach((d, k) => d.addEventListener("click", () => goto(firstOf[k])));
  let x0 = 0, y0 = 0;
  const card = document.getElementById("story-card")!;
  card.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  card.addEventListener("touchend", e => {
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) goto(clamp(cur + (dx < 0 ? 1 : -1), 0, N - 1));
  }, { passive: true });
}
