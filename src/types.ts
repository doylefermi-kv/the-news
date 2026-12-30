import type { StorySection } from "./config.ts";

export interface Item {
  id: string; title: string; url: string; source: string; hint: StorySection;
  publishedAt: string; snippet: string; body: string;
  points?: number; discussion?: string;
}
export interface Release {
  project: string; group: string; repo: string; version: string; count: number;
  publishedAt: string; url: string; notes: string;
}
export interface Advisory {
  id: string; severity: string; subject: string; ecosystem: string; title: string;
  fixedIn: string | null; publishedAt: string; url: string; detail: string;
}
export interface NewModel {
  id: string; name: string; maker: string; kind: string; open: boolean;
  context: number | null; priceIn: number | null; priceOut: number | null; // USD per million tokens
  addedAt: string; url: string; detail: string;
}
export interface Repo {
  fullName: string; url: string; description: string; language: string | null;
  stars: number; gained: number; gainedBasis: "since-last-edition" | "daily-average"; createdAt: string;
}

export interface Source { name: string; title: string; url: string }
export interface Story {
  id: string; section: StorySection; headline: string; deck: string; paragraphs: string[];
  why: string; sources: Source[];
}
export interface Place { name: string; items: { headline: string; text: string; source: string; url: string }[] }
export interface Edition {
  schema: 1; date: string; kind: "daily" | "weekend"; generatedAt: string;
  summary: string;
  stories: Story[]; // stories[0] is the lead
  briefs: { text: string; source: string; url: string }[];
  releases: (Omit<Release, "notes"> & { summary: string; breaking: boolean })[];
  advisories: (Omit<Advisory, "detail"> & { action: string })[];
  models: (Omit<NewModel, "detail"> & { summary: string })[];
  repos: (Repo & { why: string })[];
  talk: { title: string; text: string; url: string; discussion: string; points: number }[];
  places?: Place[]; // general news; editions before 31 December 2026 have none
  stats: { itemsRead: number; sourcesRead: number; sourcesFailed: string[]; from: string };
}
