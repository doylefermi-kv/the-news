const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘",
  rdquo: "”", ldquo: "“", mdash: "—", ndash: "–", hellip: "…",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1]?.toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
}

export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|svg|nav|header|footer|aside|form)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<\/?(p|div|br|li|h\d|tr|section|blockquote|pre)\b[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[^\S\n]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

/** The densest <article> or <main> on a page, as text. */
export function articleText(html: string): string {
  const blocks = [...html.matchAll(/<(article|main)\b[\s\S]*?<\/\1>/gi)].map((m) => htmlToText(m[0]));
  const best = blocks.sort((a, b) => b.length - a.length)[0] ?? "";
  return best.length > 600 ? best : htmlToText(html);
}

/** When a page says it was first published. With several dates on it, the newest, so a sidebar link can't age it. */
export function publishedOn(html: string): Date | undefined {
  const day = /\d{4}-\d{2}-\d{2}/;
  const meta = html.match(/<meta\b[^>]*\barticle:published_time\b[^>]*>/i)?.[0].match(day)?.[0];
  const found = meta ?? [...html.matchAll(/"datePublished"\s*:\s*"(\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]!).sort().at(-1);
  const date = new Date(`${found}T23:59:59Z`);
  return Number.isNaN(+date) ? undefined : date;
}

export function canonicalUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return "";
    u.hash = "";
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|ref$|source$|fbclid|gclid)/i.test(k)) u.searchParams.delete(k);
    u.protocol = "https:";
    u.hostname = u.hostname.replace(/^www\./, "");
    return u.toString().replace(/\/$/, "");
  } catch {
    return "";
  }
}

const numbers = (s: string) => new Set((s.replace(/(\d),(?=\d{3})/g, "$1").match(/\d+(?:\.\d+)*/g) ?? []));

/** Numbers in `text` that never appear in `evidence`: the cheapest way to catch an invented fact. */
export function unsupportedNumbers(text: string, evidence: string): string[] {
  const known = numbers(evidence);
  return [...numbers(text)].filter((n) => !known.has(n));
}

// The desk talking about its own paperwork instead of the news.
const SHOPTALK = /\b(supplied|provided|source) (material|text|excerpt)s?\b|\bthe excerpt\b/i;

/** Cuts sentences that contain unsupported numbers or talk about the source text itself. */
export function dropSentencesWith(text: string, bad: string[]): string {
  if (!bad.length && !SHOPTALK.test(text)) return text;
  return text
    .split(/(?<=[.!?]["”’)]?)\s+(?=[A-Z“"‘0-9])/)
    .filter((s) => !SHOPTALK.test(s) && !bad.some((n) => numbers(s).has(n)))
    .join(" ");
}

export const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "") + " …" : s);

/** YYYY-MM-DD in the paper's own timezone. */
export const dayIn = (tz: string, d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);
