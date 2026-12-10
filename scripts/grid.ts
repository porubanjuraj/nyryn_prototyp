// usage: bun scripts/grid.ts out.png cols w file...
import sharp from "sharp";
const [out, colsS, wS, ...files] = process.argv.slice(2); const cols = +colsS, w = +wS;
const imgs = await Promise.all(files.map(f => sharp(f).resize(w).png().toBuffer({ resolveWithObject: true })));
const h = Math.max(...imgs.map(i => i.info.height)); const rows = Math.ceil(imgs.length / cols);
await sharp({ create: { width: cols * w, height: rows * h, channels: 3, background: "#888" } })
  .composite(imgs.map((im, k) => ({ input: im.data, left: (k % cols) * w, top: Math.floor(k / cols) * h }))).png().toFile(out);
