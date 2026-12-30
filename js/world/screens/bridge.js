// Rainbow Bridge: choose a picture, follow a broad guide, then make it your own.
import { targetStrokes } from "../../engine/scorer.js";
import { Tracer, traceParts } from "../../engine/tracer.js";
import { DRAWINGS, drawingById, drawingShelf, drawingHasMarks, drawingSVG, glyphForStep } from "../../data/drawings.js";
import { showLivingDrawing, showSavedDrawing, livingDrawingPng } from "../drawing-alive.js";
import { drawingPhoto, drawingPictureIndex, visibleDrawingPictures } from "../drawing-pictures.js";
import router, { homeButton, muteButton, tapify, recoveryAction } from "../router.js";
import { paintWayBack, paintArrow, arrowArt } from "../way-back.js";
import { addScenery } from "../scene.js";
import art from "../art.js";
import bus from "../bus.js";
import { isPreviewRouteEnabled } from '../../data/preview-access.js';
import settings from "../../state/settings.js";
import progress from "../../state/progress.js";
import resume from "../../state/resume.js";
import db from "../../state/db.js";
import { saveBridgePicture, loadBridgeDrafts, saveBridgeDraft, deleteBridgeDraft, flushBridgeWrites, bridgeGuideRevision } from "../../state/bridge.js";
import { loadDrawingLadder, ladderEntry, recordLadderFinish, RUNG_ROAD, RUNG_DOTS, RUNG_COPY, RUNG_HEART } from "../../state/drawing-ladder.js";
import { claimDrawingGag } from "../../state/drawing-gags.js";
import { gagsFor } from "../../data/drawing-gags.js";
import { playDrawingGag } from "../drawing-gag.js";
import speech from "../../audio/speech.js";
import sfx from "../../audio/sfx.js";

const ICONS = {
  done: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 34L26 48L53 17" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M13 32H50M37 18L52 32L37 46" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  replay: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M17 25A20 20 0 1 1 16 40" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><path d="M8 13V29H24" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  choose: '<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5"><circle cx="19" cy="19" r="8"/><circle cx="45" cy="19" r="8"/><circle cx="19" cy="45" r="8"/><circle cx="45" cy="45" r="8"/></g></svg>',
  eye: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M7 32C18 15 46 15 57 32C46 49 18 49 7 32Z" fill="#fffdf8" stroke="currentColor" stroke-width="5"/><circle cx="32" cy="32" r="9" fill="#9a7fe0"/></svg>',
  back: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M51 32H14M27 18 12 32l15 14" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  follow: '<svg viewBox="0 0 96 96" aria-hidden="true"><path d="M19 67C29 30 57 23 76 48" fill="none" stroke="#9a7fe0" stroke-width="7" stroke-linecap="round" stroke-dasharray="2 15"/><circle cx="18" cy="68" r="10" fill="#ffe071" stroke="currentColor" stroke-width="4"/><path d="m67 38 12 10-15 6" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  copy: '<svg viewBox="0 0 96 96" aria-hidden="true"><path d="M48 14 58 36l24 3-18 16 5 24-21-13-21 13 5-24-18-16 24-3Z" fill="#eee8ff" stroke="#9a7fe0" stroke-width="5" stroke-linejoin="round"/><path d="m60 73 8-20 17-17 9 9-17 17Z" fill="#ff9b70" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/></svg>',
  invent: '<svg viewBox="0 0 96 96" aria-hidden="true"><path d="M13 67C26 34 42 76 54 45S76 32 84 52" fill="none" stroke="#f2799b" stroke-width="9" stroke-linecap="round"/><path d="m72 13 4 10 11 1-8 7 3 11-10-6-10 6 3-11-8-7 11-1Z" fill="#ffe071" stroke="currentColor" stroke-width="3"/></svg>',
  dots: '<svg viewBox="0 0 96 96" aria-hidden="true"><g fill="#9a7fe0"><circle cx="18" cy="68" r="7"/><circle cx="32" cy="44" r="7"/><circle cx="50" cy="30" r="7"/><circle cx="68" cy="34" r="7"/><circle cx="80" cy="50" r="7"/></g></svg>',
  heart: '<svg viewBox="0 0 96 96" aria-hidden="true"><path d="M48 82C36 71 13 57 13 36C13 22 31 14 48 30C65 14 83 22 83 36C83 57 60 71 48 82Z" fill="#ffb3c8" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/></svg>',
  modes: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="5" y="13" width="16" height="38" rx="7" fill="#fff1ad" stroke="currentColor" stroke-width="3"/><rect x="24" y="13" width="16" height="38" rx="7" fill="#eee8ff" stroke="currentColor" stroke-width="3"/><rect x="43" y="13" width="16" height="38" rx="7" fill="#ffe1eb" stroke="currentColor" stroke-width="3"/><circle cx="13" cy="32" r="3" fill="#9a7fe0"/><path d="m32 25 3 6 6 1-5 4 1 7-5-3-5 3 1-7-5-4 6-1Z" fill="#ffe071"/><path d="M47 38c3-11 6 7 9-5" fill="none" stroke="#f2799b" stroke-width="3" stroke-linecap="round"/></svg>',
};

export const BRIDGE_SUBJECT_PAGE_SIZE = 5;
const MODEL_LOOK_MS = 3200;   // by heart: how long the picture shows before it turns over
const PEEK_MS = 1800;
const FREE_QUIET_MS = 8000;   // copy and by heart: the first (gentle) help this long after the model has gone
const KEEP_SEARCH_MAX = 40;   // strokes; past this the help sweeps the page, as before

export function fitBridgePaper(width, height) {
  return Math.max(0, Math.min(Number(width) || 0, Number(height) || 0) - 8);
}

// Readiness is a choice, not a prerequisite or a measure of ability.
export function bridgeDrawingOptions(step, mode = "") {
  // Copy and by-heart paper are empty and read wherever she drew (the ladder's
  // rungs 3 and 4). Invent is hers alone and is never checked.
  if (mode === "copy" || mode === "heart") return { level: mode === "heart" ? 4 : 3, autoEvaluate: true, detectScribble: false, freePaper: true };
  const independent = step === 2;
  return { level: independent ? 3 : step === 0 ? 0 : 2, autoEvaluate: !independent, detectScribble: !independent };
}

// The ladder's four rungs as Draw along papers.
const RUNG_PAPER = [{ step: 0, mode: "" }, { step: 1, mode: "" }, { step: 1, mode: "copy" }, { step: 1, mode: "heart" }];
export function bridgeRungPaper(rung) { return RUNG_PAPER[Math.max(0, Math.min(3, Number(rung) | 0))]; }
export function bridgePaperRung(step, mode = "") {
  return mode === "heart" ? RUNG_HEART : mode === "copy" ? RUNG_COPY : step === 0 ? RUNG_ROAD : step === 1 ? RUNG_DOTS : null;
}
export const bridgeDraftSlot = (id, step, mode = "") => `${id}:${mode === "copy" || mode === "heart" ? mode : step}`;
/** The newest draft a picture card reopens (drafts newest first). A draft on harder
 * paper than her rung, left from an old copy or by-heart rung, stays saved but does not
 * reopen that paper. Invent drafts are not a rung and still reopen. */
export function bridgeOpeningDraft(drafts, rung) {
  return (Array.isArray(drafts) ? drafts : []).find(d => (bridgePaperRung(d.step, d.mode) ?? 0) <= rung);
}

/** After a finish: the next picture on the shelf she has not drawn by heart yet, on
 * its own rung. Never the same picture a rung harder straight away (Dec 10: one clean
 * picture had sent her onto blank paper); the same picture is the smaller "again". */
export function bridgeNextAfter(item, climb, shelf, entryOf) {
  const list = Array.isArray(shelf) && shelf.length ? shelf : [item];
  const at = Math.max(0, list.findIndex(candidate => candidate.id === item.id));
  for (let i = 1; i <= list.length; i++) {
    const candidate = list[(at + i) % list.length];
    const entry = entryOf(candidate);
    // A picture drawn by heart under the old one-clean rule is back on the dots and
    // can be offered again; only one standing on by heart is skipped.
    if (!(entry.heart && entry.rung >= RUNG_HEART)) return { item: candidate, rung: entry.rung };
  }
  return { item, rung: entryOf(item).rung };
}

export function bridgeSubjectPage(page, items = DRAWINGS) {
  const list = Array.isArray(items) ? items : [];
  const pages = Math.max(1, Math.ceil(list.length / BRIDGE_SUBJECT_PAGE_SIZE));
  const index = ((Number(page) | 0) % pages + pages) % pages;
  return { page: index, pages, items: list.slice(index * BRIDGE_SUBJECT_PAGE_SIZE, (index + 1) * BRIDGE_SUBJECT_PAGE_SIZE) };
}

export function nextDrawingStep(drawingState) {
  const steps = drawingState && Array.isArray(drawingState.steps) ? drawingState.steps : [];
  const open = [0, 1, 2].find((i) => !steps[i]);
  return open === undefined ? 2 : open;
}

export function nextDrawingChallenge(item, step, shelf) {
  const count = glyphForStep(item,step).strokes.length;
  const choices = shelf.flatMap((candidate,order) => [0,1].map(level => ({
    item:candidate, step:level, count:glyphForStep(candidate,level).strokes.length, order,
  })));
  const rising = choices.filter(option => option.count>count)
    .sort((a,b) => a.count-b.count || Number(a.item.id===item.id)-Number(b.item.id===item.id) || a.order-b.order);
  return rising[0] || choices.find(option => option.item.id!==item.id && option.count===count)
    || choices.find(option => option.item.id!==item.id) || {item,step,count};
}

export function bridgeTryStep(id, drawingState, drafts = new Map()) {
  const pending = [0, 1].map((step) => ({ step, draft: drafts.get(`${id}:${step}`) }))
    .filter(({ draft }) => draft && Array.isArray(draft.strokes) && draft.strokes.some((stroke) => stroke.length))
    .sort((a, b) => (Number(b.draft.at) || 0) - (Number(a.draft.at) || 0));
  if (pending.length) return pending[0].step;
  const suggested = nextDrawingStep(drawingState);
  return suggested < 2 ? suggested : 0;
}

export function bridgeCompletionPlan(step, options = {}) {
  const current = Math.max(0, Math.min(2, Number(step) | 0));
  const matched = !!options.matched && current < 2;
  const tier = matched ? Math.max(1, Math.min(3, Number(options.tier) | 0)) : 0;
  const recordsProgress = matched || current === 2;
  return {
    matched,
    tier,
    recordsProgress,
    nextStep: recordsProgress && current < 2 ? current + 1 : current,
  };
}

// Route entry may have an empty strokes array. It is a location pointer, not a
// request to erase this mode's independently owned paper.
export function bridgeEntryDraft(item, step, mode, params = {}, drafts = new Map()) {
  const key = bridgeDraftSlot(item.id, step, mode);
  const owned = drafts.get(key);
  if (owned) return owned;
  return { strokes: Array.isArray(params.strokes) ? params.strokes : [], attemptId: params.attemptId || null,
    coordinateSpace: params.coordinateSpace, guideRevision: params.guideRevision };
}

export function bridgeCheckpointMessage(issue, temporary = false) {
  if (issue) return /capacity|full|limit/.test(issue)
    ? "This drawing needs more saving room. Your marks are still here. Try saving again."
    : "This drawing could not save. Your marks are still here. Try saving again.";
  return temporary ? "Only here while the app is open. Device saving is unavailable." : "";
}

function newAttempt(id, step) {
  const random = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2);
  return `draw:${id}:${step}:${random}`;
}

function iconButton(icon, label, className, onTap) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `bridge-action tap ${className || ""}`;
  button.setAttribute("aria-label", label);
  button.innerHTML = ICONS[icon];
  return tapify(button, onTap);
}

function appendSubjectArt(host, item, className = "") {
  if (item.art) {
    const picture=document.createElement('img');
    const showDog = item.id === 'jinglehat' && className === 'bridge-choice-art';
    picture.src='assets/art/final/'+(showDog ? 'gags/five/jingle/pick' : item.art)+'.webp'; picture.className=className;
    picture.alt=item.label; picture.draggable=false;
    picture.onerror=()=>{host.innerHTML=drawingSVG(item,{className,title:item.label});};
    host.appendChild(picture); return;
  }
  const model = className === "bridge-model-art" ? art.get(`models/draw_${item.id}`) : null;
  const image = model || art.get(`stickers/draw_${item.id}`);
  if (image) {
    const copy = image.cloneNode();
    copy.className = className;
    copy.alt = item.label;
    copy.draggable = false;
    host.appendChild(copy);
  } else {
    host.innerHTML = drawingSVG(item, { className, title: item.label });
  }
}

// Say the guide that is on the paper: a soft road first, then dots.
function stagePhrase(step) {
  return ["ui_trace_the_ghost", "ui_dot_to_dot", "ui_now_you_draw"][step] || "ui_now_you_draw";
}

const outdoor = {jinglehat:'jingle', pinecone:'cone', jacket:'coat', gloves:'glove'};
const remakes = {star:'pan', balloon:'flight', cookie:'dunk', stocking:'dadap', gingerbread:'pudding'};

export const bridge = {
  id: "bridge",
  _offs: [],

  async mount(host, params = {}) {
    this._visit = (this._visit || 0) + 1;
    this._alive = true;
    this._five = null;
    this._penDown = false;
    this._finishing = false;
    this._moving = false;
    this._checkpointing = false;
    this._draftIssue = "";
    this._saveTail = Promise.resolve();
    this._savingCount = 0;
    this._pickerPage = 0;
    this._modeDrafts = new Map();
    this._pictureIndex = new Map();
    this.host = host;
    const visit = this._visit;
    await this._openSavedDrawings(params, visit);
  },

  async _openSavedDrawings(params, visit) {
    if (!this._active(visit) || this._openingDrawings) return;
    this._openingDrawings = true;
    if (this._drawingRetry) this._drawingRetry.disabled = true;
    let drafts;
    try {
      const [stored,pictures,ladder] = await Promise.all([loadBridgeDrafts(),drawingPictureIndex(),loadDrawingLadder()]);
      drafts=stored;
      if (this._active(visit)) { this._pictureIndex=pictures; this._ladder=ladder; }
      if (this._active(visit)) this._heartPictures = await this._loadHeartPictures(ladder);
    }
    catch {
      if (!this._active(visit)) return;
      if (!this._drawingRecovery) {
        const notice = document.createElement('section'); notice.className = 'bridge-load-recovery'; notice.setAttribute('role', 'status');
        const text = document.createElement('p'); text.textContent = 'Your drawings could not be opened. Try again, or go Home.';
        const retry = recoveryAction('replay', 'Try again', () => { void this._openSavedDrawings(params, visit); });
        const home = recoveryAction('home', 'Home', () => { if (this._active(visit)) void router.go('map', {}, { dir: 'right' }); });
        notice.append(text, retry, home); this.host.append(notice); this._drawingRecovery = notice; this._drawingRetry = retry;
      }
      return;
    } finally {
      if (this._visit === visit) { this._openingDrawings = false; if (this._drawingRetry) this._drawingRetry.disabled = false; }
    }
    if (!this._active(visit)) return;
    this._drawingRecovery?.remove(); this._drawingRecovery = null; this._drawingRetry = null;
    return this._finishOpeningDrawings(params, visit, drafts);
  },

  async _finishOpeningDrawings(params, visit, drafts) {
    const host = this.host;
    for (const draft of drafts.drafts) {
      const key = bridgeDraftSlot(draft.id, draft.step, draft.mode);
      this._modeDrafts.set(key, draft);
    }

    const root = document.createElement("div");
    root.className = "bridge";
    root.innerHTML = '<main class="bridge-main"></main>';
    host.appendChild(root);
    addScenery(root, "bridge", { foreground: false });
    this.root = root;
    {
      const stories = settings.get().valleyProfile === 'rayna' ? {...remakes,...outdoor} : outdoor;
      this._stories = stories;
      // Start loading while she chooses a picture. Prime on her drawing gesture.
      this._five = import('../../five/game.js').then(mod => {
        if (!this._alive || this.root !== root) return null;
        mod.arm(root, () => !!stories[this.item?.id]);
        return mod;
      }).catch(() => null);
    }
    this.main = root.querySelector(".bridge-main");

    this._home = homeButton();
    this._mute = muteButton();
    // The doorway back to the drawing choices (js/world/way-back.js): while she chooses
    // how to draw, watches or draws, it stands in the corner instead of the valley one.
    this._back = paintWayBack(iconButton("back", "back to drawing choices, keeping my marks", "bridge-back", () => { if (!this._blocked()) sfx.play("door"); this.onBack(); }), "drawings");
    root.append(this._home, this._mute, this._back);
    this.notice = document.createElement("div"); this.notice.className = "bridge-save-status"; this.notice.setAttribute("role", "status"); this.notice.setAttribute("aria-live", "polite"); this.notice.hidden = true;
    this.saveRetry = document.createElement("button"); this.saveRetry.type = "button"; this.saveRetry.className = "bridge-save-retry tap";
    this.saveRetry.innerHTML = ICONS.replay;
    this.saveRetry.setAttribute("aria-label", "Try saving again");
    tapify(this.saveRetry, () => { if (!this._blocked()) void this.beforeLeave(); }); this.saveRetry.hidden = true;
    root.append(this.notice, this.saveRetry);
    this._inputGuard = event => { if (this._moving || this._checkpointing || this._finishing) { event.preventDefault(); event.stopImmediatePropagation(); } };
    root.addEventListener("pointerdown", this._inputGuard, true);
    this._offs = [
      bus.on("stroke:start", () => { this._penDown = true; this._hintPip?.remove(); }),
      bus.on("trace:idle", cue => {
        const tracer=this.tracer;
        if (!tracer || this._watching || this._blocked() || cue.char!==this.item?.id) return;
        const p=targetStrokes(tracer.glyph)[cue.strokeIndex]?.[0]; if (!p) return;
        this._hintPip?.remove();
        const pip=document.createElement('img'); pip.src='assets/art/final/characters/pip_idle.webp'; pip.alt='';
        pip.className='bridge-start-friend';
        pip.style.left=(tracer.box.x+p.x*tracer.box.w/100)+'px'; pip.style.top=(tracer.box.y+p.y*tracer.box.h/100)+'px';
        tracer.el.appendChild(pip); this._hintPip=pip;
        clearTimeout(this._pipTimer); this._pipTimer=setTimeout(()=>pip.remove(),2600);
      }),
      bus.on("stroke:end", () => { this._penDown = false; }),
    ];
    this._boundLayout = () => this._layoutPaper();
    window.addEventListener('resize', this._boundLayout);

    const item = drawingById(params.id);
    if (item) {
      const paper = bridgeRungPaper(this._entry(item).rung);
      const step = Number.isInteger(params.step) ? Math.max(0, Math.min(2, params.step)) : paper.step;
      const mode = Number.isInteger(params.step) ? params.mode : paper.mode;
      const draft = bridgeEntryDraft(item, step, mode, params, this._modeDrafts);
      await this._start(item, step, draft.strokes, draft.attemptId, draft.coordinateSpace, mode, draft.guideRevision);
    } else {
      await this._showPicker();
      if (!this._active(visit)) return;
      speech.say("ui_lets_draw");
    }
  },

  _showPicker(page = this._pickerPage || 0) { return this._transition(() => this._renderPicker(page)); },

  /** Where this picture stands on its ladder (road, dots, copy, by heart). */
  _entry(item) {
    return ladderEntry(this._ladder, item.id, progress.get().drawings?.[item.id]?.steps);
  },

  /** Her newest kept drawing of this picture with every part (dots, copy or by heart). */
  async _latestWholeDrawing(item) {
    const keys = [...(this._pictureIndex?.get(item.id) || [])].sort((a, b) => b.day.localeCompare(a.day));
    let best = null;
    for (const { key, day } of keys) {
      if (best && day < keys[0].day) break;
      try {
        const row = await db.get("gallery", key);
        if (row?.id === item.id && (row.step | 0) >= 1 && row.png?.startsWith("data:image/png;base64,") && (!best || row.at > best.at)) best = row;
      } catch { /* the painting stays */ }
    }
    return best?.png || null;
  },

  /** Pictures she has drawn by heart: her own drawing becomes the card. */
  async _loadHeartPictures(ladder) {
    const pictures = new Map();
    for (const [id, entry] of Object.entries(ladder?.subjects || {})) {
      if (!entry.heart || !entry.heartKey) continue;
      try {
        const row = await db.get("gallery", entry.heartKey);
        if (row?.id === id && typeof row.png === "string" && row.png.startsWith("data:image/png;base64,")) pictures.set(id, row.png);
      } catch { /* the painted card stays */ }
    }
    return pictures;
  },

  /** Four small marks: road, dots, copy, by heart. Filled as the picture climbs. */
  _ladderMarks(item, className, { now = null, into = null } = {}) {
    const entry = this._entry(item);
    const marks = into || document.createElement("span");
    marks.className = className;
    marks.setAttribute("aria-hidden", "true");
    ["follow", "dots", "copy", "heart"].forEach((icon, rung) => {
      const mark = document.createElement("i");
      const done = rung < entry.rung || (rung === RUNG_HEART && entry.heart);
      mark.className = `bridge-rung${done ? " is-done" : ""}${now === rung ? " is-now" : ""}`;
      mark.innerHTML = done && rung < RUNG_HEART ? ICONS.done : ICONS[icon];
      marks.appendChild(mark);
    });
    marks.dataset.rung = String(entry.rung);
    if (entry.heart) marks.dataset.heart = "true";
    return marks;
  },

  _renderPicker(page) {
    this._destroyTracer();
    const view = this._workView;
    this.item = null;
    this.root.classList.remove("is-drawing", "is-reward", "is-choosing-mode");
    this.root.classList.add("is-picking");
    this._shelf = drawingShelf(settings.get());
    const today = new Date();
    const dayIndex = Math.floor(Date.UTC(today.getFullYear(),today.getMonth(),today.getDate()) / 86400000);
    const featured = this._shelf[dayIndex % Math.min(5,this._shelf.length)];
    const model = bridgeSubjectPage(page,this._shelf);
    this._pickerPage = model.page;
    this.main.innerHTML =
      '<div class="bridge-picker">' +
        '<div class="bridge-subjects" role="group" aria-label="Choose something to draw"></div>' +
        '<div class="bridge-picker-pages" aria-label="more drawing pictures"></div>' +
      '</div>';
    const picker = this.main.querySelector(".bridge-picker");
    void this._hangPictures(picker);
    const subjects = this.main.querySelector(".bridge-subjects");
    for (const item of model.items) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "bridge-choice tap";
      button.setAttribute("aria-label", item.label);
      const heartPicture = this._heartPictures?.get(item.id);
      if (heartPicture) {
        // She drew this one by heart: her own drawing is the card now.
        button.append(drawingPhoto({ png: heartPicture }, "bridge-choice-art bridge-choice-own"));
        button.classList.add("is-by-heart");
      } else appendSubjectArt(button, item, "bridge-choice-art");
      const saved=progress.get().drawings?.[item.id];
      const drafts=[...this._modeDrafts.values()].filter(d=>d.id===item.id && d.strokes?.length).sort((a,b)=>b.at-a.at);
      if (item===featured) {
        const ribbon=document.createElement('span'); ribbon.className='bridge-daily-ribbon';
        ribbon.textContent='★'; ribbon.setAttribute('aria-hidden','true'); button.appendChild(ribbon);
        button.setAttribute('aria-description',"Today's drawing");
      }
      button.appendChild(this._ladderMarks(item, "bridge-choice-ladder"));
      if (bridgeOpeningDraft(drafts, this._entry(item).rung)) {
        const pencil=document.createElement('span'); pencil.className='bridge-choice-progress';
        pencil.setAttribute('aria-hidden','true'); pencil.textContent='✎';
        button.appendChild(pencil);
      }
      tapify(button, () => {
        if (!this._alive || this._workView !== view) return;
        sfx.play("tap");
        if (!outdoor[item.id] && item.id !== 'milk' && item.id !== 'cookie') speech.object(item.id);
        const rung=this._entry(item).rung, paper=bridgeRungPaper(rung), draft=bridgeOpeningDraft(drafts, rung);
        if (draft) this._start(item,draft.step,draft.strokes,draft.attemptId,draft.coordinateSpace,draft.mode,draft.guideRevision);
        else this._start(item,paper.step,null,null,null,paper.mode);
      });
      subjects.appendChild(button);
    }
    const pages = this.main.querySelector(".bridge-picker-pages");
    // Dec 11: the family's painted arrows turn the pages (was a thin line arrow).
    pages.append(paintArrow(iconButton("back", "previous drawing pictures", "bridge-page bridge-page-back", () => {
      if (!this._alive || this._workView !== view) return;
      sfx.play("tap");
      this._showPicker(model.page - 1);
    }), "back"));
    const dots = document.createElement("div");
    dots.className = "bridge-page-dots";
    dots.setAttribute("aria-hidden", "true");
    for (let index = 0; index < model.pages; index += 1) {
      const dot = document.createElement("i");
      if (index === model.page) dot.className = "is-current";
      dots.appendChild(dot);
    }
    const more = iconButton("next", "more drawing pictures", "bridge-page bridge-page-next more-pill", () => {
      if (!this._alive || this._workView !== view) return;
      sfx.play("tap");
      this._showPicker(model.page + 1);
    });
    const preview = document.createElement("span");
    preview.className = "bridge-next-preview";
    preview.setAttribute("aria-hidden", "true");
    appendSubjectArt(preview, bridgeSubjectPage(model.page + 1, this._shelf).items[0], "bridge-choice-art");
    more.replaceChildren(preview, arrowArt("next"));
    pages.append(dots, more);
    picker.dataset.page = String(model.page + 1);
  },

  _showModes(item, options = {}) { return this._transition(() => this._renderModes(item, options)); },

  async _hangPictures(host, exclude='') {
    const view=this._workView;
    if(!this._pictureIndex?.size) return;
    const rows=await visibleDrawingPictures(this._pictureIndex);
    if(!this._alive || view!==this._workView || !host.isConnected) return;
    const line=document.createElement('div');
    line.className='bridge-picture-line'; line.setAttribute('role','group');
    line.setAttribute('aria-label','Drawings you have kept');
    for(const {key,row} of rows.filter(entry=>entry.key!==exclude)) {
      const item=drawingById(row.id);
      const picture=document.createElement('button'); picture.type='button'; picture.className='bridge-kept-picture';
      picture.setAttribute('aria-label','Play with your saved '+item.label);
      picture.append(drawingPhoto(row,'bridge-kept-ink'));
      tapify(picture,()=>{
        if(!this._alive || view!==this._workView || this._blocked()) return;
        this.item=item;
        const partial = [0,1,2,3].includes(row.partialRung);
        this._showReward({item,step:row.step||0,png:row.png,
          snapshot:{strokes:row.strokes,coordinateSpace:row.coordinateSpace}, drawingResult:{galleryKey:key},
          plan:{matched:!partial}, archived:true, rung:partial ? row.partialRung : null, revision:row.guideRevision});
      });
      line.append(picture);
    }
    if(line.childElementCount) host.append(line);
  },

  _renderModes(item, options = {}) {
    if (!item) return;
    this._destroyTracer();
    const view = this._workView;
    this.item = item;
    this.root.classList.remove("is-drawing", "is-reward", "is-picking");
    this.root.classList.add("is-choosing-mode");
    this.main.innerHTML =
      '<div class="bridge-mode-picker">' +
        '<div class="bridge-mode-subject" role="img"></div>' +
        '<div class="bridge-mode-options" role="group" aria-label="Choose how to draw"></div>' +
        '<div class="bridge-mode-back-wrap"></div>' +
      '</div>';

    const subject = this.main.querySelector(".bridge-mode-subject");
    subject.setAttribute("aria-label", item.label);
    appendSubjectArt(subject, item, "bridge-mode-subject-art");
    subject.setAttribute("aria-description", item.guideDescription);
    const saved = progress.get().drawings && progress.get().drawings[item.id];
    const completed = saved && Array.isArray(saved.steps) ? saved.steps : [];
    const choices = [
      { mode: "watch", icon: "eye", title: "Watch", label: `watch how to draw ${item.label}` },
      { mode: "follow", icon: "follow", title: "Try", step: bridgeTryStep(item.id, saved, this._modeDrafts), label: `try the guide for ${item.label}` },
      { mode: "copy", icon: "copy", title: "Copy", step: 1, label: `copy ${item.label} on blank paper` },
      { mode: "invent", icon: "invent", title: "Invent", step: 2, label: `make your own ${item.label}` },
    ];
    const optionsHost = this.main.querySelector(".bridge-mode-options");
    choices.forEach(({ mode, icon, title, step, label }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `bridge-mode-choice bridge-mode-choice--${mode} tap`;
      button.setAttribute("aria-label", label);
      button.innerHTML = `<span class="bridge-mode-icon">${ICONS[icon]}</span><span class="bridge-mode-label">${title}</span>`;
      if (mode !== "watch" && mode !== "copy" && completed[step]) {
        button.classList.add("is-done");
        const check = document.createElement("span");
        check.className = "bridge-mode-check";
        check.setAttribute("aria-hidden", "true");
        check.innerHTML = ICONS.done;
        button.appendChild(check);
      } else if (mode === "follow") button.classList.add("is-suggested");
      tapify(button, () => {
        if (!this._alive || this._workView !== view) return;
        sfx.play("tap");
        if (mode === "watch") { this._showWatch(item); return; }
        const key = bridgeDraftSlot(item.id, step, mode);
        const draft = this._modeDrafts.get(key);
        this._start(item, step, draft && draft.strokes, draft && draft.attemptId, draft && draft.coordinateSpace, mode, draft && draft.guideRevision);
      });
      optionsHost.appendChild(button);
    });

    const back = iconButton("back", "choose a different picture", "bridge-mode-back", () => {
      if (!this._alive || this._workView !== view) return;
      sfx.play("tap");
      const index = Math.max(0, (this._shelf || drawingShelf(settings.get())).findIndex((drawing) => drawing.id === item.id));
      this._showPicker(Math.floor(index / BRIDGE_SUBJECT_PAGE_SIZE));
    });
    this.main.querySelector(".bridge-mode-back-wrap").appendChild(back);
    speech.say("bridge_choose_mode");
  },

  async _showWatch(item) {
    const visit = this._visit;
    if (!await this._start(item, 1, null, null, null, "watch") || !this._active(visit) || !this.tracer) return false;
    this._watching = true;
    this.root.classList.add("is-watching");
    const tracer = this.tracer;
    tracer.setLevel(2);
    tracer.inkCanvas.style.pointerEvents = "none";
    tracer.tools.hidden = true;
    this.doneButton.remove();
    this.doneButton = null;
    this.main.querySelector(".bridge-work-label").textContent = "Watch, then try";
    const activeWatch = () => this._alive && this.tracer === tracer && this._watching;
    const tryButton = iconButton("follow", "try drawing with the guide", "bridge-watch-try", () => {
      if (!activeWatch()) return;
      const draft = this._modeDrafts.get(`${item.id}:0`);
      this._start(item, 0, draft && draft.strokes, draft && draft.attemptId, draft && draft.coordinateSpace, "", draft && draft.guideRevision);
    });
    const replay = iconButton("replay", "watch the drawing again", "bridge-watch-replay", () => { if (activeWatch()) this._showWatch(item); });
    this.main.querySelector(".bridge-footer").append(tryButton, replay);
    speech.say("ui_show_me");
    const ticket = this._watchTicket;
    const demonstrate = async () => {
      for (let index = 0; index < item.glyph.strokes.length; index += 1) {
        if (!this._alive || this.tracer !== tracer || ticket !== this._watchTicket) return;
        tracer.strokeIndex = index;
        await tracer.showMe();
      }
    };
    void demonstrate();
  },

  _start(item, step, savedStrokes = null, attemptId = null, coordinateSpace = null, mode = "", guideRevision = null) {
    return this._transition(() => this._renderStart(item, step, savedStrokes, attemptId, coordinateSpace, mode, guideRevision), mode !== "watch");
  },

  _renderStart(item, step, savedStrokes, attemptId, coordinateSpace, mode, guideRevision) {
    this._destroyTracer();
    if (mode !== "watch" && !savedStrokes && !attemptId) {
      const key = bridgeDraftSlot(item.id, step, mode);
      const draft = this._modeDrafts.get(key);
      if (draft) ({ strokes: savedStrokes, attemptId, coordinateSpace, guideRevision } = draft);
    }
    this.item = item;
    this.step = step;
    this.mode = mode === "copy" || mode === "watch" ? "copy" : mode === "heart" ? "heart" : "";
    this._watching = mode === "watch";
    this.guideRevision = bridgeGuideRevision(item.id, guideRevision, savedStrokes);
    this.attemptId = attemptId || newAttempt(item.id, step);
    this._finishing = false;
    this._hinted = false;
    this.root.classList.remove("is-picking", "is-reward", "is-choosing-mode");
    this.root.classList.add("is-drawing");
    const view = this._workView = (this._workView || 0) + 1;
    this.main.innerHTML =
      '<div class="bridge-work">' +
        '<div class="bridge-work-context"><div class="bridge-work-label"></div>' +
          '<button class="bridge-model tap" type="button"></button>' +
          '<div class="bridge-steps" aria-hidden="true"></div></div>' +
        '<div class="bridge-paper-stage"><div class="bridge-paper"><div class="bridge-canvas"></div></div></div>' +
        '<div class="bridge-footer"><div class="bridge-tool-host" aria-label="Drawing tools"></div></div>' +
      '</div>';
    this.main.querySelector(".bridge-work-label").textContent = this.mode === "heart" ? "By heart" : this.mode === "copy" ? "Copy" : step === 2 ? "Invent" : "Try";
    this.rung = this._watching ? null : bridgePaperRung(step, this.mode);
    this._peeks = 0;
    this._dotsBack = false;

    this.model = this.main.querySelector(".bridge-model");
    appendSubjectArt(this.model, item, "bridge-model-art");
    this.model.setAttribute("aria-description", item.guideDescription);
    // Copy and by heart: the picture to copy is her own last whole drawing of it
    // (the parts she drew on the dots, painted), not the painting, which may show
    // more than the parts (Bear's whole body, Mama's arms).
    if (this.mode === "copy" || this.mode === "heart") {
      void this._latestWholeDrawing(item).then(png => {
        if (!png || this._workView !== view || !this._alive || !this.model) return;
        this.model.replaceChildren?.(drawingPhoto({ png }, "bridge-model-art bridge-model-own"));
      });
    }
    // Her first try waits beside the paper, but not while she draws from memory.
    if(mode!=="watch" && this.mode!=="heart" && this._pictureIndex?.has(item.id)) {
      void visibleDrawingPictures(this._pictureIndex,item.id).then(([first])=>{
        if(!first || this._workView!==view || !this._alive) return;
        const firstTry=drawingPhoto(first.row,'bridge-first-try');
        firstTry.alt='Your first drawing of '+item.label;
        this.main.querySelector('.bridge-work-context')?.append(firstTry);
      });
    }
    this.model.setAttribute("aria-label", step === 2 ? "hide example" : item.label);
    if (step === 2) tapify(this.model, () => { if (this._alive && view === this._workView) this._toggleModel(); });
    else if (this.mode === "heart") tapify(this.model, () => { if (this._alive && view === this._workView) this._peek(); });
    else this.model.disabled = true;

    // Where this picture is on its ladder: road, dots, copy, by heart.
    const steps = this.main.querySelector(".bridge-steps");
    if (this.rung != null) this._ladderMarks(item, "bridge-steps bridge-ladder", { now: this.rung, into: steps });
    else {
      for (let i = 0; i < 3; i += 1) {
        const dot = document.createElement("span");
        dot.className = `bridge-step ${i < step ? "is-done" : i === step ? "is-now" : ""}`;
        dot.innerHTML = i < step ? ICONS.done : ICONS[["follow", "copy", "invent"][i]];
        steps.appendChild(dot);
      }
    }

    this.doneButton = iconButton("done", "save my drawing", "bridge-done", () => {
      if (this._alive && view === this._workView && !this._penDown && !this.tracer?.pen?.drawing) void this._complete();
    });
    this.doneButton.disabled = true;
    this.main.querySelector(".bridge-footer").appendChild(this.doneButton);

    const box = this.main.querySelector(".bridge-canvas");
    this.paperStage = this.main.querySelector('.bridge-paper-stage');
    this.paper = this.main.querySelector('.bridge-paper');
    this._layoutPaper();
    const glyph = glyphForStep(item, step, this.guideRevision);
    const options = bridgeDrawingOptions(step, this.mode);
    this._helped = false;
    const freePaper = !!options.freePaper && mode !== "watch";
    let tracer = null;
    tracer = this.tracer = new Tracer(box, {
      glyph, pictureGuide: mode !== "watch",
      toolHost: this.main.querySelector('.bridge-tool-host'),
      ...options,
      ...(freePaper ? { quietMs: FREE_QUIET_MS } : {}),
      handedness: settings.get().handedness,
      allowFinger: !settings.get().penOnly,
      restingTouch: mode !== "watch",
      undoClear: true,
      style: { kind: "rainbow", width: step === 2 ? 12 : 10 },
      onResult: (result) => this._handleResult(result),
      onStroke: () => {},
      onProgress: () => {},
      onStrokeEnd: () => this._strokeEnd(),
      // On a guided step, a lift that leaves parts undrawn lights them up.
      ...(options.autoEvaluate ? {
        onMiss: info => { if (this.tracer === tracer) this._onMiss(info, tracer); },
        onQuiet: () => { if (this.tracer === tracer) this._onQuiet(tracer); },
      } : {}),
    });
    this._guardSceneTools();
    // Copy paper keeps a small yellow start dot until her first line (Dec 10); by heart
    // stays free for her to place and size, so its dot shows only as a quiet-time help.
    if (freePaper) {
      const dot = this._startDot = document.createElement("span");
      dot.className = "bridge-start-dot";
      dot.setAttribute("aria-hidden", "true");
      tracer.el.appendChild(dot);
    }
    if (typeof ResizeObserver !== 'undefined') {
      this._layoutObserver = new ResizeObserver(() => this._layoutPaper());
      this._layoutObserver.observe(this.paperStage);
    }
    if (this.host) this.host._tracer = this.tracer;

    if (savedStrokes && Array.isArray(savedStrokes) && savedStrokes.length) {
      if (coordinateSpace === "glyph" && this.tracer.loadSnapshot) {
        this.tracer.loadSnapshot({ version: 1, coordinateSpace: "glyph", glyph: item.id, strokes: savedStrokes });
      } else if (this.tracer.load) {
        this.tracer.load(savedStrokes);
      }
    }
    this._updateDone();
    this._positionStartDot();
    if (this.mode === "heart") this._hideModelSoon(view, item);
    else if (this.mode === "copy" && mode !== "watch") this._quietAfter(speech.say("ui_your_turn_rayna"), tracer);
    else if (mode !== "watch" && step===0 && (item.id==='milk'||item.id==='cookie')) speech.object(item.id);
    else if (mode !== "watch") speech.say(stagePhrase(step));
  },

  // Her quiet time on empty paper counts from when the voice has finished.
  _quietAfter(spoken, tracer) {
    Promise.resolve(spoken).catch(() => {}).then(() => { if (this._alive && this.tracer === tracer) tracer.restartQuiet?.(); });
  },

  _positionStartDot() {
    const dot = this._startDot, tracer = this.tracer;
    if (!dot || !tracer?.box) return;
    const p = targetStrokes(tracer.glyph)[0]?.[0];
    const empty = !tracer.strokes().length && !this._dotsBack && !tracer.done;
    dot.hidden = !p || !empty || (this.mode === "heart" && !dot.classList.contains("is-calling"));
    if (dot.hidden) return;
    dot.style.left = (tracer.box.x + p.x * tracer.box.w / 100) + "px";
    dot.style.top = (tracer.box.y + p.y * tracer.box.h / 100) + "px";
  },

  // The start dot swells a few times: start here (by heart: shown only meanwhile).
  _callStartDot() {
    const dot = this._startDot;
    if (!dot?.classList) return;
    dot.classList.remove("is-calling");
    void dot.offsetWidth;
    dot.classList.add("is-calling");
    this._positionStartDot();
    clearTimeout(this._dotTimer);
    this._dotTimer = setTimeout(() => { dot.classList.remove("is-calling"); if (this._startDot === dot) this._positionStartDot(); }, 2600);
  },

  // By heart: the picture shows for a moment, then turns over to an eye. A tap on
  // the eye peeks for a moment; a peek is help, so that finish does not climb.
  _hideModelSoon(view, item) {
    const model = this.model;
    model.setAttribute("aria-label", "peek at " + item.label);
    clearTimeout(this._modelTimer);
    this._modelTimer = setTimeout(() => {
      if (!this._alive || view !== this._workView || this.model !== model) return;
      model.classList.add("is-hidden");
      this._quietAfter(speech.say("ui_your_turn_rayna"), this.tracer);
    }, MODEL_LOOK_MS);
  },

  _peek() {
    const model = this.model, view = this._workView;
    if (!model || this.mode !== "heart" || this._blocked() || !model.classList.contains("is-hidden")) return;
    this._peeks += 1;
    this._helped = true;
    sfx.play("tap");
    model.classList.remove("is-hidden");
    clearTimeout(this._modelTimer);
    this._modelTimer = setTimeout(() => {
      if (this._alive && view === this._workView && this.model === model && this.mode === "heart" && !this._dotsBack) model.classList.add("is-hidden");
    }, PEEK_MS);
  },

  _layoutPaper() {
    if (!this._alive || !this.paperStage || !this.paper || this.tracer?.pen?.drawing) return;
    const size = fitBridgePaper(this.paperStage.clientWidth, this.paperStage.clientHeight);
    if (!size) return;
    this.paper.style.width = `${size}px`; this.paper.style.height = `${size}px`;
    this.tracer?.resize?.();
    this._positionStartDot?.();
  },

  _guardSceneTools() {
    const tracer = this.tracer;
    this._toolGuards = [];
    for (const button of tracer?.tools?.querySelectorAll('.rv-btn') || []) {
      const guard = event => {
        if (!this._alive || this.tracer !== tracer || this._held() || this._moving || this._checkpointing || this._finishing || this._watching) {
          event.preventDefault(); event.stopImmediatePropagation();
        } else if (button.classList.contains('rv-btn--show')) this._helped = true;
      };
      button.addEventListener('click', guard, true); this._toolGuards.push([button, guard]);
    }
  },

  // She lifted and parts are still undrawn: the tracer has lit them. After two
  // whole tries that did not land, the hand walks the first missing part, as
  // Show me does. That turn counts as helped. Nothing says wrong.
  // On copy or by-heart paper a whole try that did not land lights the missing part
  // on her own drawing (the tracer) and the picture beside it bobs. After two, the
  // lines she got right stay, only the rest are swept, and the hand walks the missing
  // part on her drawing (Dec 10). Only when nothing she drew is a part yet do her
  // lines go and the dots come back for this turn.
  _onMiss({ tries, counted }, tracer) {
    if (!this._alive || this.tracer !== tracer || this._watching || this._blocked() || this.step >= 2) return;
    const free = (this.mode === "copy" || this.mode === "heart") && !this._dotsBack;
    if (counted && !free) this._helped = true;
    if (free && counted) this._nudgeModel();
    if (tries < 2) return;
    this._helped = true;
    tracer.resetTries();
    if (free) { void this._helpOnHerDrawing(tracer); return; }
    tracer.showMe();
    speech.say("ui_show_me");
  },

  /** A quiet paper with the picture unfinished. Road and dots: invite her back once
   * after 12 s (B8 kid check, Dec 9). Copy and by heart, 8 s after the model has
   * gone: something gentle first that is not help yet (the picture bobs and the start
   * shows, or mid-picture the missing part lights on her drawing); quiet as long
   * again, the hand walks the part (that turn counts as helped). */
  _onQuiet(tracer) {
    if (!this._alive || this.tracer !== tracer || this._watching || this._blocked() || this.step >= 2) return;
    const free = (this.mode === "copy" || this.mode === "heart") && !this._dotsBack;
    if (!free) {
      if (this._quietAsked === tracer) return;
      this._quietAsked = tracer;
      if (!tracer.strokes().length) { speech.say("ui_start_at_the_dot"); return; }
      tracer.showMe();
      speech.say("ui_show_me");
      return;
    }
    this._quietSteps ||= new WeakMap();
    const step = this._quietSteps.get(tracer) || 0;
    if (step >= 2) return;
    this._quietSteps.set(tracer, step + 1);
    const empty = !tracer.strokes().length;
    if (step === 0) {
      this._nudgeModel();
      if (empty) { this._callStartDot(); speech.say("ui_start_at_the_dot"); }
      else if (tracer.lightMissing?.() && this.mode === "copy") speech.say("ui_copy_look");
      tracer.restartQuiet?.();
      return;
    }
    this._helped = true;
    if (empty) { this._callStartDot(); tracer.showMe(); }
    else { tracer.showMe({ inFrame: true }); tracer.lightMissing?.(); }
    speech.say("ui_show_me");
  },

  /** Copy or by heart, two whole tries that did not land: keep the lines she got
   * right (the smallest set that still shows every part she has), sweep only the rest,
   * light what is missing on her drawing and walk the first missing part there. */
  async _helpOnHerDrawing(tracer) {
    if (this._sweepingHelp) return false;
    if (!tracer._matchedStrokes?.size || !tracer._frame) return this._dotsComeBack(tracer);
    this._sweepingHelp = true;
    const view = this._workView;
    try {
      const strokes = tracer.snapshot?.()?.strokes || [];
      const keep = await this._strokesToKeep(tracer, strokes);
      if (!this._alive || this.tracer !== tracer || view !== this._workView || this._held()) return false;
      if (!keep.length) { this._sweepingHelp = false; return this._dotsComeBack(tracer); }
      if (keep.length < strokes.length && !await tracer.sweepAway({ keep })) return false;
      if (!this._alive || this.tracer !== tracer || view !== this._workView) return false;
      // Only a stray line stood between her and a whole picture: it counts now.
      if (!tracer.missingParts?.().length) { tracer.load?.(tracer.strokes()); return true; }
      // The hand first (a touch, even its own, puts the light out), then the light stays.
      tracer.showMe({ inFrame: true });
      tracer.lightMissing?.();
      speech.say("ui_show_me");
      return true;
    } finally { this._sweepingHelp = false; }
  },

  /** Which of her lines carry the parts she has on empty paper, the strokes least like
   * the picture tried first. Only the tracer's own reading decides. */
  async _strokesToKeep(tracer, strokes) {
    const glyph = tracer?.glyph;
    if (!glyph?.strokes?.length || !strokes.length || strokes.length > KEEP_SEARCH_MAX) return [];
    const parts = list => traceParts(list, glyph, { free: true }).matched;
    const want = parts(strokes);
    if (!want.size) return [];
    const all = strokes.map((_, i) => i);
    const keep = new Set(all);
    for (const i of [...all].reverse()) {
      const trial = all.filter(k => keep.has(k) && k !== i);
      if (!trial.length) break;
      await new Promise(resolve => setTimeout(resolve, 0));
      const got = parts(trial.map(k => strokes[k]));
      if ([...want].every(part => got.has(part))) keep.delete(i);
    }
    return all.filter(i => keep.has(i));
  },

  _nudgeModel() {
    const model = this.model;
    if (!model?.animate || document.documentElement.classList.contains("reduced-motion")) return;
    model.animate([{ transform: "scale(1)" }, { transform: "scale(1.16)" }, { transform: "scale(1)" }], { duration: 650, iterations: 2, easing: "ease-in-out" });
  },

  async _dotsComeBack(tracer) {
    if (this._dotsBack || this._sweepingHelp) return false;
    this._sweepingHelp = true;
    const view = this._workView;
    try {
      const swept = await tracer.sweepAway();
      if (!swept || !this._alive || this.tracer !== tracer || view !== this._workView) return false;
      this._dotsBack = true;
      clearTimeout(this._modelTimer);
      this.model?.classList.remove("is-hidden");
      tracer.freePaper = false;
      tracer.setLevel(2);
      this._positionStartDot();
      tracer.showMe();
      speech.say("ui_show_me");
      return true;
    } finally { this._sweepingHelp = false; }
  },

  _handleResult(result) {
    if (!this.tracer || this.step >= 2 || this._watching || this._finishing) return;
    if (result?.reason === "scribble") {
      const tracer = this.tracer;
      const visit = this._visit;
      this._finishing = true;
      this._updateDone();
      speech.say("ui_scribble_reset");
      clearTimeout(this._resetTimer);
      this._resetTimer = setTimeout(() => {
        if (!this._alive || visit !== this._visit || tracer !== this.tracer) return;
        tracer.discardLastAttempt();
        this._finishing = false;
        this._strokeEnd();
      }, 220);
    } else if (result?.tier >= 1) {
      void this._complete({ matched: true, tier: result.tier });
    } else {
      this.tracer.continueDrawing();
      if (!this._hinted) { this._hinted = true; speech.say("ui_try_the_path"); }
    }
  },

  _snapshot() {
    if (!this.tracer) return { version: 1, coordinateSpace: "glyph", glyph: this.item && this.item.id, strokes: [] };
    if (this.tracer.snapshot) return this.tracer.snapshot();
    return { version: 1, coordinateSpace: "pixel", glyph: this.item.id, strokes: this.tracer.strokes() };
  },

  _strokeEnd() {
    if (!this.tracer || !this.item) return;
    this._layoutPaper?.();
    const snapshot = this._snapshot();
    if (this._watching) return;
    this._positionStartDot();
    void this._rememberModeDraft();
    this._updateDone(snapshot);
  },

  _updateDone(snapshot = this._snapshot()) {
    if (!this.doneButton) return;
    const meaningful = drawingHasMarks(snapshot.strokes, snapshot.coordinateSpace === "glyph" ? 5 : 12);
    this.doneButton.disabled = !meaningful || this._blocked();
    this.doneButton.classList.toggle("is-ready", meaningful && !this._blocked());
  },

  _captureDraft() {
    if (!this.tracer || !this.item || this._watching || !Number.isInteger(this.step)) return null;
    const snapshot = this._snapshot();
    return {
      id: this.item.id, step: this.step, mode: this.mode === "copy" || this.mode === "heart" ? this.mode : this.step === 2 ? "invent" : "try",
      strokes: snapshot.strokes,
      coordinateSpace: snapshot.coordinateSpace,
      attemptId: this.attemptId,
      guideRevision: bridgeGuideRevision(this.item.id, this.guideRevision, snapshot.strokes), at: Date.now(),
    };
  },

  _held() { return !!(this._penDown || this.tracer?.pen?.drawing || this.tracer?.pen?.activeId != null); },
  _blocked() { return !this._alive || this._held() || this._finishing || this._moving || this._checkpointing; },
  _active(visit) { return this._alive && this._visit === visit; },

  _paintSaveStatus() {
    if (!this._alive) return;
    const message = bridgeCheckpointMessage(this._draftIssue, db.isMemory());
    if (this.notice) { this.notice.textContent = this._draftIssue ? message : db.isMemory() ? "Only here while the app is open" : ""; this.notice.hidden = !!this._draftIssue || !this.notice.textContent; }
    if (this.saveRetry) { this.saveRetry.hidden = !this._draftIssue; this.saveRetry.disabled = this._blocked(); this.saveRetry.setAttribute("aria-label", message || "Try saving again"); }
    this._updateDone();
  },

  _rememberModeDraft({ pointer = true, draft = this._captureDraft(), teardown = false } = {}) {
    const visit = this._visit;
    const tail = this._saveTail || Promise.resolve();
    this._savingCount = (this._savingCount || 0) + 1;
    const task = tail.then(async () => {
      if (!teardown && !this._active(visit)) return false;
      try {
        if (draft) {
          const key = bridgeDraftSlot(draft.id, draft.step, draft.mode);
          if (draft.strokes.length) {
            if (draft.coordinateSpace !== "glyph") throw Object.assign(new Error("legacy pixel paper"), { code: "bridge-pixel-draft" });
            const saved = await saveBridgeDraft(draft);
            if (!saved) throw new Error("draft refused");
            if (this._active(visit)) this._modeDrafts.set(key, saved);
          } else {
            await deleteBridgeDraft(draft.id, draft.step, draft.mode);
            if (this._active(visit)) this._modeDrafts.delete(key);
          }
          if (pointer && this._active(visit)) {
            // The durable draft owns every point. The resume row only identifies
            // the last viewed mode and is serialized before route entry.
            await db.put("kv", "resume", { screen: "bridge", params: { id: draft.id, step: draft.step, mode: draft.mode === "copy" || draft.mode === "heart" ? draft.mode : "", attemptId: draft.attemptId, coordinateSpace: draft.coordinateSpace, guideRevision: draft.guideRevision }, strokes: [], at: Date.now() });
          }
        }
        if (this._active(visit)) { this._draftIssue = ""; this._paintSaveStatus(); }
        return teardown || this._active(visit);
      } catch (error) {
        if (this._active(visit)) { this._draftIssue = error.code || "bridge-write"; this._paintSaveStatus(); }
        return false;
      } finally {
        if (this._visit === visit) {
          this._savingCount = Math.max(0, this._savingCount - 1);
          if (this._alive && !this._savingCount) bus.emit("activity:idle");
        }
      }
    });
    this._saveTail = task.then(() => undefined);
    return task;
  },

  async _transition(render, rememberEntry = false) {
    if (this._blocked()) return false;
    const visit = this._visit; this._moving = true; this._paintSaveStatus();
    try {
      if (!await this._rememberModeDraft() || !this._active(visit)) return false;
      render();
      if (rememberEntry && !await this._rememberModeDraft()) return false;
      return this._active(visit);
    } catch (error) {
      if (this._active(visit)) { this._draftIssue = error.code || "bridge-write"; this._paintSaveStatus(); }
      return false;
    } finally { if (this._visit === visit) { this._moving = false; this._paintSaveStatus(); bus.emit("activity:idle"); } }
  },

  _draftKey() { return bridgeDraftSlot(this.item.id, this.step, this.mode); },

  _toggleModel() {
    if (!this.model || this.step !== 2 || this._blocked()) return;
    const hidden = this.model.classList.toggle("is-hidden");
    this.model.setAttribute("aria-label", hidden ? "show example" : "hide example");
    sfx.play("tap");
  },

  async _complete(options = {}) {
    if (this._blocked() || this._watching || !this.tracer || !this.item) return false;
    const snapshot = this._snapshot();
    if (!drawingHasMarks(snapshot.strokes, snapshot.coordinateSpace === "glyph" ? 5 : 12)) {
      this._updateDone(snapshot);
      return;
    }
    this._finishing = true;
    this._updateDone(snapshot);
    const visit = this._visit;
    const item = this.item;
    const step = this.step;
    const attemptId = this.attemptId;
    const mode = this.mode;
    const draftKey = this._draftKey();
    const plan = bridgeCompletionPlan(step, options);
    const rung = this.rung, helped = !!this._helped;
    // A picture first climbed now starts from the steps finished before this one.
    const priorSteps = (progress.get().drawings?.[item.id]?.steps || []).slice();
    try {
      if (!await this._rememberModeDraft()) { if (this._active(visit)) this.tracer?.continueDrawing?.(); return false; }
      if (!this._active(visit)) return false;
      const painted = snapshot.coordinateSpace === 'glyph'
        ? await livingDrawingPng(item,snapshot.strokes,{plain:rung != null && !plan.matched}) : null;
      if (!this._active(visit)) return false;
      const png = painted || this.tracer.ink?.toPNG?.(512,512) || null;
      const savedPicture = await saveBridgePicture({ id: item.id, step, png, strokes: snapshot.strokes,
        coordinateSpace:snapshot.coordinateSpace, attemptId, partialRung:plan.matched ? null : rung, guideRevision:this.guideRevision });
      if (!savedPicture) throw new Error("picture refused");
      if (!this._active(visit)) return false;
      const prior = this._pictureIndex?.get(item.id) || [];
      if(savedPicture.row && !prior.some(entry=>entry.key===savedPicture.key)) {
        prior.push({key:savedPicture.key,day:savedPicture.row.day}); this._pictureIndex?.set(item.id,prior);
      }
      let drawingResult = { earned: false, galleryKey: savedPicture.key };
      if (plan.recordsProgress) {
        // The Bridge owns the actual keepsake row above. Passing no PNG prevents
        // progress from writing a second gallery item for independent drawing.
        drawingResult = await progress.recordDrawing(item.id, step, { png: null, strokes: snapshot.strokes });
        drawingResult.galleryKey = savedPicture.key;
      }
      if (!this._active(visit)) return false;
      let playResult = { rewarded: false, petals: 0, flowers: 0, credited: true };
      if (typeof progress.recordPlay === "function") playResult = await progress.recordPlay("drawing", item.id, attemptId);
      if (!this._active(visit)) return false;
      await deleteBridgeDraft(item.id, step, mode, attemptId);
      if (!this._active(visit)) return false;
      if (this._modeDrafts.get(draftKey)?.attemptId === attemptId) this._modeDrafts.delete(draftKey);
      await resume.clear();
      if (!this._active(visit) || this.item !== item) return false;
      sfx.play("sparkle");
      // The ladder: a finish with no help climbs this picture one rung.
      let climb = null;
      if (plan.matched && rung != null) {
        try {
          climb = await recordLadderFinish(item.id, rung, { helped, steps: priorSteps,
            heartKey: rung === RUNG_HEART ? savedPicture.key : "" });
          if (this._ladder) this._ladder.subjects[item.id] = climb.entry;
          if (climb.newHeart && png) this._heartPictures?.set(item.id, png);
        } catch { climb = null; }
      }
      if (!this._active(visit) || this.item !== item) return false;
      if (climb?.newHeart) speech.say("shop_remembered");
      else if (plan.matched) speech.praise(plan.tier);
      else if (!db.isMemory()) speech.say("bridge_saved");
      this._showReward({ item, step, png, snapshot, drawingResult, playResult, plan, climb, rung });
      return true;
    } catch (error) {
      if (this._active(visit)) { this._draftIssue = error.code || "bridge-write"; this.tracer?.continueDrawing?.(); }
      return false;
    } finally {
      if (this._active(visit)) { this._finishing = false; this._paintSaveStatus(); bus.emit("activity:idle"); }
    }
  },

  _showReward({ item, step, png, snapshot, drawingResult, playResult, plan, climb=null, rung=null, archived=false, revision=this.guideRevision }) {
    this._destroyTracer();
    const view = this._workView;
    this._finishing = false;
    this._hinted = false;
    this.root.classList.remove("is-drawing", "is-picking","is-choosing-mode");
    this.root.classList.add("is-reward");
    this.main.innerHTML =
      '<div class="bridge-reward">' +
        '<div class="bridge-reward-burst" aria-hidden="true"></div>' +
        '<button type="button" class="bridge-preview tap"></button>' +
        '<div class="bridge-petals" aria-label="flower petals"></div>' +
        '<div class="bridge-reward-actions"></div>' +
      '</div>';

    const preview = this.main.querySelector(".bridge-preview");
    preview.setAttribute('aria-label', `play with your drawing of ${item.label}`);
    const playSound=motion => sfx.play(({rock:'bubble',roll:'shop_cookie',ring:'ding',open:'unwrap',lights:'chime',wave:'snow',twirl:'sparkle',swing:'ding',swim:'bubble',sail:'splash',fly:'whoosh',hop:'boing',dance:'giggle',nod:'twinkle'})[motion] || 'tap');
    const unfinished = rung != null && !plan?.matched && snapshot?.strokes?.length > 0;
    if (snapshot?.coordinateSpace === 'glyph' && snapshot.strokes?.length) {
      this._stopDrawing=showLivingDrawing(preview,item,snapshot.strokes,playSound,{plain:unfinished});
    } else if (png) this._stopDrawing=showSavedDrawing(preview,item,png,playSound);
    if (drawingResult && drawingResult.earned) preview.classList.add("earned-sticker");
    // A matched finish brings a funny ending once her drawing has played: someone she
    // loves does a silly thing with it (js/world/drawing-gag.js). Whether is earned
    // (js/state/drawing-gags.js); which one is the surprise.
    const helped = !!this._helped, living = this._stopDrawing;
    if (!archived && plan?.matched && rung != null) {
      // Only the review link pins a story without writing to history. The usual
      // game claims one ending first and keeps that exact ID, including on retries.
      const pool = gagsFor(item.id);
      const review = typeof location !== 'undefined' && new URLSearchParams(location.search).get('five') === '1';
      const show = async () => {
        const key = this._five && this._stories[item.id];
        const pinned = review && remakes[item.id] && key && pool.find(gag => gag.play === key);
        const gag = pinned || await claimDrawingGag(item.id, pool, { matched: true, helped, rung, archived });
        const five = key && gag?.play === key ? await this._five : null;
        if (!gag || !this._alive || this._workView !== view || !preview.isConnected) return;
        if (five) {
          const stop = five.tryStory({preview, gag, png, freeze:()=>living?.(),
            active:()=>this._alive && this._workView === view});
          this._stopDrawing=()=>{ living?.();stop(); };
          return;
        }
        if (outdoor[item.id]) return; // A missing story leaves her living drawing playable.
        const stage = document.createElement("div");
        preview.after(stage);
        const stopGag = playDrawingGag({ stage, preview, gag, png, dressed: preview.dataset.dressed === "true", freeze: () => living?.() });
        this._stopDrawing = () => { living?.(); stopGag(); };
      };
      void show();
    }

    const petals = this.main.querySelector(".bridge-petals");
    const count = Math.max(0, Math.min(2, Number(playResult && playResult.petals) || 0));
    for (let i = 0; i < 3; i += 1) {
      const petal = document.createElement("span");
      petal.className = `bridge-petal ${i < count ? "is-filled" : ""}`;
      petals.appendChild(petal);
    }
    if (playResult && playResult.rewarded) petals.classList.add("just-earned", "is-flower");

    const actions = this.main.querySelector(".bridge-reward-actions");
    const shelf=this._shelf || drawingShelf(settings.get());
    // The big card: the same picture one rung up when she has just climbed it,
    // otherwise the next picture on the shelf not yet drawn by heart.
    const next = archived || !plan?.matched ? { item, rung: rung ?? this._entry(item).rung }
      : bridgeNextAfter(item, climb, shelf, candidate => this._entry(candidate));
    const nextPaper = bridgeRungPaper(next.rung);
    const rungName = ["on the road", "on the dots", "beside the picture", "by heart"][next.rung];
    const primary = iconButton("next",(unfinished ? "Continue drawing " : "Draw ")+next.item.label+" "+rungName,"bridge-primary", () => {
      if (!this._alive || this._workView !== view) return;
      sfx.play("tap");
      if (unfinished) {
        // The kept picture is safe. Continue the actual lines in a new attempt.
        const newer = this._modeDrafts.get(bridgeDraftSlot(item.id,step,nextPaper.mode));
        if (newer) this._start(item,step,null,null,null,nextPaper.mode);
        else this._start(item,step,snapshot.strokes,null,snapshot.coordinateSpace,nextPaper.mode,revision);
      } else this._start(next.item,nextPaper.step,null,null,null,nextPaper.mode);
    });
    primary.innerHTML='';
    primary.dataset.nextId=next.item.id; primary.dataset.nextStep=String(nextPaper.step); primary.dataset.nextRung=String(next.rung);
    if (climb?.climbed && next.item === item) primary.classList.add("is-climb");
    const ownCard = this._heartPictures?.get(next.item.id);
    if (ownCard) primary.append(drawingPhoto({ png: ownCard }, 'bridge-next-picture'));
    else appendSubjectArt(primary,next.item,'bridge-next-picture');
    primary.append(this._ladderMarks(next.item, 'bridge-next-marks bridge-next-ladder', { now: next.rung }));
    const choose = iconButton("choose", "choose another picture", "bridge-choose", () => {
      if (!this._alive || this._workView !== view) return;
      sfx.play("tap");
      const index = Math.max(0, (this._shelf || drawingShelf(settings.get())).findIndex((drawing) => drawing.id === item.id));
      this._showPicker(Math.floor(index / BRIDGE_SUBJECT_PAGE_SIZE));
      speech.say("ui_lets_draw");
    });
    const againPaper = rung != null ? bridgeRungPaper(rung) : { step, mode: "" };
    const again = iconButton("replay", `draw ${item.label} again`, "bridge-again", () => {
      if (!this._alive || this._workView !== view) return;
      sfx.play("tap");
      this._start(item,againPaper.step,null,null,null,againPaper.mode);
    });
    again.append(drawingPhoto({png},'bridge-again-ink'));
    choose.innerHTML='';
    const cup=document.createElement('img'); cup.src='assets/art/final/places/art.webp'; cup.alt=''; choose.append(cup);
    actions.append(primary, again, choose);
    if (png && isPreviewRouteEnabled('riverlight') && settings.isActivityEnabled('riverlight') && settings.get().valleyProfile==='rayna') {
      const sail = document.createElement('button');
      sail.type='button'; sail.className='bridge-voyage'; sail.setAttribute('aria-label','Sail with my drawing');
      sail.innerHTML='<img src="assets/art/final/riverlight/door.webp" alt="">';
      sail.addEventListener('click',()=>void router.go('riverlight',{ink:png}));
      this.main.querySelector('.bridge-reward').append(sail);
    }
    this.main.querySelector('.bridge-reward').dataset.archived=String(archived);
    void this._hangPictures(this.main.querySelector('.bridge-reward'),drawingResult?.galleryKey);
  },

  _destroyTracer() {
    this._stopDrawing?.(); this._stopDrawing=null;
    clearTimeout(this._modelTimer); this._modelTimer = 0;
    clearTimeout(this._dotTimer); this._dotTimer = 0; this._startDot = null;
    this._workView = (this._workView || 0) + 1;
    clearTimeout(this._pipTimer); this._hintPip?.remove(); this._hintPip=null;
    this._layoutObserver?.disconnect(); this._layoutObserver = null;
    for (const [button, guard] of this._toolGuards || []) button.removeEventListener('click', guard, true);
    this._toolGuards = [];
    this._watchTicket = (this._watchTicket || 0) + 1;
    this._watching = false;
    this.root?.classList.remove("is-watching");
    clearTimeout(this._resetTimer);
    this._resetTimer = 0;
    if (this.tracer && this.tracer.destroy) this.tracer.destroy();
    this.tracer = null;
    this.paper = null; this.paperStage = null;
    this.doneButton = null;
    if (this.host) this.host._tracer = null;
  },

  busy() {
    return !!(this._held() || this._finishing || this._moving || this._checkpointing || this._savingCount);
  },

  breakBusy() { return this.busy(); },

  async beforeLeave() {
    if (!this._alive) return true;
    if (this._blocked()) return false;
    const visit = this._visit; this._checkpointing = true; this._paintSaveStatus();
    try { const saved = await this._rememberModeDraft(); await flushBridgeWrites(); return saved && this._active(visit); }
    finally { if (this._visit === visit) { this._checkpointing = false; this._paintSaveStatus(); bus.emit("activity:idle"); } }
  },

  beforeBreak() { return this.beforeLeave(); },

  onBack() {
    if (this._blocked()) return false;
    if (this.root && this.root.classList.contains("is-drawing") && this.item) {
      return this._showModes(this.item, { preserve: true });
    } else if (this.root && this.root.classList.contains("is-choosing-mode") && this.item) {
      const index = Math.max(0, (this._shelf || drawingShelf(settings.get())).findIndex((drawing) => drawing.id === this.item.id));
      return this._showPicker(Math.floor(index / BRIDGE_SUBJECT_PAGE_SIZE));
    } else return router.go("map", {}, { dir: "right" });
  },

  unmount() {
    // A direct teardown retains final ink but never writes a late route pointer.
    if (this._alive && this.tracer && !this._watching && !this._finishing) void this._rememberModeDraft({ pointer: false, teardown: true });
    this._alive = false;
    this._drawingRecovery?.remove(); this._drawingRecovery = null; this._drawingRetry = null; this._openingDrawings = false;
    this._visit = (this._visit || 0) + 1;
    this._destroyTracer();
    if (typeof window !== 'undefined') window.removeEventListener('resize', this._boundLayout);
    this._boundLayout = null;
    for (const off of this._offs || []) off();
    this._offs = [];
    if (this._mute && this._mute.destroy) this._mute.destroy();
    this._mute = null;
    this.root?.removeEventListener("pointerdown", this._inputGuard, true); this._inputGuard = null;
    this.notice = this.saveRetry = null;
    this._back = null;
    this.item = null;
    this._modeDrafts && this._modeDrafts.clear();
    this._penDown = false;
    this._finishing = false;
    this._moving = this._checkpointing = false;
  },
};

export default bridge;
