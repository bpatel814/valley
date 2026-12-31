// speech.js - the voice of Rainbow Valley. Voice comes first: everything else ducks for it.
//
// Every line resolves in this order, per key:
//   (a) a recording in IndexedDB  (`voices` store, key `${speaker}/${key}`)  - the in-app
//       recorder writes these, so a family voice always wins
//   (b) the narrator pack          file named by assets/voices/neural/manifest.json
//       (see tools/build_kokoro_voices.py)
//
// Speakers are tried in order: the phrase's own speaker first, then whatever
// settings.voices asks for. If no verified authored recording can play, the line is
// silent and the screen's existing visual guidance remains. Authored text and child
// names are never sent to a device speech service.
// The narrator pack is synthetic and generic; it never clones a relative.
//
// Volume: settings.muted silences everything immediately, including whatever is already
// playing. Otherwise voiceGain() = settings.volume * settings.voiceVolume (defaults 0.8
// and 1), applied live to a playing clip.
//
// Nothing here ever throws: a device with no IndexedDB or usable clips still plays the
// whole game, silently.

import bus from "../world/bus.js";
import * as dbMod from "../state/db.js";
import * as settingsMod from "../state/settings.js";
import * as sfx from "./sfx.js";
import { guideInstead } from "../data/valley-lines.js";
import { PHRASES, fill, pickPraise, pickRetry } from "../data/phrases.js";

// ------------------------------------------------------------------ module plumbing

const DB = () => dbMod.default || dbMod;
async function dbGet(store, key) {
  try {
    const d = DB();
    const fn = dbMod.get || (d && d.get);
    if (!fn) return null;
    return await fn(store, key);
  } catch { return null; }
}

const S = () => settingsMod.settings || settingsMod.default || settingsMod;
function currentSettings() {
  try { const g = S().get; return (g && g()) || {}; } catch { return {}; }
}

function clamp01(n, dflt) {
  const v = Number(n);
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : dflt;
}

// Volume contract (shared with sfx.js and music.js): settings.volume is the master
// slider (default 0.8), settings.voiceVolume is this category's slider (default 1).
/** The voice category multiplier right now, 0..1, ignoring mute. Exported for tests. */
export function volumeGain(s) {
  s = s || currentSettings();
  return clamp01(s.volume, 0.8) * clamp01(s.voiceVolume, 1);
}

/** The voice gain to actually apply: 0 while muted. */
function voiceGain() {
  const s = currentSettings();
  if (s && s.muted) return 0;
  return volumeGain(s) * (line?.soft ? .35 : 1);
}

const VOICES_ROOT = (() => {
  try { return new URL("../../assets/voices/", import.meta.url).href; }
  catch { return "assets/voices/"; }
})();

// ------------------------------------------------------------------ state

let unlocked = false;
let audioEl = null;            // one reusable element for clips and recordings
let token = 0;                 // bumped by cancel(); every await checks it
let line = null;               // includes lookup and decode, before active exists
let song = null;               // foreground singing on a separate Web Audio source
let active = null;             // { key, stop() }
let lastPraiseKey = null;
let lastRetryKey = null;
let lastResolutionInfo = { key: null, path: null, speaker: null, voice: null };
let primeNeeded = true, returned = false;

// ------------------------------------------------------------------ unlock

/** Each gesture may be Safari's first permission to play again. */
export function unlock() {
  try { sfx.unlock(); } catch { /* no WebAudio on this device */ }
  if (!unlocked) { unlocked = true; narratorIndexOnce(); }
  if (!primeNeeded || isSpeaking()) return;
  primeNeeded = false;
  try {
    const a = el();
    // A tiny silent wav, so the element counts as "played by a gesture" on Android.
    audioEl.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=";
    const p = a.play();
    p?.catch(() => { if (audioEl === a && a.src.startsWith("data:")) primeNeeded = true; });
  } catch { primeNeeded = true; }
}

export function isUnlocked() { return unlocked; }

function el() {
  if (audioEl) return audioEl;
  audioEl = new Audio();
  audioEl.preload = "none";
  audioEl.crossOrigin = "anonymous";
  return audioEl;
}

let narratorIndex = null;       // Map of keys to { text, file } verified by the manifest
let narratorIndexPending = null;

/** The narrator pack's manifest, fetched once: manifest.runtime.json (the fields read
 *  here, a quarter of the bytes; tools/build_precache.py writes it), else the full
 *  manifest.json. A missing manifest (the optional pack was never built) is tolerated
 *  as an empty map. */
const readManifest = (name) => fetch(VOICES_ROOT + "neural/" + name, { cache: "no-cache" })
  .then((r) => (r.ok ? r.json() : null))
  .catch(() => null);
function narratorIndexOnce() {
  if (narratorIndex) return Promise.resolve(narratorIndex);
  if (narratorIndexPending) return narratorIndexPending;
  if (typeof fetch !== "function") { narratorIndex = new Map(); return Promise.resolve(narratorIndex); }
  narratorIndexPending = readManifest("manifest.runtime.json")
    .then((j) => (j && Array.isArray(j.keys) ? j : readManifest("manifest.json")))
    .then((j) => {
      const keys = j && Array.isArray(j.keys) ? j.keys : [];
      narratorIndex = new Map(keys.flatMap((key) => {
        const entry = j?.entries?.[key];
        if (typeof entry?.text !== "string" || typeof entry?.file !== "string") return [];
        const parts = entry.file.replace(/\\/g, "/").split("/");
        if (!entry.file || parts.includes("..") || !/\.(mp3|wav|webm|ogg)$/i.test(entry.file)) return [];
        const version = /^[a-f0-9]{64}$/i.test(entry.audioHash || "") ? "?v=" + entry.audioHash : "";
        return [[key, { text: entry.text, file: parts.map(encodeURIComponent).join("/") + version }]];
      }));
      return narratorIndex;
    });
  return narratorIndexPending;
}

/** Device voices are intentionally unused for authored narration. */
export function voiceName() { return null; }

// ------------------------------------------------------------------ clip playback

// A media element can lose its own playback permission independently of
// Web Audio. Keep iPad narration on its known-working media route and
// retry the same verified recording on the graph if playback is denied.
async function playSrc(src, revoke, shortCue = false) {
  const my = token, ctx = sfx.context();
  // On a busy browser a media source swap can outlast the digit or letter.
  // Keep the iPad route and local recordings intact.
  const mediaFirst = sfx.default?.preferMedia || (!returned && !shortCue);
  try {
    if (mediaFirst) {
      const result = await playElement(src);
      if (result !== "error" || my !== token) return result;
    }
    if (ctx?.state === "running" && ctx.decodeAudioData) {
      try {
        const clip = await fetch(src);
        if (!clip.ok) throw new Error("missing clip");
        const buffer = await ctx.decodeAudioData(await clip.arrayBuffer());
        if (my !== token) return "cancelled";
        if (ctx === sfx.context() && ctx.state === "running") {
          return await new Promise((resolve) => {
            const player = ctx.createBufferSource(), level = ctx.createGain();
            player.buffer = buffer;
            level.gain.value = voiceGain();
            player.connect(level);
            level.connect(ctx.destination);
            const finish = (status) => {
              player.onended = null;
              player.disconnect();
              level.disconnect();
              resolve(status);
            };
            player.onended = () => finish("ended");
            const at = ctx.currentTime;
            active = {
              key: "buffer", level, duration: buffer.duration,
              get currentTime() { return ctx.currentTime - at; },
              stop() {
                try { player.stop(); } catch {}
                finish("cancelled");
              },
            };
            player.start();
          });
        }
      } catch { /* the element may support this recording format */ }
    }
    if (my !== token) return "cancelled";
    if (mediaFirst) return "error";
    return await playElement(src);
  } finally {
    if (revoke) { try { URL.revokeObjectURL(src); } catch {} }
  }
}

function playElement(src) {
  return new Promise((resolve) => {
    const a = el();
    a.volume = voiceGain();
    let done = false;
    const finish = (result) => {
      if (done) return;
      done = true;
      a.removeEventListener("ended", ended);
      a.removeEventListener("error", failed);
      a.removeEventListener("timeupdate", moving);
      clearTimeout(timeout);
      resolve(result);
    };
    const ended = () => finish("ended");
    const failed = () => {
      if (done) return;
      primeNeeded = returned = true;
      a.pause();
      finish("error");
    };
    // A media promise can remain pending across an interruption.
    const timeout = setTimeout(() => { if (!a.currentTime) failed(); }, 4000);
    // Once it has moved it did start. A line about four seconds long is just ending when that check comes round.
    const moving = () => { if (a.currentTime) clearTimeout(timeout); };
    a.addEventListener("timeupdate", moving);
    a.addEventListener("ended", ended);
    a.addEventListener("error", failed);
    active = {
      key: "clip",
      stop: () => { try { a.pause(); } catch { /* fine */ } finish("cancelled"); },
    };
    try {
      a.src = src;
      const p = a.play();
      if (p && p.catch) p.catch(failed);
    } catch { failed(); }
  });
}

function blobOf(rec) {
  if (!rec) return null;
  if (typeof Blob !== "undefined" && rec instanceof Blob) return rec;
  if (rec.blob && typeof Blob !== "undefined" && rec.blob instanceof Blob) return rec.blob;
  return null;
}

// ------------------------------------------------------------------ resolution

/** The speaker fallback order for a phrase: its own speaker, then settings.voices, then 'guide'. Exported for tests. */
export function speakerOrder(primary) {
  const out = [];
  const push = (s) => { if (s && typeof s === "string" && !out.includes(s)) out.push(s); };
  push(primary || "guide");
  const v = currentSettings().voices;
  if (Array.isArray(v)) v.forEach(push);
  else if (v && Array.isArray(v.order)) v.order.forEach(push);
  else if (v && typeof v.preferred === "string" && v.preferred !== "auto") push(v.preferred);
  push("guide");
  return out;
}

// Local recordings can also be made by a preferred speaker or the guide.
export async function hasLocalLine(key) {
  const phrase = PHRASES[key];
  if (!phrase) return false;
  for (const speaker of speakerOrder(phrase.speaker)) {
    try {
      if (blobOf(await dbGet('voices', speaker + '/' + key))?.size) return true;
    } catch { /* try the next configured speaker */ }
  }
  return false;
}

/** Is there a recording of these very words, the family's or the guide's? A line that would only
 * borrow another one does not count. Rooms use it to act a question out instead. */
export async function hasOwnLine(key, vars) {
  const phrase = PHRASES[key];
  if (!phrase) return false;
  if (await hasLocalLine(key)) return true;
  return (await narratorIndexOnce()).get(key)?.text === fill(phrase.text, vars);
}

// Prefer either real recording to a bundled guide. Only an exact take can
// replace the English instructions, never a borrowed cue from another room.
export async function useFamilyLine(key, alternate) {
  if (!key) return false;
  if (await hasLocalLine(key)) return true;
  if (alternate && await hasLocalLine(alternate)) return false;
  return !!PHRASES[key] && (await narratorIndexOnce()).get(key)?.text === PHRASES[key].text;
}

async function resolveAndPlay(key, vars, my) {
  const phrase = PHRASES[key];
  if (!phrase) return;
  const text = fill(phrase.text, vars);
  // The shop keeps gu_count_N as the public cue for scanners, prices and
  // coins. Both the named family take and the old shared take beat stock.
  const count = /^gu_count_(\d+)$/.exec(key);
  const variant = count && vars?.counter ? (vars.counter === 'dada' ? 'dada_ginti_' : 'ba_ginti_') + count[1] : null;
  const ids = variant && PHRASES[variant]?.text === text ? [variant, key] : [key];
  // A Gujarati line took over from an English one. If the family has recorded
  // only the English one, that is still a voice she knows, so it wins.
  const local = vars?.was && PHRASES[vars.was] ? [...ids, vars.was] : ids;

  // (a) a recording made in the app
  for (const id of local) for (const sp of speakerOrder(PHRASES[id].speaker)) {
    const rec = await dbGet("voices", sp + "/" + id);
    if (my !== token) return;
    const b = blobOf(rec);
    if (b) {
      const url = URL.createObjectURL(b);
      const own = id === vars?.was;
      startedSaying(own ? id : key, sp, "idb", null, own ? fill(PHRASES[id].text, vars) : text);
      // A foreground scene may dismiss a stale map prompt synchronously
      // from say:start. Do not give it a new token or start the element.
      if (my !== token) { URL.revokeObjectURL(url); return; }
      const result = await playSrc(url, true);
      if (my !== token || result !== "error") return;
    }
  }

  // (b) A bundled natural narrator. Actual family recordings above always win.
  // Synthetic guides read authored lines. They never clone a relative.
  const narrated = await narratorIndexOnce();
  if (my !== token) return;
  let narrator = narrated.get(ids[0])?.text === text ? narrated.get(ids[0]) : narrated.get(key), spoken = text;
  // A shared line may belong to a different customer or seeker on every visit.
  // Keep the original key for local recordings, subtitles and replay.
  const character = vars?.character && narrated.get(key + '__' + vars.character);
  if (character?.text === text) narrator = character;
  if (narrator?.text !== text) {
    const other = guideInstead(key, vars);
    if (other && PHRASES[other]) {
      narrator = narrated.get(other);
      spoken = fill(PHRASES[other].text, vars);
    }
  }
  if (narrator?.text === spoken) {
    startedSaying(key, "guide", "neural", null, spoken);
    if (my !== token) return;
    const shortCue = /^(?:(?:gu_count|mkt_count|digit)_\d+$|(?:letter|ink|word|object)_)/.test(key);
    const result = await playSrc(VOICES_ROOT + "neural/" + narrator.file, false, shortCue);
    if (my !== token || result !== "error") return;
  }

  startedSaying(key, phrase.speaker, "silent", null, text);
}

function startedSaying(key, speaker, path, voice, text) {
  lastResolutionInfo = { key, path, speaker: speaker || "guide", voice: voice || null, text };
  bus.emit("say:start", { ...lastResolutionInfo });
}

/** How the last line was resolved: { key, path:'idb'|'neural'|'silent', speaker, voice }. */
export function lastResolution() { return { ...lastResolutionInfo }; }

// ------------------------------------------------------------------ one speaker

function finish(item) {
  if (line !== item) return;
  line = active = null;
  bus.emit("say:end", { key: item.key });
  item.resolve();
}

function available(key, owner) {
  return (!foreground?.open || foreground === owner) && !song && !!PHRASES[key] &&
    voiceGain() > 0 && (typeof document === "undefined" || !document.hidden);
}

// Reserve the speaker during lookup as well as playback. Abandoning a
// slow lookup must release it immediately, even if it never settles.
// Return null when a cue was declined so it spends no hint allowance.
function request(key, vars, kind, owner) {
  if (!available(key, owner)) return null;
  if (key === 'mandir_chalisa') kind = 'song';
  if (line) {
    if (kind === 'hint') return null;
    if (line.key === key) {
      if (line.kind === 'hint' || line.kind === 'plain') line.kind = kind;
      return line.promise;
    }
    if (line.kind !== 'hint' && !(kind === 'plain' && line.kind === 'plain')) return null;
    cancel();
    if (line || song) return null; // a synchronous say:end listener took its turn
  }
  dropEnglish();
  const item = line = { key, kind };
  item.promise = new Promise(resolve => { item.resolve = resolve; });
  resolveAndPlay(key, vars, token).catch(() => {}).finally(() => {
    const whole = line === item;
    finish(item);
    if (whole && vars?.then) thenEnglish(vars, owner);
  });
  return item.promise;
}

// A little English after a new Gujarati line, for the first few times she meets it.
// Only if it was heard to its end, nobody else has started, and her hand is still free.
let english = 0;
function dropEnglish() { clearTimeout(english); english = 0; }
function thenEnglish(vars, owner) {
  if (line || lastResolutionInfo.key === vars.was || !PHRASES[vars.then]) return;
  dropEnglish();
  english = setTimeout(() => { english = 0; if (!line && !song) request(vars.then, undefined, 'hint', owner); }, 320);
}
if (typeof document !== "undefined") document.addEventListener?.('pointerdown', dropEnglish, true);

function handDown() {
  if (line?.kind === 'hint') cancel();
  else if (line?.kind === 'tell' && !line.soft) {
    line.soft = true;
    refreshVoiceVolume();
  }
}

// A separate singing source takes the same turn as a spoken line. Its old
// onended callback must never release a later song.
function beginSong(stop) {
  if (song || line?.kind === 'song' || foreground?.open) return null;
  const claim = song = { stop };
  cancel();
  return () => { if (song === claim) song = null; };
}

function leave() {
  song?.stop?.();
  song = null;
  cancel();
}

let foreground = null;
// Claim speech before a map prompt can cancel the dialog's current line.
export function dialogSpeaker(dialog) {
  foreground = dialog;
  cancel();
  dialog.addEventListener('close', () => {
    if (foreground === dialog) { foreground = null; cancel(); }
  }, { once: true });
  return (key, vars) => foreground === dialog && dialog.open
    ? say(key, vars, dialog) : Promise.resolve();
}

/**
 * Speak a phrase key. Resolves when the audio ends (or immediately if it is cancelled).
 * vars interpolate {name} and friends: say('ui_hi_rayna', {name:'Rayna'}).
 */
export function say(key, vars, owner) {
  return request(key, vars, 'plain', owner) || Promise.resolve();
}

/** A returning pen can dismiss a long clue. Finish a short phrase already
 * underway, and leave a newer line (a letter, count or name) alone. */
export function hushHint(key) {
  if (!line || line.key !== key || (line.kind !== 'hint' && line.kind !== 'plain')) return;
  if (active) {
    const { currentTime, duration } = active.key === "clip" ? audioEl : active;
    if (currentTime > 0 && (duration <= 1.65 || duration - currentTime <= 0.45)) return;
  }
  cancel();
}

/** Release even a line still looking for its recording. */
export function cancel() {
  token++;
  dropEnglish();
  const item = line;
  const a = active;
  active = null;
  if (a) { try { a.stop(); } catch { /* fine */ } }
  if (audioEl) { try { audioEl.pause(); } catch { /* fine */ } }
  bus.emit('say:cancel');
  if (item) finish(item);
}

// A new screen never talks over the old one.
bus.on("screen:leave", leave);

// A hidden tab (or the parent stepping away) must never leave a line playing where
// no one can hear it end: stop outright, same as leaving a screen.
function restVoice() {
  leave();
  primeNeeded = returned = true;
  audioEl = null;
}
bus.on("audio:replaced", restVoice);
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) restVoice();
  });
  if (typeof window !== "undefined") window.addEventListener?.("pagehide", restVoice);
}

// ------------------------------------------------------------------ live volume/mute
//
// A slider move or a mute tap must be heard immediately, even mid-line. A clip's
// volume is a live HTMLMediaElement property, so it can just be reset.

function refreshVoiceVolume() {
  const g = voiceGain();
  if (audioEl && active && active.key === "clip") audioEl.volume = g;
  if (active?.key === "buffer") active.level.gain.value = g;
  if (g === 0) leave();
}

bus.on("mute:changed", refreshVoiceVolume);
bus.on("settings:changed", refreshVoiceVolume);

// ------------------------------------------------------------------ sugar

/** A praise line from the tier band, never the same one twice in a row. */
export function praise(tier) {
  const key = pickPraise(tier, lastPraiseKey);
  lastPraiseKey = key;
  return say(key);
}

/** A warm retry line, never the same one twice in a row, never negative. */
export function retry() {
  const key = pickRetry(lastRetryKey);
  lastRetryKey = key;
  return say(key);
}

/** Name the current glyph briefly. Long phonics chains do not talk over drawing. */
export async function letter(char) {
  const ch = String(char || "").charAt(0);
  if (!ch) return;
  if (/[0-9]/.test(ch)) { await say("digit_" + ch); return; }
  await say(ch >= "a" && ch <= "z" ? "lower_" + ch : "letter_" + ch.toUpperCase());
}

/** Name a word: word('RAYNA'). */
export function word(w) {
  return say("word_" + String(w || "").toUpperCase());
}

/** Name a drawing object: object('sun'). */
export function object(id) {
  return say("object_" + String(id || "").toLowerCase());
}

/** True while a line is playing. */
export function isSpeaking() { return !!(line || song); }

export const speech = {
  say, praise, retry, letter, word, object, cancel, hushHint,
  request, available, handDown, beginSong, leave, dropEnglish,
  get kind() { return song ? 'song' : line?.kind; },
  get current() { return line?.promise; },
  unlock, isUnlocked, isSpeaking, lastResolution, voiceName,
};
export default speech;
