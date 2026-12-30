import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { DIST, EDITIONS, ROOT, loadEditions, write } from "./store.ts";
import { renderEpub, renderOpds } from "./epub.ts";
import { pagesOf, renderArchive, renderFeed, renderPage, renderPrint } from "./render.ts";

const editions = loadEditions();
if (!editions.length) throw new Error("No editions yet. Run `npm run edition` first.");

rmSync(DIST, { recursive: true, force: true });
mkdirSync(`${DIST}fonts`, { recursive: true });

const FONTS = [
  ["UnifrakturCook", "@fontsource/unifrakturcook/files/unifrakturcook-latin-700-normal", "700", "normal"],
  ["Libre Caslon Condensed", "@fontsource-variable/libre-caslon-condensed/files/libre-caslon-condensed-latin-wght-normal", "400 700", "normal"],
  ["Newsreader", "@fontsource-variable/newsreader/files/newsreader-latin-standard-normal", "200 800", "normal"],
  ["Newsreader", "@fontsource-variable/newsreader/files/newsreader-latin-standard-italic", "200 800", "italic"],
  ["Libre Franklin", "@fontsource-variable/libre-franklin/files/libre-franklin-latin-wght-normal", "100 900", "normal"],
] as const;
write(`${DIST}fonts.css`, FONTS.map(([family, file, weight, style]) => {
  const name = `${file.split("/").at(-1)}.woff2`;
  copyFileSync(`${ROOT}node_modules/${file}.woff2`, `${DIST}fonts/${name}`);
  return `@font-face{font-family:"${family}";src:url(fonts/${name}) format("woff2");font-weight:${weight};font-style:${style};font-display:swap}`;
}).join("\n"));
for (const f of ["paper.css", "print.css", "paper.js", "icon.svg"]) copyFileSync(`${ROOT}assets/${f}`, DIST + f);

const pdfs = new Set(editions.filter((e) => existsSync(`${EDITIONS}${e.date}.pdf`)).map((e) => e.date));
editions.forEach((e, i) => {
  const pages = pagesOf(e);
  const base = { number: i + 1, prev: editions[i - 1], next: editions[i + 1], hasPdf: pdfs.has(e.date) || process.argv.includes("--expect-pdf") };
  for (const p of pages) write(`${DIST}${e.date}/${p.slug ? `${p.slug}/` : ""}index.html`, renderPage(e, p, { ...base, root: p.slug ? "../../" : "../" }));
  write(`${DIST}${e.date}/print.html`, renderPrint(e, i + 1));
  writeFileSync(`${DIST}${e.date}/the-news-${e.date}.epub`, renderEpub(e));
  if (pdfs.has(e.date)) copyFileSync(`${EDITIONS}${e.date}.pdf`, `${DIST}${e.date}/the-news-${e.date}.pdf`);
  if (i === editions.length - 1) write(`${DIST}index.html`, renderPage(e, pages[0]!, { ...base, root: "./" }));
});
write(`${DIST}archive/index.html`, renderArchive(editions, pdfs));
write(`${DIST}editions.json`, JSON.stringify(editions.map((e) => e.date)));
write(`${DIST}feed.xml`, renderFeed(editions));
write(`${DIST}opds.xml`, renderOpds(editions));
write(`${DIST}.nojekyll`, "");
console.log(`Built ${editions.length} edition(s).`);
