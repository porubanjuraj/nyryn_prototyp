import sharp from "sharp";
const [S, H] = process.argv.slice(2);
await sharp(`${S}/story-ui-2x-noring.png`).resize(1362, 928, { fit: "cover" }).png().toFile(`${H}/story-ui-2x.png`);
await sharp(`${S}/story-ui-m-2x-noring.png`).resize(680, 850, { fit: "cover" }).png().toFile(`${H}/story-ui-m-2x.png`);
