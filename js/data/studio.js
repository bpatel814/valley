import { PEOPLE, personPose } from './people.js';
import { christmasActive, halloweenActive, seasonNow } from './season.js';
// Open Rainbow Studio materials. Trays page at five items so every choice stays large.
export const STUDIO_PAGE_SIZE = 5;

export const STUDIO_COLORS = Object.freeze([
  { id: "berry", label: "pink", value: "#f2799b" },
  { id: "sun", label: "yellow", value: "#e8c73c" },
  { id: "leaf", label: "green", value: "#4fc38a" },
  { id: "sky", label: "blue", value: "#5aa9e6" },
  { id: "plum", label: "purple", value: "#9a7fe0" },
  { id: "cocoa", label: "brown", value: "#7b5547" },
]);

export const STUDIO_TOOLS = Object.freeze([
  { id: "brush", label: "rainbow brush" },
  { id: "stamp", label: "picture stamps" },
]);

export const STUDIO_STAMPS = Object.freeze([
  { id: "pip", label: "Pip", kind: "art", art: "characters/pip_idle" },
  { id: "unicorn", label: "unicorn", kind: "art", art: "characters/unicorn_idle" },
  { id: "rayna", label: "Rayna", kind: "art", art: "characters/family_child1_idle", voice: "giggle" },
  { id: "mama", label: "Mama", kind: "art", art: "characters/family_adult1_idle", voice: "giggle" },
  { id: "daddy", label: "Daddy", kind: "art", art: "characters/family_adult2_idle", voice: "giggle" },
  { id: "ba", label: "Ba", kind: "art", art: "characters/family_grandma_idle", voice: "giggle" },
  { id: "dada", label: "Dada", kind: "art", art: "characters/family_grandpa_idle", voice: "giggle" },
  { id: "veer", label: "Veer", kind: "art", art: "characters/veer_idle", voice: "giggle" },
  { id: "ishan", label: "Ishan", kind: "art", art: "characters/family_ishan_idle", voice: "giggle" },
  { id: "butterfly", label: "butterfly", kind: "art", art: "characters/butterfly_open" },
  { id: "caterpillar", label: "caterpillar", kind: "art", art: "characters/caterpillar_idle" },
  { id: "dog", label: "dog", kind: "art", art: "stickers/meadow_dog", voice: "woof" },
  { id: "cat", label: "cat", kind: "art", art: "stickers/draw_cat", voice: "meow" },
  { id: "bee", label: "bee", kind: "art", art: "stories/bee", voice: "buzz" },
  { id: "sun", label: "sun", kind: "art", art: "stickers/draw_sun", drawing: "sun" },
  { id: "rainbow", label: "rainbow", kind: "art", art: "stickers/draw_rainbow", drawing: "rainbow" },
  { id: "flower", label: "flower", kind: "art", art: "stickers/draw_flower", drawing: "flower" },
  { id: "house", label: "house", kind: "art", art: "stickers/draw_house", drawing: "house" },
  { id: "balloon", label: "balloon", kind: "art", art: "stickers/draw_balloon", drawing: "balloon" },
  { id: "heart", label: "heart", kind: "art", art: "stickers/draw_heart", drawing: "heart" },
  { id: "star", label: "star", kind: "art", art: "stickers/draw_star", drawing: "star" },
]);

// Stable costume IDs are always valid in saved documents, even off season.
export const HALLOWEEN_STUDIO_STAMPS = Object.freeze([
  { id: "halloween-pip", label: "Pip in costume", kind: "art", art: "halloween/refresh/pip" },
  { id: "halloween-unicorn", label: "wizard unicorn", kind: "art", art: "halloween/refresh/unicorn" },
  { id: "halloween-butterfly", label: "Halloween butterfly", kind: "art", art: "halloween/refresh/butterfly-open" },
  { id: "halloween-caterpillar", label: "pumpkin caterpillar", kind: "art", art: "halloween/refresh/caterpillar" },
]);
const holidayStamp = (id, label, art, voice = 'jingle') => ({ id: 'winter-' + id, label, art, voice, kind: 'art' });
export const CHRISTMAS_STUDIO_STAMPS = Object.freeze([
  holidayStamp('santa', 'Santa', 'christmas/santa-wave', 'hoho'),
  holidayStamp('tree', 'Christmas tree', 'christmas/tree'),
  holidayStamp('snowman', 'snowman', 'christmas/snowman', 'snow'),
  holidayStamp('gingerbread', 'gingerbread friend', 'christmas/home/gingerbread', 'munch'),
  holidayStamp('bauble', 'red ornament', 'christmas/ornament-red'),
  holidayStamp('star', 'tree star', 'christmas/star'),
  holidayStamp('lights', 'Christmas lights', 'christmas/lights'),
  holidayStamp('heart', 'heart ornament', 'christmas/ornament-heart'),
  ...PEOPLE.map(p => holidayStamp(p.id, p.name + ' in a Santa hat', personPose(p.id, 'christmas-wave').replace('assets/art/final/', '').replace('.webp', ''), 'giggle')),
]);
const snowInk = { id: 'snow', label: 'snow ink', value: '#f0faff' };
export function studioColorChoices(preferences = {}, date = seasonNow()) {
  return christmasActive(preferences, date) ? [snowInk, ...STUDIO_COLORS] : STUDIO_COLORS;
}
export const ALL_STUDIO_STAMPS = Object.freeze([...STUDIO_STAMPS, ...HALLOWEEN_STUDIO_STAMPS, ...CHRISTMAS_STUDIO_STAMPS]);
export function studioStampChoices(preferences = {}, date = seasonNow()) {
  if (christmasActive(preferences, date)) return [...CHRISTMAS_STUDIO_STAMPS, ...STUDIO_STAMPS];
  return halloweenActive(preferences, date) ? [...STUDIO_STAMPS, ...HALLOWEEN_STUDIO_STAMPS] : STUDIO_STAMPS;
}

export const STUDIO_COLOR_BY_ID = Object.freeze(Object.fromEntries([...STUDIO_COLORS, snowInk].map((item) => [item.id, item])));
export const STUDIO_STAMP_BY_ID = Object.freeze(Object.fromEntries(ALL_STUDIO_STAMPS.map((item) => [item.id, item])));

// The tray always has six cells: up to six choices fit with no arrow (so brown
// is never alone behind one), otherwise five choices and the "more" arrow.
export const STUDIO_TRAY_CELLS = STUDIO_PAGE_SIZE + 1;
export function trayPageSize(items) {
  return (Array.isArray(items) ? items.length : 0) <= STUDIO_TRAY_CELLS ? STUDIO_TRAY_CELLS : STUDIO_PAGE_SIZE;
}
export function trayPageOf(items, id, size = trayPageSize(items)) {
  const index = Array.isArray(items) ? items.findIndex(item => item && item.id === id) : -1;
  return index < 0 ? 0 : Math.floor(index / size);
}

export function trayPage(items, page, size = trayPageSize(items)) {
  const list = Array.isArray(items) ? items : [];
  const n = Math.max(1, Math.ceil(list.length / size));
  const current = Math.max(0, Math.min(n - 1, Number.isFinite(page) ? Math.floor(page) : 0));
  return { items: list.slice(current * size, current * size + size), page: current, pages: n };
}

export function nextTrayPage(items, page, direction = 1, size = trayPageSize(items)) {
  const pages = Math.max(1, Math.ceil((Array.isArray(items) ? items.length : 0) / size));
  return ((Math.floor(page || 0) + (direction < 0 ? -1 : 1)) % pages + pages) % pages;
}

/** Uniformly contain a stable logical paper inside the live canvas. */
export function studioPaperFrame(aspect, width, height) {
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const a = Math.max(0.45, Math.min(2.5, Number(aspect) || (w / h)));
  let frameWidth = w;
  let frameHeight = frameWidth / a;
  if (frameHeight > h) {
    frameHeight = h;
    frameWidth = frameHeight * a;
  }
  return {
    x: (w - frameWidth) / 2,
    y: (h - frameHeight) / 2,
    width: frameWidth,
    height: frameHeight,
    aspect: a,
  };
}

export function studioPaperToCanvas(point, aspect, width, height) {
  const frame = studioPaperFrame(aspect, width, height);
  return {
    x: frame.x + Math.max(0, Math.min(1, Number(point && point.x) || 0)) * frame.width,
    y: frame.y + Math.max(0, Math.min(1, Number(point && point.y) || 0)) * frame.height,
  };
}

export function studioCanvasToPaper(point, aspect, width, height) {
  const frame = studioPaperFrame(aspect, width, height);
  const x = Number(point && point.x);
  const y = Number(point && point.y);
  const nx = (x - frame.x) / frame.width;
  const ny = (y - frame.y) / frame.height;
  return {
    x: Math.max(0, Math.min(1, Number.isFinite(nx) ? nx : 0)),
    y: Math.max(0, Math.min(1, Number.isFinite(ny) ? ny : 0)),
    inside: Number.isFinite(nx) && Number.isFinite(ny) && nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1,
  };
}

export default {
  STUDIO_COLORS, STUDIO_TOOLS, STUDIO_STAMPS,
  trayPage, nextTrayPage, trayPageSize, trayPageOf, studioPaperFrame, studioPaperToCanvas, studioCanvasToPaper,
};
