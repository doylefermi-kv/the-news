import { XMLValidator } from "fast-xml-parser";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { compareVersions, parseFeed, parseOpenRouter } from "../src/collect.ts";
import { epubFiles, renderOpds } from "../src/epub.ts";
import { pagesOf, renderPage, renderPrint, rows } from "../src/render.ts";
import { DIST, loadEditions } from "../src/store.ts";
import { publishedOn, articleText, canonicalUrl, dayIn, dropSentencesWith, htmlToText, unsupportedNumbers } from "../src/text.ts";
import type { Edition } from "../src/types.ts";

test("numbers missing from the source are caught, formatting differences are not", () => {
  assert.deepEqual(unsupportedNumbers("It hit 11,481 downloads in v1.2.4", "11481 downloads of 1.2.4"), []);
  assert.deepEqual(unsupportedNumbers("Up 40 percent to 9.6", "rose to 9.6"), ["40"]);
  assert.equal(dropSentencesWith("Good one. It grew 40 percent. Version 1.2 is out.", ["40"]), "Good one. Version 1.2 is out.");
});

test("urls are normalised for de-duplication and unsafe schemes are refused", () => {
  assert.equal(canonicalUrl("http://www.a.com/x/?utm_source=rss&id=3#top"), "https://a.com/x/?id=3");
  assert.equal(canonicalUrl("javascript:alert(1)"), "");
});

test("html becomes readable text", () => {
  assert.equal(htmlToText("<p>A &amp; B</p><script>x()</script><p>it&#8217;s</p>"), "A & B\nit’s");
  assert.ok(!articleText(`<nav>Menu</nav><article><p>${"word ".repeat(200)}</p></article>`).includes("Menu"));
});

test("rss and atom both parse", () => {
  const feed = { name: "X", url: "", hint: "agents" as const };
  const [r] = parseFeed(`<rss><channel><item><title><![CDATA[A & B]]></title><link>https://a.com/1</link><pubDate>Tue, 29 Dec 2026 10:00:00 GMT</pubDate><description>&lt;p&gt;Hi&lt;/p&gt;</description></item></channel></rss>`, feed);
  assert.deepEqual([r!.title, r!.url, r!.body], ["A & B", "https://a.com/1", "Hi"]);
  const [a] = parseFeed(`<feed><entry><title type="html">T</title><link rel="self" href="https://a.com/self"/><link rel="alternate" href="https://a.com/2"/><updated>2026-12-29T10:00:00Z</updated></entry></feed>`, feed);
  assert.equal(a!.url, "https://a.com/2");
});

test("an edited old post is dated by when it was first published", () => {
  const day = (html: string) => publishedOn(html)?.toISOString().slice(0, 10);
  assert.equal(day('{"dateModified": "2026-12-29T03:12:48.965Z", "datePublished": "2026-07-22T16:55:00.000Z"}'), "2026-07-22");
  assert.equal(day('<meta content="2026-12-29T10:00:00Z" property="article:published_time"> "datePublished":"2025-01-01"'), "2026-12-29");
  assert.equal(day('"datePublished":"2026-12-29" "datePublished":"2024-02-02"'), "2026-12-29");
  assert.equal(day("<p>No date here</p>"), undefined);
});

test("versions compare numerically and the paper's day is local", () => {
  assert.ok(compareVersions("ai@7.1.23", "ai@6.0.356") > 0);
  assert.ok(compareVersions("v1.10.0", "v1.9.9") > 0);
  assert.equal(dayIn("Asia/Kolkata", new Date("2026-12-29T20:00:00Z")), "2026-12-30");
});

test("new models skip variants and convert prices to dollars per million tokens", () => {
  const m = (id: string, created: number) => ({ id, name: "Acme: One", created, context_length: 1000, pricing: { prompt: "0.0000003", completion: "0.0000012" } });
  const out = parseOpenRouter([m("acme/one", 2000), m("acme/one:free", 2000), m("acme/old", 10)], new Date(1_000_000));
  assert.deepEqual(out.map((x) => [x.id, x.maker, x.name, x.priceIn, x.priceOut]), [["acme/one", "Acme", "One", 0.3, 1.2]]);
});

test("sentences about the source text itself are cut", () => {
  assert.equal(dropSentencesWith("It shipped. The excerpt does not list versions. Leaked excerpts drew criticism.", []), "It shipped. Leaked excerpts drew criticism.");
});

test("no story is left alone beside a gap", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((n) => rows(Array(n).fill(0)).map((r) => r.length)), [[1], [2], [3], [2, 2], [3, 2], [3, 3], [3, 2, 2]]);
});

test("scraped markup cannot reach the page", () => {
  const x = `<img src=x onerror=alert(1)>`;
  const story = (id: string) => ({ id, section: "agents" as const, headline: x, deck: x, paragraphs: [x], why: x, sources: [{ name: x, title: `"${x}`, url: "javascript:alert(1)" }] });
  const e: Edition = {
    schema: 1, date: "2026-01-01", kind: "daily", generatedAt: "2026-01-01T00:00:00Z", summary: x, stories: [story("s1"), story("s2")],
    briefs: [{ text: x, source: x, url: "https://a.com" }], releases: [], advisories: [], models: [{ id: x, name: x, maker: x, kind: x, open: true, context: 1, priceIn: 1, priceOut: 1, addedAt: "2026-01-01", url: "javascript:alert(1)", summary: x }], repos: [],
    talk: [{ title: x, text: x, url: "https://a.com", discussion: "https://b.com", points: 1 }],
    places: [{ name: "Kochi", items: [{ headline: x, text: x, source: x, url: "javascript:alert(1)" }] }],
    stats: { itemsRead: 1, sourcesRead: 1, sourcesFailed: [x], from: "" },
  };
  const html = [...pagesOf(e).map((p) => renderPage(e, p, { root: "../", number: 1, hasPdf: false })), renderPrint(e, 1), ...epubFiles(e).map((f) => f[1]), renderOpds([e])].join("");
  assert.ok(!html.includes("<img"));
  assert.ok(!html.includes("javascript:"));
});

test("every story in every edition has a source, and the lead is not repeated", () => {
  for (const e of loadEditions()) {
    assert.ok(e.stories.length >= 4);
    for (const s of e.stories) assert.ok(s.sources.length && s.sources.every((x) => /^https?:/.test(x.url)), `${e.date} ${s.id}`);
    for (const p of pagesOf(e).slice(1)) assert.ok(!renderPage(e, p, { root: "", number: 1, hasPdf: false }).includes(`id="${e.stories[0]!.id}"`));
  }
});

test("every internal link in the built site resolves", { skip: !existsSync(DIST) && "not built" }, () => {
  const files = readdirSync(DIST, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".html"));
  for (const f of files) {
    const html = readFileSync(DIST + f, "utf8");
    for (const [, raw] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|#)/.test(raw!)) continue;
      const u = new URL(raw!, `file://${DIST}${f}`);
      const path = u.pathname.endsWith("/") ? `${u.pathname}index.html` : u.pathname;
      assert.ok(existsSync(path), `${f} -> ${raw}`);
      if (u.hash) assert.ok(readFileSync(path, "utf8").includes(`id="${u.hash.slice(1)}"`), `${f} -> ${raw}`);
    }
  }
});

test("every EPUB is well formed and its contents links resolve", () => {
  for (const e of loadEditions()) {
    const files = new Map(epubFiles(e));
    assert.equal([...files.keys()][0], "mimetype");
    for (const [name, body] of files) if (/\.(xhtml|xml|opf)$/.test(name)) assert.equal(XMLValidator.validate(body), true, `${e.date} ${name}`);
    for (const [, path, id] of files.get("OEBPS/nav.xhtml")!.matchAll(/<a href="([^"#]+)#?([^"]*)"/g)) {
      const target = files.get(`OEBPS/${path}`);
      assert.ok(target && (!id || target.includes(`id="${id}"`)), `${path}#${id}`);
    }
    for (const s of e.stories) assert.equal([...files.values()].filter((f) => f.includes(`<div class="story`) && f.includes(`id="${s.id}"`)).length, 1);
  }
});

test("the e-reader catalog is newest first, with one EPUB per edition", () => {
  const [e] = loadEditions();
  const days = Array.from({ length: 20 }, (_, i) => ({ ...e!, date: `2026-01-${String(i + 1).padStart(2, "0")}` }));
  const xml = renderOpds(days);
  assert.equal(XMLValidator.validate(xml), true);
  const links = [...xml.matchAll(/the-news-(\S+?)\.epub/g)].map((m) => m[1]);
  assert.deepEqual(links, days.slice(-14).reverse().map((d) => d.date));
});

test("general news is on the site and in the EPUB, but never in the PDF", () => {
  const item = { headline: "Metro runs late", text: "Trains ran late.", source: "The Hindu", url: "https://a.com" };
  const e: Edition = { ...loadEditions()[0]!, places: ["Kochi", "Kerala", "India", "World"].map((name) => ({ name, items: [item] })) };
  const pages = pagesOf(e);
  for (const slug of ["kerala", "world"]) {
    assert.ok(renderPage(e, pages.find((p) => p.slug === slug)!, { root: "../", number: 1, hasPdf: false }).includes(item.headline));
    const chapter = new Map(epubFiles(e)).get(`OEBPS/${slug}.xhtml`)!;
    assert.ok(chapter.includes(item.headline));
    assert.equal(XMLValidator.validate(chapter), true);
  }
  assert.ok(!renderPrint(e, 1).includes(item.headline));
});
