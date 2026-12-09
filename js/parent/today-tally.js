// What she did today, for Grown-ups. Read-only: it counts from what play already
// saves (the day's tally, the keepsake journey and today's Gallery rows) and
// stores nothing in her saves. Before Dec 9 the line counted only caterpillar
// garden letters and free-draw pictures, so writing RAYNA and drawing a star
// read "0 letters, 0 drawings".

const OTHER_PLAY = {
  shop: ["ice cream order", "ice cream orders"],
  doctor: ["clinic visit", "clinic visits"],
  hide: ["hide and seek find", "hide and seek finds"],
  "tree-star": ["tree star", "tree stars"],
  gift: ["Christmas gift", "Christmas gifts"],
  "morning-gift": ["morning gift", "morning gifts"],
  visitor: ["tree visitor", "tree visitors"],
  kite: ["kite", "kites"],
  "beach-picnic": ["beach picnic", "beach picnics"],
};

const count = (n, one, many = one + "s") => n + " " + (n === 1 ? one : many);

/**
 * @param state progress.get()
 * @param day session.today()
 * @param galleryRows gallery rows saved today (optional)
 * @param clearedAfter keepsake id at the moment a grown-up cleared today (optional)
 */
export function todayTally(state, day, galleryRows = [], clearedAfter = 0) {
  const row = state?.days?.[day] || {};
  const num = v => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0);
  const plays = (Array.isArray(state?.journey?.keepsakes) ? state.journey.keepsakes : [])
    .filter(k => k && k.day === day && !(Number(k.id) <= clearedAfter));
  const words = plays.filter(k => k.kind === "word").map(k => String(k.key || ""));
  const garden = num(row.traces);
  const letters = garden + words.reduce((sum, word) => sum + word.length, 0);
  const drawings = Math.max(num(row.drawings), plays.filter(k => k.kind === "drawing").length);
  const kept = (galleryRows || []).filter(r => r && r.day === day && r.kind !== "toy-photo").length;
  const other = [];
  for (const [kind, names] of Object.entries(OTHER_PLAY)) {
    const n = plays.filter(k => k.kind === kind).length;
    if (n) other.push(count(n, ...names));
  }
  return { letters, garden, words: [...new Set(words)], drawings, kept, hatches: num(row.hatches), stripes: num(row.stripes), other };
}

export function todayLine(t) {
  return count(t.letters, "letter") + ", " + count(t.drawings, "drawing") + ", " +
    count(t.hatches, "butterfly", "butterflies") + ", " + count(t.stripes, "unicorn stripe") + " today.";
}

export function todayDetail(t) {
  const parts = [];
  if (t.words.length) parts.push("Wrote " + t.words.join(", ") + (t.garden ? " and traced " + count(t.garden, "letter") + " in the caterpillar garden" : "") + ".");
  else if (t.garden) parts.push("Traced " + count(t.garden, "letter") + " in the caterpillar garden.");
  if (t.kept) parts.push(count(t.kept, "picture") + " kept in the Gallery today.");
  if (t.other.length) parts.push("Also: " + t.other.join(", ") + ".");
  return parts.join(" ");
}
