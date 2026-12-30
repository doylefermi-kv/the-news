import { copyFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { DIST, EDITIONS, loadEditions } from "./store.ts";

// A PDF is printed once, on the day, and kept as published. --force reprints them all.
const force = process.argv.includes("--force");
const todo = loadEditions().filter((e) => force || !existsSync(`${EDITIONS}${e.date}.pdf`));
if (todo.length) {
  const browser = await chromium.launch({ channel: "chrome" }); // preinstalled on GitHub's Ubuntu runners
  try {
    const page = await browser.newPage();
    for (const e of todo) {
      await page.goto(pathToFileURL(`${DIST}${e.date}/print.html`).href);
      await page.evaluate("document.fonts.ready");
      const path = `${EDITIONS}${e.date}.pdf`;
      await page.pdf({ path, preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
      copyFileSync(path, `${DIST}${e.date}/the-news-${e.date}.pdf`);
      console.log(`Printed ${e.date}`);
    }
  } finally {
    await browser.close();
  }
}
