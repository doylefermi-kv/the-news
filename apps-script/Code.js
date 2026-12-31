// Starts the paper on time, because GitHub runs its own schedules hours late.
// Any failure is thrown, so Google emails you about it.
// Needs the script property GITHUB_TOKEN: a fine-grained token for this repo only, with Actions: Read and write.
const WORKFLOW = "https://api.github.com/repos/doylefermi-kv/the-news/actions/workflows/paper.yml";
const RUNS = "https://api.github.com/repos/doylefermi-kv/the-news/actions/runs";
const ZONE = "Asia/Kolkata";

/** Run once by hand, and again after changing the times. Google starts each within 15 minutes either side. */
function setup() {
  github(`${WORKFLOW}/runs?per_page=1`); // stops here if the token is missing or wrong
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  for (const minute of [20, 55]) ScriptApp.newTrigger("deliver").timeBased().everyDays(1).atHour(4).nearMinute(minute).inTimezone(ZONE).create();
}

/** Run by two daily triggers. The second only does anything if the first did not get the paper out. */
function deliver() {
  const now = new Date();
  if (Utilities.formatDate(now, ZONE, "u") === "7") return; // no paper on Sunday
  const today = todaysRuns(now);
  if (today.some((r) => r.conclusion === "success")) return console.log("Today's paper is already out.");
  const running = today.find((r) => r.status !== "completed");
  const run = waitFor(running ? running.id : start());
  if (run.conclusion !== "success") throw new Error(`The paper did not come out: the run ended with "${run.conclusion}". ${run.html_url}`);
  console.log(`Delivered: ${run.html_url}`);
}

/** Run by hand to check the token: starts the workflow even if the paper is out, which changes nothing. */
function tryIt() {
  const run = waitFor(start());
  if (run.conclusion !== "success") throw new Error(`The run ended with "${run.conclusion}". ${run.html_url}`);
  console.log(`${run.conclusion}: ${run.html_url}`);
}

function start() {
  return github(`${WORKFLOW}/dispatches`, { ref: "main" }).workflow_run_id;
}

/** Runs since midnight that could have written the paper; a push only rebuilds the site. */
function todaysRuns(now) {
  const midnight = new Date(Utilities.formatDate(now, ZONE, "yyyy-MM-dd'T'00:00:00XXX"));
  return github(`${WORKFLOW}/runs?per_page=50`).workflow_runs.filter((r) => r.event !== "push" && new Date(r.created_at) >= midnight);
}

/** Google stops a script after 6 minutes, so give up a little before. */
function waitFor(id) {
  const until = Date.now() + 5 * 60 * 1000;
  let last = "no answer yet";
  while (Date.now() < until) {
    Utilities.sleep(15 * 1000);
    try {
      const run = github(`${RUNS}/${id}`);
      if (run.status === "completed") return run;
      last = run.status;
    } catch (error) {
      last = error.message; // one failed check does not mean the paper failed
    }
  }
  throw new Error(`Not finished after 5 minutes (${last}): https://github.com/doylefermi-kv/the-news/actions/runs/${id}`);
}

function github(url, body) {
  const token = PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN");
  if (!token) throw new Error("The script property GITHUB_TOKEN is missing.");
  const response = UrlFetchApp.fetch(url, {
    method: body ? "post" : "get",
    contentType: "application/json",
    // Older API versions, including the default, do not return the id of a run they start.
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2026-03-10" },
    muteHttpExceptions: true,
    ...(body && { payload: JSON.stringify(body) }),
  });
  const status = response.getResponseCode();
  if (status >= 300) throw new Error(`GitHub answered ${status}${status === 401 ? " (has the token expired?)" : ""}: ${response.getContentText().slice(0, 300)}`);
  return JSON.parse(response.getContentText());
}
