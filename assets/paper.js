// Calendar and keyboard. The paper reads fine without either.
const { root, date } = document.body.dataset;
const picker = document.querySelector(".picker");
const box = picker?.querySelector(".calendar");
const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
let dates;

function draw(y, m) {
  const out = new Set(dates);
  const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const cells = [...Array(lead).fill(""), ...Array.from({ length: days }, (_, i) => {
    const d = iso(y, m, i + 1);
    return out.has(d) ? `<a href="${root}${d}/"${d === date ? ' aria-current="date"' : ""}>${i + 1}</a>` : i + 1;
  })];
  while (cells.length % 7) cells.push("");
  const rows = Array.from({ length: cells.length / 7 }, (_, r) => `<tr>${cells.slice(r * 7, r * 7 + 7).map((c) => `<td>${c}</td>`).join("")}</tr>`);
  const month = iso(y, m, 1).slice(0, 7);
  const name = new Date(Date.UTC(y, m, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  box.innerHTML = `<header><button type="button" aria-label="Previous month"${month <= dates[0].slice(0, 7) ? " disabled" : ""}>&#8592;</button><span aria-live="polite">${name}</span><button type="button" aria-label="Next month"${month >= dates.at(-1).slice(0, 7) ? " disabled" : ""}>&#8594;</button></header>
<table><thead><tr>${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => `<th scope="col">${d}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>
<a href="${root}archive/">All editions</a>`;
  const [back, next] = box.querySelectorAll("button");
  const go = (step, i) => () => { const t = new Date(Date.UTC(y, m + step, 1)); draw(t.getUTCFullYear(), t.getUTCMonth()); const b = box.querySelectorAll("button"); (b[i].disabled ? b[1 - i] : b[i]).focus(); };
  back.onclick = go(-1, 0);
  next.onclick = go(1, 1);
}

picker?.addEventListener("toggle", async () => {
  if (!picker.open || dates) return;
  try {
    dates = await (await fetch(`${root}editions.json`)).json();
    draw(+date.slice(0, 4), +date.slice(5, 7) - 1);
  } catch { /* the "All editions" link is still there */ }
});
document.addEventListener("click", (e) => { if (picker?.open && !picker.contains(e.target) && e.target.isConnected) picker.open = false; });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && picker?.open) { picker.open = false; picker.querySelector("summary").focus(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || picker?.open) return;
  const to = { ArrowLeft: "prev", ArrowRight: "next" }[e.key];
  if (to) document.querySelector(`[data-turn=${to}]`)?.click();
});
document.querySelector(".pages [aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
