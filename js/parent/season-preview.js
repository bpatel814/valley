// Grown-ups > Seasons: open any season on any day, on this browser, until midnight.
// Balk asked how to see the January kite roof before January and could not.
// The pretend day is not part of her saves; js/data/season.js owns it.

import { christmasActive, dayKey, halloweenActive, seasonPreview, setSeasonPreview, snowySeason, uttarayanActive } from "../data/season.js";

const QUICK = [
  { label: "Halloween", month: 10, day: 31 },
  { label: "Christmas", month: 12, day: 20 },
  { label: "Christmas morning", month: 12, day: 25 },
  { label: "Kite month", month: 1, day: 5 },
  { label: "Uttarayan day", month: 1, day: 14 },
  { label: "Snowy February", month: 2, day: 10 },
  { label: "Summer garden", month: 7, day: 15 },
];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The next time this month and day comes round, today included, as YYYY-MM-DD. */
export function nextOccurrence(month, day, real = new Date()) {
  const today = [real.getMonth() + 1, real.getDate()];
  const year = month > today[0] || (month === today[0] && day >= today[1]) ? real.getFullYear() : real.getFullYear() + 1;
  return year + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
}

/** What the game shows on that day, in words for a grown-up. */
export function seasonName(date) {
  if (halloweenActive({}, date)) return "Halloween";
  if (christmasActive({}, date)) return date.getMonth() === 11 && date.getDate() === 25 ? "Christmas morning" : "Christmas";
  if (uttarayanActive({}, date)) return date.getDate() === 14 ? "Uttarayan, the kite festival day" : "kite month (Uttarayan)";
  if (snowySeason(date)) return "snowy winter";
  return "the everyday garden";
}

function spoken(date) {
  return WEEKDAYS[date.getDay()] + ", " + MONTHS[date.getMonth()] + " " + date.getDate() + ", " + date.getFullYear();
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

/** flush: resolves when every pending save is written (corner.js passes flushSavedPlayWrites). */
export function seasonSection({ flush = async () => {}, reload = () => location.reload() } = {}) {
  const real = new Date();
  const active = seasonPreview(real);
  const card = el("section", "rv-card rv-season-preview");
  card.append(el("h2", "rv-h2", "Seasons"));
  const status = el("p", "rv-note");
  status.setAttribute("role", "status");
  status.textContent = active
    ? "Pretending it is " + spoken(active.when) + ": " + seasonName(active.when) + ". Until midnight tonight; then the real date comes back by itself."
    : "Real date: " + spoken(real) + ": " + seasonName(real) + ".";
  card.append(status);

  let busy = false;
  const buttons = [];
  async function open(date) {
    if (busy) return;
    busy = true;
    buttons.forEach(b => { b.disabled = true; });
    status.textContent = "Saving her play, then opening " + (date ? "that day" : "the real date") + "…";
    try {
      await flush();
      if (!setSeasonPreview(date, new Date())) throw new Error("This browser would not keep the pretend day.");
      reload();
    } catch (error) {
      status.textContent = (error?.message || "That did not open.") + " Nothing changed.";
      busy = false;
      buttons.forEach(b => { b.disabled = false; });
    }
  }

  const row = el("div", "rv-seg");
  const choices = [{ label: "Real date", date: null }, ...QUICK.map(q => {
    const date = nextOccurrence(q.month, q.day, real);
    return { label: q.label + " (" + MONTHS[q.month - 1].slice(0, 3) + " " + q.day + ")", date };
  })];
  for (const choice of choices) {
    const b = el("button", "rv-seg-btn", choice.label);
    b.type = "button";
    b.dataset.seasonDate = choice.date || "";
    b.setAttribute("aria-pressed", String(choice.date ? active?.date === choice.date : !active));
    b.addEventListener("click", () => open(choice.date));
    buttons.push(b);
    row.append(b);
  }
  card.append(row);

  const pick = el("div", "rv-btn-row");
  const label = el("label", "rv-row-label", "Any day: ");
  const input = el("input", "rv-season-date");
  input.type = "date";
  input.value = active?.date || dayKey(real);
  input.setAttribute("aria-label", "Pretend date");
  Object.assign(input.style, { fontSize: "16px", minHeight: "44px", padding: "6px 10px", borderRadius: "10px", border: "2px solid #b3a1cb", background: "#fffdf8", color: "#49382f" });
  label.append(input);
  const go = el("button", "rv-btn", "Open that day");
  go.type = "button";
  go.addEventListener("click", () => { if (/^\d{4}-\d{2}-\d{2}$/.test(input.value)) open(input.value); });
  buttons.push(go);
  pick.append(label, go);
  card.append(pick);

  card.append(el("p", "rv-note", "Only on this browser, only until midnight. What she plays on a pretend day is kept as that season: kites she flies on a pretend January day stay on her roof, and play on a pretend January day earns kites, not Christmas ornaments. Pictures for a season that has not started need the internet the first time."));
  return card;
}
