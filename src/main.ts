import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/sections.css";
import "./styles/mobile.css";
import "./styles/motion.css";
import "./styles/story-ui.css";
import "./styles/market-ill.css";
import { initCompound } from "./lib/compound";
import { initHero } from "./hero";
import { initStory } from "./story";
import { initStatement } from "./statement";
import { initMotion } from "./motion";
import { initPlay } from "./play";
import { initMarketIll } from "./market-ill";
import { initHeader, initReveal, initSliders, initTabs, initLocalTime, initMarquee, initSmoothScroll } from "./ui";

// --vw without the scrollbar (desktop scaling), and a reload when the layout switches between mobile and desktop
const root = document.documentElement;
const setVw = () => root.style.setProperty("--vw", root.clientWidth + "px");
let wasMobile = matchMedia("(max-width: 1023.98px)").matches;
addEventListener("resize", () => {
  setVw();
  const m = matchMedia("(max-width: 1023.98px)").matches;
  if (m !== wasMobile) { wasMobile = m; location.reload(); }
});
setVw();

initMarquee();
initMotion();
initPlay();
initMarketIll();
initSmoothScroll();
initHeader();
initHero();
initStory();
initStatement();
initTabs();
initSliders();
initReveal();
initLocalTime();
initCompound();
