import sharp from "sharp";
const I = "public/img/";
const jobs: [string, string, number, number?][] = [
  // src, out, width, height (cover crop when height given)
  ["hero/skypark-thumb.png", "hero/skypark-thumb.webp", 64, 64],
  ["hero/skypark-thumb.png", "story/s1.webp", 1362, 928],
  ["story/s2.src", "story/s2.webp", 1362, 928],
  ["story/s3.src", "story/s3.webp", 1362, 928],
  ["story/s4.src", "story/s4.webp", 1362, 928],
  ["hero/skypark-thumb.png", "story/s1-m.webp", 684, 856],
  ["story/s2.src", "story/s2-m.webp", 684, 856],
  ["story/s3.src", "story/s3-m.webp", 684, 856],
  ["story/s4.src", "story/s4-m.webp", 684, 856],
  ["features/floor-plan.src", "features/floor-plan.webp", 400],
  ["features/agent.src", "features/agent.webp", 96, 96],
  ["cases/skypark.src", "cases/skypark.webp", 1600, 1240],
  ["cases/florian.src", "cases/florian.webp", 800, 800],
  ["cases/palma.src", "cases/palma.webp", 800, 800],
  ...[1, 2, 3, 4, 5].map(i => [`teams/sw${i}.src`, `teams/sw${i}.webp`, 96, 96] as [string, string, number, number]),
];
for (const [s, o, w, h] of jobs) {
  const r = await sharp(I + s).resize(w, h, { fit: "cover" }).webp({ quality: 82 }).toFile(I + o);
  console.log(o, r.width, r.height, (r.size / 1024).toFixed(0) + "k");
}
