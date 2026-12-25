// gallery-newest.js - her newest kept pictures without opening every picture she ever kept.
//
// The gallery has no limit and each picture is a whole PNG, so reading all of it to hang three
// on the wall took longer with every day she drew. Most keys say when the picture was made
// (2026-12-24_flower_1798161384590), so only the newest are opened.
import db from './db.js';

const DAY_AND_ALL_ZONES = 38 * 3600000;       // a day, and room for any time zone it was named in
/** Pure. { at } when the key says exactly, { by } when it only says the day, or neither. */
export function keyTime(key) {
  const m = /^(\d{4}-\d{2}-\d{2})_(?:.*_(\d{13}))?/.exec(String(key)); if (!m) return { by: Infinity };
  if (m[2]) return { at: Number(m[2]), by: Number(m[2]) + 60000 };    // the row's own time is taken a moment later
  const day = Date.parse(m[1] + 'T00:00:00Z'); return { by: Number.isFinite(day) ? day + DAY_AND_ALL_ZONES : Infinity };
}
const isPicture = row => Number.isFinite(row?.at) && ((typeof row.png === 'string' && row.png.startsWith('data:image/')) || (typeof Blob !== 'undefined' && row.png instanceof Blob));

/** Her `count` newest pictures, newest first, each with its key. Throws only if the store does. */
export async function newestPictures(count = 3, io = db) {
  const keys = (await io.keys('gallery') || []).map(key => ({ key, by: keyTime(key).by })).sort((a, b) => b.by - a.by), found = [];
  for (const { key, by } of keys) {
    if (found.length >= count && found[count - 1].at >= by) break;
    const row = await io.get('gallery', key); if (!isPicture(row)) continue;
    found.push({ ...row, key }); found.sort((a, b) => b.at - a.at); found.length = Math.min(found.length, count);
  }
  return found;
}

/** Her newest, and any of these older ones she has chosen (what already hangs on a wall). Newest first. */
export async function newestWith(keys = [], count = 12, io = db) {
  const rows = await newestPictures(count, io), had = new Set(rows.map(r => String(r.key)));
  for (const key of keys) if (!had.has(String(key))) { const row = await io.get('gallery', key); if (isPicture(row)) rows.push({ ...row, key }); }
  return rows.sort((a, b) => b.at - a.at);
}
/** { key, at } of her `count` newest pictures, oldest first. Opens only those whose key does not say. */
export async function newestTimes(count = 40, io = db) {
  const out = [];
  for (const key of await io.keys('gallery') || []) {
    let { at } = keyTime(key); if (at === undefined) { const row = await io.get('gallery', key); if (!isPicture(row)) continue; at = row.at; }
    out.push({ key, at });
  }
  return out.sort((a, b) => a.at - b.at).slice(-count);
}
