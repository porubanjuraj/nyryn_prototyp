// Renders the Story 1 card without the tap ring (used to re-bake the hero tablet screen).
import { chromium } from "playwright";
const out = process.argv[2];
const b = await chromium.launch();
for (const [w, h, name] of [[1280, 832, "story-ui-2x-noring.png"], [390, 844, "story-ui-m-2x-noring.png"]] as const) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2, reducedMotion: "reduce" });
  await p.goto("http://localhost:5191/#story", { waitUntil: "networkidle" });
  await p.addStyleTag({ content: `.tap{display:none!important} #story-card{opacity:1!important;border-radius:0!important;box-shadow:none!important} .sc[data-step="0"] .ui{opacity:1!important;transform:none!important}` });
  await p.waitForTimeout(800);
  await p.locator('.sc[data-step="0"]').screenshot({ path: `${out}/${name}` });
}
await b.close();
