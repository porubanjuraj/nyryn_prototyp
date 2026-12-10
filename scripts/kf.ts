import sharp from "sharp";
import { readdirSync, mkdirSync } from "fs";
const src = "../assets-src/storyboard", out = "public/img/story/kf"; mkdirSync(out, { recursive: true });
for (const f of readdirSync(src).filter(f => f.endsWith(".png"))) {
  await sharp(`${src}/${f}`).webp({ quality: 82 }).toFile(`${out}/${f.replace(".png", ".webp")}`);
}
