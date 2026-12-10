import { readFileSync, writeFileSync } from "fs";
for (const f of process.argv.slice(2)) {
  const s = readFileSync(f, "utf8");
  const paths = s.match(/<path [^>]*\/>/g) ?? [];
  writeFileSync(f, `<svg width="38" height="38" viewBox="0 0 38 38" fill="none" xmlns="http://www.w3.org/2000/svg">\n${paths.map(p=>p.replace(/ id="[^"]*"/,"")).join("\n")}\n</svg>\n`);
  console.log(f, paths.length);
}
