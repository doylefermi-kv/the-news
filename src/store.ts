import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import type { Edition } from "./types.ts";

export const ROOT = new URL("../", import.meta.url).pathname;
export const EDITIONS = `${ROOT}editions/`;
export const DIST = `${ROOT}dist/`;
const STARS = `${ROOT}data/stars.json`;

export const readJson = <T>(path: string, fallback: T): T => (existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : fallback);
export const write = (path: string, body: string) => { mkdirSync(path.slice(0, path.lastIndexOf("/")), { recursive: true }); writeFileSync(path, body); };

/** Oldest first. */
export const loadEditions = (): Edition[] =>
  existsSync(EDITIONS) ? readdirSync(EDITIONS).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort().map((f) => readJson<Edition>(EDITIONS + f, null as never)) : [];
export const saveEdition = (e: Edition) => write(`${EDITIONS}${e.date}.json`, JSON.stringify(e, null, 1) + "\n");
export const loadStars = <T>() => readJson<T>(STARS, {} as T);
export const saveStars = (b: Record<string, unknown>) => write(STARS, JSON.stringify(b, Object.keys(b).sort().concat("at", "stars"), 0).replaceAll("},", "},\n") + "\n");
