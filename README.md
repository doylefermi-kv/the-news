# The News

A daily newspaper about building with AI: agent engineering, AI SDLC, security, models, voice and generative media, with two pages of general news from Kochi, Kerala, India and the world. Collected, written, printed and published by one GitHub Actions workflow.

**https://doylefermi-kv.github.io/the-news/**

Monday to Friday is a daily edition. Saturday looks back on the week. There is no Sunday paper.

## How an edition is made

1. **Collect** (`src/collect.ts`): RSS feeds, Hacker News, GitHub releases, GitHub advisories, CISA's exploited list, OpenRouter and Hugging Face for new models, and GitHub search, from where the last edition stopped. A source that fails is skipped and named in the footer.
2. **Edit** (`src/edit.ts`): the model plans the paper from headlines, then each desk writes from the full article text. The model only refers to items by id, so it cannot invent a link. Any number that is not in the source goes back for correction, then gets cut.
   General news (`src/places.ts`) is picked and written separately. It is on the site and in the EPUB, but not in the PDF, which goes to Slack. If its sources fail, the paper goes out without it.
3. **Print** (`src/render.ts`, `src/pdf.ts`, `src/epub.ts`): static HTML pages, an A4 PDF and an EPUB for e-readers.
4. **Publish** (`.github/workflows/paper.yml`): commits the edition to `editions/` and deploys to GitHub Pages. If anything fails, yesterday's paper stays up.

To change what the paper covers, edit `src/config.ts`: feeds, tracked projects, sections, places and the reader description.

## Setup

1. Settings > Pages > Source: **GitHub Actions**.
2. Add the repository secrets `LLM_API_BASE` and `LLM_API_KEY` (any Anthropic-compatible endpoint). Optionally set the variable `LLM_MODEL`.
3. Actions > Paper > Run workflow.

### Starting on time

GitHub starts scheduled runs hours late, so a Google Apps Script (`apps-script/`) starts the paper early each morning, Monday to Saturday, and waits for it. If it fails, Google emails you. GitHub's own schedule stays as a late backup.

1. Create a project at [script.google.com](https://script.google.com) with the two files in `apps-script/`.
2. Create a fine-grained GitHub token for this repository only, with **Actions: Read and write**. In the script's Project Settings, add it as the script property `GITHUB_TOKEN`.
3. Run `setup` and allow access. It adds two daily triggers, at about 04:20 and 04:55 IST; the second only does anything if the first failed. It needs permission only to connect to an external service and to manage its own triggers.
4. Under Triggers, edit both and set failure notifications to **immediately**.
5. Run `tryIt` to check that it can start the paper.

Every workflow is safe to run again: a paper that is already out is not rewritten, and `data/slack.txt` stops it being posted twice.

### Slack (optional)

Each new edition's PDF can be posted once to a channel by `.github/workflows/slack.yml`. Create a Slack app with the `files:write` bot scope, install it, invite it to the channel, then add the secret `SLACK_BOT_TOKEN` and the variable `SLACK_CHANNEL_ID`. Run the Slack workflow by hand to post or repost any edition.

### Kindle and other e-readers (optional)

`opds.xml` on the site is an OPDS catalog of the last 14 editions. In [KOReader](https://koreader.rocks): Search > OPDS catalog, then from the top-left menu:

1. **Add catalog**: any name, the URL `https://doylefermi-kv.github.io/the-news/opds.xml`, and tick **Sync catalog**.
2. **Set sync folder**: where the papers go.
3. **Sync all catalogs**: downloads every edition you don't have. This is the only step to repeat.

## Running it locally

Needs Node 24+ and Google Chrome (for the PDF).

```sh
npm install
cp .env.example .env    # then fill it in
npm run all             # edition, site and PDF
npm run serve           # http://localhost:4173
npm test
```

`npm run edition -- --force` redoes today. `--weekend` forces a week-in-review.
