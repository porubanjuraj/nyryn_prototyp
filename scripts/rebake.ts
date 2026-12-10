// Runs the hero-video pipeline pages headless (server on :8765 serves the pipeline folder).
import { chromium } from "playwright";
const b = await chromium.launch();
for (const url of ["http://localhost:8765/process.html?dir=noring&q=0.8", "http://localhost:8765/process-m2.html?q=0.8"]) {
  const p = await b.newPage();
  p.on("pageerror", e => console.log("ERR", e.message));
  await p.goto(url);
  await p.waitForFunction(() => (window as any).state, null, { timeout: 0, polling: 2000 });
  console.log(url, await p.evaluate(() => (window as any).state));
  const log = await p.evaluate(() => document.getElementById("log")!.textContent!.split("\n").slice(-4).join(" | "));
  console.log(log);
}
await b.close();
