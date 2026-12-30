import { crc32, deflateRawSync } from "node:zlib";
import { SECTIONS, SITE_URL } from "./config.ts";
import { ECO, at, colophonText, esc, host, href, long, nf, note, pagesOf, placesOn, prose, short, terms, type Page } from "./render.ts";
import type { Edition, Story } from "./types.ts";

// The edition for e-readers: one column, no colour, no fonts of its own, so the reader's settings win.
const CSS = `body { margin: 0 2%; line-height: 1.35; }
h1, h2, h3 { line-height: 1.15; text-align: left; hyphens: none; page-break-after: avoid; break-after: avoid; }
h1 { font-size: 1.6em; margin: 0 0 .5em; } h2 { font-size: 1.3em; margin: 0 0 .3em; } h3 { font-size: 1.05em; margin: 0 0 .15em; }
p { margin: 0 0 .6em; } ul, ol { margin: 0 0 1em; padding-left: 1.2em; } li { margin-bottom: .35em; } a { color: inherit; }
.name { font-size: 2.2em; font-weight: bold; text-align: center; margin: 0; } .date { text-align: center; border-bottom: 2px solid; padding-bottom: .5em; }
.deck { font-style: italic; } .meta { font-size: .85em; } .why { border-left: 3px solid; padding-left: .7em; }
.item { margin: 0 0 1.1em; } .story { margin: 0 0 1.4em; padding-top: .9em; border-top: 1px solid; } .story.first { border: 0; padding: 0; }
code { font-size: .9em; }`;

const link = (url: string, text: string) => (href(url) === "#" ? text : `<a href="${href(url)}">${text}</a>`);

const story = (s: Story, first: boolean) => `<div class="story${first ? " first" : ""}" id="${s.id}"><h2>${prose(s.headline)}</h2>
${s.deck ? `<p class="deck">${prose(s.deck)}</p>` : ""}
${s.paragraphs.map((p) => `<p>${prose(p)}</p>`).join("\n")}
${s.why ? `<p class="why"><b>The upshot.</b> ${prose(s.why)}</p>` : ""}
<p class="meta">${s.sources.length > 1 ? "Sources" : "Source"}: ${s.sources.map((x) => link(x.url, esc(x.name))).join(", ")}</p></div>`;

const item = (title: string, meta: string, text: string) => `<div class="item"><h3>${title}</h3><p class="meta">${meta}</p><p>${text}</p></div>`;
const list = (title: string, items: string[]) => (items.length ? `<h2>${title}</h2>\n${items.join("\n")}` : "");

const releases = (e: Edition) => e.releases.map((r) =>
  item(`${esc(r.project)} ${esc(r.version)}`, `${short.format(at(r.publishedAt))}${r.count > 1 ? `, ${r.count} releases` : ""}. ${link(r.url, "Notes")}`, `${r.breaking ? "<b>Breaking.</b> " : ""}${note(r.summary)}`)).join("\n");
const advisories = (e: Edition) => list("Advisories", e.advisories.map((a) =>
  item(esc(a.subject), `${esc(a.severity)}, ${esc(ECO[a.ecosystem] ?? a.ecosystem)}. ${a.fixedIn ? `Fixed in ${esc(a.fixedIn)}` : a.severity === "exploited" ? "See vendor" : "No fix yet"}. ${link(a.url, esc(a.id))}`, note(a.action))));
const models = (e: Edition) => list("New models this week", e.models.map((m) =>
  item(link(m.url, esc(m.name)), [esc(m.maker), esc(m.kind), short.format(at(m.addedAt)), ...terms(m)].join(", "), note(m.summary))));
const back = (e: Edition) => list("Repositories to watch", e.repos.map((r) =>
  item(link(r.url, esc(r.fullName)), `${r.language ? `${esc(r.language)}, ` : ""}${nf.format(r.stars)} stars`, prose(r.why))))
  + list("Under discussion", e.talk.map((t) =>
    item(link(t.url, prose(t.title)), `${esc(host(t.url))}. ${link(t.discussion, `${nf.format(t.points)} points on Hacker News`)}`, prose(t.text))));

const file = (p: Page) => `${p.slug || "front"}.xhtml`;
const storiesOn = (e: Edition, p: Page) => (p.slug ? e.stories.slice(1).filter((s) => s.section === p.slug) : e.stories.slice(0, 1));

function chapter(e: Edition, p: Page, pages: Page[]): string {
  const stories = storiesOn(e, p).map((s, i) => story(s, i === 0)).join("\n");
  if (p.slug === "releases") return `<h1>${esc(p.title)}</h1>\n${releases(e)}`;
  const places = placesOn(e, p.slug);
  if (places.length) return `<h1>${esc(p.title)}</h1>\n${places.map((x) => list(esc(x.name), x.items.map((i) =>
    `<div class="item"><h3>${prose(i.headline)}</h3><p>${prose(i.text)} ${link(i.url, esc(i.source))}</p></div>`))).join("\n")}`;
  if (p.slug === "back") return `<h1>${esc(p.title)}</h1>\n${back(e)}`;
  if (p.slug) return `<h1>${esc(p.title)}</h1>\n${stories}\n${p.slug === "security" ? advisories(e) : p.slug === "models" ? models(e) : ""}`;
  return `<p class="name">The News</p><p class="date">${long.format(at(e.date))}${e.kind === "weekend" ? ". Weekend edition" : ""}</p>
<p>${prose(e.summary)}</p>
${stories}
${list("In brief", e.briefs.map((b) => `<p>${prose(b.text)} ${link(b.url, esc(b.source))}</p>`))}
<h2>Inside</h2><ul>${pages.slice(1).map((x) => `<li><a href="${file(x)}">${esc(x.title)}</a></li>`).join("")}</ul>
<p class="meta">${colophonText(e)}</p>`;
}

const xhtml = (title: string, body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en"><head><title>${esc(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body>${body}</body></html>`;

const titleOf = (e: Edition) => `The News, ${short.format(at(e.date))} ${e.date.slice(0, 4)}`;

export function epubFiles(e: Edition): [name: string, body: string][] {
  const pages = pagesOf(e);
  const nav = pages.map((p) => {
    const inside = storiesOn(e, p).map((s) => `<li><a href="${file(p)}#${s.id}">${prose(s.headline)}</a></li>`).join("");
    return `<li><a href="${file(p)}">${esc(p.title)}</a>${inside && `<ol>${inside}</ol>`}</li>`;
  }).join("\n");
  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="en">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">${SITE_URL}${e.date}/</dc:identifier><dc:title>${titleOf(e)}</dc:title><dc:creator>The News</dc:creator><dc:language>en</dc:language><dc:date>${e.date}</dc:date>
<dc:description>${esc(e.summary)}</dc:description><meta property="dcterms:modified">${e.generatedAt.slice(0, 19)}Z</meta></metadata>
<manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="css" href="style.css" media-type="text/css"/>
${pages.map((p) => `<item id="p${p.n}" href="${file(p)}" media-type="application/xhtml+xml"/>`).join("\n")}</manifest>
<spine>${pages.map((p) => `<itemref idref="p${p.n}"/>`).join("")}</spine></package>`;
  return [
    ["mimetype", "application/epub+zip"], // must come first
    ["META-INF/container.xml", `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`],
    ["OEBPS/content.opf", opf],
    ["OEBPS/nav.xhtml", xhtml("Contents", `<nav epub:type="toc" id="toc"><h1>Contents</h1><ol>${nav}</ol></nav>`)],
    ["OEBPS/style.css", CSS],
    ...pages.map((p): [string, string] => [`OEBPS/${file(p)}`, xhtml(p.title, chapter(e, p, pages))]),
  ];
}

/** A zip with fixed timestamps, so an unchanged edition always gives the same file. The first entry is stored, as EPUB requires. */
export function zip(files: [string, string][]): Buffer {
  const parts: Buffer[] = [], directory: Buffer[] = [];
  let offset = 0;
  files.forEach(([name, text], i) => {
    const raw = Buffer.from(text), path = Buffer.from(name);
    const data = i ? deflateRawSync(raw, { level: 9 }) : raw;
    const h = Buffer.alloc(26); // the fields both headers share
    h.writeUInt16LE(20, 0); h.writeUInt16LE(i ? 8 : 0, 4); h.writeUInt16LE(0x21, 8); // version, method, 1 January 1980
    h.writeUInt32LE(crc32(raw), 10); h.writeUInt32LE(data.length, 14); h.writeUInt32LE(raw.length, 18); h.writeUInt16LE(path.length, 22);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    parts.push(Buffer.from("PK\x03\x04"), h, path, data);
    directory.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), h, tail, path);
    offset += 30 + path.length + data.length;
  });
  const dir = Buffer.concat(directory), end = Buffer.alloc(18);
  end.writeUInt16LE(files.length, 4); end.writeUInt16LE(files.length, 6); end.writeUInt32LE(dir.length, 8); end.writeUInt32LE(offset, 12);
  return Buffer.concat([...parts, dir, Buffer.from("PK\x05\x06"), end]);
}

export const renderEpub = (e: Edition): Buffer => zip(epubFiles(e));

/** OPDS catalog for KOReader. Its sync expects newest first and one stable link per entry; the title becomes the file name. */
export function renderOpds(editions: Edition[]): string {
  const url = `${SITE_URL}opds.xml`;
  const type = "application/atom+xml;profile=opds-catalog;kind=acquisition";
  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<id>${url}</id><title>The News</title><updated>${editions.at(-1)!.generatedAt}</updated><author><name>The News</name></author>
<link rel="self" href="${url}" type="${type}"/>
<link rel="start" href="${url}" type="${type}"/>
${editions.slice(-14).reverse().map((e) => `<entry><id>${SITE_URL}${e.date}/</id><title>${e.date} ${long.format(at(e.date)).split(/[ ,]/)[0]}</title><author><name>The News</name></author><updated>${e.generatedAt}</updated>
<content type="text">${esc(e.summary)}</content>
<link rel="http://opds-spec.org/acquisition/open-access" href="${SITE_URL}${e.date}/the-news-${e.date}.epub" type="application/epub+zip"/></entry>`).join("\n")}
</feed>
`;
}
