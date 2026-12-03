// words.js - the Unicorn Meadow word list and its layout maths.
//
// Stable saved catalogue; each Meadow visit gets a varied, family-led choice deck.

import { PEOPLE, TOYS } from "./people.js";
import { christmasActive, halloweenActive, uttarayanActive } from "./season.js";
import { GLYPHS } from "./letters.js";
import settings from "../state/settings.js";

// Preserve historical ink and rewards under their original spelling. These are
// retired activity names, not aliases for writing a different set of letters.
export const RETIRED_FAMILY_WORDS = Object.freeze({ PAPA: "DADDY", GRANDMA: "BA" });

export const NAME_WORDS = [
  { word: "RAYNA", kind: "name", art: "characters/family_child1_idle" },
  { word: "ISHAN", kind: "name", art: "characters/family_ishan_idle" },
  { word: "VEER", kind: "name", art: "characters/veer_idle" },
  { word: "MAMA", kind: "name", art: "characters/family_adult1_idle" },
  { word: "DADDY", kind: "name", art: "characters/family_adult2_idle" },
  { word: "BA", kind: "name", art: "characters/family_grandma_idle" },
  { word: "DADA", kind: "name", art: "characters/family_grandpa_idle" },
  { word: "MASA", kind: "name", art: "characters/family_adult2_idle", profileOnly: "veer" },
];

export const SHORT_WORDS = [
  { word: "CAT", kind: "word", art: "stickers/draw_cat" },
  { word: "SUN", kind: "word", art: "stickers/draw_sun" },
  { word: "DOG", kind: "word", art: "stickers/meadow_dog" },
  { word: "HAT", kind: "word", art: "stories/hat" },
  { word: "BUG", kind: "word", art: "stickers/draw_caterpillar" },
  { word: "BEE", kind: "word", art: "stories/bee" },
  { word: "PIG", kind: "word", art: "stickers/meadow_pig" },
  { word: "COW", kind: "word", art: "stickers/meadow_cow" },
  { word: "BUS", kind: "word", art: "stickers/meadow_bus" },
  { word: "MOM", kind: "word", art: "characters/family_adult1_idle" },
  { word: "DAD", kind: "word", art: "characters/family_adult2_idle", archivedOnly: true },
];

/** Stable catalogue order for saved progress and the parent view. */
export const HALLOWEEN_WORDS = [
  { word: "BOO", kind: "word", art: "halloween/friendly-ghost-word" },
  { word: "GHOST", kind: "word", art: "halloween/friendly-ghost-word" },
  { word: "CANDY", kind: "word", art: "halloween/candy-v1" },
  { word: "PUMPKIN", kind: "word", art: "halloween/pumpkin-paper-v1" },
];
// Append only: old words and their save/reward identities remain unchanged.
const keyFromPath = path => path.replace("assets/art/final/", "").replace(".webp", "");
const aunt = PEOPLE.find(person => person.id === "hiralba");
const hName = { word: aunt.word, display: "HIRAL BA", kind: "name", art: keyFromPath(aunt.standing) };
export const TOY_WORDS = TOYS.slice(0, 3).map(toy => ({
  word: toy.name.replaceAll(" ", "").toUpperCase(), display: toy.name.toUpperCase(),
  kind: "word", art: keyFromPath(toy.art),
}));
export const CHRISTMAS_WORDS = [
  ["TREE", "christmas/tree"], ["STAR", "christmas/star"], ["SANTA", "christmas/santa-sack"],
  ["GIFT", "christmas/gift-closed"], ["BELL", "music-band/bell-v1"], ["SNOW", "christmas/snow"],
].map(([word, art]) => ({ word, kind: "word", art }));
export const KITE_WORDS = [
  ['KITE','marks/kite'], ['WIND','stories/ribbon'], ['SKY','home/cloud-east'],
].map(([word,art]) => ({word,kind:'word',art}));
// These pictures stay in the winter meadow after the tree is packed away.
export const JANUARY_WINTER_ART = {STAR:'stickers/draw_star', BELL:'music-band/bell-v1', SNOW:'winter/snowfriend'};
const kiteWords = new Set(KITE_WORDS.map(entry => entry.word));
export const WORDS = [...NAME_WORDS, ...SHORT_WORDS, ...HALLOWEEN_WORDS, hName, ...TOY_WORDS, ...CHRISTMAS_WORDS, ...KITE_WORDS];
const relatives = PEOPLE.filter(person => person.id !== "rayna").map(person => person.word);
const halloween = new Set(HALLOWEEN_WORDS.map(entry => entry.word));
const christmas = new Set(CHRISTMAS_WORDS.map(entry => entry.word));

function profileWord(entry, profile, january = uttarayanActive(settings.get())) {
  if (january && JANUARY_WINTER_ART[entry.word]) return {...entry, art:JANUARY_WINTER_ART[entry.word]};
  if (profile === "veer" && ["DADDY", "DAD"].includes(entry.word)) {
    return { ...entry, art: "characters/family_veer_dad_idle" };
  }
  return entry;
}

export function wordsForProfile(profile = settings.get().valleyProfile, inSeason = halloweenActive(settings.get()), winter = christmasActive(settings.get()), january = uttarayanActive(settings.get())) {
  return WORDS.filter(entry => !entry.archivedOnly && (!entry.profileOnly || entry.profileOnly === profile)
    && (january || !kiteWords.has(entry.word)) && (inSeason || !halloween.has(entry.word)) && (winter || !christmas.has(entry.word) || (january && JANUARY_WINTER_ART[entry.word])))
    .map(entry => profileWord(entry, profile, january && !winter));
}

/** The catalogue stays fixed. Only the pictured invitations are reordered. */
export function wordsForLevel(level = "explore", random = Math.random, profile = settings.get().valleyProfile,
  raynaPlays = 0, inSeason = halloweenActive(settings.get()), winter = christmasActive(settings.get()), writtenToday = new Set()) {
  const deck = wordsForProfile(profile, inSeason, winter);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  if (profile === "veer") {
    const cousins = new Set(["VEER", "RAYNA", "ISHAN"]);
    return [...deck.filter(entry => cousins.has(entry.word)), ...deck.filter(entry => !cousins.has(entry.word))];
  }
  const family = relatives.map(word => deck.find(entry => entry.word === word))
    .sort((a, b) => Number(writtenToday.has(a.word)) - Number(writtenToday.has(b.word)));
  const self = deck.find(entry => entry.word === "RAYNA");
  const winterChoice = CHRISTMAS_WORDS.find(entry => !writtenToday.has(entry.word)) || CHRISTMAS_WORDS[0];
  const invitation = winter ? winterChoice : uttarayanActive(settings.get()) ? KITE_WORDS.find(e => !writtenToday.has(e.word)) || KITE_WORDS[0] : TOY_WORDS[0];
  const opening = raynaPlays < 3 && !writtenToday.has("RAYNA")
    ? [self, family[0], invitation] : [family[0], self, invitation];
  const order = [...opening, family[1], ...TOY_WORDS, ...family, self, ...(winter ? CHRISTMAS_WORDS : []), ...deck];
  return [...new Map(order.map(entry => [entry.word, entry])).values()];
}

function isRelative(entry) {
  if (settings.get().valleyProfile === "veer") return ["VEER", "RAYNA", "ISHAN"].includes(entry.word);
  return entry.kind === "name" && entry.word !== "RAYNA";
}

/** Two fresh choices; retain a family invitation even when resuming an older word. */
export function nextWordChoices(deck, current, seen = new Set()) {
  const available = deck.filter((entry) => entry.word !== current);
  const fresh = available.filter((entry) => !seen.has(entry.word));
  const choices = [...fresh, ...available.filter((entry) => seen.has(entry.word))].slice(0, 2);
  const group = kiteWords.has(current) ? KITE_WORDS : christmas.has(current) ? CHRISTMAS_WORDS : TOY_WORDS.some(entry => entry.word === current) ? TOY_WORDS : null;
  if (group) {
    const themed = available.find(entry => group.some(member => member.word === entry.word) && !seen.has(entry.word));
    const relative = [...fresh, ...available].find(isRelative);
    if (themed && relative) return seen.has(relative.word) ? [themed, relative] : [relative, themed];
  }
  const hasMetFamily = [...seen].some((word) => isRelative(wordInfo(word) || {}));
  if (!hasMetFamily && !isRelative(wordInfo(current) || {}) && !choices.some(isRelative)) {
    const relative = available.find(isRelative);
    if (relative) choices[1] = relative;
  }
  return choices;
}

/** Look a word up by its letters, e.g. wordInfo("CAT") -> {word, kind}. */
export function wordInfo(word) {
  const w = String(word || "").toUpperCase();
  const entry = WORDS.find((e) => e.word === w);
  return entry ? profileWord(entry, settings.get().valleyProfile) : null;
}

export function displayWord(word) { return wordInfo(word)?.display || word; }

/** The glyph record for every letter of a word, in order. Unknown letters are skipped. */
export function wordGlyphs(word) {
  return String(word || "")
    .toUpperCase()
    .split("")
    .map((ch) => GLYPHS[ch])
    .filter(Boolean);
}

/** Gap between letter boxes, as a fraction of one box. */
export const WORD_GAP = 0.06;

/**
 * layoutWord(word, areaW, areaH) -> [{x, y, w, h}, ...]
 * One square box per letter, left to right, as big as fits with 6 percent gaps, the row
 * centred in the area both ways. Boxes are glyph boxes: the scorer maps 0..100 into them.
 */
export function layoutWord(word, areaW, areaH) {
  const n = String(word || "").length;
  if (!n || areaW <= 0 || areaH <= 0) return [];
  const span = n + WORD_GAP * (n - 1);          // total width in units of one box
  const size = Math.min(areaW / span, areaH);
  const totalW = size * span;
  const x0 = (areaW - totalW) / 2;
  const y = (areaH - size) / 2;
  const step = size * (1 + WORD_GAP);
  const out = [];
  for (let i = 0; i < n; i++) out.push({ x: x0 + i * step, y, w: size, h: size });
  return out;
}

export default WORDS;
