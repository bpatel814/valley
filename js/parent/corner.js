import { NEXT_SAVE_KEYS, RELEASE_48_KEYS } from '../next/saves.js';
import { KITTEN_SAVE, validKitten } from '../next/kitten/save.js';
import { ROAD_SAVE, recoverChase, validRoad } from '../next/road/book.js';
import { SHOP_DAY, flushDay, recoverDay } from '../next/business/save-day.js';
import { STORY_KEY } from '../next/mandir/stories/stone.js';
import { validBook } from '../next/mandir/stories/teller.js';
import { TINU_SAVE, validBunny, recoverBunny } from '../next/tinu.js';
import { validDay } from '../next/business/valid.js';
import { PAPER, validPaper, recoverPaper } from '../next/family/paper.js';
import { LEGACY_KEY, validLegacyWords, recoverLegacyWords } from '../next/words/legacy.js';
import { ROOM_KEY as WORD_SHELF, validWords, recoverWords } from '../next/words/valid.js';
import { WRITING_KEY, validWriting, normaliseWriting } from '../next/writing-memory.js';
import { isPreviewRouteEnabled } from '../data/preview-access.js';
import { playStart } from './play-start.js';
import { recordingHold } from './recording-hold.js';
import { packVoices, unpackVoices } from './voice-backup.js';
import { LAUGH_OWNERS } from '../audio/room-sounds.js';
import { prepareToyPhoto, addToyPhoto, flushToyPhotos, withPhotoImportsPaused, photoImportTicket } from '../state/toy-photos.js';
// corner.js - the parent corner, screen id 'parent'.
//
// The one place in Rayna’s Valley where words are allowed, because an adult reads them.
// Paper cards on the sky gradient, big targets, sentence case, no clutter, no links out.
// Everything here is local: nothing is ever sent anywhere.

import { parentShareLinks } from "./share-links.js";
import { endingsSection } from "./endings-link.js";
import { seasonSection } from "./season-preview.js";
import { crayonCheckSection } from "./crayon-check.js";
import { ROOF_KEY as KITE_ROOF_KEY, cleanRoof as cleanKiteRoof } from "../data/uttarayan.js";
import * as progress from "../state/progress.js";
import * as settings from "../state/settings.js";
import * as session from "../state/session.js";
import * as resume from "../state/resume.js";
import * as perf from "../state/perf.js";
import * as gallery from "./gallery.js";
import { growthSection } from "../next/growth.js";
import { RECOVERY_KEY } from "../next/recovery.js";
import { growth, letterStages, flush as flushWriting, forget as forgetWriting, ready as loadWriting } from "../next/writing-memory.js";
import { flushDraw } from "../next/draw/save.js";
import { flushRoof, ROOF_SAVE, restore as restoredRoof } from "../next/kites/save.js";
import { flushHands, HAND_SAVE, validHands } from "../next/hand-samples.js";
import { BA_SAVE, flushBa } from "../next/ba/save.js";
import { flushMandir, MANDIR_SAVE } from "../next/mandir/aarti/save.js";
import { interrupted, resumeAarti } from "../next/mandir/aarti/puja.js";
import { KEEP as NOTE_LIMIT } from "../next/notes.js";
import { flushShop, SHOP_SAVE, restoredShop as restoredCornerShop } from "../next/shop/save.js";
import * as partySaves from "../next/party/save.js";
import { flushBooks } from "../next/day/save.js";
import { loadCrawl } from "../next/crawl/save.js";
import { gatherToday } from "../next/today.js";
import { openNews, whenText } from "../next/entry.js";
import { BUILT_AT, CHANGES } from "../next/changes.js";
import { nextHomeAvailable, nextHomeOn, setNextHome } from "../next/pref.js";
import { todayTally, todayDetail } from "./today-tally.js";
import { homeScreenMoveCard } from "./home-screen-move.js";
import * as db from "../state/db.js";
import { rainbowAt, letterHue, P } from "../world/palette.js";
import { displayWord } from "../data/words.js";
import { UPPER, LOWER, DIGITS } from "../data/letters.js";
import { speakerFor } from "../data/phrases.js";
import { COUNTER_LINES } from "../data/counter-lines.js";
import { VALLEY_LINES } from "../data/valley-lines.js";
import { FIRST_VOICES, GUJARATI_VOICES, otherFamilyVoices, firstUnrecorded } from "./first-voices.js";
import { createParentListeningPlayer, loadNarrationReview } from "./narration-review.js";
import { valleyProfile } from "../data/valley-profiles.js";
import { on as busOn, emit as busEmit } from "../world/bus.js";
import {
  MEADOW_LABELS_KEY,
  flushMeadowLabelWrites,
  normaliseMeadowLabels,
} from "../state/meadow-labels.js";
import { normalizeDiscoveryState, flushDiscoveryWrites, load as loadDiscovery } from "../state/discovery.js";
import { enterFullscreen, exitFullscreen, fullscreenElement, isStandalone } from "../engine/immersive.js";
import { SHOP_KEY, MEMORY_KEY as SHOP_MEMORY_KEY, VISIT_KEY as SHOP_VISIT_KEY, restoredShop, cleanMemory, restoredMemory as restoredShopMemory, cleanVisit as cleanShopVisit, nextItem as nextShopItem, ITEMS as SHOP_ITEMS, FAVORITES_KEY as SHOP_FAVORITES_KEY, FAVORITES as SHOP_FAVORITES, BY_HEART_AFTER as SHOP_BY_HEART, cleanFavorites as cleanShopFavorites, easyTonight, memoryWords, LABELS as SHOP_LABELS, guestName as shopGuestName } from "../data/ice-cream-shop.js";
import picnicState, { PICNIC_KEY, normalizePicnicStore } from "../state/picnic.js";
import buildLabState, { BUILD_LAB_KEY, normalizeBuildLabState, buildLabGalleryKey, buildLabGalleryRow } from "../state/build-lab.js";
import { WATER_GARDEN_KEY, normalizeWaterGardenStore, flushWaterGarden } from "../state/water-garden.js";
import picturePostState, { PICTURE_POST_KEY, normalizePicturePostState, postGalleryKey, postGalleryRow } from "../state/picture-post.js";
import { messageDayFields, messageDayError } from "../data/message-day.js";
import { BRIDGE_DRAFTS_KEY, normaliseBridgeDrafts, flushBridgeWrites } from "../state/bridge.js";
import { DRAWING_LADDER_KEY, normaliseDrawingLadder } from "../state/drawing-ladder.js";
import { DRAWING_GAGS_KEY, normaliseGagRecord } from "../state/drawing-gags.js";
import { TOY_WORKSHOP_KEY, flushToyWorkshop, loadToyWorkshop } from "../state/toy-workshop.js";
import { normalizeToyWorkshop } from "../data/toy-workshop.js";
import { SAVED_WORLDS, savedWorld, savedWorldLink, savedWorldStorageKey, checkBackupWorld, rememberHomeScreenWorld } from "../state/saved-world.js";
import { normalizeRollingRun } from "../data/rolling-run.js";
import { ROLLING_RUN_KEY, flushRollingRun, loadRollingRun } from "../state/rolling-run.js";
import { SCRAPBOOK_KEY, normalise as normaliseScrapbook, flushDecorations } from "../world/scrapbook.js";
import { normalizeMusicBand } from "../data/music-band.js";
import { MUSIC_BAND_KEY, flushMusicBand, loadMusicBand } from "../state/music-band.js";
import { ANIMAL_FRIENDS_KEY, flushAnimalFriends, loadAnimalFriends } from "../state/animal-friends.js";
import { normalizeAnimalFriends } from "../data/animal-friends.js";
import { VOYAGE_KEY, cleanVoyage } from "../state/voyage.js";
import { HIDE_MEMORY_KEY, cleanHideMemory } from "../data/hide-rooms.js";
import { MEADOW_DRAFTS_KEY, normaliseMeadowDrafts, flushMeadowDraftWrites } from "../state/meadow-drafts.js";
import { RIVER_RUN_KEY, flushRiverRun, loadRiverRun } from "../state/river-run.js";
import { normalizeRiverRun } from "../data/river-run.js";
import storiesState, { STORIES_KEY, normaliseStoryState, flushStoryWrites } from "../state/stories.js";
import { STUDIO_DRAFT_KEY, normaliseStudioDocument, flushStudioWrites } from "../state/studio.js";
import { GARDEN_DRAFTS_KEY, normaliseGardenDrafts, flushGardenDraftWrites } from "../state/garden-drafts.js";
import { isLocalPNG } from "../state/creation-frame.js";
import { flushBooHollowWrites, normaliseBooHollow } from '../state/boo-hollow.js';
import { HALLOWEEN_PHRASES } from '../data/halloween-phrases.js';
import {
  PLAY_STAGE_CURRENT_KEY,
  PLAY_STAGE_MAX_POSTCARDS,
  PLAY_STAGE_POSTCARD_KIND,
  flushPlayStageCheckpointWrites,
  normalisePlayStagePostcard,
  requireStoredPlayStageScene,
} from "../state/play-stage.js";

import { MANDIR_KEY, mandirDays, flushMandirVisits, MANDIR_PUJA_KEY } from '../state/mandir.js';
import { pujaRecord } from '../world/mandir-puja.js';
import { DOCTOR_KEY, cleanDoctor, doctorProgressWords } from '../data/doctor.js';
import { TOWN_TRACKS_KEY, flushTownTracks } from '../state/town-tracks.js';
export const SPEAKERS = ["grandma", "grandpa", "mama", "papa", "veer"];
// Storage IDs stay stable so existing family recordings still work.
const SPEAKER_LABELS = { grandma: "Ba", grandpa: "Dada", mama: "Mama", papa: "Daddy", veer: "Veer", rayna: "Rayna" };
const LAUGHS = Object.entries(LAUGH_OWNERS).map(([key, owner]) => ({
  key: () => key, owner, label: SPEAKER_LABELS[owner] + '’s laugh',
}));

const LAST_ROW = {
  grandpa: { key: "grandpa_proud", label: "Dada is proud" },
  grandma: { key: "grandma_hug", label: "A big hug" },
  mama: { key: "mama_love", label: "I love you" },
  papa: { key: "papa_love", label: "I love you" },
  veer: { key: "veer_cheer_2", label: "One more cheer" },
};

/** The twelve recordings that change the game most, in the order a parent should do them. */
export const VOICE_KEYS = [
  { key: (s) => "family_hello_" + s, label: "Hello Rayna! (your greeting)" },
  { key: () => "word_RAYNA", label: "Rayna (her name)" },
  { key: () => "praise_3_1", label: "Big praise: wonderful!" },
  { key: () => "praise_2_1", label: "Good praise: nice one!" },
  { key: () => "retry_1", label: "Gentle retry: let us try again" },
  { key: () => "letter_R", label: "The letter R" },
  { key: () => "letter_A", label: "The letter A" },
  { key: () => "letter_Y", label: "The letter Y" },
  { key: () => "letter_N", label: "The letter N" },
  { key: () => "grandma_time_for_break", label: "Time for a break" },
  { key: () => "veer_cheer_1", label: "Veer's cheer" },
  { key: (s) => (LAST_ROW[s] || LAST_ROW.mama).key, label: (s) => (LAST_ROW[s] || LAST_ROW.mama).label },
  ...Object.entries(HALLOWEEN_PHRASES).map(([key, phrase]) => ({ key: () => key, label: 'Halloween: ' + phrase.text })),
];

// speech.js looks in the voices store under the phrase's OWN speaker first, then the
// preferred one, then 'guide'. So a shared line (praise, retry, letters, her name) is
// stored under 'guide', where it always plays, whoever recorded it; a family line is
// stored under the family member it belongs to.
function storeSpeaker(key, tab) {
  try {
    const owner = speakerFor(key);
    if (owner && owner !== "guide") return owner;
  } catch (_) {}
  return isShared(key) ? "guide" : tab;
}

function isShared(key) {
  try { return speakerFor(key) === "guide"; } catch (_) { return false; }
}

const MAX_RECORD_MS = 10000;
export const MAX_VOICE_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_BACKUP_IMPORT_BYTES = 128 * 1024 * 1024;
export const MAX_BACKUP_GALLERY_RECORDS = 10000;
export const BACKUP_KV_KEYS = [
  MANDIR_KEY, DOCTOR_KEY, MANDIR_PUJA_KEY,
  "scrapbook", "family_mural_draft", "studio:draft:v1", "discovery", "stories.v1",
  HIDE_MEMORY_KEY, VOYAGE_KEY,
  "valley:display:v1", "valley-home:v1", MEADOW_LABELS_KEY, PLAY_STAGE_CURRENT_KEY,
  SHOP_KEY, SHOP_MEMORY_KEY, SHOP_VISIT_KEY, SHOP_FAVORITES_KEY, PICNIC_KEY, BUILD_LAB_KEY, WATER_GARDEN_KEY, PICTURE_POST_KEY, BRIDGE_DRAFTS_KEY, TOY_WORKSHOP_KEY, ROLLING_RUN_KEY, MUSIC_BAND_KEY, ANIMAL_FRIENDS_KEY, MEADOW_DRAFTS_KEY, RIVER_RUN_KEY, GARDEN_DRAFTS_KEY,
  KITE_ROOF_KEY,
  TOWN_TRACKS_KEY,
  DRAWING_LADDER_KEY,
  DRAWING_GAGS_KEY,
  ...NEXT_SAVE_KEYS,
];

// Town is off by default; a Town that never opened in this page has nothing pending.
// Its saved value is kept exactly as stored (Town checks it when it opens).
async function flushTownWrites() { try { await flushTownTracks(); } catch (_) {} }

/** Read completely before touching saved play; file access is not format validity. */
export async function readBackupFile(file) {
  if (Number(file?.size) > MAX_BACKUP_IMPORT_BYTES) {
    throw new Error("This backup is too large. Existing play was kept.");
  }
  let text;
  try {
    if (typeof file?.text !== "function") throw new Error("File reading is unavailable");
    text = await file.text();
  } catch (cause) {
    const error = new Error("This file could not be opened. Choose the downloaded backup again. Existing play was kept.");
    error.code = "file-unreadable";
    error.cause = cause;
    throw error;
  }
  // Some local editors add a UTF-8 BOM to otherwise valid JSON backups.
  return JSON.parse(String(text).replace(/^\uFEFF/, ""));
}
const VOICE_IMPORT_TYPES = new Set(["audio/webm", "audio/mpeg", "audio/mp4", "audio/ogg", "audio/wav", "audio/x-wav"]);
const VOICE_IMPORT_EXTS = { webm: "audio/webm", mp3: "audio/mpeg", m4a: "audio/mp4", mp4: "audio/mp4", ogg: "audio/ogg", wav: "audio/wav" };

/** Validate and store a local family recording without uploading or voice cloning. */
export async function importVoiceFile(file, speaker, key) {
  if (!file || !Number.isFinite(file.size) || file.size <= 0) throw new Error("Choose an audio file that is not empty.");
  if (file.size > MAX_VOICE_IMPORT_BYTES) throw new Error("That file is too large. Choose an audio file under 5 MB.");
  const ext = String(file.name || "").toLowerCase().split(".").pop();
  const declared = String(file.type || "").toLowerCase().split(";")[0];
  if (declared && !VOICE_IMPORT_TYPES.has(declared)) throw new Error("Choose a WebM, MP3, M4A, OGG, or WAV audio file.");
  const mime = declared || VOICE_IMPORT_EXTS[ext];
  if (!mime) throw new Error("Choose a WebM, MP3, M4A, OGG, or WAV audio file.");
  const blob = typeof file.slice === "function" ? file.slice(0, file.size, mime) : file;
  await db.put("voices", String(speaker) + "/" + String(key), {
    blob, mime, at: Date.now(), speaker: String(speaker), key: String(key), source: "local-import",
  });
  if (key.startsWith('laugh_')) busEmit('laugh:changed', key);
  return { mime, bytes: file.size };
}

const jsonCopy = (value) => JSON.parse(JSON.stringify(value));
const isBackupRecord = (value) => !!value && typeof value === "object" && !Array.isArray(value);
const backupImportError = (code, message) => Object.assign(new Error(message), { code });

function checkedBackupVersion(value, supported) {
  if (!supported.includes(Number(value))) throw backupImportError("backup-version", "This backup uses an unsupported version. Open it with the version of the game that saved it.");
}

function checkedBackupProgress(value) {
  const hasProgress = isBackupRecord(value) && (
    ["letters", "words", "drawings", "days", "unicorn", "journey"].some(key => isBackupRecord(value[key])) ||
    Array.isArray(value.stickers) || typeof value.firstRunDone === "boolean"
  );
  if (!hasProgress) throw backupImportError("backup-format", "This file does not contain saved play history.");
  if (value.v != null) checkedBackupVersion(value.v, [0, 1, progress.SCHEMA_VERSION]);
  if (Object.hasOwn(value, 'booHollow')) normaliseBooHollow(value.booHollow);
  return jsonCopy(value);
}

/** Recognize complete supported files before any replacement is allowed. */
function checkedBackupEnvelope(obj) {
  if (!isBackupRecord(obj)) throw backupImportError("backup-format", "That file was not a usable Rayna’s Valley backup.");
  checkBackupWorld(obj);
  if (obj.kind === "rayna-valley-picnic-copy") {
    checkedBackupVersion(obj.version, [1]);
    if (!isBackupRecord(obj.picnic) || !isBackupRecord(obj.picnic.draft) || !Array.isArray(obj.picnic.draft.pieces)) {
      throw backupImportError("backup-format", "This recovery file does not contain a saved picnic.");
    }
    return { kind: "picnic", picnic: normalizePicnicStore(obj.picnic) };
  }
  if (obj.kind === "rainbow-valley-backup") {
    checkedBackupVersion(obj.version, [2]);
    if (Object.hasOwn(obj, "savedKeys") && (!Array.isArray(obj.savedKeys) ||
        obj.savedKeys.some(key => typeof key !== "string" || !key.trim()))) {
      throw backupImportError("backup-format", "This backup has an invalid list of saved rooms.");
    }
    if (!isBackupRecord(obj.kv) || !Array.isArray(obj.gallery) || (obj.settings != null && !isBackupRecord(obj.settings))) {
      throw backupImportError("backup-format", "This backup is incomplete or has an invalid saved-play section.");
    }
    const voices = unpackVoices(obj, MAX_VOICE_IMPORT_BYTES, MAX_BACKUP_IMPORT_BYTES);
    return { kind: "full", progress: checkedBackupProgress(obj.progress), settings: obj.settings == null ? null : jsonCopy(obj.settings), kv: obj.kv, gallery: obj.gallery, voices };
  }
  // Original progress files used kind:"progress", or a raw progress object.
  // A foreign or incomplete full backup must never become a blank progress save.
  if ((obj.kind != null && obj.kind !== "progress") || (obj.app != null && obj.app !== "rainbow-valley") ||
      obj.version != null || Object.hasOwn(obj, "kv") || Object.hasOwn(obj, "gallery")) {
    throw backupImportError("backup-format", "That file was not a usable Rayna’s Valley backup.");
  }
  if (obj.v != null) checkedBackupVersion(obj.v, [0, 1, progress.SCHEMA_VERSION]);
  return { kind: "progress", progress: checkedBackupProgress(Object.hasOwn(obj, "progress") ? obj.progress : obj) };
}

// Room readers are forgiving during play. Before replacing a save, check that
// those same readers can keep each supplied count, creation and shelf entry.
const { flushParties, PARTY_SAVE, PARTY_KEPT, PARTY_SPARE, restoredParty } = partySaves;
const keepsList = (raw, clean) => Array.isArray(raw) && raw.length === clean?.length;
const keepsFields = (raw, clean, fields) => fields.every(field =>
  !Object.hasOwn(raw, field) || raw[field] === clean[field]);
const keepsLists = (raw, clean, fields) => fields.every(field =>
  !Object.hasOwn(raw, field) || keepsList(raw[field], clean[field]));
const hasRoomData = (row, clean) => Object.keys(clean).some(k =>
  k !== 'v' && k !== 'schema' && Object.hasOwn(row, k));

// Long strokes are deliberately thinned by several readers. Check every
// coordinate before thinning, including the earlier {x,y} party format.
function validStroke(points, allowXY = false) {
  return Array.isArray(points) && points.length > 0 && points.every(p => Array.isArray(p)
    ? Number.isFinite(p[0]) && Number.isFinite(p[1])
    : allowXY && Number.isFinite(p?.x) && Number.isFinite(p?.y));
}
const validInk = (lines, allowXY = false) => Array.isArray(lines) &&
  lines.every(line => validStroke(line?.p, allowXY));
const validMarks = row => !Object.hasOwn(row, 'marks') || validInk(row.marks);

// Other rooms share the same packed strokes, but not the same containers.
// Only inspect fields that the room actually stores as ink.
function validRoomInk(key, row) {
  const each = (list, check) => Array.isArray(list) && list.every(item => isBackupRecord(item) && check(item));
  const byId = (map, check) => isBackupRecord(map) && Object.values(map).every(value => check(value));
  const optional = (raw, field, check) => !Object.hasOwn(raw, field) || check(raw[field]);
  switch (key) {
    case KITTEN_SAVE: return validKitten(row);
    case ROAD_SAVE: return validRoad(row);
    case SHOP_DAY: return validDay(row);
    case STORY_KEY: return validBook(row);
    case TINU_SAVE: return validBunny(row);
    case PAPER: return validPaper(row);
    case WORD_SHELF: return validWords(row);
    case LEGACY_KEY: return validLegacyWords(row);
    case WRITING_KEY: return validWriting(row);
    case 'next:kite:v1': return validMarks(row);
    case 'next:wind-kite:v1': return optional(row, 'lines', validInk);
    case 'next:shop-numbers:v1': return optional(row, 'wheels', wheels => Array.isArray(wheels) && wheels.every(w => validInk(w)));
    case 'next:draw:v1': {
      const trip = t => (t.now == null || (isBackupRecord(t.now) && optional(t.now, 'lines', validInk))) &&
        optional(t, 'made', map => byId(map, validInk));
      return trip(row) && optional(row, 'aside', list => each(list, trip)) &&
        optional(row, 'kept', list => each(list, item => validInk(item.lines) && item.lines.length));
    }
    case 'next:draw-along:v1':
      return optional(row, 'made', map => byId(map, list => each(list, item => validInk(item.ink) && item.ink.length)));
    case 'next:stories:v1':
      return optional(row, 'pages', pages => byId(pages, list => each(list, validMarks))) &&
        optional(row, 'now', current => byId(current, page => isBackupRecord(page) && validMarks(page)));
    case 'next:daybooks:v1':
      return optional(row, 'books', books => each(books, book => each(book.pages, page =>
        validMarks(page) && optional(page, 'claws', validInk)) && (book.name == null ||
          (isBackupRecord(book.name) && validMarks(book.name)))));
    default: return true;
  }
}

const savedDay = day => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day);
const countField = n => Number.isSafeInteger(n) && n >= 0;
const records = (list, check) => Array.isArray(list) && list.every(item => isBackupRecord(item) && check(item));

// The room sorts kites and can thin long strokes. Check by id and validate
// every point first. Store the original ink, including newer fields and tags.
function validRoof(row) {
  if (row.v !== 1 || !isBackupRecord(row.now) || !isBackupRecord(row.rope) ||
      !isBackupRecord(row.days) || !isBackupRecord(row.wear) || !validInk(row.draft) ||
      !records(row.kites, k => typeof k.id === 'string' && k.id && k.id !== 'new' &&
        countField(k.at) && countField(k.patches) && validInk(k.marks) &&
        (!Object.hasOwn(k, 'lines') || validInk(k.lines) && k.lines.length)) ||
      !records(row.lifts, l => savedDay(l.day) && countField(l.n) && typeof l.where === 'string')) return false;
  const clean = restoredRoof(row);
  const { now, rope, ladder, goes } = row;
  if (new Set(row.kites.map(k => k.id)).size !== row.kites.length ||
      !keepsLists(row, clean, ['kites','lifts','draft']) ||
      !keepsFields(row, clean, ['last','visits','sky','cuts','losses','rematches','redPatches']) ||
      row.active !== clean.active || rope.who !== clean.rope.who || rope.goal !== clean.rope.goal ||
      !keepsList(rope.got, clean.rope.got) ||
      !keepsFields(now, clean.now, ['lost','won','tugs']) ||
      !['draw','hold','fly','falling','lost','lift','rest','tag','delivered'].includes(now.phase) ||
      (Object.hasOwn(now, 'lift') && (!isBackupRecord(now.lift) || !clean.now.lift ||
        now.lift.who !== clean.now.lift.who || now.lift.replay !== clean.now.lift.replay)) ||
      !Object.values(row.wear).every(n => Number.isFinite(n) && n >= 0 && n <= 1)) return false;
  if (ladder !== undefined && (!isBackupRecord(ladder) || !countField(ladder.level) ||
      !records(ladder.evidence, e => savedDay(e.day) && typeof e.problem === 'string'))) return false;
  if (goes !== undefined && (!isBackupRecord(goes) || !isBackupRecord(goes.open) ||
      !Object.values(goes.open).every(isBackupRecord) || !records(goes.recent, e => typeof e.problem === 'string'))) return false;
  const tag = t => isBackupRecord(t) && validInk(t.marks) && countField(t.target) && countField(t.n);
  return Object.entries(row.days).every(([day, d]) => savedDay(day) && isBackupRecord(d) &&
    keepsFields(d, clean.days[day], ['air','cut','lost','again','made','helped','high']) &&
    (!Object.hasOwn(d,'draft') || validInk(d.draft)) && (!Object.hasOwn(d,'tag') || tag(d.tag)) &&
    (!Object.hasOwn(d,'earlier') || records(d.earlier, tag)));
}

// Replay the partial turn through the actual reader. A closing or completed
// turn also needs the timestamp used to recover its receipt exactly once.
function validAarti(row) {
  const p = row.today;
  if (row.v !== 1 || !isBackupRecord(p) || !savedDay(p.day) || !countField(p.turn) || !p.turn ||
      !isBackupRecord(p.flowers) || !Array.isArray(p.arc) || !Array.isArray(p.trail)) return false;
  const finished = ['closing','done'].includes(p.stage);
  const copy = finished ? { ...p, stage:'closing' } : p;
  if (finished && !interrupted(copy, p.turn)) return false;
  const clean = resumeAarti({ today:copy }, { done:p.turn - 1 }, p.day);
  return (finished || p.stage === clean.stage) && (p.plate === null || clean.plate !== null) &&
    keepsFields(p, clean, ['why','bell']) && p.circles === clean.circles &&
    keepsLists(p, clean, ['arc','trail']) &&
    ['lit','gave','offered','bhog','shared'].every(key => keepsList(p[key], clean[key])) &&
    Object.keys(p.flowers).length === Object.keys(clean.flowers).length &&
    Object.entries(p.flowers).every(([id,n]) => clean.flowers[id] === n);
}

function validCornerShop(row) {
  const clean = restoredCornerShop(row);
  return hasRoomData(row, clean) && keepsFields(row, clean, ['v', 'served', 'level', 'clean', 'helped', 'coins', 'waiting']) &&
    keepsLists(row, clean, ['line', 'toys', 'bags', 'sign']) &&
    (!Object.hasOwn(row, 'stars') || (isBackupRecord(row.stars) && Object.keys(row.stars).length === Object.keys(clean.stars).length)) &&
    (!row.sign || validInk(row.sign)) && (!row.bags || row.bags.every(validMarks)) &&
    (row.now == null || (isBackupRecord(row.now) && clean.now &&
      keepsFields(row.now, clean.now, ['shown', 'missed', 'peeks']) &&
      keepsFields(row.now.order, clean.now.order, ['level']) &&
      keepsLists(row.now, clean.now, ['marks', 'bag', 'trays', 'coins']) && validMarks(row.now) &&
      (!row.now.trays || row.now.trays.every((tray, i) => keepsList(tray, clean.now.trays[i])))));
}

function validPartyEntry(raw, clean) {
  if (!isBackupRecord(raw) || !clean || typeof raw.id !== 'string' ||
      !keepsFields(raw, clean, ['id', 'day', 'held', 'heldAt', 'visits', 'times']) ||
      typeof clean.held !== 'string' || typeof clean.day !== 'string') return false;
  if (!Object.hasOwn(raw, 'made')) return true;
  return isBackupRecord(raw.made) && Object.entries(raw.made).every(([kind, item]) =>
    isBackupRecord(item) && Object.hasOwn(clean.made, kind) &&
    keepsLists(item, clean.made[kind], ['lines', 'marks', 'beats', 'letters', 'scoops']) &&
    validMarks(item) && (!item.lines || validInk(item.lines, true)) &&
    (!item.letters || item.letters.every(strokes => strokes.every(points => validStroke(points, true)))));
}

function validPartyRow(row, archive) {
  if (archive && (row.v !== 1 || !Array.isArray(row.held))) return false;
  const source = archive ? { resting: row.held } : row;
  const clean = restoredParty(source);
  if (!hasRoomData(source, clean) || !keepsFields(source, clean, ['v']) ||
      !keepsLists(source, clean, ['waiting', 'resting', 'past', 'sky'])) return false;
  return ['now', 'also'].every(k => source[k] == null || validPartyEntry(source[k], clean[k])) &&
    ['waiting', 'resting'].every(k => !source[k] || source[k].every((p, i) =>
      (!archive || clean[k][i].held) && validPartyEntry(p, clean[k][i]))) &&
    (!source.sky || source.sky.every((lines, i) => keepsList(lines, clean.sky[i]) && validInk(lines, true)));
}

function validSavedBuild(build, clean) {
  return isBackupRecord(build) && keepsLists(build, clean, ['planks', 'supports']) &&
    ['planks', 'supports'].every(key => !build[key] || build[key].every(part =>
      isBackupRecord(part) && (!Object.hasOwn(part, 'x') || Number.isFinite(part.x)))) &&
    (build.parcel == null || clean.parcel);
}

function validWorkshop(row, clean) {
  if (!hasRoomData(row, clean) || (Object.hasOwn(row, 'schema') && ![1, 2].includes(row.schema)) ||
      (Object.hasOwn(row, 'current') && !isBackupRecord(row.current)) ||
      !keepsLists(row, clean, ['undo']) || (row.undo && !row.undo.every(isBackupRecord))) return false;
  if (!Object.hasOwn(row, 'saved')) return true;
  if (!Array.isArray(row.saved) || (row.saved.length && !clean.saved.length)) return false;
  // Legacy mixed shelves can include empty placeholders beyond the Date
  // range. Never discard an actual build or a thumbnail this way.
  const entries = row.saved.filter(item => !(Number.isFinite(item?.at) && item.at > 8_640_000_000_000_000 &&
    isBackupRecord(item.build) && !Object.keys(item.build).length && item.png == null));
  return keepsList(entries, clean.saved) && new Set(clean.saved.map(item => item.id)).size === entries.length &&
    entries.every((item, i) => validSavedBuild(item.build, clean.saved[i].build) && clean.saved[i].at > 0 &&
      (item.id == null || item.id === clean.saved[i].id) &&
      (item.png == null || item.png === clean.saved[i].png));
}

function normaliseBackupKv(key, value) {
  if (key === HAND_SAVE && !validHands(value)) {
    throw backupImportError('backup-format', 'This backup has an incomplete handwriting record. Existing play was kept.');
  }
  if ((key === ROOF_SAVE && !validRoof(value)) || (key === MANDIR_SAVE && !validAarti(value))) {
    throw backupImportError('backup-format', 'The kite or prayer save is incomplete. Existing play was kept.');
  }
  if (key === SHOP_KEY) return restoredShop(value,value?.winter===true);
  if (key === SHOP_MEMORY_KEY) return cleanMemory(value);
  if (key === SHOP_VISIT_KEY) return cleanShopVisit(value);
  if (key === SHOP_FAVORITES_KEY) return cleanShopFavorites(value);
  if (key === KITE_ROOF_KEY) return cleanKiteRoof(value);
  if (key === MANDIR_KEY) return mandirDays(value);
  if (key === MANDIR_PUJA_KEY) return pujaRecord(value);
  if (key === DOCTOR_KEY) return cleanDoctor(value);
  if (key === GARDEN_DRAFTS_KEY) return normaliseGardenDrafts(value);
  if (key === STORIES_KEY) return normaliseStoryState(value);
  if (key === STUDIO_DRAFT_KEY) return normaliseStudioDocument(value);
  if (key === RIVER_RUN_KEY) return normalizeRiverRun(value);
  if (key === MEADOW_DRAFTS_KEY) return normaliseMeadowDrafts(value);
  if (key === ANIMAL_FRIENDS_KEY) return normalizeAnimalFriends(value);
  if (key === VOYAGE_KEY) return cleanVoyage(value);
  if (key === HIDE_MEMORY_KEY) return cleanHideMemory(value);
  if (key === MUSIC_BAND_KEY) return normalizeMusicBand(value);
  if (key === SCRAPBOOK_KEY) return normaliseScrapbook(value);
  if (key === ROLLING_RUN_KEY) return normalizeRollingRun(value);
  if (key === TOY_WORKSHOP_KEY) return normalizeToyWorkshop(value);
  if (key === BRIDGE_DRAFTS_KEY) return normaliseBridgeDrafts(value);
  if (key === DRAWING_LADDER_KEY) return normaliseDrawingLadder(value);
  if (key === DRAWING_GAGS_KEY) return normaliseGagRecord(value);
  if (key === PICNIC_KEY) return normalizePicnicStore(value);
  if (key === BUILD_LAB_KEY) return normalizeBuildLabState(value);
  if (key === WATER_GARDEN_KEY) return normalizeWaterGardenStore(value);
  if (key === PICTURE_POST_KEY) return normalizePicturePostState(value);
  if (key === MEADOW_LABELS_KEY) return normaliseMeadowLabels(value);
  if (key === "discovery") return normalizeDiscoveryState(value);
  if (key === PLAY_STAGE_CURRENT_KEY) return requireStoredPlayStageScene(value);
  return jsonCopy(value);
}

function normaliseBackupGalleryPair(pair) {
  const [key, row] = pair;
  if (row.kind === 'build-lab') {
    const source = row.source;
    if (source?.kind !== 'build-lab' || source.version !== 1 || !source.build || typeof source.build !== 'object' || source.id !== row.buildId) return null;
    const entry = { id: source.id, build: source.build, png: row.png, at: row.at };
    const clean = buildLabGalleryRow(entry);
    return clean && validSavedBuild(source.build, clean.source.build) ? [buildLabGalleryKey(entry), clean] : null;
  }
  if (row.kind === 'picture-post') {
    const day = messageDayFields(row);
    const message = normalizePicturePostState({ sent: [row.source] }).sent[0];
    if (Object.prototype.hasOwnProperty.call(day, 'messageDay') && JSON.stringify(day.messageDay) !== JSON.stringify(message?.messageDay)) throw messageDayError();
    if (!message || row.png !== message.png || row.deliveryId !== message.id) return null;
    const clean = postGalleryRow(message);
    return clean ? [postGalleryKey(message), clean] : null;
  }
  if (row.kind !== PLAY_STAGE_POSTCARD_KIND) return [key, jsonCopy(row)];
  // A local postcard owns its room, score and recording. An unsupported room
  // refuses the whole import before mutation rather than disappearing as a row.
  if (isLocalPNG(row.png)) requireStoredPlayStageScene(row.scene);
  const clean = normalisePlayStagePostcard(row, key);
  if (!clean) return null;
  const { key: cleanKey, ...stored } = clean;
  return [cleanKey || key, stored];
}

// Older mixed albums can contain broken extra references to a good original.
// Dropping one is safe only when the corresponding artwork is still present.
function galleryOriginal(row) {
  if (row.kind === 'build-lab') return JSON.stringify([row.kind, row.buildId, row.source?.build]);
  if (row.kind === 'picture-post') return JSON.stringify([row.kind, row.source?.id, row.source?.paper]);
  if (row.kind === PLAY_STAGE_POSTCARD_KIND) return JSON.stringify([row.kind, row.scene]);
  return null;
}

function checkedGallery(rows) {
  const kept = [], skipped = [], keys = new Set();
  for (const pair of rows) {
    if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== 'string' || !pair[0].trim() ||
        !isBackupRecord(pair[1]) || !Object.keys(pair[1]).length ||
        (Object.hasOwn(pair[1], 'png') && typeof pair[1].png !== 'string') ||
        (Object.hasOwn(pair[1], 'at') && !Number.isFinite(pair[1].at))) {
      throw backupImportError("backup-format", "This backup has an invalid gallery entry.");
    }
    const clean = normaliseBackupGalleryPair(pair);
    if (!clean) { skipped.push(pair[1]); continue; }
    if (keys.has(clean[0])) throw backupImportError("backup-format", "Two gallery entries in this backup share the same space.");
    keys.add(clean[0]);
    kept.push(clean);
  }
  if (skipped.length) {
    const originals = new Set(kept.map(([, row]) => galleryOriginal(row)).filter(Boolean));
    if (skipped.some(row => !originals.has(galleryOriginal(row)))) {
      throw backupImportError("backup-format", "A gallery creation could not be read. Existing pictures were kept.");
    }
  }
  return kept;
}

// A picture can still be rasterizing after its screen has unmounted. Drain the
// controller export and mural queue before taking or replacing a family snapshot.
async function flushArtWrites() {
  const [mural, { studio }] = await Promise.all([
    import("../world/family-mural.js"), import("../world/screens/studio.js"),
  ]);
  const [, paperSaved] = await Promise.all([mural.flushMuralWrites(), studio.beforeBreak()]);
  if (paperSaved === false) throw Object.assign(new Error("The live picture could not be saved. Keep the page open and retry."), { code: "studio-write" });
}

/** Build a local-only backup of settings, play history, drafts, and creations. */
export async function flushSavedPlayWrites() {
  // A finished circle journals the turn, then writes the old puja, flowers,
  // Ba's plate and finally the receipt. Wait for that whole chain first.
  await Promise.all([flushRoof(), flushMandir(), flushBa(), flushHands()]);
  await Promise.all([progress.flushProgressWrites(), flushWriting(), flushShop(), flushDay(), flushDraw(), flushStudioWrites(), flushParties(), flushBooks()]);
  await flushToyPhotos();
  await flushBooHollowWrites();
  await flushMandirVisits();
  await flushDiscoveryWrites();
  await flushGardenDraftWrites();
  await flushStoryWrites();
  await flushRiverRun();
  await flushMeadowDraftWrites();
  await flushAnimalFriends();
  await flushTownWrites();
  await Promise.all([picnicState.flush(), buildLabState.flush(), flushWaterGarden(), picturePostState.flush(), flushBridgeWrites(), flushToyWorkshop(), flushRollingRun(), flushMusicBand()]);
  await flushMeadowLabelWrites();
  await flushPlayStageCheckpointWrites();
  await flushArtWrites();
  await flushDecorations();
}

const roomLabels = {
  [WORD_SHELF]:'word cards', [LEGACY_KEY]:'old name tags or drafts', [WRITING_KEY]:'writing history',
  [PAPER]:'family notes', [SHOP_DAY]:'shop records', [SHOP_SAVE]:'old shop records',
  [ROAD_SAVE]:'road drawings', [KITTEN_SAVE]:'kitten paintings', [HAND_SAVE]:'handwriting samples',
  [STORY_KEY]:'story pages', [TINU_SAVE]:'play on the green', [ROOF_SAVE]:'kites', [MANDIR_SAVE]:'prayers',
};

// A backup only reads. Give a damaged room the same second chance it gets
// during play. Never let an empty replacement claim work we couldn't read.
async function readableCopy(key, raw) {
  if (!isBackupRecord(raw) || (raw.v!==undefined && raw.v!==1)) return null;
  switch (key) {
    case PAPER: return recoverPaper(raw);
    case LEGACY_KEY: return recoverLegacyWords(raw);
    case ROAD_SAVE: return recoverChase(raw);
    case SHOP_DAY: return recoverDay(structuredClone(raw));
    case WORD_SHELF: {
      const s=recoverWords(raw);
      return s.current || s.latestFamily || s.visits || s.seen.length || s.paper.done.length ||
        [s.words,s.cards,s.pending].some(map=>Object.keys(map).length) ? s : null;
    }
    case WRITING_KEY: {
      const s=normaliseWriting(raw);
      return Object.keys(s.letters).length || Object.keys(s.words).length ? s : null;
    }
    case TINU_SAVE: {
      const s=recoverBunny(raw);
      return Object.keys(s.beats).length || Object.keys(s.played).length || Object.keys(s).length>2 ? s : null;
    }
    case STORY_KEY: {
      const { recoverBook }=await import('../next/mandir/stories/save.js');
      const s=recoverBook(raw);
      return s.stories.squirrel || s.stories.stones.told || s.stories.stones.play ||
        s.stories.stones.now.step!=='plain' ? s : null;
    }
    default: return null;
  }
}

function checkedRoomCopy(key, value) {
  if (!(key==='next:onward:v1' ? Array.isArray(value) : isBackupRecord(value)) ||
      !validRoomInk(key,value) || (key===SHOP_SAVE && !validCornerShop(value)) ||
      ([PARTY_SAVE,PARTY_KEPT,PARTY_SPARE].includes(key) && !validPartyRow(value,key!==PARTY_SAVE))) return null;
  return normaliseBackupKv(key,value);
}

export async function buildBackup() {
  await flushSavedPlayWrites();
  const snapshot = await db.snapshot(['kv', 'gallery', 'voices']);
  const savedKv = new Map(snapshot.kv);
  const kv = {}, omitted = new Set(), leftOut = new Set();
  for (const key of BACKUP_KV_KEYS) {
    const value = savedKv.get(key);
    if (!NEXT_SAVE_KEYS.includes(key)) {
      const clean = value == null ? null : normaliseBackupKv(key,value);
      if (clean != null) kv[key]=clean;
      continue;
    }
    // A truly absent room can be restored as absent. A failed read cannot.
    const locked=!savedKv.has(key) && db.readLocked('kv',key);
    if (!savedKv.has(key) && !locked) continue;
    let clean=null;
    if (!locked) {
      try { clean=checkedRoomCopy(key,value); } catch { /* Try the readable parts below. */ }
      if (clean!==null) { kv[key]=clean; continue; }
      try { clean=checkedRoomCopy(key,await readableCopy(key,value)); } catch { /* Keep the original here. */ }
    }
    leftOut.add(roomLabels[key] || 'other saved play');
    if (clean!==null) kv[key]=clean;
    else omitted.add(key);
  }
  // The party spare and its main copy are replaced together on restore.
  if (omitted.has(PARTY_KEPT) || omitted.has(PARTY_SPARE)) {
    for (const key of [PARTY_KEPT,PARTY_SPARE]) { delete kv[key]; omitted.add(key); }
  }

  const creations = checkedGallery(snapshot.gallery);
  return {
    kind: "rainbow-valley-backup",
    version: 2,
    savedWorld: { v: 1, id: savedWorld.id },
    // A row missing from both lists stays on the receiving device.
    savedKeys: BACKUP_KV_KEYS.filter(key=>!omitted.has(key)),
    ...(leftOut.size ? {leftOut:[...leftOut]} : {}),
    exportedAt: new Date().toISOString(),
    progress: jsonCopy(progress.normaliseImportedProgress(savedKv.get('progress') || progress.exportJSON().progress)),
    settings: jsonCopy(settings.normaliseSettings(savedKv.get('settings') || settings.get())),
    kv,
    gallery: creations,
    // Keep the exact older v2 shape when the family has no recordings.
    recordedVoicesIncluded: snapshot.voices.length > 0,
    ...(snapshot.voices.length ? { voices: await packVoices(snapshot.voices, MAX_VOICE_IMPORT_BYTES, MAX_BACKUP_IMPORT_BYTES) } : {}),
  };
}

/** Create exactly the file the importer can accept, without changing saved play. */
export function backupDownloadBlob(backup, maxBytes = MAX_BACKUP_IMPORT_BYTES) {
  if (!Array.isArray(backup?.gallery) || backup.gallery.length > MAX_BACKUP_GALLERY_RECORDS)
    throw new Error("This collection has too many pictures for one supported backup. Existing play has not been changed.");
  const limit = Number.isSafeInteger(maxBytes) && maxBytes > 0 && maxBytes <= MAX_BACKUP_IMPORT_BYTES ? maxBytes : MAX_BACKUP_IMPORT_BYTES;
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  if (blob.size > limit)
    throw new Error("This collection is too large for the supported backup format. Existing play stays here. Individual pictures can still be exported from Gallery.");
  return blob;
}

/** The rows a full restore replaces. A backup written by the old game cannot speak for the new
 * Valley's saves, so those stay as they are: loading it must not empty her shop or her drawings.
 * Backups from before `savedKeys` count as knowing the new Valley if they carry any of it. */
export function replacedKeys(backup) {
  const kv = isBackupRecord(backup?.kv) ? backup.kv : {};
  if (Array.isArray(backup?.savedKeys)) {
    const known = new Set(backup.savedKeys);
    // The spare holds only the same completed parties during a quota fault.
    // Restoring the primary retires a stale spare. A legacy backup knows neither.
    if (known.has(PARTY_KEPT) || Object.hasOwn(kv, PARTY_KEPT)) known.add(PARTY_SPARE);
    return BACKUP_KV_KEYS.filter(key => known.has(key) || Object.hasOwn(kv, key));
  }
  const knowsNew = RELEASE_48_KEYS.some(key => Object.hasOwn(kv, key));
  return BACKUP_KV_KEYS.filter(key => !key.startsWith('next:') || (knowsNew && RELEASE_48_KEYS.includes(key)));
}

/** Restore backup v2, while remaining compatible with the original progress-only file. */
let restoringBackup = false;
export function restoreBackup(obj) { return withPhotoImportsPaused(() => restoreBackupPaused(obj)); }
async function restoreBackupPaused(obj) {
  if (restoringBackup) throw backupImportError('backup-busy', 'A backup is already being restored. Wait for it to finish.');
  restoringBackup = true;
  try { return await restoreCheckedBackup(obj); }
  finally { restoringBackup = false; }
}

// The new turn is only resumable against its own puja counter. An older file
// knows about that counter, but not about the unfinished circle or the plate.
// Restore its other house choices without rolling back those linked records.
async function prayerScope(scope, rows) {
  if (scope.includes(MANDIR_SAVE)) {
    const p = rows.get(MANDIR_SAVE)?.today;
    if (!p) return scope;
    const old = scope.includes(MANDIR_PUJA_KEY) ? rows.get(MANDIR_PUJA_KEY) : await db.getStrict('kv', MANDIR_PUJA_KEY);
    const done = pujaRecord(old).done;
    const valid = p.stage === 'closing' ? interrupted(p, done) :
      p.stage === 'done' ? p.turn <= done : p.turn === done + 1;
    if (!valid) throw backupImportError('backup-format', 'The prayer does not match its saved turn.');
    return scope;
  }
  if (![MANDIR_KEY, MANDIR_PUJA_KEY, BA_SAVE].some(key => scope.includes(key)) ||
      !(await db.getStrict('kv', MANDIR_SAVE))?.today) return scope;
  rows.delete(MANDIR_KEY);
  rows.delete(MANDIR_PUJA_KEY);
  if (scope.includes(BA_SAVE)) {
    const current = await db.getStrict('kv', BA_SAVE);
    const notes = Array.isArray(current?.did) ? current.did.filter(n => n?.what === 'aarti') : [];
    if (current?.prasad || notes.length) {
      const house = rows.get(BA_SAVE) || { v:1 };
      if (current.prasad) house.prasad = current.prasad;
      const others = Array.isArray(house.did) ? house.did.filter(n => n?.what !== 'aarti') : [];
      house.did = [...others, ...notes].sort((a,b) => a?.at - b?.at).slice(-NOTE_LIMIT);
      rows.set(BA_SAVE, house);
    }
  }
  return scope.filter(key => key !== MANDIR_KEY && key !== MANDIR_PUJA_KEY);
}

async function restoreCheckedBackup(obj) {
  const backup = checkedBackupEnvelope(obj);
  await flushSavedPlayWrites();
  if (backup.kind === "picnic") {
    await db.atomicWrite({ put: [['kv', PICNIC_KEY, backup.picnic]] });
    return refreshCommitted({ version: 2, reloadRecommended: true, restoredAreas: ["picnic"] },
      () => picnicState.load({ force: true }));
  }
  if (backup.kind === "progress") {
    await db.atomicWrite({ put: [['kv', 'progress', progress.normaliseImportedProgress(backup.progress)]] });
    return refreshCommitted({ version: 1, reloadRecommended: false }, async () => {
      await progress.load();
      busEmit('progress:changed', { kind: 'import' });
    });
  }
  // Reject capacity/format failures before changing any existing child work,
  // settings or progress. Valid neighboring records are still normalized below.
  const savedKv = { ...backup.kv };
  if (Object.hasOwn(savedKv, ROAD_SAVE)) savedKv[ROAD_SAVE] = recoverChase(savedKv[ROAD_SAVE]);
  const cleanKv = new Map();
  const known = replacedKeys(obj);
  for (const key of known) {
    if ((key.startsWith('next:') || key === BUILD_LAB_KEY) && Object.hasOwn(savedKv, key)) {
      const row = savedKv[key];
      const valid = key === 'next:onward:v1' ? Array.isArray(row) : isBackupRecord(row);
      if (!valid || !validRoomInk(key, row)) throw backupImportError("backup-format", "This backup has an invalid saved room.");
      if (key === SHOP_SAVE && !validCornerShop(row)) {
        throw backupImportError("backup-format", "This backup has an invalid shop record.");
      }
      if ([PARTY_SAVE, PARTY_KEPT, PARTY_SPARE].includes(key) && !validPartyRow(row, key !== PARTY_SAVE)) {
        throw backupImportError("backup-format", "This backup has an invalid party record.");
      }
    }
    if (Object.prototype.hasOwnProperty.call(savedKv, key) && savedKv[key] != null) {
      const clean = normaliseBackupKv(key, savedKv[key]);
      if (key === BUILD_LAB_KEY && !validWorkshop(savedKv[key], clean)) {
        throw backupImportError("backup-format", "This backup has an invalid workshop record.");
      }
      if (clean != null) cleanKv.set(key, clean);
    }
  }
  const scope = await prayerScope(known, cleanKv);
  const rawGallery = backup.gallery;
  if (rawGallery.length > MAX_BACKUP_GALLERY_RECORDS) throw new Error("This backup contains too many gallery records. Your current play has not been changed.");
  const galleryRows = checkedGallery(rawGallery);
  const stageRows = galleryRows
    .filter(([, row]) => row.kind === PLAY_STAGE_POSTCARD_KIND)
    .sort((a, b) => Number(b[1].at || 0) - Number(a[1].at || 0));
  if (stageRows.length > PLAY_STAGE_MAX_POSTCARDS) {
    throw backupImportError("backup-postcards-full", "This backup contains more kept stage postcards than this version can restore.");
  }
  const rowsToRestore = galleryRows.filter(([, row]) => row.kind !== PLAY_STAGE_POSTCARD_KIND).concat(stageRows);
  const puts = [
    ['kv', 'progress', progress.normaliseImportedProgress(backup.progress)],
    ...[...cleanKv].map(([key, value]) => ['kv', key, value]),
    ...rowsToRestore.map(([key, row]) => ['gallery', key, row]),
    ...backup.voices.map(([key, row]) => ['voices', key, row]),
  ];
  if (backup.settings) puts.push(['kv', 'settings', settings.normaliseSettings(backup.settings, settings.get())]);
  await db.atomicWrite({ put: puts, del: [...scope, 'resume'].map(key => ['kv', key]), clear: ['gallery'] });
  return refreshCommitted({ version: 2, reloadRecommended: true }, async () => {
    forgetWriting();
    await loadWriting();
    await refreshFullBackup(backup);
  });
}

// A completed transaction cannot be rolled back by a later UI or cache error.
async function refreshCommitted(result, refresh) {
  try { await refresh(); return result; }
  catch { return { ...result, refreshFailed: true, reloadRecommended: true }; }
}

async function refreshFullBackup(backup) {
  for (const [id] of backup.voices) {
    const key = id.split('/')[1];
    if (key.startsWith('laugh_')) busEmit('laugh:changed', key);
  }
  // Even if one read fails, wait for every other cached room to forget the
  // pre-import state. Otherwise a later save can overwrite a successful import.
  const loads = await Promise.allSettled([progress.load(), settings.load(), reloadRoomCaches()]);
  const failure = loads.find(item => item.status === 'rejected');
  if (failure) throw failure.reason;
  busEmit('progress:changed', { kind: 'import' });
  if (backup.settings) busEmit('settings:changed', { patch: backup.settings, settings: settings.get() });
}

async function reloadRoomCaches() {
  await Promise.all([loadDiscovery({ force: true }), picnicState.load({ force: true }), buildLabState.load({ force: true }), picturePostState.load({ force: true }), loadToyWorkshop({ force: true }), loadRollingRun({ force: true }), loadMusicBand({ force: true }), loadAnimalFriends({ force: true }), loadRiverRun({ force: true }), storiesState.load({ force: true })]);
}

/** Clear child play data and creations, while retaining parent settings and local voices. */
export function eraseSavedPlay() { return withPhotoImportsPaused(() => eraseSavedPlayPaused()); }
async function eraseSavedPlayPaused() {
  await flushSavedPlayWrites();
  // One transaction owns the entire reset, even when a room had refused reads.
  // A second clear could otherwise overtake a drawing made after the reset.
  await progress.resetAll(["resume", RECOVERY_KEY, ...BACKUP_KV_KEYS]);
  return refreshCommitted({ cleared: true }, async () => {
    forgetWriting();
    await Promise.all([loadWriting(), reloadRoomCaches()]);
  });
}

// ---------------------------------------------------------------- tiny DOM helpers

const cleanups = [];
const timers = [];
let recorderPromise = null;
let micMessage = "";
let parentListeningPlayer = null;

function listen(target, evt, fn, opts) {
  target.addEventListener(evt, fn, opts);
  cleanups.push(() => target.removeEventListener(evt, fn, opts));
}

function h(tag, opts, kids) {
  const n = document.createElement(tag);
  const o = opts || {};
  if (o.class) n.className = o.class;
  if (o.text != null) n.textContent = o.text;
  if (o.attrs) for (const k of Object.keys(o.attrs)) n.setAttribute(k, o.attrs[k]);
  if (o.style) Object.assign(n.style, o.style);
  if (o.on) for (const k of Object.keys(o.on)) listen(n, k, o.on[k]);
  for (const c of [].concat(kids || [])) if (c) n.appendChild(c);
  return n;
}

function btn(label, onClick, cls) {
  return h("button", {
    class: "rv-btn " + (cls || ""), text: label,
    attrs: { type: "button" }, on: { click: onClick },
  });
}

function card(title, kids, cls) {
  return h("section", { class: "rv-card " + (cls || "") }, [h("h2", { class: "rv-h2", text: title })].concat(kids || []));
}

function note(text) { return h("p", { class: "rv-note", text }); }

/** `to` always says what `from` says now: a closed row can show the state of what is inside it. */
function mirror(from, to) {
  const copy = () => { to.textContent = from.textContent; };
  copy();
  if (typeof MutationObserver !== "function") return;
  const watch = new MutationObserver(copy);
  watch.observe(from, { childList: true, characterData: true, subtree: true });
  cleanups.push(() => watch.disconnect());
}

/** One row that opens in place. Whatever is not at the top of Grown-ups is behind one of these. */
function fold(id, title, hint, kids) {
  const cards = [].concat(kids).filter(Boolean);
  const says = h("span", { class: "rv-fold-hint", text: typeof hint === "string" ? hint : "" });
  if (hint && typeof hint !== "string") mirror(hint, says);
  return h("details", { class: "rv-fold" + (cards.length === 1 ? " is-one" : ""), attrs: { "data-fold": id } }, [
    h("summary", {}, [h("span", { class: "rv-fold-title", text: title }), says]),
    h("div", { class: "rv-fold-body" }, cards),
  ]);
}
function openFold(id) {
  const row = rootEl?.querySelector(`[data-fold="${id}"]`);
  if (!row) return;
  row.open = true;
  row.scrollIntoView({ block: "start", behavior: settings.get().reducedMotion ? "auto" : "smooth" });
  row.querySelector("summary")?.focus({ preventScroll: true });
}

function toggle(label, value, onChange) {
  const b = h("button", {
    class: "rv-switch", attrs: { type: "button", "aria-label": label, "aria-pressed": value ? "true" : "false" },
  }, [h("span", { class: "rv-switch-knob" })]);
  listen(b, "click", () => {
    const next = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", next ? "true" : "false");
    onChange(next);
  });
  const row = h("div", { class: "rv-row" }, [h("span", { class: "rv-row-label", text: label }), b]);
  row.control = b;
  row.paint = (v) => b.setAttribute("aria-pressed", v ? "true" : "false");
  return row;
}

function segmented(options, value, onPick) {
  const wrap = h("div", { class: "rv-seg" });
  const paint = (v) => {
    for (const b of wrap.children) b.setAttribute("aria-pressed", b.dataset.value === v ? "true" : "false");
  };
  for (const opt of options) {
    const b = h("button", {
      class: "rv-seg-btn", text: opt.label,
      attrs: { type: "button", "aria-pressed": "false" },
      on: { click: () => { paint(opt.value); onPick(opt.value); } },
    });
    b.dataset.value = opt.value;
    wrap.appendChild(b);
  }
  paint(value);
  return wrap;
}

// ---------------------------------------------------------------- letter and word chips

function letterChip(ch, st) {
  const NS = "http://www.w3.org/2000/svg";
  const fed = Math.max(0, Math.min(1, (st && st.fed) || 0));
  const level = Math.max(0, Math.min(4, (st && st.level) || 0));
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 64 64");
  svg.setAttribute("class", "rv-chip-svg");

  const track = document.createElementNS(NS, "circle");
  track.setAttribute("cx", "32"); track.setAttribute("cy", "32"); track.setAttribute("r", "26");
  track.setAttribute("fill", "none"); track.setAttribute("stroke", P.grey); track.setAttribute("stroke-width", "5");
  svg.appendChild(track);

  const fill = document.createElementNS(NS, "circle");
  fill.setAttribute("cx", "32"); fill.setAttribute("cy", "32");
  fill.setAttribute("r", String(4 + 19 * fed));
  fill.setAttribute("fill", fed > 0 ? P.mint : "transparent");
  fill.setAttribute("opacity", "0.85");
  svg.appendChild(fill);

  if (level > 0) {
    const c = 2 * Math.PI * 26;
    const arc = document.createElementNS(NS, "circle");
    arc.setAttribute("cx", "32"); arc.setAttribute("cy", "32"); arc.setAttribute("r", "26");
    arc.setAttribute("fill", "none"); arc.setAttribute("stroke", P.lilacDeep);
    arc.setAttribute("stroke-width", "5"); arc.setAttribute("stroke-linecap", "round");
    arc.setAttribute("transform", "rotate(-90 32 32)");
    arc.style.strokeDasharray = c;
    arc.style.strokeDashoffset = String(c * (1 - level / 4));
    svg.appendChild(arc);
  }

  const text = document.createElementNS(NS, "text");
  text.setAttribute("x", "32"); text.setAttribute("y", "41");
  text.setAttribute("text-anchor", "middle");
  text.setAttribute("class", "rv-chip-letter");
  text.textContent = ch;
  svg.appendChild(text);

  if (st && st.hatched) {
    const wing = document.createElementNS(NS, "path");
    wing.setAttribute("d", "M48 14 C54 8 59 11 57 17 C59 14 60 20 54 21 C51 22 48 19 48 14 Z");
    wing.setAttribute("fill", letterHue(ch));
    wing.setAttribute("stroke", P.ink);
    wing.setAttribute("stroke-width", "1.5");
    svg.appendChild(wing);
  }

  const wrap = h("div", { class: "rv-chip" + (st && st.hatched ? " is-hatched" : "") });
  wrap.appendChild(svg);
  wrap.title = ch + ": level " + level + " of 4" + (st && st.hatched ? ", hatched" : "");
  return wrap;
}

function wordChip(word, st, i) {
  const earned = !!(st && st.stripe);
  return h("div", {
    class: "rv-word" + (earned ? " is-earned" : ""),
    text: displayWord(word),
    style: earned ? { background: rainbowAt(i / 16), borderColor: P.ink } : null,
  });
}

// ---------------------------------------------------------------- sections

// "reset today" clears the day's tally and pictures; the tree's keepsakes stay,
// so the Today line remembers (on this device only) where the clear happened.
const TODAY_CLEARED_KEY = savedWorldStorageKey("valley:today-cleared:v1");
function todayClearedAfter(day) {
  try { const mark = JSON.parse(localStorage.getItem(TODAY_CLEARED_KEY) || "null"); return mark?.day === day ? Number(mark.after) || 0 : 0; }
  catch (_) { return 0; }
}
function markTodayCleared() {
  try { localStorage.setItem(TODAY_CLEARED_KEY, JSON.stringify({ day: session.today(), after: Number(progress.get().journey?.plays) || 0 })); } catch (_) {}
}
function todayNow(galleryRows = []) {
  const day = session.today();
  return todayTally(progress.get(), day, galleryRows, todayClearedAfter(day));
}

function progressSection(refreshers) {
  const grid = h("div", { class: "rv-chips" });
  const namePractice = h("p", { class: "rv-note" });
  const words = h("div", { class: "rv-words" });
  const summary = h("p", { class: "rv-note" });
  let showAll = false;

  // The new Valley's writing room keeps its own record of her letters. Both are hers, so both count here.
  let written = null;
  const childName = () => settings.get().valleyProfile === 'veer' ? 'VEER' : 'RAYNA';
  const readNew = async () => { try { written = { name: await growth(childName()), letters: await letterStages(), flown: (await loadCrawl()).count }; paint(); } catch (_) { /* the older record still stands */ } };
  const paint = () => {
    const s = progress.get();
    const name = childName();
    const record = s.words[name];
    // lastStages (Dec 10) has the points stage between the dots and blank paper.
    const stages = Array.isArray(record?.lastStages);
    const labels = stages ? ['full line', 'thin line', 'dots', 'points only', 'blank paper'] : ['full line', 'thin line', 'dots', 'copied a model'];
    const seen = stages ? record.lastStages : record?.lastGuides;
    const mine = written?.name?.times ? written.name : null, now = Object.fromEntries((mine?.letters || []).map(l => [l.char, l.stage]));
    const help = ['full line', 'thin line', 'dots', 'points only', 'blank paper'];
    namePractice.textContent = mine
      ? name + ' written ' + mine.times + (mine.times === 1 ? ' time' : ' times') + ' in the new Valley, ' + mine.alone + ' with no hint. Next time each letter gets: ' + [...name].map(ch => ch + ' (' + (help[now[ch]] || help[0]) + ')').join(' · ')
      : seen
      ? 'Latest ' + name + ' · ' + seen.map((level, i) => name[i] + ' (' +
        (level === -1 ? 'shown how' : labels[level] || 'unrecorded') + ')').join(' · ')
      : 'Finish ' + name + ' with the unicorn to see the guide used for each letter.';
    const pool = showAll ? [...UPPER, ...LOWER, ...DIGITS] : UPPER;
    grid.textContent = "";
    for (const ch of pool) { const old = s.letters[ch], stage = written?.letters[ch]; grid.appendChild(letterChip(ch, stage > (old?.level || 0) ? { ...old, level: stage } : old)); }
    words.textContent = "";
    progress.WORDS.forEach((w, i) => words.appendChild(wordChip(w, s.words[w], i)));
    const hatched = Object.keys(s.letters).filter((k) => s.letters[k].hatched).length + (written?.flown || 0);
    const today = todayNow().letters;
    summary.textContent = hatched + " butterflies hatched, " + s.unicorn.stripes +
      " of " + progress.WORDS.length + " unicorn stripes, " + s.stickers.length + " stickers. " + today + (today === 1 ? " letter" : " letters") + " written today.";
  };
  refreshers.push(() => { paint(); void readNew(); });

  const more = btn("show lowercase and numbers", () => {
    showAll = !showAll;
    more.textContent = showAll ? "show capitals only" : "show lowercase and numbers";
    paint();
  }, "rv-btn-soft");

  paint();
  return card("Progress", [
    summary,
    shopMemoryLine(refreshers),
    doctorLine(refreshers),
    namePractice,
    grid,
    note("The ring is how much help she still gets (empty ring = thick guide, full ring = from memory). The green centre is how close that caterpillar is to hatching."),
    more,
    h("h3", { class: "rv-h3", text: "Words" }),
    words,
    note("A coloured word is a unicorn stripe she has won back."),
  ]);
}

// What she holds in memory at the ice cream counter, and her last five orders.
const SHOP_MARKS = { remembered: "remembered", peeked: "peeked", fixed: "fixed it", surprise: "surprise" };
const shopMark = (mark) => h("span", { class: "rv-shop-mark is-" + mark, attrs: { "aria-hidden": "true" } });
/** Doctor Rayna: what she does by herself now, and what her hearts are saving for. */
function doctorLine(refreshers) {
  const box = h("div", { class: "rv-doctor-progress" });
  const paint = async () => {
    let raw = null;
    try { raw = await db.get("kv", DOCTOR_KEY); } catch (_) {}
    box.replaceChildren(...doctorProgressWords(raw).map((text) => h("p", { class: "rv-note", text })));
  };
  refreshers.push(() => { void paint(); });
  void paint();
  return box;
}
function shopMemoryLine(refreshers) {
  const words = h("p", { class: "rv-note" });
  const coins = h("p", { class: "rv-note" });
  const hearts = h("p", { class: "rv-note" });
  const marks = h("span", { class: "rv-shop-marks", attrs: { role: "img" } });
  const legend = h("span", { class: "rv-shop-legend" }, Object.keys(SHOP_MARKS).flatMap((mark) => [shopMark(mark), document.createTextNode(SHOP_MARKS[mark])]));
  const recent = h("p", { class: "rv-note rv-shop-recent" }, [document.createTextNode("Last orders "), marks, legend]);
  // What each of the last five customers asked for and what she made, newest first.
  const orders = h("ol", { class: "rv-shop-orders" });
  const trace = h("details", { class: "rv-shop-trace" }, [h("summary", { text: "What they asked for and what she made" }), orders]);
  const swirlWords = (s) => s ? [s.flavor + " soft serve, " + s.coils + (s.coils === 1 ? " coil" : " coils")] : [];
  const dishWords = (d) => [...[d.base === "cone" ? "cone" : d.base, ...d.scoops].filter(Boolean).map((id) => id === "cone" ? "cone" : String(SHOP_LABELS[id] || id).toLowerCase()),
    ...swirlWords(d.swirl), ...(d.topping ? [String(SHOP_LABELS[d.topping] || d.topping).toLowerCase()] : [])].join(", ") || "nothing";
  let read = 0;
  const paint = async () => {
    const ticket = ++read;
    let memory = null, shop = null, visit = null, favs = null;
    try {
      [memory, shop, visit, favs] = await Promise.all([db.get("kv", SHOP_MEMORY_KEY), db.get("kv", SHOP_KEY), db.get("kv", SHOP_VISIT_KEY), db.get("kv", SHOP_FAVORITES_KEY)]);
    } catch (_) {}
    // Favourites: known by heart, and on the way (made right, not yet asked by heart).
    const f = cleanShopFavorites(favs), favDish = (id) => shopGuestName(id) + "’s " + dishWords(SHOP_FAVORITES[id]);
    const learning = Object.keys(f.made).filter((id) => !f.known.includes(id));
    hearts.hidden = !f.known.length && !learning.length;
    hearts.textContent = (f.known.length ? "Knows by heart: " + f.known.map(favDish).join("; ") + ". " : "") +
      (learning.length ? "Learning favourites: " + learning.map((id) => shopGuestName(id) + (f.made[id] >= SHOP_BY_HEART ? " (asked by heart next time)" : " (made right " + f.made[id] + " of " + SHOP_BY_HEART + ")")).join(", ") + "." : "");
    if (ticket !== read) return;
    const m = cleanMemory(memory), served = Number(shop?.served) || 0;
    // The same rung the shop would put her on (an older save has other numbers).
    const level = served ? restoredShopMemory(memory, served, session.today(), Date.now()).level : m.level ?? 0;
    words.textContent = "Ice cream shop: " + memoryWords(level).toLowerCase() +
      (easyTonight(m, session.today()) ? ". Easy tonight is on." : ".");
    // The tip jar: coins come only from customers served right (first time or fixed).
    const v = cleanShopVisit(visit), plural = (n, one) => n + " " + one + (n === 1 ? "" : "s");
    coins.hidden = v.start == null;
    const item = nextShopItem(v), has = SHOP_ITEMS.filter((it) => v.owned.includes(it.id)).map((it) => it.name.toLowerCase());
    coins.textContent = "Tip jar: " + plural(v.jar, "coin") + " in this line of " + v.size + ". " +
      (item ? "Saving for " + item.name.toLowerCase() + ": " + Math.min(v.bank, item.cost) + " of " + item.cost + " coins. "
        : "Saved: " + plural(v.bank, "coin") + ". ") +
      (has.length ? "The shop has " + has.join(", ") + ". " : "") + plural(v.lines, "line") + " of customers finished.";
    marks.textContent = "";
    recent.hidden = !m.results.length;
    marks.setAttribute("aria-label", m.results.map((mark) => SHOP_MARKS[mark]).join(", ") + ", newest last");
    for (const mark of m.results) marks.append(shopMark(mark));
    orders.textContent = "";
    trace.hidden = !m.log.length;
    for (const row of [...m.log].reverse()) {
      orders.append(h("li", { text: shopGuestName(row.guest) + " asked for " + dishWords(row.asked) + ". She made " +
        dishWords(row.made) + (row.fixed ? ". Fixed it after looking again." : row.matched ? ". Right." : ". A surprise.") + (row.favorite ? " (Their favourite.)" : "") }));
    }
  };
  refreshers.push(() => { void paint(); });
  void paint();
  return h("div", { class: "rv-shop-memory" }, [words, coins, hearts, recent, trace]);
}

/** Ice cream orders stay small and on screen for tonight only. */
function easyTonightRow() {
  const row = toggle("Easy tonight", false, async (on) => {
    try {
      const m = cleanMemory(await db.get("kv", SHOP_MEMORY_KEY));
      m.easy = on ? session.today() : "";
      await db.put("kv", SHOP_MEMORY_KEY, m);
      refreshers.forEach((f) => { try { f(); } catch (_) {} });
    } catch (_) {
      row.paint(!on);
      status.textContent = "Easy tonight could not be saved on this device. Try again.";
    }
  });
  const status = note("Ice cream orders stay small and stay on screen. Turns itself off tomorrow.");
  (async () => {
    try { row.paint(easyTonight(cleanMemory(await db.get("kv", SHOP_MEMORY_KEY)), session.today())); } catch (_) {}
  })();
  return [row, status];
}

export function toyPhotoSection(refreshers = []) {
  let disposed = false, revision = 0, candidate = null, saving = false, selectedFile = null, crop = 'whole', rotation = 0;
  let decodeTail = Promise.resolve();
  const status = h("p", { class: "rv-note", attrs: { role: "status" }, text: "Choose a JPEG, PNG or still WebP, then preview it before adding. Nothing is uploaded." });
  const input = h("input", { attrs: { type: "file", accept: "image/jpeg,image/png,image/webp", "aria-label": "Choose a toy photo" } });
  const preview = h("img", { class: "rv-big-img", attrs: { alt: "Preview of the toy picture you selected", hidden: true } });
  const clearPreview = () => { candidate = null; preview.hidden = true; preview.removeAttribute('src'); };
  const paintControls = () => {
    add.disabled = saving || !candidate; input.disabled = saving;
    cancel.disabled = saving || !selectedFile;
    whole.disabled = square.disabled = rotate.disabled = saving || !selectedFile;
    whole.setAttribute('aria-pressed', String(crop === 'whole')); square.setAttribute('aria-pressed', String(crop === 'square'));
  };
  const prepare = async () => {
    const file = selectedFile, mode = crop, turns = rotation, ticket = ++revision, admission = photoImportTicket();
    clearPreview(); paintControls(); if (!file) { status.textContent = "Choose a toy picture to preview."; return; }
    status.textContent = "Preparing a smaller local preview…";
    // At most one decode per open card. Retired queued selections do no work.
    const work = decodeTail.then(() => disposed || ticket !== revision ? null : prepareToyPhoto(file, { crop: mode, rotation: turns, ticket: admission }));
    decodeTail = work.catch(() => undefined);
    try {
      const ready = await work;
      if (!ready || disposed || ticket !== revision) return;
      candidate = ready; preview.src = ready.png; preview.hidden = false;
      status.textContent = mode === 'square' ? "Check the center-square crop before adding. It may leave out the edges." : "Check the whole picture before adding it to the game.";
    } catch (error) { if (!disposed && ticket === revision) status.textContent = error.message || "This picture could not open."; }
    finally { if (!disposed && ticket === revision) paintControls(); }
  };
  const whole = btn("Preview whole picture", () => { if (!saving && selectedFile) { crop = 'whole'; void prepare(); } }, "rv-btn-soft");
  const square = btn("Preview center square", () => { if (!saving && selectedFile) { crop = 'square'; void prepare(); } }, "rv-btn-soft");
  const rotate = btn("Turn picture clockwise", () => { if (!saving && selectedFile && !disposed) { rotation = (rotation + 1) % 4; void prepare(); } }, "rv-btn-soft");
  const add = btn("Add this toy picture", async () => {
    if (!candidate || saving || disposed) return;
    saving = true; paintControls();
    try {
      const result = await addToyPhoto(candidate);
      if (disposed) return;
      clearPreview(); selectedFile = null; input.value = '';
      status.textContent = result.persistent ? "Toy picture added. Choose it from Pictures in the toy activities." : "Toy picture is here for now. Device saving is unavailable; it may disappear when this page closes.";
      for (const refresh of refreshers) { try { refresh(); } catch {} }
    } catch (error) { if (!disposed) status.textContent = error.message || "The picture could not be added. Your existing pictures are unchanged."; }
    finally { saving = false; if (!disposed) paintControls(); }
  }, "rv-btn-go");
  const cancel = btn("Cancel preview", () => {
    if (saving) return;
    revision++; clearPreview(); selectedFile = null; input.value = ''; paintControls();
    status.textContent = "Preview canceled. No picture was added.";
  }, "rv-btn-soft");
  paintControls();
  listen(input, 'change', () => { if (!saving && !disposed) { selectedFile = input.files?.[0] || null; crop = 'whole'; rotation = 0; void prepare(); } });
  cleanups.push(() => { disposed = true; revision++; candidate = null; selectedFile = null; preview.removeAttribute('src'); });
  return card("Toy pictures", [note("Parent choice only. JPEG/PNG/still WebP up to 8 MB; HEIC is not supported. Choose whole-picture or center-square preview, and turn it if needed, before Add. The smaller copy omits the original filename and photo metadata. Pictures stay on this device unless you explicitly export a backup."), input, preview, h('div', {class:'rv-btn-row'}, [whole, square, rotate]), h('div', {class:'rv-btn-row'}, [add, cancel]), status]);
}

function gallerySection(refreshers) {
  const grid = h("div", { class: "rv-gallery" });
  const empty = note("Loading saved pictures…");
  let overlay = null;
  let disposed = false, read = 0, shown = 6;
  const more = btn("Show more pictures", () => { shown += 60; void paint(); }, "rv-btn-soft");
  more.hidden = true;
  const rowLabel = (row) => row?.kind === "toy-photo" ? "Toy picture" : row && row.kind === PLAY_STAGE_POSTCARD_KIND ? "Story stage postcard" : String(row && row.id || "Picture");

  const close = () => { if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay); overlay = null; };

  const open = (row) => {
    close();
    const label = rowLabel(row);
    const img = h("img", { class: "rv-big-img", attrs: { src: row.png, alt: label } });
    // Deleting her picture asks first, like reset today and erase everything.
    const actions = h("div", { class: "rv-btn-row" });
    const showActions = () => {
      actions.textContent = "";
      actions.append(
        btn("export png", () => gallery.exportPNG(row.key), "rv-btn-go"),
        btn("delete this one", () => {
          actions.textContent = "";
          actions.append(
            h("span", { class: "rv-confirm-text", text: "Delete this picture for good? Export it first if you want to keep a copy." }),
            btn("yes, delete it", async () => { await gallery.remove(row.key); close(); paint(); }, "rv-btn-warn"),
            btn("keep it", showActions, "rv-btn-soft"),
          );
        }, "rv-btn-soft"),
        btn("close", close, "rv-btn-soft"),
      );
    };
    showActions();
    overlay = h("div", { class: "rv-overlay", attrs: { role:"dialog", "aria-modal":"true", "aria-label":"Saved picture preview" }, on: { click: (e) => { if (e.target === overlay) close(); } } }, [
      h("div", { class: "rv-card rv-overlay-card" }, [
        h("h2", { class: "rv-h2", text: label + ", " + row.day }),
        img,
        actions,
      ]),
    ]);
    document.body.appendChild(overlay);
    cleanups.push(close);
  };

  const paint = async () => {
    if (disposed) return;
    const currentRead = ++read;
    grid.setAttribute("aria-busy", "true");
    const rows = await gallery.list();
    if (disposed || currentRead !== read) return;
    grid.textContent = "";
    grid.setAttribute("aria-busy", "false");
    empty.textContent = "Pictures and kept story scenes will show up here.";
    empty.style.display = rows.length ? "none" : "";
    more.hidden = rows.length <= shown;
    more.textContent = "Show more pictures (" + Math.max(0, rows.length - shown) + ")";
    for (const row of rows.slice(0, shown)) {
      const label = rowLabel(row);
      const thumb = h("button", {
        class: "rv-thumb", attrs: { type: "button", title: label + " " + row.day },
        on: { click: () => open(row) },
      }, [h("img", { attrs: { src: row.png, alt: label } })]);
      grid.appendChild(thumb);
    }
  };
  cleanups.push(() => { disposed = true; read++; close(); });
  refreshers.push(paint);
  paint();
  return card("Newest pictures", [empty, grid, more, note("Tap one to see it big, save it to the tablet or delete it.")]);
}

function sessionSection() {
  const s = settings.get();
  const value = h("p", { class: "rv-value" });
  const slider = h("input", {
    class: "rv-slider",
    attrs: { type: "range", min: "0", max: "60", step: "1", value: String(settings.playMinutes(s)), "aria-label": "Play time in minutes" },
  });
  const startSession = async (stillCurrent) => {
    await settings.set({ sessionMinutes: Number(slider.value) });
    if (!stillCurrent()) return false;
    // A fresh session starts on the map, including after a reload. Saved artwork
    // lives separately and remains available in its activity and the gallery.
    await resume.save({ screen: "map", params: {}, strokes: [] });
    if (!stillCurrent()) return false;
    session.startNewSession();
    return await routerApi?.go?.("map", {}, { dir: "right" });
  };
  const start = btn("Start play", () => starter.play(false), "rv-btn-go");
  const again = btn("Play again", () => starter.play(false), "rv-btn-go");
  const immersiveStatus = h("p", { class: "rv-note", attrs: { role: "status" } });
  const fullScreenStart = btn("Start full screen play", () => starter.play(true), "rv-btn-go");
  const starter = playStart({
    enter: enterFullscreen, standalone: isStandalone, start: startSession,
    available: () => !document.hidden && !routerApi?.isMoving?.(),
    report: (phase) => {
      const opening = phase === 'opening';
      if (opening || phase === 'settled') { start.disabled = opening; fullScreenStart.disabled = opening; slider.disabled = opening; }
      if (opening) immersiveStatus.textContent = 'Opening play…';
      if (phase === 'unavailable') immersiveStatus.textContent = 'Full screen is unavailable here. Use Start play, or open the game from your Home Screen. All play still works in the browser.';
      if (phase === 'error') immersiveStatus.textContent = 'Play could not start. Please try again. Your saved pictures have not been deleted.';
      if (phase === 'canceled') immersiveStatus.textContent = 'Play was canceled. Tap Start play when ready.';
      if (phase === 'ready') immersiveStatus.textContent = '';
    },
  });
  cleanups.push(() => starter.destroy());
  const exitFullScreen = btn("Leave full screen", async () => {
    const result = await exitFullscreen();
    immersiveStatus.textContent = result.exited
      ? "Full screen is off. Your saved work stays here."
      : "The browser is still in full screen. Use its exit control or try again. Your saved work stays here.";
  });
  exitFullScreen.hidden = !fullscreenElement();
  listen(document, "fullscreenchange", () => { exitFullScreen.hidden = !fullscreenElement(); });
  listen(document, "webkitfullscreenchange", () => { exitFullScreen.hidden = !fullscreenElement(); });
  const paint = () => {
    const m = Number(slider.value);
    value.textContent = m === 0 ? "Timer off" : "Break after " + m + (m === 1 ? " minute" : " minutes");
    again.textContent = m ? "Play again for " + m + (m === 1 ? " minute" : " minutes") : "Play again with timer off";
    start.textContent = m === 0 ? "Start play without a timer" : "Start " + m + "-minute play";
  };
  const change = async () => {
    paint();
    await settings.set({ sessionMinutes: Number(slider.value) });
    session.reset();
  };
  listen(slider, "input", paint);
  listen(slider, "change", change);
  const presets = h("div", { class: "rv-timer-presets", attrs: { "aria-label": "Play time presets" } },
    Array.from({ length: 13 }, (_, i) => i * 5).map(minutes => btn(minutes === 60 ? "1 hour" : minutes ? minutes + " min" : "Off", () => {
      slider.value = String(minutes);
      void change();
    })));
  paint();
  const box = card("Session", [
    value, slider, presets, start, fullScreenStart, exitFullScreen, immersiveStatus,
    note("Full screen hides browser controls where supported. It does not lock the device's Home button, system gestures or app switching. Grown-up settings includes Leave full screen; Esc also exits where supported."),
    note("Coming back to the game in a browser tab shows one big Play button over Rayna's place. One tap continues and asks for full screen; if the browser says no, play simply carries on in the window."),
    note("Only one copy of the game plays at a time, so saved play stays protected. A second one shows the butterfly and a round arrow: tap the arrow to play there instead, and the first one steps aside. While the game is opening you see the butterfly; a slow or failed start retries by itself, and a round arrow appears after about 10 seconds if you want to retry sooner."),
    h("details", { class: "rv-device-help" }, [
      h("summary", { text: "Keep play in one app: parent device setup" }),
      note("iPad: Settings → Accessibility → Guided Access. Set a parent passcode, open the game, then triple-click the top button or the older iPad's Home button and choose Start. Keep Touch enabled. End through the button shortcut and parent authentication. Apple says iPadOS18 and earlier uses a double-click for pausing; button/options wording varies by version."),
      note("Android: Settings → Security (or Security & location) → Advanced → App pinning. Open the game, open Overview, tap the app icon and Pin. Unpin with the device's gesture or Back/Overview combination and parent PIN. Samsung wording may differ; search Settings for Pin app."),
      note("An installed Home Screen app gives the cleanest presentation on supported trusted HTTPS/localhost addresses. Ordinary home Wi-Fi HTTP is online browser play; it cannot install this game's offline worker."),
    ]),
    note("Automatic breaks are off by default. To turn them on, choose a preset or slide to any whole minute from 1 to 60. The timer lets the current stroke or short action finish. Choose Off for unlimited play."),
    note("Choosing a duration restarts the clock. Time away from the screen counts. Refreshing keeps the timer or the break. To play again now, hold the gold Hold to unlock button for just over a second, answer the sum and tap Play again. After an hour away or a new play day the clock starts fresh."),
    btn("Take a break with Mama now", async () => {
      session.lockForBreak({ manual: true });
      await routerApi?.go?.("mama-break", { sessionEnd: true });
    }, "rv-btn-go"),
  ]);
  return { box, value, again };
}

// Saves what is open, then reopens the page in another saved world. Nothing is
// moved between worlds. A Home Screen copy also remembers the choice for its next
// cold start (saved-world.js), so a retry link without an address lands there too.
let switchingWorld = false;
const LOAD_AFTER_SWITCH_KEY = "valley:load-backup-after-switch";
async function openSavedWorld(world, { report = () => {}, loadBackupThere = false } = {}) {
  if (switchingWorld || !world || world.id === savedWorld.id || SAVED_WORLDS[world.id] !== world) return false;
  switchingWorld = true;
  report("Saving current play before opening the other world…");
  try {
    await flushSavedPlayWrites();
    const storage = await db.flushTemporaryWrites();
    if (!storage.persistent) throw new Error("Current play is temporary. Keep this page open, save a backup at the top of Grown-ups, and retry storage before switching.");
    rememberHomeScreenWorld(world.id);
    if (loadBackupThere) {
      try { sessionStorage.setItem(LOAD_AFTER_SWITCH_KEY, JSON.stringify({ world: world.id, at: Date.now() })); } catch (_) {}
    }
    location.assign(savedWorldLink(location.href, world.id, { muted: settings.get().muted }));
    return true;
  } catch (error) {
    report(error?.message || "The other world could not be opened. Current play is still here.");
    switchingWorld = false;
    return false;
  }
}

/** True once, in the world a refused backup asked for, right after that switch. */
function takeLoadAfterSwitch() {
  try {
    const raw = sessionStorage.getItem(LOAD_AFTER_SWITCH_KEY);
    if (!raw) return false;
    const record = JSON.parse(raw);
    if (record?.world !== savedWorld.id) return false;
    sessionStorage.removeItem(LOAD_AFTER_SWITCH_KEY);
    return Date.now() - Number(record.at) < 30 * 60 * 1000;
  } catch (_) { return false; }
}

function playSection() {
  const s = settings.get();
  const worldStatus = h("p", { class: "rv-note", attrs: { role: "status" }, text: `Open now: ${savedWorld.label}.` });
  const worldButtons = Object.values(SAVED_WORLDS).map(world => {
    const button = btn(`Open ${world.label}`, async () => {
      if (switchingWorld || world.id === savedWorld.id) return;
      worldButtons.forEach(item => { item.disabled = true; });
      const opened = await openSavedWorld(world, { report: text => { worldStatus.textContent = text; } });
      if (!opened) worldButtons.forEach((item, index) => { item.disabled = Object.values(SAVED_WORLDS)[index].id === savedWorld.id; });
    });
    button.disabled = world.id === savedWorld.id;
    return button;
  });
  const regionRows = [];
  const regions = [
    ["meadow", "Unicorn meadow (words)"],
    ["stories", "Stories and the day book"],
    ["bridge", "Rainbow bridge (drawing)"],
    ["treehouse", "Veer's treehouse"],
    ["grandma", "Ba's house"],
    ["discovery", "Discovery glade (play and notice)"],
  ].map(([key, label]) => {
    const row = toggle(label, s.regions[key] !== false, async (v) => {
      const saved = await settings.set({ regions: { [key]: v } });
      for (const item of regionRows) item.row.paint(saved.regions[item.key] !== false);
    });
    regionRows.push({ key, row });
    return row;
  });
  // One switch per activity inside a place (work order item 5, Nov 16 2026).
  const activityChoices = settings.activityChoices();
  const activityLabels = [
    ["next-music", "Music treehouse"],
    ["fire-rescue", "Elephant fire engine"],
    ["toy-till", "Toy machine"],
    ["discovery", "Puzzles"],
    ["treehouse", "Scrapbook"],
    ["town-tracks", "Town (trains and roads)"],
    ["water-garden", "Water garden"],
    ["play-stage", "Play stage"],
    ["doctor", "Doctor Rayna"],
    ["animal-friends", "Chellar the cat"],
    ["rolling-run", "Rolling hill"],
    ["river-run", "River"],
    ["toy-workshop", "Toy workshop"],
    ["build-lab", "Build a bridge"],
    ["picnic", "Café and picnic"],
    ["ice-cream-shop", "Ice cream shop"],
    ["music-band", "Music band (the older room)"],
    ["picture-post", "Picture mail"],
    ["boo-hollow", "Ghost friends"],
  ];
  const activities = activityLabels.filter(([key]) => isPreviewRouteEnabled(key)).map(([key, label]) => toggle(label, activityChoices[key] !== false,
    (v) => settings.set({ activities: { [key]: v } })));
  // A place switch also hides the activities that live in that place: say which.
  for (const { key, row } of regionRows) {
    const hidden = activityLabels.filter(([route]) => isPreviewRouteEnabled(route) && route !== key && settings.activityRegion(route) === key).map(([, name]) => name);
    if (!hidden.length) continue;
    const hint = "Off also hides " + (hidden.length > 1 ? hidden.slice(0, -1).join(", ") + " and " + hidden.at(-1) : hidden[0]) + ".";
    row.querySelector(".rv-row-label").append(h("span", { class: "rv-row-hint", text: hint }));
    row.control.setAttribute("aria-label", row.control.getAttribute("aria-label") + ". " + hint);
  }
  activities.push(toggle("Old Valley only, cat friend: the older full corner (move things, keep corners, garden visits) instead of hide and seek",
    s.catCornerFull === true, (v) => settings.set({ catCornerFull: v })));
  activities.push(toggle("Family street outside Ba's house (old Valley only, folded away Dec 9): when on, Ba's window leads out to it",
    s.familyStreet === true, (v) => settings.set({ familyStreet: v })));

  const h3 = (text) => h("h3", { class: "rv-h3", text });
  // The same controls as before, each made once, handed to the part of the page it belongs to.
  return {
    soundOff: toggle("Sound off", !!s.muted, (v) => settings.set({ muted: v, hush: false })),
    pens: [
      h3("What can draw"),
      segmented([{ value: "both", label: "finger, stylus or Pencil" }, { value: "pen", label: "Apple Pencil only" }],
        s.penOnly ? "pen" : "both", (v) => settings.set({ penOnly: v === "pen" })),
      note("With Pencil only, a finger can still press and tap things, but only the pen draws, so a resting hand never does. For a Crayon, run Test a new pen first: it says whether this iPad sees it as a pen. A rubber-tipped stylus counts as a finger and will not draw."),
    ],
    hand: [
      h3("Which hand"),
      segmented([{ value: "right", label: "right hand" }, { value: "left", label: "left hand" }],
        s.handedness, (v) => settings.set({ handedness: v })),
    ],
    easy: easyTonightRow(),
    worldStatus,
    worlds: card("Saved worlds", [
      worldStatus,
      h("div", { class: "rv-btn-row" }, worldButtons),
      note("Rayna and Veer have separate drawings, toys, scenes, progress and timers in their saved worlds on this browser. In a browser tab an ordinary old link still opens Shared earlier play. A Home Screen icon added from this game opens Rayna’s saved world. Existing work stays there; nothing is moved or guessed to belong to either child."),
      parentShareLinks(),
      note("Use the address of the chosen world when reopening or sharing this build. A different device or address keeps its own local saves. Family recordings stay in the world where they were recorded; built-in narration remains available in every world."),
      note(savedWorld.id === "shared"
        ? "Shared earlier play is preserved here. Choose Rayna’s saved world or Veer’s saved world above for separate play. Choosing a child opens that child’s own saves; it does not rename or move these earlier creations."
        : `${valleyProfile(s.valleyProfile).title} uses its own saved world. Existing Rayna narration stays the same.`),
    ]),
    places: card("Places and activities", [
      h3("Places to visit"), ...regions,
      h3("Activities"),
      note("Some activities start switched off while they are rebuilt as simpler toys. Switch any of them back on here; an activity also needs its place switched on above."),
      ...activities,
    ]),
    hard: card("How much help", [
      h3("Learning support"),
      segmented([
        { value: "explore", label: "explore" },
        { value: "grow", label: "grow" },
        { value: "challenge", label: "challenge" },
      ], s.learningLevel, (v) => settings.set({ learningLevel: v })),
      note("Explore gives the most modeling. Grow fades help gradually. Challenge offers less help, while the guide still stays warm and available."),
      h3("Letters to practise"),
      segmented([
        { value: "upper", label: "capitals" },
        { value: "upper+lower", label: "capitals and small" },
        { value: "all", label: "letters and numbers" },
      ], s.pool, (v) => settings.set({ pool: v })),
    ]),
    looks: card("Looks", [
      toggle("Calmer motion (fewer particles)", !!s.reducedMotion, (v) => settings.set({ reducedMotion: v })),
      toggle("Dark drawing paper", !!s.darkPaper, (v) => settings.set({ darkPaper: v })),
      toggle("Halloween decorations (October 15 to November 3)", !s.halloweenOff, (v) => settings.set({ halloweenOff: !v })),
      toggle("Christmas decorations (December 1 to January 1)", !s.christmasOff, (v) => settings.set({ christmasOff: !v })),
    ]),
  };
}

function soundSection() {
  const s = settings.get();
  const rows = [
    ["volume", "All sound", s.volume],
    ["musicVolume", "Background music", s.musicVolume],
    ["effectsVolume", "Effects & instruments", s.effectsVolume],
    ["voiceVolume", "Voices", s.voiceVolume],
  ].map(([key, label, initial]) => {
    const value = h("span", { class: "rv-volume-value" });
    const slider = h("input", {
      class: "rv-slider",
      attrs: { type: "range", min: "0", max: "1", step: "0.05", value: String(initial), "aria-label": label },
    });
    const paint = () => { value.textContent = Math.round(Number(slider.value) * 100) + "%"; };
    listen(slider, "input", paint);
    listen(slider, "change", () => settings.set({ [key]: Number(slider.value) }));
    paint();
    return h("div", { class: "rv-volume-row" }, [
      h("div", { class: "rv-volume-label" }, [h("span", { text: label }), value]), slider,
    ]);
  });
  return card("Sound", rows.concat([
    note("Background music changes the valley soundtrack. Effects & instruments changes taps, chimes and Music Band notes. All sound lowers everything. These choices are saved on this tablet; Voices includes family recordings and the guide."),
  ]));
}

function recorder() {
  recorderPromise ??= import("../audio/recorder.js").catch(() => {
    recorderPromise = null;
    return null;
  });
  return recorderPromise;
}

function narrationReviewSection() {
  let alive = true, loading = false, loaded = false, loadMessage = "";
  const controls = new Map();
  const status = h("p", { class: "rv-note", attrs: { role: "status", "aria-live": "polite" } });
  const rows = h("div", { class: "rv-listening-rows" });
  const stop = btn("Stop preview", () => player.stop(), "rv-btn-soft");
  const details = h("details", { class: "rv-listening-details" }, [
    h("summary", { text: "Review names and guidance" }),
    note("Tap a sample to check the built-in guides on this device. Family recordings still take priority during play."),
    status, stop, rows,
  ]);
  const paint = (state) => {
    if (!alive) return;
    const blocked = state.muted || state.gain === 0;
    let message = state.muted
      ? "Sound off is on. Turn it off at the top of Grown-ups to hear a preview."
      : state.gain === 0 ? "Raise All sound and Voices, under Volume, motion and decorations, to hear a preview."
        : state.phase === "loading" ? "Preparing the selected preview..."
          : state.phase === "playing" ? "Playing the selected preview. Tap Stop preview to end it."
            : state.reason === "unavailable" ? "That clip could not play on this device. Tap Play to try again."
              : state.reason === "recording-missing" ? "That family line has no recording now."
                : "Tap Play to hear one sample. Nothing plays automatically.";
    if (loadMessage) message += " " + loadMessage;
    status.textContent = message;
    stop.disabled = !state.activeKey;
    for (const [key, button] of controls) {
      const active = state.activeKey === key;
      button.disabled = blocked;
      button.textContent = active ? "Stop" : "Play";
      button.setAttribute("aria-pressed", String(active));
      button.setAttribute("aria-label", (active ? "Stop " : "Play ") + button.dataset.label);
    }
  };
  const player = createParentListeningPlayer({ onState: paint });
  parentListeningPlayer = player;
  cleanups.push(() => {
    alive = false;
    player.dispose();
    if (parentListeningPlayer === player) parentListeningPlayer = null;
  });
  refreshers.push(() => player.refresh());
  listen(details, "toggle", async () => {
    if (!details.open) { player.stop("collapsed"); return; }
    if (loaded || loading) return;
    loading = true; loadMessage = "Checking the bundled samples..."; paint(player.snapshot());
    try {
      const entries = await loadNarrationReview();
      if (!alive) return;
      player.setEntries(entries);
      rows.textContent = "";
      for (const entry of entries) {
        const play = btn("Play", () => {
          if (player.snapshot().activeKey === entry.key) player.stop();
          else player.play(entry.key);
        }, "rv-btn-soft rv-listening-play");
        play.dataset.label = entry.label;
        controls.set(entry.key, play);
        rows.appendChild(h("div", { class: "rv-listening-row" }, [
          h("div", { class: "rv-listening-copy" }, [
            h("strong", { text: entry.label }), h("p", { text: entry.text }),
          ]), play,
        ]));
      }
      loaded = entries.length > 0;
      loadMessage = entries.length ? entries.length + " bundled samples checked." : "The bundled samples are unavailable here. Close and reopen to retry.";
    } catch (_) {
      if (!alive) return;
      loadMessage = "The bundled samples could not be checked. Close and reopen to retry.";
    } finally {
      loading = false;
      if (alive) paint(player.snapshot());
    }
  });
  paint(player.snapshot());
  return card("Narration review", [details], "rv-listening-card");
}

// The short lists share the regular hold, preview, import and delete controls.
// A reader filter only changes which cards are visible, never a recording ID.
function voiceList(title, intro, items, gujarati = false) {
  const list = h("div", { class: "rv-voice-rows rv-first-rows" });
  const total = h("span", { class: "rv-fold-hint" });
  const status = h("p", { class: "rv-note", attrs: { role: "status" } });
  const position = h("span", { attrs: { "aria-live": "polite" } });
  let current = 0, all = false, reader = "";
  const selected = () => Array.from(list.children).filter(row => !reader || row.dataset.owner === reader);
  const show = index => {
    const cards = selected();
    current = Math.max(0, Math.min(index, cards.length - 1));
    for (const row of list.children) row.hidden = true;
    cards.forEach((row, i) => { row.hidden = !all && i !== current; });
    previous.disabled = all || !current;
    next.disabled = all || current >= cards.length - 1;
    position.textContent = all ? cards.length + " lines" : (current + 1) + " of " + cards.length;
    expand.textContent = all ? "One at a time" : "Show all";
    status.textContent = "";
  };
  const resume = () => show(firstUnrecorded(selected()));
  const previous = btn("Back", () => show(current - 1), "rv-btn-soft");
  const next = btn("Next", () => show(current + 1));
  const expand = btn("Show all", () => { all = !all; show(current); }, "rv-btn-soft");
  const filter = gujarati ? segmented([
    { value: "", label: "Both" }, { value: "grandma", label: "Ba" }, { value: "grandpa", label: "Dada" },
  ], reader, value => { reader = value; resume(); }) : null;
  if (filter) {
    filter.setAttribute("role", "group");
    filter.setAttribute("aria-label", "Whose Gujarati lines to show");
  }
  const box = h("details", { class: "rv-fold rv-voice-group rv-first-voices " + (gujarati ? "rv-gujarati" : items === LAUGHS ? "rv-laughs" : "rv-english") }, [
    h("summary", {}, [h("span", { class: "rv-fold-title", text: title }), total]),
    h("div", { class: "rv-fold-body" }, [
      note(intro), filter,
      h("div", { class: "rv-btn-row" }, [previous, position, next, expand]),
      status, list,
    ]),
  ]);
  box.open = gujarati;
  const count = () => {
    total.textContent = list.querySelectorAll(".is-saved").length + " of " + items.length + " recorded";
  };
  return { list, box, status, resume, count };
}

function familyScript(spec, state) {
  const { speaker, reading, meaning, check } = spec.family;
  return h("div", { class: "rv-voice-label rv-family-script" }, [
    h("strong", { text: SPEAKER_LABELS[speaker] + " · " + spec.place }), state,
    h("span", { class: "rv-voice-title", text: spec.label, attrs: { lang: /[\u0A80-\u0AFF]/.test(spec.label) ? "gu" : "hi" } }),
    h("span", { class: "rv-reading", text: reading }),
    h("span", { class: "rv-meaning", text: meaning }),
    check ? h("strong", { class: "rv-check", text: check }) : null,
  ]);
}

function voicesSection(refreshers) {
  let disposed = false, paintSerial = 0, rowHolds = [];
  const retireHolds = () => { rowHolds.forEach(hold => hold.destroy()); rowHolds = []; };
  cleanups.push(() => { disposed = true; paintSerial++; retireHolds(); });
  listen(document, 'visibilitychange', () => { if (document.hidden) rowHolds.forEach(hold => hold.cancel()); });
  listen(window, 'blur', () => rowHolds.forEach(hold => hold.cancel()));
  let speaker = "grandma";
  const rows = h("div", { class: "rv-voice-groups" });
  // Sixty lines in a row are not a list anyone reads: one row per place they are heard.
  const HELLO = "Hello, praise and her name";
  const openGroups = new Set([HELLO]);
  const firstKeys = new Set(FIRST_VOICES.map(line => line.key()));
  const gujarati = voiceList("ગુજરાતી · Ba and Dada",
    "Choose a reader or take turns. Hold to record, release to save on this device, then tap Next. Say it the way you do at home.",
    GUJARATI_VOICES, true);
  const english = voiceList("Better in a voice she knows",
    "The game already says these. Anyone in the family can say them instead, and she hears that voice from then on. Hold to record, release to save here on this device, then tap Next.",
    FIRST_VOICES);
  const laughs = voiceList("Family laughs",
    "Hold to catch one little laugh, then let go and tap play. About a second is plenty. The game uses just the start when that person laughs. Save a backup to keep the full recording.",
    LAUGHS);
  const shortLists = [gujarati, english, laughs];
  const status = h("p", { class: "rv-note" });

  const paintRows = async () => {
    const visit = ++paintSerial; retireHolds();
    const mod = await recorder();
    if (disposed || visit !== paintSerial) return;
    rows.textContent = "";
    const familyLines = otherFamilyVoices(speaker);
    const records = speaker === 'guide' ? [] : speaker === 'grandpa'
      ? familyLines : [...familyLines, ...VOICE_KEYS];
    // Keep the shared prompts in one place. A new take uses the same
    // local preview, replace and delete controls as every family line.
    if (speaker === 'guide') {
      for (const [key, text] of Object.entries({ ...COUNTER_LINES, ...VALLEY_LINES })) {
        if (firstKeys.has(key) || /^(mkt_price$|mkt_cart_|cat_gone$)/.test(key)) continue;
        const place = key.startsWith("cat_") ? "Cookie mystery" : key.startsWith("fire_") ? "Fire rescue"
          : key === "story_party_who" ? "Birthday" : key.startsWith("rg_") ? "Rangoli" : "";
        if (!place && !(key in COUNTER_LINES)) continue;
        records.push({ key: () => key, place, label: place ? text : (key.startsWith('mkt_') ? 'Shop · ' : key.startsWith('party_') ? 'Parties · ' : 'Writing · ') + text });
      }
    }
    const groups = new Map();
    const groupOf = (name) => {
      if (groups.has(name)) return groups.get(name);
      const list = h("div", { class: "rv-voice-rows" }), says = h("span", { class: "rv-fold-hint" });
      const box = h("details", { class: "rv-fold rv-voice-group" }, [h("summary", {}, [h("span", { class: "rv-fold-title", text: name }), says]), h("div", { class: "rv-fold-body" }, [list])]);
      box.open = openGroups.has(name);
      box.addEventListener("toggle", () => { if (box.open) openGroups.add(name); else openGroups.delete(name); });
      const group = { box, list, count: () => { says.textContent = list.querySelectorAll(".is-saved").length + " of " + list.children.length + " recorded"; } };
      groups.set(name, group);
      if (name === HELLO) rows.prepend(box); else rows.append(box);
      return group;
    };
    const ready = [], mainStatus = status;
    for (const group of shortLists) group.list.textContent = "";
    for (const spec of [...GUJARATI_VOICES, ...FIRST_VOICES, ...LAUGHS, ...records]) {
      const key = spec.key(speaker);
      const who = spec.owner || storeSpeaker(key, speaker);
      const full = typeof spec.label === "function" ? spec.label(speaker) : spec.label;
      const placed = /^(Ba’s house|Mandir|Halloween|Shop|Writing)(?: ·|:) (.+)$/.exec(full);
      const label = placed ? placed[2] : full;
      const group = spec.owner ? laughs : spec.first ? english : GUJARATI_VOICES.includes(spec) ? gujarati
        : groupOf(spec.place || (placed ? placed[1] : HELLO));
      const status = group.status || mainStatus;
      const dot = h("span", { class: "rv-rec-dot" });
      const state = h("span", { class: "rv-voice-state", text: "" });
      const recBtn = h("button", {
        class: "rv-btn rv-btn-rec", attrs: { type: "button" },
      }, [dot, h("span", { text: "hold to record" })]);
      const playBtn = btn("play", async () => {
        const player = parentListeningPlayer;
        if (!player) return;
        await player.playRecording(() => db.get("voices", who + "/" + key), who + "/" + key);
        const result = player.snapshot();
        status.textContent = result.muted ? "Sound off is on. Turn it off at the top of Grown-ups to hear a recording."
          : result.gain === 0 ? "Raise All sound and Voices, under Volume, motion and decorations, to hear a recording."
            : result.reason === "recording-missing" ? "That line has no recording now."
              : result.reason === "unavailable" ? "That recording could not play on this device."
                : "Recording previews stop when you leave Parent or switch sound off.";
      }, "rv-btn-soft");
      const delBtn = btn("delete", async () => {
        if (parentListeningPlayer?.snapshot().activeKey === "recording:" + who + "/" + key) parentListeningPlayer.stop();
        const m = await recorder();
        if (m && m.deleteRecording) { try { await m.deleteRecording(who, key); } catch (_) {} }
        refreshRow();
      }, "rv-btn-soft");
      const importInput = h("input", {
        class: "rv-file",
        attrs: { type: "file", accept: ".webm,.mp3,.m4a,.mp4,.ogg,.wav,audio/webm,audio/mpeg,audio/mp4,audio/ogg,audio/wav" },
      });
      listen(importInput, "change", async () => {
        const file = importInput.files && importInput.files[0];
        if (!file) return;
        try {
          await importVoiceFile(file, who, key);
          status.textContent = "Saved on this device. Your next backup will include this recording.";
        } catch (err) {
          status.textContent = (err && err.message) || "That audio file could not be imported.";
        }
        importInput.value = "";
        refreshRow();
      });
      const importBtn = btn("import audio", () => importInput.click(), "rv-btn-soft");

      const hold = recordingHold({
        limit: MAX_RECORD_MS,
        start: async (stillHeld) => {
          parentListeningPlayer?.stop("recording");
          const m = await recorder();
          if (!m?.startRecording) throw new Error("Recording is not available on this device.");
          if (!stillHeld() || disposed || visit !== paintSerial || document.hidden) throw new Error("Recording canceled.");
          return m.startRecording(who, key);
        },
        report: (phase, error) => {
          if (disposed || visit !== paintSerial) return;
          recBtn.classList.toggle('is-recording', phase === 'recording');
          if (phase === 'pending') status.textContent = "Keep holding while the microphone opens.";
          if (phase === 'recording' || phase === 'idle') status.textContent = '';
          if (phase === 'error') status.textContent = error?.message || "Recording could not finish.";
          if (phase === 'saved') refreshRow();
        },
      });
      rowHolds.push(hold);
      listen(recBtn, 'pointerdown', event => {
        if (event.button > 0 || document.hidden) return;
        event.preventDefault(); void hold.begin(event.pointerId);
      });
      listen(recBtn, 'pointerup', event => { void hold.finish(event.pointerId, true); });
      listen(recBtn, 'keydown', event => {
        if (![' ', 'Enter'].includes(event.key) || event.repeat || document.hidden) return;
        event.preventDefault(); void hold.begin('keyboard');
      });
      listen(recBtn, 'keyup', event => {
        if (![' ', 'Enter'].includes(event.key)) return;
        event.preventDefault(); void hold.finish('keyboard', true);
      });
      listen(recBtn, 'blur', () => hold.cancel());
      for (const name of ['pointercancel', 'pointerleave', 'lostpointercapture'])
        listen(recBtn, name, event => { void hold.finish(event.pointerId, false); });

      const refreshRow = async () => {
        const m = await recorder();
        let has = false;
        if (m && m.hasRecording) { try { has = await Promise.resolve(m.hasRecording(who, key)); } catch (_) {} }
        state.textContent = has ? "saved" : "not recorded";
        state.classList.toggle("is-saved", !!has);
        playBtn.disabled = !has;
        delBtn.disabled = !has;
        group.count();
      };
      if (group.resume) ready.push(refreshRow()); else refreshRow();

      group.list.appendChild(h("div", { class: "rv-voice-row", attrs: { "data-voice-key": key, "data-owner": who } }, [
        spec.family ? familyScript(spec, state) : h("div", { class: "rv-voice-label" }, [
          h("span", { class: "rv-voice-title", text: label }),
          state,
          spec.first ? h("span", { class: "rv-first-hint", text: spec.first.who + " · " + spec.first.hint })
            : !spec.owner && isShared(key) ? h("span", { class: "rv-voice-state", text: "shared line" }) : null,
        ]),
        h("div", { class: "rv-btn-row" }, [recBtn, playBtn, importBtn, delBtn]),
        importInput,
      ]));
      group.count();
    }
    await Promise.all(ready);
    if (disposed || visit !== paintSerial) return;
    for (const group of shortLists) group.resume();
    if (!mod) status.textContent = "Recording is not available on this device.";
    else if (micMessage) status.textContent = micMessage;
  };

  const tabs = h("div", { class: "rv-seg" });
  const paintTabs = () => {
    for (const b of tabs.children) b.setAttribute("aria-pressed", b.dataset.value === speaker ? "true" : "false");
  };
  for (const s of SPEAKERS) {
    const b = h("button", {
      class: "rv-seg-btn", text: SPEAKER_LABELS[s], attrs: { type: "button", "aria-pressed": "false" },
      on: { click: () => { speaker = s; paintTabs(); paintRows(); } },
    });
    b.dataset.value = s;
    tabs.appendChild(b);
  }
  const shared = btn('Shop, writing and other prompts', () => {
    speaker = 'guide';
    paintTabs();
    paintRows();
  }, 'rv-btn-soft');
  const syncShared = () => shared.setAttribute('aria-pressed', String(speaker === 'guide'));
  listen(tabs, 'click', syncShared);
  listen(shared, 'click', syncShared);
  syncShared();
  paintTabs();
  paintRows();
  refreshers.push(paintRows);

  const preferred = (settings.get().voices || {}).preferred || "auto";
  const prefer = segmented(
    [{ value: "auto", label: "anyone" }].concat(SPEAKERS.map((s) => ({ value: s, label: SPEAKER_LABELS[s] }))),
    preferred, (v) => settings.set({ voices: { preferred: v } }),
  );

  return card("Voices", [
    gujarati.box, english.box, laughs.box,
    note("More lines, including the kite roof, are under each speaker below. Hold to record for up to ten seconds or import family audio under 5 MB in WebM, MP3, M4A, OGG or WAV."),
    tabs, shared, rows, status,
    h("h3", { class: "rv-h3", text: "Whose voice does Rayna hear first" }),
    prefer,
    note("Only the recording you choose plays. A shared line plays whoever recorded it. A family line stays that person’s own. Save a new private backup after recording to keep a copy of their voice."),
  ], "rv-card-wide");
}

function pwaSection() {
  const value = h("p", { class: "rv-value", text: "Checking this launch..." });
  const detail = note("");
  const openedBuild = note("Opened build: checking...");
  const offlineBuild = note("Offline build: checking...");
  const buildDetail = note("");
  let disposed = false;
  let busy = false;
  let mod = null;
  let buildCheck = 0;
  let buildAbort = null;
  const retry = btn("retry offline setup", async () => {
    if (busy || disposed) return;
    busy = true;
    retry.disabled = true;
    value.textContent = "Retrying offline setup";
    detail.textContent = "Keep this page connected while the game downloads.";
    try {
      mod = mod || await import("../pwa.js");
      if (disposed) return;
      paint(await mod.retryRegistration());
    } catch (_) {
      unavailable();
    } finally {
      busy = false;
      if (!disposed) retry.disabled = false;
    }
  });
  retry.hidden = true;
  const status = h("p", { class: "rv-note", attrs: { role: "status" } });
  const check = btn("Check for updates", async () => {
    if (busy || disposed || check.disabled) return;
    busy = true;
    check.disabled = true;
    status.textContent = "Checking for updates…";
    try {
      const cap = await mod.checkForUpdate();
      busy = false;
      paint(cap);
    } catch (_) {
      busy = false;
      if (disposed) return;
      check.disabled = false;
      status.textContent = "Couldn’t check. Connect to Wi-Fi and try again.";
    }
  });
  check.hidden = true;
  function unavailable() {
    if (disposed) return;
    value.textContent = "Offline status unavailable";
    detail.textContent = "Play can continue while connected. Retry setup before relying on offline play.";
    retry.hidden = false;
    if (mod) refreshBuild();
    else {
      openedBuild.textContent = "Opened build: unavailable";
      offlineBuild.textContent = "Offline build: unavailable";
      buildDetail.textContent = "Build identities could not be confirmed. Offline readiness is shown above.";
    }
  }
  function paint(cap) {
    if (disposed) return;
    retry.hidden = cap.offlineReady || !cap.secureContext || !cap.serviceWorkerSupported ||
      ["registration-deferred", "registering", "installing", "activating"].includes(cap.reason);
    retry.disabled = busy;
    check.hidden = !cap.offlineReady || typeof mod?.checkForUpdate !== "function";
    check.disabled = busy || ["checking", "downloading", "ready"].includes(cap.updateStatus);
    status.textContent = check.hidden ? "" : ({
      checking: "Checking for updates…",
      checked: "No new download found.",
      downloading: "Downloading the update. Stay connected, then return to the Valley map.",
      ready: "Update ready. Go back to the Valley map to open it.",
      failed: "Update didn’t finish. The saved game still works. Check Wi-Fi and try again.",
    })[cap.updateStatus] || "";
    if (cap.offlineReady) {
      value.textContent = "Offline ready";
      detail.textContent = "Updates open on the Valley map when the download is ready.";
    } else if (!cap.secureContext) {
      value.textContent = "Online-only on this address";
      detail.textContent = "Ordinary Wi-Fi HTTP cannot install offline support. Use localhost on this computer or a trusted HTTPS address on the tablet.";
    } else if (!cap.serviceWorkerSupported) {
      value.textContent = "Offline mode unavailable";
      detail.textContent = "This browser does not support offline setup. Play can continue while connected.";
    } else if (["registration-failed", "registration-unavailable", "installation-failed", "initialization-failed"].includes(cap.reason)) {
      value.textContent = "Offline setup did not finish";
      detail.textContent = "Play can continue while connected. Retry the download before relying on offline play.";
    } else {
      value.textContent = ["installing", "activating"].includes(cap.reason) ? "Downloading offline play" : "Offline setup is starting";
      detail.textContent = "Keep this page connected until it says Offline ready.";
    }
    refreshBuild();
  }
  async function refreshBuild() {
    if (disposed || !mod) return;
    const check = ++buildCheck;
    buildAbort?.abort();
    buildAbort = typeof AbortController === "function" ? new AbortController() : null;
    try {
      const identity = typeof mod.buildIdentity === "function"
        ? await mod.buildIdentity({ signal: buildAbort?.signal })
        : { reason: "legacy", openedBuild: null, offlineBuild: null };
      if (disposed || check !== buildCheck) return;
      openedBuild.textContent = "Opened build: " + (identity.openedBuild || "unavailable");
      offlineBuild.textContent = "Offline build: " + (identity.offlineBuild || "unavailable");
      if (identity.openedBuild && identity.offlineBuild) {
        buildDetail.textContent = identity.openedBuild === identity.offlineBuild
          ? "This page and offline play use the same build."
          : "This page and offline play use different builds. Reopening the game will use the offline build.";
      } else if (identity.reason === "legacy") {
        buildDetail.textContent = "Build reporting is unavailable in this opened version.";
      } else if (identity.reason === "uncontrolled") {
        buildDetail.textContent = "This online page's build could not be confirmed. A new opening can use the offline build once the browser controls it.";
      } else if (["lan-http", "insecure-context", "unsupported"].includes(identity.reason)) {
        buildDetail.textContent = "Build identities are unavailable on this online-only address or browser.";
      } else if (identity.offlineBuild) {
        buildDetail.textContent = "This page's build could not be confirmed. Offline readiness is shown above.";
      } else if (identity.openedBuild) {
        buildDetail.textContent = "This page's build is confirmed; the offline build could not be confirmed.";
      } else {
        buildDetail.textContent = "Build identities could not be confirmed. Offline readiness is shown above.";
      }
    } catch (_) {
      if (disposed || check !== buildCheck) return;
      openedBuild.textContent = "Opened build: unavailable";
      offlineBuild.textContent = "Offline build: unavailable";
      buildDetail.textContent = "Build identities could not be confirmed. Offline readiness is shown above.";
    }
  }
  cleanups.push(() => { disposed = true; buildCheck++; buildAbort?.abort(); });
  cleanups.push(busOn("pwa:capability", paint));
  (async () => {
    try {
      mod = await import("../pwa.js");
      if (disposed) return;
      paint(await mod.capabilities());
    } catch (_) { unavailable(); }
  })();
  return card("App and offline", [value, detail, check, status, openedBuild, offlineBuild, buildDetail, retry]);
}

function todaySection(refreshers) {
  const lines = h("ul", { class: "rv-today" });
  const detail = h("p", { class: "rv-note" });
  const actions = h("div", { class: "rv-btn-row" });
  let read = 0;
  const paint = async () => {
    const ticket = ++read;
    let rows = [], fresh = { words: [], lines: [] };
    try { rows = await gallery.list(session.today()); } catch (_) {}
    try { fresh = await gatherToday(); } catch (_) {}
    if (ticket !== read) return;
    // The new rooms first, then what the old rooms' tally adds. A word is said once.
    const t = todayNow(rows), old = todayDetail({ ...t, words: t.words.filter((word) => !fresh.words.includes(word)) });
    const grew = [t.hatches && t.hatches + (t.hatches === 1 ? " butterfly hatched." : " butterflies hatched."), t.stripes && t.stripes + (t.stripes === 1 ? " unicorn stripe won back." : " unicorn stripes won back.")].filter(Boolean);
    const all = [...fresh.lines, ...(old.match(/[^.]+\./g) || []).map((text) => text.trim()), ...grew];
    lines.replaceChildren(...all.map((text) => h("li", { text })));
    detail.textContent = all.length ? "" : "Nothing yet today.";
    detail.hidden = !!all.length;
  };
  const reset = () => {
    actions.textContent = "";
    actions.appendChild(btn("reset today", () => {
      actions.textContent = "";
      actions.appendChild(h("span", { class: "rv-confirm-text", text: "Clear today's tally and today's drawings?" }));
      actions.appendChild(btn("yes, clear today", async () => {
        try { await progress.resetToday(); }
        catch {
          reset();
          actions.appendChild(note("Could not clear today. The tally and pictures were kept."));
          return;
        }
        markTodayCleared(); reset(); paint(); refreshers.forEach(f => f());
      }, "rv-btn-warn"));
      actions.appendChild(btn("keep it", reset, "rv-btn-soft"));
    }, "rv-btn-soft"));
  };
  refreshers.push(() => { void paint(); });
  void paint();
  reset();
  return [card("Today", [lines, detail], "rv-card-today"), card("Reset today", [actions,
    note("Clears today's tally and today's pictures only. Earlier days and her tree keepsakes stay. The tally counts her name and words as well as the caterpillar garden.")])];
}

// Saving a backup is one tap at the top of Grown-ups; loading one, and Start over, are in the
// Backups row. `temporary` goes to the very top whenever this device is not keeping her play.
function dataSection(refreshers) {
  const status = h("p", { class: "rv-note", attrs: { role: "status" } });
  const wipeStatus = h("p", { class: "rv-note", attrs: { role: "status" } });
  // A backup from another saved world: offer to open that world, where it loads.
  const offer = h("div", { class: "rv-btn-row", attrs: { hidden: "" } });
  const offerWorld = (id) => {
    offer.textContent = "";
    offer.hidden = !id;
    if (!id) return;
    const target = SAVED_WORLDS[id];
    offer.append(btn(`Open ${target.label} to load it`, async () => {
      offer.querySelectorAll("button").forEach(b => { b.disabled = true; });
      const opened = await openSavedWorld(target, { loadBackupThere: true, report: text => { status.textContent = text; } });
      if (opened) status.textContent = `Opening ${target.label}. Then open Grown-ups again (hold the gear). Backups will be open: choose load a backup with the same file.`;
      else offer.querySelectorAll("button").forEach(b => { b.disabled = false; });
    }, "rv-btn-go"));
  };
  const comeToLoad = takeLoadAfterSwitch();
  if (comeToLoad) status.textContent = `${savedWorld.label} is open now. Tap load a backup, then choose the backup file, and pick the same file again.`;

  // The button at the top of the page and the one in the Backups row say the same thing.
  const topStatus = h("p", { class: "rv-note", attrs: { role: "status" } });
  mirror(status, topStatus);
  const doExport = async () => {
    status.textContent = "Preparing the backup…";
    try {
    const backup = await buildBackup();
    const blob = backupDownloadBlob(backup);
    const url = URL.createObjectURL(blob);
    const a = h("a", { attrs: { href: url, download: "valley-" + savedWorld.id + "-" + session.today() + ".json" }, style: { display: "none" } });
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(url); }, 4000);
    status.textContent = (backup.leftOut?.length ? "The backup left out unreadable parts of " + backup.leftOut.join(", ") + ". The originals are still here. " : "") +
      "Backup download started. Check that the JSON file finished downloading." +
      (backup.voices?.length ? ` It includes ${backup.voices.length} family recording${backup.voices.length === 1 ? "" : "s"}. Keep it private and save a copy off this device.` : "");
    } catch (error) {
      status.textContent = "A complete backup could not be prepared. Keep the game open. " + (error?.message || "Please retry.");
    }
  };

  // Reopening would discard a quota overlay. Allow only recovery actions
  // until a retry has made it durable. This card is outside the inert screen.
  function recoverCommittedPlay() {
    const result = note("");
    const saveCopy = btn("save a backup", async () => {
      await doExport(); result.textContent = status.textContent;
    }, "rv-btn-go");
    const retry = btn("retry storage", async () => {
      retry.disabled = true;
      try {
        if ((await db.flushTemporaryWrites()).persistent) { location.reload(); return; }
      } catch { /* keep the recovery controls available */ }
      result.textContent = "Storage is still unavailable. Keep this page open and save a backup.";
      retry.disabled = false;
    }, "rv-btn-soft");
    const panel = h('div', { class: 'rv-parent', attrs: { role: 'alertdialog', 'aria-label': 'Save before reopening' } });
    panel.append(card('Save before reopening', [
      note('The saved play changed. A room could not reopen and some changes are still temporary. Keep this page open.'),
      h('div', { class: 'rv-btn-row' }, [saveCopy, retry]), result,
    ]));
    Object.assign(panel.style, { position: 'fixed', inset: '0', background: '#fff8e9', zIndex: '9999', overflow: 'auto', padding: '8vh 6vw' });
    document.body.appendChild(panel);
    cleanups.push(() => panel.remove());
    saveCopy.focus();
  }
  const file = h("input", { class: "rv-file", attrs: { type: "file", accept: "application/json,.json" } });
  listen(file, "change", async () => {
    const f = file.files && file.files[0];
    if (!f) return;
    let reopening = false;
    offerWorld(null);
    rootEl?.setAttribute('inert', '');
    let committed = false;
    try {
      const obj = await readBackupFile(f);
      const result = await restoreBackup(obj);
      committed = true;
      const storage = await db.flushTemporaryWrites();
      status.textContent = (result.restoredAreas ? "Loaded the picnic recovery copy. Other play was kept." : "Loaded the backup.") +
        (!storage.persistent ? " Storage is temporary. Keep this page open, save a backup, and retry storage before closing it." : result.reloadRecommended ? " Reopening the game…" : "");
      if (result.refreshFailed && !storage.persistent) {
        reopening = true;
        recoverCommittedPlay();
      } else if (result.refreshFailed) {
        status.textContent = "Loaded the backup. Some rooms could not be refreshed. Reopening the game…";
      } else if (!result.refreshFailed) refreshers.forEach((fn) => fn());
      if (storage.persistent && result.reloadRecommended && typeof location !== "undefined") {
        reopening = true;
        setTimeout(() => location.reload(), result.refreshFailed ? 4000 : 500);
      }
    } catch (error) {
      // Keep diagnostics local. A generic message cannot distinguish a bad file
      // from a browser/storage failure when a valid backup is being restored.
      console.warn("[backup] restore failed", error);
      const capacity = {
        'file-unreadable': 'This file could not be opened. Choose the downloaded backup again.',
        'picnic-enjoyed-by': 'This backup has an invalid food-tasting record.',
        'tables-full': 'This picnic backup has too many kept tables.',
        'gardens-full': 'This garden backup has too many kept gardens.',
        'papers-full': 'This picture-message backup has too many unfinished papers.',
        'letters-full': 'This picture-message backup has too many sent envelopes.',
        capacity: 'This picnic backup is too large.',
      };
      if (committed) {
        status.textContent = "Loaded the backup. Keep this page open until the game can confirm storage.";
        if (db.status().persistent && typeof location !== "undefined") {
          reopening = true;
          status.textContent = "Loaded the backup. Reopening the game…";
          setTimeout(() => location.reload(), 4000);
        } else { reopening = true; recoverCommittedPlay(); }
      } else if (error?.code === "backup-world-mismatch" && Object.prototype.hasOwnProperty.call(SAVED_WORLDS, error.world)) {
        status.textContent = `This backup is from ${SAVED_WORLDS[error.world].label}, and ${savedWorld.label} is open here. Nothing was changed.`;
        offerWorld(error.world);
      } else {
        const message = error?.code ? (capacity[error.code] || error.message) : /too large/.test(error?.message || "") ? error.message : "That file was not a usable Rayna’s Valley backup.";
        status.textContent = /\bwas kept\b|has not been changed|stays here/.test(message) ? message : message + " Existing play was kept.";
      }
    }
    if (!reopening) rootEl?.removeAttribute('inert');
    file.value = "";
  });
  // Loading replaces this world's play, so it is never one tap from the top:
  // the first tap only explains, the second opens the file picker.
  const loadRow = h("div", { class: "rv-btn-row", attrs: { hidden: "" } });
  const closeLoad = () => { loadRow.hidden = true; loadRow.textContent = ""; importBtn.disabled = false; };
  const importBtn = btn("load a backup", () => {
    importBtn.disabled = true;
    loadRow.textContent = "";
    loadRow.append(
      h("span", { class: "rv-confirm-text", text: `Loading a backup replaces the play in ${savedWorld.label} and any matching recordings. Other recordings stay here. Save a backup first if you want to keep today’s.` }),
      btn("choose the backup file", () => { closeLoad(); file.click(); }, "rv-btn-warn"),
      btn("cancel", closeLoad, "rv-btn-soft"),
    );
    loadRow.hidden = false;
  }, "rv-btn-soft");

  const wipeWrap = h("div", { class: "rv-btn-row" });
  const wipeReset = () => {
    wipeWrap.textContent = "";
    wipeWrap.appendChild(btn("erase everything", () => {
      wipeWrap.textContent = "";
      wipeWrap.appendChild(h("span", { class: "rv-confirm-text", text: "This erases saved play history and creations." }));
      wipeWrap.appendChild(btn("continue", () => {
        wipeWrap.textContent = "";
        wipeWrap.appendChild(h("span", { class: "rv-confirm-text", text: "Really erase all saved play and creations?" }));
        wipeWrap.appendChild(btn("yes, erase it all", async () => {
          rootEl?.setAttribute('inert', '');
          let erased = false, reopening = false;
          try {
            const result = await eraseSavedPlay();
            erased = true;
            const storage = await db.flushTemporaryWrites();
            wipeStatus.textContent = storage.persistent ? "Saved play and creations were erased. Recorded voices and parent choices were kept. Reopening the game…" : "Start over is temporary because storage is unavailable. Keep this page open and retry storage before closing it. Recorded voices and parent choices were kept.";
            if (storage.persistent && typeof location !== "undefined") {
              reopening = true;
              setTimeout(() => location.reload(), 700);
            } else if (result.refreshFailed) {
              reopening = true;
              recoverCommittedPlay();
            }
          } catch {
            wipeStatus.textContent = erased ? "Start over finished. Keep this page open until storage can be confirmed." : "Could not erase saved play. Nothing was erased.";
          } finally {
            wipeReset();
            if (!reopening) rootEl?.removeAttribute('inert');
          }
        }, "rv-btn-warn"));
        wipeWrap.appendChild(btn("cancel", wipeReset, "rv-btn-soft"));
      }, "rv-btn-warn"));
      wipeWrap.appendChild(btn("cancel", wipeReset, "rv-btn-soft"));
    }, "rv-btn-soft"));
  };
  wipeReset();
  // A blocked room can coexist with healthy persistent storage in the others.
  const readWarning = note("Some saved play could not be read. Those rooms are resting. Close and reopen the game to keep saving.");
  const isolatedWarning = note("This is temporary play. The game could not open her saves. They are safe. Close the game all the way and open it again. Anything made just now won't be kept.");
  const quotaWarning = note("Saving on this device is not working right now, so new play is only kept while this page stays open. Save a backup, then try storage again.");
  const temporary = h("div", { class: "rv-storage-temporary", attrs: { hidden: "" } }, [readWarning, isolatedWarning, quotaWarning]);
  const temporaryStatus = h("p", { class: "rv-note", attrs: { role: "status" } });
  const retryStorage = btn("retry storage", async () => {
    const storage = await db.flushTemporaryWrites();
    temporaryStatus.textContent = status.textContent = storage.persistent ? "Temporary changes are now saved on this device." : "Storage is still unavailable. Keep this page open and save a backup before closing it.";
    refreshers.forEach(fn => fn());
  }, "rv-btn-soft");
  const saveNow = btn("save a backup", doExport, "rv-btn-go");
  const saveFile = btn("save a backup", doExport, "rv-btn-go");
  const quickSave = btn("Save a backup", doExport, "rv-btn-go rv-save-private");
  temporary.append(h("div", { class: "rv-btn-row" }, [saveNow, retryStorage]), temporaryStatus);
  const paintStorage = () => {
    const storage = db.status();
    readWarning.hidden = !storage.blockedReads;
    const away = storage.isolated || storage.lost;
    isolatedWarning.hidden = !away;
    saveNow.hidden = quickSave.hidden = saveFile.hidden = away;
    if (away) temporaryStatus.textContent = '';
    quotaWarning.hidden = storage.persistent || away;
    retryStorage.hidden = away || storage.persistent;
    temporary.hidden = storage.persistent && !storage.blockedReads;
  };
  refreshers.push(paintStorage);
  cleanups.push(busOn("storage:dropped", paintStorage));
  paintStorage();

  const backups = card("Backups", [
    h("p", { class: "rv-value", text: `Open now: ${savedWorld.label}.` }),
    h("div", { class: "rv-btn-row" }, [saveFile, importBtn]),
    loadRow, file, status, offer,
    note("The .json file includes this world’s play history, drawings, drafts, parent choices and family recordings. In Safari tap Download and look in Files → Downloads. Save a private copy somewhere safe off this device. The game uploads nothing."),
    homeScreenMoveCard({ today: session.today() }),
  ], "rv-card-backups");
  const startOver = card("Start over", [
    wipeWrap, wipeStatus,
    note("Erases this saved world’s play history and creations. Recorded voices and parent choices stay. Save a backup first if you might want them back."),
  ]);
  quickSave.appendChild(h("span", { class: "rv-row-hint", text: "Includes family recordings" }));
  return { backups, startOver, temporary, quickSave, topStatus, comeToLoad };
}

function performanceSection() {
  const fps = h("span", { class: "rv-stat-value", text: "-" });
  const dropped = h("span", { class: "rv-stat-value", text: "-" });
  const worst = h("span", { class: "rv-stat-value", text: "-" });
  const long = h("span", { class: "rv-stat-value", text: "-" });

  const stat = (label, node) => h("div", { class: "rv-stat" }, [node, h("span", { class: "rv-stat-label", text: label })]);

  const paint = () => {
    if (typeof document !== "undefined" && document.hidden) return;
    const s = perf.stats();
    const l = perf.longTasks();
    fps.textContent = s.samples ? String(s.fps) : "-";
    dropped.textContent = String(s.dropped);
    worst.textContent = s.samples ? s.worstMs + " ms" : "-";
    long.textContent = l.supported ? String(l.count) : "not measured";
  };

  perf.startFrameMonitor();
  paint();
  const id = setInterval(paint, 1000);
  timers.push(id);

  return card("Performance", [
    h("div", { class: "rv-stats" }, [
      stat("frames per second", fps),
      stat("dropped frames (1 min)", dropped),
      stat("worst frame", worst),
      stat("long tasks (1 min)", long),
    ]),
    note("The game requests Wake Lock while playing where supported. The browser may decline it, including on low battery; device sleep remains controlled by your settings."),
  ]);
}

// ---------------------------------------------------------------- the screen

let rootEl = null;
let hostEl = null;
let backFn = null;
const refreshers = [];

function ensureStylesheet() {
  if (typeof document === "undefined") return;
  const href = new URL("../../css/parent.css", import.meta.url).href;
  for (const link of document.querySelectorAll('link[rel="stylesheet"]')) {
    if (link.href === href || /parent\.css(\?|$)/.test(link.getAttribute("href") || "")) return;
  }
  document.head.appendChild(h("link", { attrs: { rel: "stylesheet", href } }));
}

function goBack() {
  if (session.isBreakLocked()) { routerApi?.go?.("mama-break", { sessionEnd: true }); return; }
  if (typeof backFn === "function") { backFn(); return; }
  // Never routerApi.back() from here: that asks this page how to go back, and round it goes.
  if (routerApi && routerApi.go) { void routerApi.go("map", {}, { dir: "right" }); }
}

// Same drawing as the game's Home icon (router.js ICONS.home).
const HOME_ICON = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 27 32 8 56 27M15 24v31h34V24M26 55V38h12v17"/></svg>';

function build() {
  // The game's own Home button (mint circle, house, "Home"), pinned top left while the
  // page scrolls, so a child who lands here by chance can always get back out.
  const back = h("button", {
    class: "btn btn--mint rv-home-back", attrs: { type: "button", "aria-label": "back to the valley", title: "Back to the valley" },
    on: { click: goBack },
  }, [h("span", { class: "control-caption", text: "Home" })]);
  back.insertAdjacentHTML("afterbegin", HOME_ICON);
  const head = h("header", { class: "rv-head" }, [
    back,
    h("div", {}, [
      h("h1", { class: "rv-h1", text: "Grown-ups" }),
      h("p", { class: "rv-head-world", text: `Open now: ${savedWorld.label}.` }),
    ]),
  ]);
  const data = dataSection(refreshers), play = playSection(), time = sessionSection(), app = pwaSection();
  const [today, resetToday] = todaySection(refreshers);
  const onTop = { onCleanup: fn => cleanups.push(fn) };

  // First what she has been doing, then the few things used most. Everything else is one row
  // each below, closed, with its own state on it, so the page can be read at a glance on a phone.
  const quick = h("nav", { class: "rv-quick", attrs: { "aria-label": "Used most" } }, [
    btn("What’s new", () => openNews(rootEl)),
    btn("Record a voice", () => openFold("voices")),
    data.quickSave,
    btn("All settings", () => rootEl?.querySelector(".rv-folds")?.scrollIntoView({ block: "start", behavior: settings.get().reducedMotion ? "auto" : "smooth" }), "rv-btn-soft"),
  ]);
  const timer = h("div", { class: "rv-row" }, [h("span", { class: "rv-row-label" }, [document.createTextNode("Break timer"), h("span", { class: "rv-row-hint" })]), btn("change", () => openFold("time"), "rv-btn-soft rv-btn-small")]);
  mirror(time.value, timer.querySelector(".rv-row-hint"));
  const switches = card("Switches", [play.soundOff, timer, ...whereSheLands(), ...play.pens, ...play.hand, h("h3", { class: "rv-h3", text: "Ice cream shop" }), ...play.easy]);
  const growth=growthSection(refreshers);
  void db.getStrict('kv',RECOVERY_KEY).then(rows=>{
    if (rows?.length) growth.prepend(h('p',{class:'rv-note',text:'Some earlier play could not be read. The original is still saved on this device.'}));
  }).catch(()=>{});
  const top = h("div", { class: "rv-top" }, [
    h("div", { class: "rv-col" }, [growth, today, gallerySection(refreshers)]),
    h("div", { class: "rv-col" }, [newsSection(), switches]),
  ]);

  const group = (title, rows) => h("section", { class: "rv-fold-group" }, [h("h2", { class: "rv-h2", text: title }), ...rows]);
  const folds = h("div", { class: "rv-folds" }, [
    group("Learning and voices", [
      fold("letters", "Letters and words", "How much help each one still gets", progressSection(refreshers)),
      fold("voices", "Family voices", "Record a line or a family laugh", [voicesSection(refreshers), narrationReviewSection()]),
      fold("endings", "Funny endings", "Watch them all and mark the good ones", endingsSection()),
      fold("toys", "Add a toy photo", "Your own toys in the toy games", toyPhotoSection(refreshers)),
    ]),
    group("Play", [
      fold("time", "Play time and full screen", time.value, time.box),
      fold("places", "Places and activities", "Turn rooms on or off", play.places),
      fold("help", "How much help", "Learning support, letters to practise", play.hard),
      fold("sound", "Volume, motion and decorations", "Music, voices, dark paper, Christmas", [soundSection(), play.looks]),
      fold("seasons", "See another season", "Kite month, Halloween, any day", seasonSection({ flush: flushSavedPlayWrites })),
    ]),
    group("This iPad", [
      fold("backups", "Backups and starting over", "Save, load, move to the Home Screen", [data.backups, resetToday, data.startOver]),
      fold("worlds", "Rayna’s, Veer’s and shared play", play.worldStatus, play.worlds),
      fold("app", "Updates and offline play", app.querySelector(".rv-value"), app),
      // A new pen's two-minute test (Dec 18).
      fold("pen", "Test a new pen", "Crayon Check, two minutes", crayonCheckSection({ penOnly: () => !!settings.get().penOnly, ...onTop })),
      fold("speed", "How smoothly it runs", "Frames, for troubleshooting", performanceSection()),
    ]),
  ]);
  const page = h("div", { class: "rv-parent", attrs: { "data-screen": "parent" } }, [head, data.temporary, quick, data.topStatus, top, folds]);
  // A parent who has just held the lock and answered the sum already
  // knows why they're here. Do not bury a new session in a settings fold.
  if (session.isBreakLocked()) {
    const restart = h("div", { class: "rv-restart" }, [
      time.again, btn("Change play time", () => openFold("time"), "rv-btn-soft"),
    ]);
    quick.before(restart);
  }
  if (data.comeToLoad) timers.push(setTimeout(() => openFold("backups"), 60));
  return page;
}

/** The newest change she can go and play, and the way to the whole list. */
function newsSection() {
  const [latest] = CHANGES;
  return card("What’s new", [
    h("p", { class: "rv-value", text: latest.title }),
    h("p", { class: "rv-news-play", text: latest.play }),
    h("div", { class: "rv-btn-row" }, [btn("See everything new", () => openNews(rootEl), "rv-btn-soft")]),
    note("Updated " + whenText(BUILT_AT) + "."),
  ]);
}

/** Which Valley Home goes to. The same choice as the signs in the game (js/next/pref.js). */
function whereSheLands() {
  if (!nextHomeAvailable()) return [];
  return [
    h("h3", { class: "rv-h3", text: "Where she lands" }),
    segmented([{ value: "new", label: "new Valley" }, { value: "old", label: "old Valley" }],
      nextHomeOn() ? "new" : "old", (v) => setNextHome(v === "new")),
    note("Both keep all her play. She can also go across with the signs in the game."),
  ];
}

export function mount(host, params) {
  hostEl = host || document.body;
  ensureStylesheet();
  backFn = params && typeof params.onBack === "function" ? params.onBack : null;
  rootEl = build();
  hostEl.appendChild(rootEl);
  hostEl.setAttribute("data-screen", "parent");

  const off = busOn("progress:changed", () => refreshers.forEach((f) => { try { f(); } catch (_) {} }));
  cleanups.push(off);

  // Fill in anything that was not loaded before the corner was opened.
  (async () => {
    try {
      if (!settings.isLoaded()) await settings.load();
      if (!progress.isLoaded()) await progress.load();
      refreshers.forEach((f) => { try { f(); } catch (_) {} });
    } catch (_) {}
  })();
  return rootEl;
}

export function unmount() {
  while (timers.length) { const t = timers.pop(); clearInterval(t); clearTimeout(t); }
  while (cleanups.length) { try { cleanups.pop()(); } catch (_) {} }
  refreshers.length = 0;
  perf.stopFrameMonitor();
  if (rootEl && rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
  if (hostEl && hostEl.getAttribute("data-screen") === "parent") hostEl.removeAttribute("data-screen");
  rootEl = null;
  hostEl = null;
  backFn = null;
}

export function onBack() { if (!rootEl?.hasAttribute('inert')) goBack(); }
export function beforeLeave() { return !rootEl?.hasAttribute('inert'); }

export const screen = { id: "parent", mount, unmount, onBack, beforeLeave };

// The router is written by the world lane. Register when it is there; never throw if it
// is not (dev pages mount this screen directly).
let routerApi = null;
export function install(api) {
  routerApi = api || null;
  if (routerApi && typeof routerApi.register === "function") routerApi.register(screen);
  return screen;
}

(async () => {
  try {
    const mod = await import("../world/router.js");
    install(mod);
  } catch (_) { /* no router yet: dev page mounts the screen directly */ }
})();

export default screen;
