import { execFileSync } from "node:child_process";
import { XMLParser } from "fast-xml-parser";
import { FEEDS, HF_TASKS, HN_SEARCHES, PROJECTS, SECTIONS, type Feed, type StorySection } from "./config.ts";
import { articleText, canonicalUrl, clip, decodeEntities, htmlToText, publishedOn } from "./text.ts";
import type { Advisory, Item, NewModel, Release, Repo } from "./types.ts";

const UA = "Mozilla/5.0 (compatible; the-news-reader/1.0)";

export async function get(url: string, init: RequestInit = {}): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000), headers: { "user-agent": UA, ...init.headers } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r;
    } catch (e) {
      if (attempt >= 1) throw e;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
}

export async function pool<T, R>(xs: T[], size: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(xs.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, xs.length) }, async () => {
    while (next < xs.length) { const i = next++; out[i] = await fn(xs[i]!); }
  }));
  return out;
}

// ---------- feeds ----------
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", processEntities: false, cdataPropName: "#cdata" });
const arr = <T>(x: T | T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
function str(x: unknown): string {
  if (x == null) return "";
  if (Array.isArray(x)) return str(x[0]);
  if (typeof x === "object") {
    const o = x as Record<string, unknown>;
    if (o["#cdata"] !== undefined) return arr(o["#cdata"] as string).join("");
    return decodeEntities(String(o["#text"] ?? ""));
  }
  return decodeEntities(String(x));
}

export function parseFeed(xml: string, feed: Feed): Item[] {
  const doc = parser.parse(xml);
  const entries = arr<any>(doc.rss?.channel?.item ?? doc.feed?.entry ?? doc["rdf:RDF"]?.item);
  return entries.flatMap((e) => {
    const link = arr<any>(e.link).find((l) => typeof l !== "object" || !l["@rel"] || l["@rel"] === "alternate");
    const url = canonicalUrl((typeof link === "object" ? link["@href"] ?? str(link) : str(link)).trim());
    const date = new Date(str(e.pubDate ?? e.published ?? e["dc:date"] ?? e.updated));
    const title = htmlToText(str(e.title));
    if (!url || !title || Number.isNaN(+date)) return [];
    const body = htmlToText(str(e["content:encoded"] ?? e.content ?? e.description ?? e.summary));
    const snippet = htmlToText(str(e.description ?? e.summary)) || body;
    return [{ id: "", title, url, source: feed.name, hint: feed.hint, publishedAt: date.toISOString(), snippet: clip(snippet, 280), body }];
  });
}

async function hackerNews(from: Date, points: number, hint: StorySection, query = ""): Promise<Item[]> {
  const q = new URLSearchParams({
    tags: "story", hitsPerPage: query ? "10" : "100", query, typoTolerance: "false",
    numericFilters: `created_at_i>${Math.floor(+from / 1000)},points>${points}`,
  });
  if (query) q.set("restrictSearchableAttributes", "title");
  const j = (await (await get(`https://hn.algolia.com/api/v1/search_by_date?${q}`)).json()) as { hits: any[] };
  return j.hits.map((h) => {
    const discussion = `https://news.ycombinator.com/item?id=${h.objectID}`;
    const body = h.story_text ? htmlToText(h.story_text) : "";
    return {
      id: "", title: h.title, url: (h.url && canonicalUrl(h.url)) || discussion, source: "Hacker News", hint,
      publishedAt: h.created_at, snippet: clip(body, 280), body, points: h.points, discussion,
    };
  });
}

/** New open models people are actually picking up, straight from their model cards. */
async function huggingFace(): Promise<{ items: Item[]; models: NewModel[] }> {
  const since = Date.now() - 7 * 86_400_000;
  const found = await pool(HF_TASKS, 4, async (t) => {
    const rows = (await (await get(`https://huggingface.co/api/models?pipeline_tag=${t.task}&sort=trendingScore&direction=-1&limit=40`)).json()) as any[];
    return rows
      .filter((m) => +new Date(m.createdAt) >= since && m.likes >= 15)
      // Quantised copies, fine-tunes and adapters are not new models.
      .filter((m) => !(m.tags ?? []).some((x: string) => /^base_model:(quantized|adapter|finetune|merge):/.test(x)))
      .slice(0, 4).map((m) => ({ ...m, t }));
  });
  const rows = [...new Map(found.flat().map((m) => [m.id as string, m])).values()];
  const cards = await pool(rows, 6, async (m) => {
    const md = await get(`https://huggingface.co/${m.id}/raw/main/README.md`).then((r) => r.text(), () => "");
    return htmlToText(md.replace(/^---[\s\S]*?\n---/, "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1"));
  });
  const usable = rows.map((m, i) => ({ m, card: cards[i]! })).filter((x) => x.card.length > 400);
  return {
    items: usable.map(({ m, card }) => ({
      id: "", title: `New open model: ${m.id} (${m.t.task}, ${m.likes} likes)`, url: `https://huggingface.co/${m.id}`, source: m.id.split("/")[0],
      hint: m.t.hint, publishedAt: m.createdAt, snippet: clip(card, 280), body: card,
    })),
    models: usable.map(({ m, card }) => ({
      id: m.id, name: m.id.split("/")[1], maker: m.id.split("/")[0], kind: m.t.kind, open: true, context: null, priceIn: null, priceOut: null,
      addedAt: m.createdAt, url: `https://huggingface.co/${m.id}`, detail: clip(card, 1500),
    })),
  };
}

export function parseOpenRouter(rows: any[], from: Date): NewModel[] {
  return rows
    // ":free", ":batch" and friends are the same model on other terms.
    .filter((m) => !m.id.includes(":") && !m.id.startsWith("openrouter/") && m.created * 1000 >= +from)
    .sort((a, b) => b.created - a.created)
    .map((m) => {
      const out: string[] = m.architecture?.output_modalities ?? ["text"];
      const [maker, name] = m.name.includes(": ") ? m.name.split(/: (.*)/s) : [m.id.split("/")[0], m.name];
      const price = (x: unknown) => (Number(x) > 0 ? Math.round(Number(x) * 1e10) / 1e4 : null);
      return {
        id: m.id, name, maker, kind: out.includes("image") ? "Image" : out.includes("audio") ? "Speech" : "Language", open: Boolean(m.hugging_face_id),
        context: m.context_length ?? null, priceIn: price(m.pricing?.prompt), priceOut: price(m.pricing?.completion),
        addedAt: new Date(m.created * 1000).toISOString(), url: `https://openrouter.ai/${m.id}`, detail: clip(m.description ?? "", 900),
      };
    });
}

async function openRouter(failed: string[]): Promise<NewModel[]> {
  try {
    const j = (await (await get("https://openrouter.ai/api/v1/models")).json()) as { data: any[] };
    return parseOpenRouter(j.data, new Date(Date.now() - 7 * 86_400_000));
  } catch (e) {
    failed.push("OpenRouter");
    console.warn(`  ! OpenRouter: ${(e as Error).message}`);
    return [];
  }
}

export async function collectItems(from: Date, weekend: boolean, seen: Set<string>) {
  const failed: string[] = [];
  const now = Date.now() + 3_600_000;
  const since = (hint: StorySection) => new Date(Math.min(+from, Date.now() - SECTIONS[hint].days * 86_400_000));
  const attempt = async <T>(name: string, empty: T, fn: () => Promise<T>): Promise<T> => {
    try { return await fn(); } catch (e) {
      if (!failed.includes(name)) failed.push(name);
      console.warn(`  ! ${name}: ${(e as Error).message}`);
      return empty;
    }
  };
  const [feeds, hn, searches, hf, llms] = await Promise.all([
    pool(FEEDS, 12, (feed) => attempt(feed.name, [], async () => {
      const all = parseFeed(await (await get(feed.url)).text(), feed);
      if (!all.length) throw new Error("no entries");
      return all
        .filter((i) => +new Date(i.publishedAt) >= +since(feed.hint) && +new Date(i.publishedAt) <= now)
        .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
        .slice(0, (feed.cap ?? 12) * (weekend ? 2 : 1));
    })),
    attempt("Hacker News", [], () => hackerNews(from, weekend ? 250 : 80, "agents")),
    pool(HN_SEARCHES, 3, (s) => attempt("Hacker News", [], () => hackerNews(since(s.hint), 15, s.hint, s.query))),
    attempt("Hugging Face models", { items: [], models: [] }, huggingFace),
    openRouter(failed),
  ]);
  // Same link from two places: keep the first (a feed), but carry over the HN points and thread.
  const byUrl = new Map<string, Item>();
  const posts = await dropOldPosts(feeds.flat().filter((i) => !seen.has(i.url)), since);
  for (const item of [...posts, ...searches.flat(), ...hn, ...hf.items]) {
    if (seen.has(item.url)) continue;
    const prior = byUrl.get(item.url);
    if (prior) { prior.points ??= item.points; prior.discussion ??= item.discussion; }
    else byUrl.set(item.url, item);
  }
  const items = [...byUrl.values()].map((i, n) => ({ ...i, id: `n${n + 1}` }));
  return { items, failed, sources: FEEDS.length + 3, models: [...llms, ...hf.models] };
}

/** Some blogs put the date of the last edit in their feed, so an old post looks new. Believe the page instead. */
async function dropOldPosts(items: Item[], since: (hint: StorySection) => Date): Promise<Item[]> {
  const fresh = await pool(items, 16, async (i) => {
    try {
      const r = await fetch(i.url, { signal: AbortSignal.timeout(10_000), headers: { "user-agent": UA } });
      const published = r.ok ? publishedOn(await r.text()) : undefined;
      if (!published || +published >= +since(i.hint) - 2 * 86_400_000) return true;
      console.log(`  - old post, skipped: ${i.source}, ${published.toISOString().slice(0, 10)}: ${i.title}`);
      return false;
    } catch { return true; } // no answer: the feed's date stands
  });
  return items.filter((_, n) => fresh[n]);
}

/** Full article text, falling back to whatever the feed carried. */
export async function readArticle(item: Item, max: number): Promise<string> {
  if (item.body.length > 2500) return clip(item.body, max);
  try {
    const r = await get(item.url);
    if (!/html|text\/plain/.test(r.headers.get("content-type") ?? "")) return clip(item.body, max);
    const text = articleText((await r.text()).slice(0, 2_000_000));
    return clip(text.length > item.body.length ? text : item.body, max);
  } catch {
    return clip(item.body, max);
  }
}

// ---------- GitHub ----------
let token: string | undefined;
function githubToken(): string {
  if (token !== undefined) return token;
  token = process.env.GITHUB_TOKEN ?? "";
  if (!token) try { token = execFileSync("gh", ["auth", "token"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { /* unauthenticated */ }
  return token;
}
async function gh<T>(path: string): Promise<T> {
  const t = githubToken();
  const r = await get(`https://api.github.com/${path}`, { headers: { accept: "application/vnd.github+json", ...(t && { authorization: `Bearer ${t}` }) } });
  return (await r.json()) as T;
}

export function compareVersions(a: string, b: string): number {
  const parts = (s: string) => (s.match(/(\d+(?:\.\d+)+)/)?.[1] ?? "0").split(".").map(Number);
  const x = parts(a), y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}

export async function collectReleases(from: Date, failed: string[]): Promise<Release[]> {
  const rows = await pool(PROJECTS, 6, async (p): Promise<Release | null> => {
    try {
      const all = await gh<any[]>(`repos/${p.repo}/releases?per_page=60`);
      const mine = all.filter((r) => !r.draft && !r.prerelease && p.tag.test(r.tag_name) && +new Date(r.published_at) >= +from);
      if (!mine.length) return null;
      mine.sort((a, b) => compareVersions(b.tag_name, a.tag_name));
      const top = mine[0]!;
      const share = Math.floor(6000 / mine.length);
      return {
        project: p.name, group: p.group, repo: p.repo, count: mine.length,
        version: top.tag_name.match(/\d+\.\d+[\w.-]*$/)?.[0] ?? top.tag_name,
        publishedAt: top.published_at, url: top.html_url,
        notes: mine.map((r) => `## ${r.tag_name}\n${clip(htmlToText(r.body ?? ""), share)}`).join("\n"),
      };
    } catch (e) {
      failed.push(`${p.name} releases`);
      console.warn(`  ! ${p.name}: ${(e as Error).message}`);
      return null;
    }
  });
  return rows.filter((r) => r !== null);
}

export async function collectAdvisories(from: Date, failed: string[]): Promise<Advisory[]> {
  const out: Advisory[] = [];
  const since = from.toISOString().slice(0, 10);
  await Promise.all([
    ...["critical", "high"].map(async (severity) => {
      try {
        const rows = await gh<any[]>(`advisories?type=reviewed&severity=${severity}&sort=published&per_page=60&published=%3E%3D${since}`);
        for (const a of rows) {
          const v = a.vulnerabilities?.[0];
          if (!v || !["npm", "pip", "actions", "go", "rust"].includes(v.package?.ecosystem)) continue;
          if (+new Date(a.published_at) < +from) continue;
          out.push({
            id: a.cve_id ?? a.ghsa_id, severity, subject: v.package.name, ecosystem: v.package.ecosystem, title: a.summary,
            fixedIn: v.first_patched_version ?? null, publishedAt: a.published_at, url: a.html_url, detail: clip(a.description ?? "", 500),
          });
        }
      } catch (e) { failed.push(`GitHub advisories (${severity})`); console.warn(`  ! advisories: ${(e as Error).message}`); }
    }),
    (async () => {
      try {
        const j = (await (await get("https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json")).json()) as { vulnerabilities: any[] };
        for (const v of j.vulnerabilities.filter((v) => v.dateAdded >= since)) out.push({
          id: v.cveID, severity: "exploited", subject: `${v.vendorProject} ${v.product}`, ecosystem: "CISA KEV", title: v.vulnerabilityName,
          fixedIn: null, publishedAt: v.dateAdded, url: `https://nvd.nist.gov/vuln/detail/${v.cveID}`, detail: clip(v.shortDescription, 500),
        });
      } catch (e) { failed.push("CISA KEV"); console.warn(`  ! CISA KEV: ${(e as Error).message}`); }
    })(),
  ]);
  // One row per package (or npm scope): the worst, then newest, advisory speaks for the rest.
  const order = ["exploited", "critical", "high"];
  out.sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity) || b.publishedAt.localeCompare(a.publishedAt));
  return [...new Map(out.toReversed().map((a) => [a.subject.match(/^@[^/]+/)?.[0] ?? a.subject, a])).values()].reverse();
}

export type StarBook = Record<string, { at: string; stars: number }>;

export async function collectRepos(book: StarBook, failed: string[]): Promise<Repo[]> {
  const ago = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString().slice(0, 10);
  const queries = [
    ...["ai-agents", "agents", "mcp", "llm", "claude-code", "coding-agent"].map((t) => `topic:${t} created:>${ago(60)} stars:>150`),
    `agent in:name,description created:>${ago(30)} stars:>300`,
    `topic:ai-agents stars:>3000 pushed:>${ago(3)}`,
  ];
  const found = new Map<string, any>();
  for (const q of queries) {
    try {
      const r = await gh<{ items: any[] }>(`search/repositories?q=${encodeURIComponent(q)}&sort=stars&per_page=30`);
      for (const i of r.items) found.set(i.full_name, i);
    } catch (e) { failed.push("GitHub search"); console.warn(`  ! GitHub search: ${(e as Error).message}`); }
  }
  const repos = [...found.values()].map((r): Repo => {
    const prior = book[r.full_name];
    const days = prior ? (Date.now() - +new Date(prior.at)) / 86_400_000 : 0;
    const known = prior !== undefined && days >= 0.5;
    return {
      fullName: r.full_name, url: r.html_url, description: clip(r.description ?? "", 240), language: r.language, stars: r.stargazers_count,
      gained: known ? r.stargazers_count - prior.stars : Math.round(r.stargazers_count / Math.max(1, (Date.now() - +new Date(r.created_at)) / 86_400_000)),
      gainedBasis: known ? "since-last-edition" : "daily-average", createdAt: r.created_at,
    };
  });
  const at = new Date().toISOString();
  for (const r of repos) book[r.fullName] = { at, stars: r.stars };
  return repos.sort((a, b) => b.gained - a.gained);
}
