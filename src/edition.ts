import { rmSync } from "node:fs";
import { collectAdvisories, collectItems, collectReleases, collectRepos, type StarBook } from "./collect.ts";
import { PLACES, TIMEZONE } from "./config.ts";
import { edit } from "./edit.ts";
import { collectPlaces } from "./places.ts";
import { usage } from "./llm.ts";
import { EDITIONS, loadEditions, loadStars, saveEdition, saveStars } from "./store.ts";
import { dayIn } from "./text.ts";

const HOUR = 3_600_000;
const force = process.argv.includes("--force");
const date = dayIn(TIMEZONE);
const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
const weekend = weekday === 6 || weekday === 0 || process.argv.includes("--weekend");

const earlier = loadEditions().filter((e) => e.date < date);
if (!force && loadEditions().some((e) => e.date === date)) {
  console.log(`${date} is already out. Use --force to redo it.`);
  process.exit(0);
}

// Pick up exactly where the last edition stopped, so late runs and long weekends lose nothing.
const last = earlier.at(-1);
const sinceLast = Math.min(96, Math.max(24, last ? (Date.now() - +new Date(last.generatedAt)) / HOUR : 24));
const hours = weekend ? 7 * 24 : sinceLast;
const from = new Date(Date.now() - hours * HOUR);
const recent = weekend ? [] : earlier.slice(-6);
const seen = new Set(recent.flatMap((e) => [...e.stories.flatMap((s) => s.sources.map((x) => x.url)), ...e.briefs.map((b) => b.url), ...e.talk.map((t) => t.url)]));

console.log(`${date} (${weekend ? "weekend" : "daily"}): collecting the last ${Math.round(hours)}h`);
const stars = loadStars<StarBook>();
const { items, failed, sources, models } = await collectItems(from, weekend, seen);
const [releases, advisories, repos] = await Promise.all([collectReleases(from, failed), collectAdvisories(from, failed), collectRepos(stars, failed)]);
console.log(`${items.length} items from ${sources - failed.length}/${sources} sources, ${models.length} new models, ${releases.length} projects released, ${advisories.length} advisories, ${repos.length} repos`);

console.log("Editing");
// General news is daily even on Saturday, when the rest looks back on the week.
const since = new Date(Date.now() - sinceLast * HOUR);
const [content, general] = await Promise.all([
  edit({ items, releases, advisories, models, repos, weekend, recent: recent.flatMap((e) => e.stories.map((s) => s.headline)) }),
  collectPlaces(since, earlier.slice(-4).flatMap((e) => (e.places ?? []).flatMap((p) => p.items)), failed),
]);
saveEdition({
  schema: 1, date, kind: weekend ? "weekend" : "daily", generatedAt: new Date().toISOString(), ...content, places: general.places,
  stats: { itemsRead: items.length + general.read, sourcesRead: sources + PLACES.flatMap((p) => p.feeds).length, sourcesFailed: failed, from: from.toISOString() },
});
rmSync(`${EDITIONS}${date}.pdf`, { force: true }); // reprinted by the pdf step
saveStars(stars);
console.log(`Saved ${date}: ${content.stories.length} stories. ${usage.calls} calls, ${usage.input} tokens in, ${usage.output} out.`);
