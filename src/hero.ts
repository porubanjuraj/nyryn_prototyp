/**
 * Hero sequence → flying screen → Story card (hero-video/handoff/HERO-HANDOFF.md, logic from reference/hero-prototype.html).
 *
 * Scroll only triggers; the motion runs in real time (Mercury-like):
 *   a  man sequence 0..1 (DUR_A 4.2 s)     h  hands fade 0..1 (0.7 s)
 *   f  screen flies into the Story card (1.1 s, once the Story section is above 70 % of the viewport)
 *   g  Story title + left column enter after landing (0.7 s)
 * No reverse play: after landing the hero silently returns to its first screen once it is out of view or the user scrolls up.
 * Desktop and mobile share the engine; only frames, geometry and the cover fit differ.
 */

type Quad = [number, number][];
type Cfg = {
  dir: string; name: (i: number) => string; last: string; FW: number; FH: number; N: number;
  still: string; cover: boolean; radius0: number;
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeIO = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const step = (v: number, target: number, rate: number, dt: number) => (target > v ? Math.min(target, v + rate * dt) : Math.max(target, v - rate * dt));

const DUR_A = 4.2, DUR_H = 0.7, DUR_F = 1.1;
// QA only: ?ts=20 speeds the real-time parts up (throttled preview panes)
const TS = Number(new URLSearchParams(location.search).get("ts")) || 1;

export function initHero() {
  const hero = document.getElementById("hero")!;
  const stage = hero.querySelector<HTMLElement>(".hero__stage")!;
  const man = hero.querySelector<HTMLElement>(".hero__man")!;
  const cv = hero.querySelector<HTMLCanvasElement>(".hero__seq")!;
  const content = hero.querySelector<HTMLElement>(".hero__content")!;
  const chip = hero.querySelector<HTMLElement>(".hero__chip")!;
  const story = document.getElementById("story")!;
  const card = document.getElementById("story-card")!;
  // the Story title reveals on its own (motion.ts) while the screen flies, so it is already readable at landing
  const enter = [story.querySelector<HTMLElement>(".story__side")!];
  const fly = document.getElementById("fly")!;
  const flyImg = fly.querySelector<HTMLImageElement>(".fly__img")!;
  const flyBezel = fly.querySelector<HTMLElement>(".fly__bezel")!;
  const flyScreen = fly.querySelector<HTMLElement>(".fly__screen")!;

  const mobile = matchMedia("(max-width: 1023.98px)").matches;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const B = import.meta.env.BASE_URL;   // "/" locally, "/<repo>/" on GitHub Pages
  const cfg: Cfg = mobile
    ? { dir: B + "hero-m/", name: i => "m-hero-" + String(i).padStart(3, "0"), last: "m-hero-122-bez-ruk", FW: 720, FH: 1280, N: 121, still: B + "hero-m/screen-m.webp", cover: true, radius0: 10 }
    : { dir: B + "hero/", name: i => "hero-" + String(i).padStart(3, "0"), last: "hero-122-tablet", FW: 1756, FH: 1176, N: 121, still: B + "hero/story-ui-2x.png", cover: false, radius0: 10 };
  flyScreen.style.backgroundImage = `url("${cfg.still}")`;
  new Image().src = cfg.still;   // preload, so the flying screen is never blank
  if (mobile) flyScreen.style.backgroundPosition = "50% 100%";
  // mobile: the screen baked into the video is cropped too tightly, so the Story card's first screen is drawn
  // onto the tablet (two affine triangles per frame, from corners.json) once the tablet faces the camera
  const scr = mobile ? Object.assign(new Image(), { src: B + "hero-m/screen-m-r.webp" }) : null;

  // Reduced motion: final state, no sequence, no fly.
  if (reduce) { hero.classList.add("is-static"); return; }

  /* ---------- frames ---------- */
  const total = cfg.N + 1;
  const frames: HTMLImageElement[] = new Array(total);
  const ok: boolean[] = new Array(total).fill(false);
  let contiguous = 0; // frames 0..contiguous-1 are decoded
  const src = (i: number) => cfg.dir + (i < cfg.N ? cfg.name(i + 1) : cfg.last) + ".webp";
  (async () => {
    let next = 0;
    const worker = async () => {
      while (next < total) {
        const i = next++;
        const im = new Image(); im.decoding = "async"; im.src = src(i); frames[i] = im;
        try { await im.decode(); ok[i] = true; } catch { ok[i] = false; }
        while (contiguous < total && ok[contiguous]) contiguous++;
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
  })();

  let corners: { frames: Record<string, { quad: Quad }> } | null = null;
  let curve: number[] | null = null;
  Promise.all([fetch(cfg.dir + "corners.json").then(r => r.json()), fetch(cfg.dir + "motion.json").then(r => r.json())])
    .then(([c, m]) => { corners = c; curve = m.curve; });
  flyImg.src = cfg.dir + cfg.last + ".webp";

  const invCurve = (u: number) => {
    const c = curve!; let lo = 0, hi = c.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= u) lo = m; else hi = m; }
    return lo + clamp((u - c[lo]) / Math.max(1e-6, c[hi] - c[lo]));
  };

  /* ---------- drawing ---------- */
  const cx = cv.getContext("2d")!;
  const off = document.createElement("canvas"); const ox = off.getContext("2d")!;
  let box = { w: 0, h: 0 }, dpr = 1;
  // layout box of the man (without the zoom transform), in viewport px
  const baseRect = () => { const st = stage.getBoundingClientRect(); return { left: st.left + man.offsetLeft, top: st.top + man.offsetTop, width: man.offsetWidth, height: man.offsetHeight }; };
  const fit = () => {
    const r = baseRect();
    // extra resolution so the end zoom (up to ~1.6×) stays sharp
    dpr = Math.min(2, (devicePixelRatio || 1) * 1.6);
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = off.width = W; cv.height = off.height = H; }
    box = { w: r.width, h: r.height };
  };
  // where a frame sits inside the canvas (cover on mobile, exact fit on desktop)
  const place = () => {
    const s = cfg.cover ? Math.max(box.w / cfg.FW, box.h / cfg.FH) : box.w / cfg.FW;
    return { s, x: (box.w - cfg.FW * s) / 2, y: cfg.cover ? (box.h - cfg.FH * s) / 2 : 0 };
  };
  let lastKey = "";
  function draw(T: number, handsT: number, hide: boolean) {
    fit();
    const key = `${T.toFixed(3)}|${handsT.toFixed(3)}|${hide}|${cv.width}x${cv.height}|${!!corners}|${scr?.complete}`;
    if (key === lastKey) return; lastKey = key;
    const p = place();
    const put = (ctx: CanvasRenderingContext2D, im: HTMLImageElement) => ctx.drawImage(im, p.x * dpr, p.y * dpr, cfg.FW * p.s * dpr, cfg.FH * p.s * dpr);
    cx.clearRect(0, 0, cv.width, cv.height);
    if (hide) return;
    if (handsT > 0 && ok[cfg.N] && ok[cfg.N - 1]) {
      cx.globalAlpha = 1; put(cx, frames[cfg.N]);
      cx.globalAlpha = 1 - handsT; put(cx, frames[cfg.N - 1]); cx.globalAlpha = 1;
      screen(cfg.N, 0, p); return;
    }
    const i = Math.min(Math.floor(T), cfg.N - 2), t = clamp(T - i);
    if (!ok[i]) return;
    if (t < 0.01 || t > 0.99 || !ok[i + 1]) { put(cx, frames[t > 0.99 && ok[i + 1] ? i + 1 : i]); screen(i, t > 0.99 ? 1 : 0, p); return; }
    ox.clearRect(0, 0, off.width, off.height);
    ox.globalAlpha = 1 - t; put(ox, frames[i]);
    ox.globalCompositeOperation = "lighter"; ox.globalAlpha = t; put(ox, frames[i + 1]);
    ox.globalAlpha = 1; ox.globalCompositeOperation = "source-over";
    cx.drawImage(off, 0, 0);
    screen(i, t, p);
  }
  const SCR_A = 52, SCR_B = 58;      // frame range over which the replacement screen fades in
  const quadOf = (i: number) => corners?.frames[i >= cfg.N ? cfg.last : cfg.name(i + 1)]?.quad;
  function screen(i: number, t: number, p: { s: number; x: number; y: number }) {
    if (!scr || !scr.complete || !scr.naturalWidth || !corners) return;
    const alpha = clamp((i + t - SCR_A) / (SCR_B - SCR_A)); if (alpha <= 0) return;
    const qa = quadOf(i), qb = quadOf(i + 1) || qa; if (!qa || !qb) return;
    const P = qa.map(([x, y], k) => [(p.x + lerp(x, qb[k][0], t) * p.s) * dpr, (p.y + lerp(y, qb[k][1], t) * p.s) * dpr]);
    const w = scr.naturalWidth, h = scr.naturalHeight, [A, B, C, D] = P;   // TL TR BR BL
    cx.save(); cx.globalAlpha = alpha;
    // lower-right triangle pinned at BR, clipped to the whole quad
    cx.beginPath(); P.forEach(([x, y]) => cx.lineTo(x, y)); cx.closePath(); cx.clip();
    cx.setTransform(-(D[0] - C[0]) / w, -(D[1] - C[1]) / w, -(B[0] - C[0]) / h, -(B[1] - C[1]) / h, D[0] + B[0] - C[0], D[1] + B[1] - C[1]);
    cx.drawImage(scr, 0, 0);
    cx.restore(); cx.save(); cx.globalAlpha = alpha;
    // upper-left triangle pinned at TL
    cx.beginPath(); cx.moveTo(A[0], A[1]); cx.lineTo(B[0], B[1]); cx.lineTo(D[0], D[1]); cx.closePath(); cx.clip();
    cx.setTransform((B[0] - A[0]) / w, (B[1] - A[1]) / w, (D[0] - A[0]) / h, (D[1] - A[1]) / h, A[0], A[1]);
    cx.drawImage(scr, 0, 0);
    cx.restore();
  }

  // tablet screen of the last frame in viewport px: centre, size, angle, plus the quad centre inside the image
  function screenStart() {
    const q = corners!.frames[cfg.last].quad;
    const r = baseRect(); fit(); const p = place();
    const pts = q.map(([x, y]) => [r.left + p.x + x * p.s, r.top + p.y + y * p.s]);
    const d = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const w = (d(pts[0], pts[1]) + d(pts[3], pts[2])) / 2, h = (d(pts[0], pts[3]) + d(pts[1], pts[2])) / 2;
    const cxm = pts.reduce((s, v) => s + v[0], 0) / 4, cym = pts.reduce((s, v) => s + v[1], 0) / 4;
    const ang = Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]);
    const qcx = q.reduce((s, v) => s + v[0], 0) / 4 * p.s, qcy = q.reduce((s, v) => s + v[1], 0) / 4 * p.s;
    return { cx: cxm, cy: cym, w, h, ang, s: p.s, qcx, qcy };
  }

  const stickyEl = story.querySelector<HTMLElement>(mobile ? ".story__row" : ".story__sticky")!;
  function restTop() {
    const sr = stickyEl.getBoundingClientRect(), crr = card.getBoundingClientRect();
    return (parseFloat(getComputedStyle(stickyEl).top) || 0) + (crr.top - sr.top);
  }

  /* ---------- state ---------- */
  let a = 0, h = 0, f = 0, g = 0, lock = false, resetDone = false, lastS = scrollY, lockY = 0, lastNow = 0;
  // Page opened below the hero (reload / anchor): show the landed state.
  if (scrollY > stage.offsetHeight * 0.5) { f = 1; g = 1; lock = true; resetDone = true; lockY = scrollY; }
  const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;

  function softIn() {
    for (const el of [cv, content, chip]) { el.style.transition = "none"; el.style.opacity = "0"; void el.offsetWidth; el.style.transition = "opacity .5s ease"; }
    cv.style.opacity = ""; setTimeout(() => { for (const el of [cv, content, chip]) el.style.transition = ""; }, 600);
  }

  function frame(now: number) {
    const dt = (lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0) * TS; lastNow = now;
    const s = scrollY, vh = innerHeight, sr = story.getBoundingClientRect(), cr = card.getBoundingClientRect();
    const ready = !!curve && !!corners && contiguous > 0;

    if (f >= 1 && !lock) { lock = true; resetDone = false; lockY = s; }
    if (lock && !resetDone && (sr.top < 0 || s < lastS - 2)) { resetDone = true; a = 0; h = 0; softIn(); }
    if (lock && resetDone) { lockY = Math.min(lockY, s); if (sr.top > vh && s > lockY + 40) { lock = false; f = 0; g = 0; } }
    lastS = s;

    // The camera zooms on the man during the end of the sequence, so when the tablet leaves his hands it already
    // sits in the centre at its final size. From there the fly is tied to the scroll: the screen waits in the
    // centre while the Story section slides up (over the end of the pinned hero) and docks into the card.
    const pinPx = hero.offsetHeight - stage.offsetHeight;
    const P1 = vh * 0.25, p1Start = pinPx - P1;    // the Story section starts to overlap here (margin-top −25vh)
    const rest = restTop();
    const dist = Math.max(1, cr.top + Math.max(0, s - p1Start) - rest);   // card travel from p1Start to its rest
    const flyFloor = s <= p1Start ? 0 : clamp((s - p1Start) / dist);
    const wantFly = s > p1Start || cr.top < vh * 0.7;
    const tA = lock ? 0 : (s > 4 || h > 0 ? 1 : 0);
    const tH = (a >= 1 && (s > 4 || f > 0)) ? 1 : (f > 0 ? 1 : 0);
    const boost = wantFly && h < 1 ? 4 : 1;
    if (ready) {
      const loadedMax = contiguous >= total ? 1 : clamp(curve![Math.max(0, contiguous - 2)] ?? 0);
      a = lock ? (resetDone ? 0 : a) : Math.max(step(a, tA, boost / DUR_A, dt), s > 4 ? clamp(s / Math.max(1, p1Start - 120)) : 0);
      a = Math.min(a, loadedMax);
      h = step(h, a >= 1 ? tH : 0, boost / DUR_H, dt);
      // follow the scroll (smoothed); only a fast fling past the section finishes it in real time
      if (!lock) f = h >= 1 ? (sr.top < -vh * 0.2 ? step(f, 1, 1 / DUR_F, dt) : f + (flyFloor - f) * Math.min(1, dt * 10)) : 0;
      if (!lock && f > 0.998 && flyFloor >= 1) f = 1;
      if (!lock && f < 0.002 && flyFloor <= 0) f = 0;   // scrolled back before landing: the man is whole again
    }
    g = step(g, f >= 0.8 ? 1 : 0, 1 / 0.7, dt);

    // Story title + left column enter after landing
    enter.forEach((el, k) => { const v = easeSine(clamp((g - k * 0.15) / (1 - k * 0.15))); el.style.opacity = String(v); el.style.transform = `translateY(${28 * (1 - v) * remPx()}px)`; });
    card.style.opacity = String(clamp((f - 0.95) / 0.05));
    story.classList.toggle("is-landed", f >= 1);

    // hero texts leave with the start of the motion
    const tt = easeSine(seg(a, 0, 0.12));
    content.style.opacity = String(1 - tt); content.style.transform = `translateY(${-40 * tt * remPx()}px)`;
    const tc = easeSine(seg(a, 0.04, 0.2)); chip.style.opacity = String(1 - tc);
    hero.classList.toggle("is-playing", a > 0.005 && !(lock && resetDone));
    hero.classList.toggle("is-seq", a > 0 || h > 0 || f > 0);

    if (ready) {
      const T = Math.min(invCurve(easeSine(a)), cfg.N - 1);
      draw(T, easeSine(h), f > 0 && !(lock && resetDone));
    }

    // zoom of the man: z 0 → 1 over the end of the sequence and the hands fade
    let S0: ReturnType<typeof screenStart> | null = null, Z = { k: 1, dx: 0, dy: 0, lift: 0 };
    if (ready) {
      S0 = screenStart();
      const fitK = Math.min(1, (vh * 0.78) / (cr.height * 1.12), (innerWidth * 0.8) / (cr.width * 1.1));
      const kT = (cr.width * fitK) / S0.w;
      const z = easeIO(clamp(0.55 * seg(a, 0.55, 1) + 0.45 * h));
      // target = centre of the viewport while the stage is pinned, in stage coordinates, so the zoomed man scrolls
      // away together with the stage (and never follows the viewport over the Story section)
      const st = stage.getBoundingClientRect(), pinTop = parseFloat(getComputedStyle(stage).top) || 0;
      Z = { k: lerp(1, kT, z), dx: (innerWidth / 2 - S0.cx) * z, dy: (vh / 2 - pinTop - (S0.cy - st.top)) * z, lift: st.top - pinTop };
      const b = baseRect();
      man.style.transformOrigin = `${S0.cx - b.left}px ${S0.cy - b.top}px`;
      man.style.transform = z > 0.0005 ? `translate(${Z.dx}px,${Z.dy}px) scale(${Z.k})` : "";
      // once the screen flies on its own (with its own bezel) the man stays behind with the stage
      man.style.visibility = f > 0 && f < 1 ? "hidden" : "";
    }

    // a jump far past the Story (menu link, anchor) skips the flight instead of leaving the tablet over other sections
    if (ready && S0 && f > 0 && f < 1 && cr.bottom > -vh * 0.5 && cr.top < vh * 1.5) {
      const R = 24 * (mobile ? 1 : remPx());
      // where the zoomed screen sits while the stage is pinned (the centre): the fly waits there even when the stage
      // scrolls away underneath
      const Sz = { cx: S0.cx + Z.dx, cy: S0.cy - Z.lift + Z.dy, w: S0.w * Z.k, h: S0.h * Z.k };
      // stays in the centre while the Story section scrolls up underneath, eases into the card over the last
      // ~45 % of a viewport before the card stops
      const remaining = (1 - f) * dist;
      const dock = easeIO(clamp(1 - remaining / (vh * 0.45)));
      const e = dock;
      const c = { cx: lerp(Sz.cx, cr.left + cr.width / 2, e), cy: lerp(Sz.cy, cr.top + cr.height / 2, e), w: lerp(Sz.w, cr.width, e), h: lerp(Sz.h, cr.height, e), ang: lerp(S0.ang, 0, e), r: lerp(cfg.radius0 * Z.k, R, e) };
      fly.style.display = "block"; fly.style.width = c.w + "px"; fly.style.height = c.h + "px";
      fly.style.transform = `translate(${c.cx - c.w / 2}px,${c.cy - c.h / 2}px) rotate(${c.ang}rad)`;
      flyScreen.style.borderRadius = c.r + "px";
      const sc = c.w / S0.w;
      flyImg.style.width = cfg.FW * S0.s * sc + "px";
      flyImg.style.left = -(S0.qcx - S0.w / 2) * sc + "px"; flyImg.style.top = -(S0.qcy - S0.h / 2) * sc + "px";
      flyImg.style.transformOrigin = `${S0.qcx * sc}px ${S0.qcy * sc}px`; flyImg.style.transform = `rotate(${-S0.ang}rad)`;
      // the tablet (bezel) stays around the screen while it waits in the centre and only fades as the screen docks
      flyBezel.style.opacity = String(1 - easeSine(clamp(dock / 0.6)));
      fly.style.opacity = String(1 - clamp((f - 0.97) / 0.03));
    } else fly.style.display = "none";

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
