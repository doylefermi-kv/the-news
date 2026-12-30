import { PLACE_PAGES, SECTIONS, SITE_URL, type StorySection } from "./config.ts";
import type { Edition, Story } from "./types.ts";

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]!);
/** Escaped prose with typographic quotes. Not for code, versions or package names. */
export const prose = (s: string) => esc(s.replace(/(^|[\s([—–])"/g, "$1“").replace(/"/g, "”").replace(/(^|[\s([“—–])'(?=\S)/g, "$1‘").replace(/'/g, "’")).replace(/`([^`]+)`/g, "<code>$1</code>");
export const note = (s: string) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");
export const href = (u: string) => (/^https?:\/\//i.test(u) ? esc(u) : "#");
export const host = (u: string) => new URL(u).hostname.replace(/^www\./, "");

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" });
export const long = fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const short = fmt({ weekday: "short", day: "numeric", month: "short" });
export const at = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00Z`);
export const nf = new Intl.NumberFormat("en-GB");

export interface Page { slug: string; title: string; tab: string; n: number }

export const placesOn = (e: Edition, slug: string) => (e.places ?? []).filter((p) => PLACE_PAGES.find((x) => x.slug === slug)?.places.includes(p.name));

/** Only pages that have something on them, numbered in reading order. */
export function pagesOf(e: Edition): Page[] {
  // The lead runs in full on the front page, so it doesn't count towards its own section.
  const has = (s: StorySection) => e.stories.some((x, i) => i > 0 && x.section === s);
  const desk = (s: StorySection, extra = 0): [string, string, string, boolean] => [s, SECTIONS[s].title, SECTIONS[s].tab, has(s) || extra > 0];
  const all: [string, string, string, boolean][] = [
    ["", "Front Page", "Front", true],
    desk("agents"), desk("sdlc"),
    ["releases", "Releases", "Releases", e.releases.length > 0],
    desk("security", e.advisories.length), desk("models", e.models.length), desk("voice"), desk("media"),
    ...PLACE_PAGES.map((p): [string, string, string, boolean] => [p.slug, p.title, p.tab, placesOn(e, p.slug).length > 0]),
    ["back", "Back Page", "Back", e.repos.length + e.talk.length > 0],
  ];
  return all.filter((p) => p[3]).map(([slug, title, tab], i) => ({ slug, title, tab, n: i + 1 }));
}
const pathOf = (e: Edition, p: Page) => `${e.date}/${p.slug ? `${p.slug}/` : ""}`;

// ---------- pieces ----------
const sources = (s: Story) =>
  `<p class="sources">${s.sources.length > 1 ? "Sources" : "Source"}: ${s.sources.map((x) => `<a href="${href(x.url)}" title="${esc(x.title)}">${esc(x.name)}</a>`).join(", ")}</p>`;

const full = (s: Story, cls = "", level = 2) => `<article class="story ${cls}" id="${s.id}">
<h${level}>${prose(s.headline)}</h${level}>
${s.deck ? `<p class="deck">${prose(s.deck)}</p>` : ""}
<div class="body">${s.paragraphs.map((p) => `<p>${prose(p)}</p>`).join("")}
${s.why ? `<p class="why"><b>The upshot.</b> ${prose(s.why)}</p>` : ""}${sources(s)}</div>
</article>`;

const briefs = (e: Edition) => e.briefs.length ? `<section class="briefs"><h2 class="label">In brief</h2>
${e.briefs.map((b) => `<p>${prose(b.text)} <a href="${href(b.url)}">${esc(b.source)}</a></p>`).join("\n")}</section>` : "";

function releaseTable(e: Edition) {
  const groups = Map.groupBy(e.releases, (r) => r.group);
  return `<table class="listing releases"><thead><tr><th scope="col">Project</th><th scope="col">Version</th><th scope="col">Out</th><th scope="col">What changed</th></tr></thead>
${[...groups].map(([g, rows]) => `<tbody><tr class="group"><th colspan="4" scope="rowgroup">${esc(g)}</th></tr>
${rows.map((r) => `<tr><th scope="row"><a href="https://github.com/${esc(r.repo)}">${esc(r.project)}</a></th>
<td class="num"><a href="${href(r.url)}">${esc(r.version)}</a>${r.count > 1 ? `<small>${r.count} releases</small>` : ""}</td>
<td class="num">${short.format(at(r.publishedAt))}</td>
<td>${r.breaking ? `<strong class="flag">Breaking</strong> ` : ""}${note(r.summary)}</td></tr>`).join("\n")}</tbody>`).join("\n")}</table>`;
}

export const ECO: Record<string, string> = { npm: "npm", pip: "PyPI", go: "Go", rust: "crates.io", actions: "GitHub Actions" };
const advisoryTable = (e: Edition) => e.advisories.length ? `<section class="desk"><h2 class="label">Advisories</h2>
<table class="listing advisories"><thead><tr><th scope="col">Severity</th><th scope="col">Package</th><th scope="col">Fixed in</th><th scope="col">What to do</th></tr></thead><tbody>
${e.advisories.map((a) => `<tr><td><strong class="${a.severity === "high" ? "" : "flag"}">${esc(a.severity[0]!.toUpperCase() + a.severity.slice(1))}</strong></td>
<th scope="row">${esc(a.subject)}<small>${esc(ECO[a.ecosystem] ?? a.ecosystem)}</small></th>
<td class="num">${a.fixedIn ? esc(a.fixedIn) : a.severity === "exploited" ? "See vendor" : "No fix yet"}</td>
<td>${note(a.action)} <a class="ref" href="${href(a.url)}">${esc(a.id)}</a></td></tr>`).join("\n")}</tbody></table></section>` : "";

const tokens = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : `${Math.round(n / 1000)}K`);
const usd = (n: number) => `$${n < 1 ? +n.toFixed(3) : +n.toFixed(2)}`;
export const terms = (m: Edition["models"][number]) =>
  [m.open ? "Open weights" : "", m.context ? `${tokens(m.context)} context` : "", m.priceIn && m.priceOut ? `${usd(m.priceIn)} in, ${usd(m.priceOut)} out` : ""].filter(Boolean);
const modelTable = (e: Edition) => e.models.length ? `<section class="desk"><h2 class="label">New models this week</h2>
<table class="listing models"><thead><tr><th scope="col">Model</th><th scope="col">Kind</th><th scope="col">Out</th><th scope="col">Terms</th><th scope="col">What it is</th></tr></thead><tbody>
${e.models.map((m) => `<tr><th scope="row"><a href="${href(m.url)}">${esc(m.name)}</a><small>${esc(m.maker)}</small></th>
<td class="num">${esc(m.kind)}</td><td class="num">${short.format(at(m.addedAt))}</td>
<td class="num">${terms(m).map((x) => `<small>${x}</small>`).join("") || "<small>See listing</small>"}</td>
<td>${note(m.summary)}</td></tr>`).join("\n")}</tbody></table><p class="meta">Language models as listed on OpenRouter, priced per million tokens. Speech, image and video models from Hugging Face.</p></section>` : "";

const tables = (e: Edition, slug: string) => (slug === "security" ? advisoryTable(e) : slug === "models" ? modelTable(e) : "");

const backPage = (e: Edition) => `<div class="back">
${e.repos.length ? `<section><h2 class="label">Repositories to watch</h2><ol class="repos">
${e.repos.map((r) => `<li><h3><a href="${href(r.url)}">${esc(r.fullName.split("/")[1]!)}</a></h3>
<p class="meta">${esc(r.fullName.split("/")[0]!)}${r.language ? `, ${esc(r.language)}` : ""}. ${nf.format(r.stars)} stars, ${r.gainedBasis === "since-last-edition" ? `${r.gained >= 0 ? "up" : "down"} ${nf.format(Math.abs(r.gained))} since last edition` : `about ${nf.format(r.gained)} a day since launch`}</p>
<p>${prose(r.why)}</p></li>`).join("\n")}</ol></section>` : ""}
${e.talk.length ? `<section><h2 class="label">Under discussion</h2>
${e.talk.map((t) => `<article class="talk"><h3><a href="${href(t.url)}">${prose(t.title)}</a></h3><p>${prose(t.text)}</p>
<p class="meta">${esc(host(t.url))}. <a href="${href(t.discussion)}">${nf.format(t.points)} points on Hacker News</a></p></article>`).join("\n")}</section>` : ""}
</div>`;

const placePage = (e: Edition, slug: string) => `<div class="places">${placesOn(e, slug).map((p) => `<section><h2 class="label">${esc(p.name)}</h2>
${p.items.map((i) => `<article><h3>${prose(i.headline)}</h3><p>${prose(i.text)} <a href="${href(i.url)}">${esc(i.source)}</a></p></article>`).join("\n")}</section>`).join("\n")}</div>`;

/** One headline from each place, at the foot of the front page. */
const elsewhere = (e: Edition, pages: Page[], root: string) => {
  const heads = PLACE_PAGES.flatMap((x) => placesOn(e, x.slug).map((p) => ({ p, page: pages.find((y) => y.slug === x.slug)! })));
  return heads.length ? `<section class="elsewhere"><h2 class="label">Home and world</h2><div>${heads.map(({ p, page }) =>
    `<p><a href="${root}${pathOf(e, page)}"><b>${esc(p.name)}.</b> ${prose(p.items[0]!.headline)}</a></p>`).join("")}</div></section>` : "";
};

const teaser = (s: Story, link: string, page: number) => `<article class="teaser"><h2><a href="${link}">${prose(s.headline)}</a></h2>
<p>${prose(s.deck || s.paragraphs[0]!)}</p><p class="jump"><a href="${link}" tabindex="-1" aria-hidden="true">Page ${page}</a></p></article>`;

function front(e: Edition, pages: Page[], root: string, weekend: boolean) {
  const [lead, ...rest] = e.stories as [Story, ...Story[]];
  const page = (s: Story) => pages.find((p) => p.slug === s.section)!;
  const t = (s: Story) => teaser(s, `${root}${pathOf(e, page(s))}#${s.id}`, page(s).n);
  // Beside the lead: one from each section first, so the front always shows the whole paper.
  const picks = [...new Map(rest.toReversed().map((s) => [s.section, s])).values()].sort((a, b) => rest.indexOf(a) - rest.indexOf(b));
  const more = rest.filter((s) => !picks.includes(s));
  picks.push(...more.splice(0, Math.max(0, 5 - picks.length)));
  const under = more.splice(0, picks.length > 5 ? 4 : 2); // fill the space under the lead
  const others = more.length > 1 ? more.slice(0, 4) : [];
  const releases = pages.find((p) => p.slug === "releases");
  const versions = releases ? `<section class="versions"><h2 class="label"><a href="${root}${pathOf(e, releases)}">New versions</a></h2>
<ul>${e.releases.slice(0, 12).map((r) => `<li><span>${esc(r.project)}</span><span>${esc(r.version)}</span></li>`).join("")}</ul>
<p class="jump"><a href="${root}${pathOf(e, releases)}">Page ${releases.n}</a></p></section>` : "";
  return `<p class="summary">${weekend ? "<b>The week.</b> " : ""}${prose(e.summary)}</p>
<div class="front">
<div class="lead-col">${full(lead, "lead", 1)}${under.length ? `<div class="below">${under.map(t).join("\n")}</div>` : ""}</div>
<div class="side">${picks.map(t).join("\n")}</div>
<div class="rail">${briefs(e)}${versions}</div>
</div>
${others.length ? `<div class="below">${others.map(t).join("\n")}</div>` : ""}
${elsewhere(e, pages, root)}`;
}

/** Rows of three or two, never a lone story beside a hole: 4 is 2+2, 5 is 3+2, 7 is 3+2+2. */
export function rows<T>(xs: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length;) {
    const left = xs.length - i;
    const n = left === 4 || left === 2 ? 2 : Math.min(3, left);
    out.push(xs.slice(i, i + n));
    i += n;
  }
  return out;
}

function sectionPage(e: Edition, slug: string) {
  const own = e.stories.slice(1).filter((s) => s.section === slug);
  const [first, ...rest] = own;
  return `${first ? `<div class="section-lead">${full(first, "top")}</div>` : ""}
${rows(rest).map((r) => `<div class="grid n${r.length}">${r.map((s) => full(s)).join("\n")}</div>`).join("\n")}
${tables(e, slug)}`;
}

function content(e: Edition, p: Page, pages: Page[], root: string) {
  switch (p.slug) {
    case "": return front(e, pages, root, e.kind === "weekend");
    case "releases": return `<p class="intro">Stable releases since the last edition, from ${e.releases.length} of the projects we follow. Version links go to the full notes.</p>${releaseTable(e)}`;
    case "back": return backPage(e);
    case "kerala": case "world": return placePage(e, p.slug);
    default: return sectionPage(e, p.slug);
  }
}

// ---------- documents ----------
function head(title: string, description: string, root: string, canonical: string, css: string) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<link rel="canonical" href="${SITE_URL}${canonical}">
<link rel="alternate" type="application/rss+xml" title="The News" href="${root}feed.xml">
<link rel="icon" href="${root}icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${root}fonts.css">
<link rel="stylesheet" href="${root}${css}">
</head>`;
}

export const colophonText = (e?: Edition) => `${e ? `This edition was selected and written by an AI model from ${nf.format(e.stats.itemsRead)} items across ${e.stats.sourcesRead} sources. ` : ""}Every story links to its sources. Check them before acting on anything important.${e?.stats.sourcesFailed.length ? ` Unreachable this time: ${esc(e.stats.sourcesFailed.join(", "))}.` : ""}`;
const colophon = (e?: Edition) => `<footer class="colophon"><p>${colophonText(e)}</p></footer>`;

export function renderPage(e: Edition, p: Page, o: { root: string; number: number; prev?: Edition; next?: Edition; hasPdf: boolean }): string {
  const pages = pagesOf(e);
  const i = pages.findIndex((x) => x.slug === p.slug);
  const link = (x: Page) => `${o.root}${pathOf(e, x)}`;
  const before = pages[i - 1], after = pages[i + 1];
  const step = (x: Edition | undefined, rel: string, glyph: string, label: string) =>
    x ? `<a class="step" rel="${rel}" href="${o.root}${x.date}/" title="${label}: ${short.format(at(x.date))}" aria-label="${label}, ${long.format(at(x.date))}">${glyph}</a>`
      : `<span class="step" aria-hidden="true">${glyph}</span>`;
  const isFront = p.slug === "";
  const date = long.format(at(e.date));
  return `${head(isFront ? `The News, ${date}` : `${p.title}, ${short.format(at(e.date))} | The News`, e.summary, o.root, pathOf(e, p), "paper.css")}
<body data-root="${o.root}" data-date="${e.date}">
<a class="skip" href="#paper">Skip to the stories</a>
<nav class="bar" aria-label="Edition">
<div class="when">${step(o.prev, "prev", "&#8592;", "Previous edition")}
<details class="picker"><summary><span class="d-long">${date}</span><span class="d-short">${short.format(at(e.date))}</span></summary><div class="calendar"><a href="${o.root}archive/">All editions</a></div></details>
${step(o.next, "next", "&#8594;", "Next edition")}</div>
<ol class="pages">${pages.map((x) => `<li><a href="${link(x)}"${x === pages[i] ? ' aria-current="page"' : ""}><span>${x.n}</span> ${esc(x.tab)}</a></li>`).join("")}</ol>
<div class="get">${o.hasPdf ? `<a href="${o.root}${e.date}/the-news-${e.date}.pdf" download aria-label="Download PDF">PDF</a>` : ""}<a href="${o.root}${e.date}/the-news-${e.date}.epub" download aria-label="Download EPUB for e-readers">EPUB</a></div>
</nav>
${isFront ? `<header class="masthead"><a href="${o.root}">The News</a>
<p><span>${e.kind === "weekend" ? "Weekend edition" : `No. ${o.number}`}</span><span>${date}</span><span>${pages.length} pages</span></p></header>`
    : `<header class="folio"><a href="${o.root}">The News</a><h1>${esc(p.title)}</h1><p>Page ${p.n}</p></header>`}
<main id="paper" class="page-${p.slug || "front"}">
${content(e, p, pages, o.root)}
</main>
<nav class="turn" aria-label="Turn the page">
${before ? `<a rel="prev" data-turn="prev" href="${link(before)}"><small>Page ${before.n}</small>${esc(before.title)}</a>` : "<span></span>"}
${after ? `<a rel="next" data-turn="next" href="${link(after)}"><small>Page ${after.n}</small>${esc(after.title)}</a>` : o.prev ? `<a href="${o.root}${o.prev.date}/"><small>Previous edition</small>${short.format(at(o.prev.date))}</a>` : "<span></span>"}
</nav>
${colophon(e)}
<script src="${o.root}paper.js" defer></script>
</body></html>`;
}

/** The edition as one document, for the PDF. Leaves out general news, because the PDF goes to a work channel. */
export function renderPrint(e: Edition, number: number): string {
  const pages = pagesOf(e);
  const [lead, ...rest] = e.stories as [Story, ...Story[]];
  const date = long.format(at(e.date));
  const inside = rest.slice(0, 3).map((s) => `<li><b>${prose(s.headline)}</b> <span>${esc(SECTIONS[s.section].title)}</span></li>`).join("");
  return `${head(`The News, ${date}`, e.summary, "../", pathOf(e, pages[0]!), "print.css")}
<body>
<header class="masthead"><span class="name">The News</span><p><span>${e.kind === "weekend" ? "Weekend edition" : `No. ${number}`}</span><span>${date}</span><span>${SITE_URL.replace(/^https:\/\/|\/$/g, "")}</span></p></header>
<p class="summary">${prose(e.summary)}</p>
${full(lead, "lead", 1)}
<section class="inside"><h2 class="label">Inside</h2><ul>${inside}</ul></section>
<div class="page-two">${briefs(e)}</div>
${pages.slice(1).filter((p) => !PLACE_PAGES.some((x) => x.slug === p.slug)).map((p) => {
    const body = p.slug === "releases" ? releaseTable(e) : p.slug === "back" ? backPage(e)
      : `<div class="columns">${e.stories.filter((s) => s.section === p.slug && s !== lead).map((s) => full(s)).join("\n")}</div>${tables(e, p.slug)}`;
    return `<section class="sheet"><h2 class="sheet-title">${esc(p.title)}</h2>${body}</section>`;
  }).join("\n")}
${colophon(e)}
</body></html>`;
}

export function renderArchive(editions: Edition[], pdfs: Set<string>): string {
  const months = Map.groupBy(editions.toReversed(), (e) => e.date.slice(0, 7));
  return `${head("All editions | The News", "Every edition of The News.", "../", "archive/", "paper.css")}
<body data-root="../">
<header class="folio"><a href="../">The News</a><h1>All editions</h1><p>${editions.length} so far</p></header>
<main class="archive">${[...months].map(([m, es]) => `<section><h2 class="label">${fmt({ month: "long", year: "numeric" }).format(at(`${m}-01`))}</h2>
${es.map((e) => `<article><p class="meta"><a href="../${e.date}/">${short.format(at(e.date))}</a>${e.kind === "weekend" ? ", weekend" : ""}${pdfs.has(e.date) ? `, <a href="../${e.date}/the-news-${e.date}.pdf" download>PDF</a>` : ""}, <a href="../${e.date}/the-news-${e.date}.epub" download>EPUB</a></p>
<div><h3><a href="../${e.date}/">${esc(e.stories[0]!.headline)}</a></h3><p>${esc(e.summary)}</p></div></article>`).join("\n")}</section>`).join("\n")}</main>
${colophon()}
</body></html>`;
}

export const renderFeed = (editions: Edition[]) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>The News</title><link>${SITE_URL}</link><description>A daily newspaper about building with AI: agents, models, voice, media and security.</description>
${editions.slice(-20).reverse().map((e) => `<item><title>${esc(e.stories[0]!.headline)}</title><link>${SITE_URL}${e.date}/</link><guid>${SITE_URL}${e.date}/</guid><pubDate>${new Date(e.generatedAt).toUTCString()}</pubDate><description>${esc(e.summary)}</description></item>`).join("\n")}
</channel></rss>
`;
