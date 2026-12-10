/**
 * Small "product moments" that play once a UI comes into view (CSS in styles/motion.css):
 *  - AI cards: the question is typed into the input, sent, the assistant "types", then the answer and rows appear.
 *  - Feature cards: the UI pieces load one after another (tiles, plan, list rows, calendar, "Request sent").
 *  - Marketplace: the illustrations draw in.
 */
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

function onView(els: Iterable<Element>, fn: (el: HTMLElement) => void, threshold = 0.35) {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target); fn(e.target as HTMLElement);
  }), { threshold });
  for (const el of els) io.observe(el);
}

async function playChat(chat: HTMLElement) {
  const q = chat.querySelector<HTMLElement>(".aichat__q")!;
  const a = chat.querySelector<HTMLElement>(".aichat__a")!;
  const ph = chat.querySelector<HTMLElement>(".aichat__input > span:first-child")!;
  const placeholder = ph.textContent!, text = q.textContent!;
  const dots = document.createElement("span"); dots.className = "aichat__typing"; dots.innerHTML = "<i></i><i></i><i></i>";
  a.append(dots);
  chat.classList.add("is-play");
  await wait(500);
  // type the question into the input
  ph.classList.remove("o40"); ph.classList.add("is-typing");
  for (let i = 1; i <= text.length; i++) { ph.textContent = text.slice(0, i); await wait(22 + Math.random() * 30); }
  await wait(280);
  chat.classList.add("is-sent");                 // bubble pops in, input clears
  ph.textContent = placeholder; ph.classList.add("o40"); ph.classList.remove("is-typing");
  await wait(450);
  chat.classList.add("is-thinking");             // three dots
  await wait(1100);
  chat.classList.remove("is-thinking");
  chat.classList.add("is-answered");             // text, then rows one by one (CSS stagger)
}

export function initPlay() {
  if (!document.documentElement.classList.contains("motion")) return;
  const chats = document.querySelectorAll<HTMLElement>(".aicard .aichat");
  chats.forEach(c => c.classList.add("is-armed"));
  // the two cards start a moment apart so they don't mirror each other
  onView(chats, c => { const k = [...chats].indexOf(c); setTimeout(() => playChat(c), k * 900); }, 0.5);

  // stagger indices for the feature UIs
  document.querySelectorAll<HTMLElement>(".fv").forEach(v => {
    v.querySelectorAll<HTMLElement>(".tile, .aptlist__rows > p, .aptlist__filters > span, .datepick__grid > span, .aptcard__rows > p")
      .forEach(el => {
        const sibs = [...el.parentElement!.children];
        const rowIdx = el.classList.contains("tile") ? [...v.querySelectorAll(".tile")].indexOf(el) : sibs.indexOf(el);
        el.style.setProperty("--k", String(rowIdx));
      });
    v.classList.add("is-armed");
  });
  onView(document.querySelectorAll(".fv"), v => v.classList.add("is-play"), 0.3);

  document.querySelectorAll(".mcard").forEach(m => m.classList.add("is-armed"));
  onView(document.querySelectorAll(".mcard"), m => m.classList.add("is-play"), 0.3);
}
