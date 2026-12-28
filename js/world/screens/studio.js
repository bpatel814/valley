import { installIdleHelp } from '../idle-help.js';
import session from '../../state/session.js';
import { installControlCue } from '../control-cue.js';
import { paintArrow, paintClose } from '../way-back.js';
// Open Rainbow Studio: blank paper, child-led marks, stamps, undo, save, and remix.
import { strokeWidthAt, makeSurface, copyPatch } from "../../engine/ink.js";
import { onPress } from "../../next/shop/press.js";
import { rainbowAt } from "../palette.js";
import { crayon } from "../../next/crayon-box.js";
import { nextHomeOn } from "../../next/pref.js";
import { PenInput } from "../../engine/pen.js";
import { drawingSVG } from "../../data/drawings.js";
import {
  STUDIO_COLORS,
  STUDIO_STAMPS,
  studioColorChoices,
  studioStampChoices,
  STUDIO_COLOR_BY_ID,
  STUDIO_STAMP_BY_ID,
  trayPage,
  nextTrayPage,
  trayPageOf,
  STUDIO_TRAY_CELLS,
  studioPaperFrame,
  studioPaperToCanvas,
  studioCanvasToPaper,
} from "../../data/studio.js";
import {
  blankStudioDocument,
  normaliseStudioDocument,
  studioHasContent,
  undoStudioDocument,
  saveStudioDraft,
  saveStudioDraftSoon,
  rememberSweptPage,
  loadSweptPage,
  studioPageMarked,
  loadStudioDraft,
  saveStudioPicture,
  listStudioPictures,
  loadStudioPicture,
  flushStudioWrites,
} from "../../state/studio.js";
import { christmasActive } from "../../data/season.js";
import settings from "../../state/settings.js";
import db from "../../state/db.js";
import router, { homeButton, muteButton, tapify, recoveryAction } from "../router.js";
import { addScenery } from "../scene.js";
import art from "../art.js";
import bus from "../bus.js";
import speech from "../../audio/speech.js";
import sfx from "../../audio/sfx.js";
import { openShowAndTell } from "../show-and-tell.js";
import { selectCreationPicture } from "../../state/creation-frame.js";

// Match the retained v1 document bounds before any new mark is accepted.
// The live document is normalized on load; idle guidance only needs an empty-paper check.
export function studioIdlePaperEmpty(document) { return Array.isArray(document?.strokes) && Array.isArray(document?.stamps) && !document.strokes.length && !document.stamps.length; }

export const STUDIO_IDLE_VOICE_LIMIT = 2;

export const STUDIO_INPUT_CAPACITY = Object.freeze({ strokes: 512, stamps: 200, points: 8192 });

const ICONS = {
  brush: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M42 9 55 22 28 49 15 50 16 37Z" fill="#f2799b" stroke="currentColor" stroke-width="4"/><path d="M15 49c-7 1-9 5-9 9 8 1 14-1 17-8" fill="#5aa9e6" stroke="currentColor" stroke-width="4"/></svg>',
  stamp: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M21 31c1-8 5-13 11-13s10 5 11 13l3 9H18Z" fill="#ffe98a" stroke="currentColor" stroke-width="4"/><rect x="11" y="39" width="42" height="13" rx="5" fill="#9a7fe0" stroke="currentColor" stroke-width="4"/><path d="M15 57h34" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>',
  undo: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M26 18 10 32l16 14V36h13c10 0 14 7 14 16" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  clear: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M43 8 27 37" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><path d="M17 34 31 42 24 57C13 55 7 50 7 43Z" fill="#ffd3ab" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M13 43c5 4 10 6 15 6" fill="none" stroke="#f2a565" stroke-width="3"/></svg>',
  pictures: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="9" y="14" width="43" height="36" rx="5" fill="#fffdf8" stroke="currentColor" stroke-width="5"/><path d="m14 43 11-12 8 8 7-7 12 12" fill="#b8f0d2" stroke="currentColor" stroke-width="4"/><circle cx="40" cy="25" r="5" fill="#ffe98a"/><path d="M18 56h37V23" fill="none" stroke="currentColor" stroke-width="4"/></svg>',
  save: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 17C23 10 13 12 8 15v37c8-3 16-1 24 4 8-5 16-7 24-4V15c-8-3-17-5-24 2Z" fill="#fffdf8" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M32 17v39" stroke="currentColor" stroke-width="4"/><path d="M21 25c-6-8-14 1 0 12 14-11 6-20 0-12Z" fill="#f2799b" stroke="none"/></svg>',
  guide: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 50c11-25 18-34 26-27 7 6-2 20 6 22 7 2 8-12 16-25" fill="none" stroke="#9a7fe0" stroke-width="5" stroke-linecap="round" stroke-dasharray="4 7"/><circle cx="8" cy="50" r="5" fill="#f2799b"/><path d="m48 9 7 7-9 9-9-9Z" fill="#ffe98a" stroke="currentColor" stroke-width="3"/></svg>',
  next: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M13 32h38M38 18l14 14-14 14" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  back: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M51 32H13M26 18 12 32l14 14" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  keep: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 32c8-13 20-18 34-10l6-8v23l-23 1 9-8c-8-3-15 0-21 8" fill="#b8f0d2" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/></svg>',
  new: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="10" width="44" height="44" rx="7" fill="#fffdf8" stroke="currentColor" stroke-width="5"/><path d="M32 21v22M21 32h22" stroke="#4fc38a" stroke-width="6" stroke-linecap="round"/></svg>',
  talk: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 13h44v31H30L18 54V44h-8Z" fill="#fff2b6" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><circle cx="24" cy="29" r="3"/><circle cx="32" cy="29" r="3"/><circle cx="40" cy="29" r="3"/></svg>',
  map: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="9" y="11" width="46" height="39" rx="6" fill="#fffdf8" stroke="currentColor" stroke-width="5"/><path d="M15 43 27 30l9 8 7-7 12 12" fill="#b8f0d2" stroke="currentColor" stroke-width="4"/><path d="M32 55v-8" stroke="currentColor" stroke-width="5"/><path d="M22 57h20" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>',
  lift: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="m10 47 5-14 20-20 12 12-20 20Z" fill="#ffd3ab" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M50 35V8m-9 9 9-9 9 9" fill="none" stroke="#397fc2" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 57h30" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>',
};

function actionButton(icon, label, className, onTap, isActive) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `studio-button tap ${className || ""}`;
  button.setAttribute("aria-label", label);
  button.innerHTML = icon === 'more' ? '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="12" cy="32" r="5" fill="currentColor"/><circle cx="32" cy="32" r="5" fill="currentColor"/><circle cx="52" cy="32" r="5" fill="currentColor"/></svg>' : ICONS[icon];
  // Each control wears its own picture: never Home's house, Undo's arrow or a
  // stamp's painting. "My pictures" shows her own latest picture once she has one,
  // "on the map" shows her picture on the valley's picture line, and the guide
  // button is the Draw along door from the map, where it takes her.
  const painted = {
    undo: 'ui/undo', clear: 'ui/clear', pictures: 'ui/sticker_frame', save: 'ui/heart',
    guide: 'home/drawing-door', next: 'ui/arrow_right', back: 'ui/arrow_left',
    stamp: 'ui/studio_stamps',
  }[icon];
  if (painted) {
    const image = document.createElement('img');
    image.src = 'assets/art/final/' + painted + '.webp';
    image.alt = '';
    button.innerHTML = '';
    button.append(image);
  }
  const phraseKey = className?.split(/\s+/).includes('studio-tool') ? ({brush:'studio_brush',stamp:'studio_stamp'})[icon] || ''
    : ['studio-pictures','studio-dialog-pictures'].some(cls => className?.split(/\s+/).includes(cls)) ? 'studio_pictures' : '';
  installControlCue(button, { phraseKey, isActive });
  // Chromium may suppress the click just after a drawn line. Keep the drag
  // and confirmation handlers separate, but answer the next tool on lift.
  if (/^studio-(tool|undo|save|clear|pictures|capacity-keep|page)\b/.test(className)) {
    onPress(button, onTap);
    return tapify(button);
  }
  return tapify(button, onTap);
}

function pictureNotice(element, description) {
  element.setAttribute('aria-label', description);
  element.setAttribute('role', 'img');
  element.title = description;
  const image = document.createElement('img');
  image.src = 'assets/art/final/ui/hand.webp';
  image.alt = '';
  image.className = 'studio-notice-picture';
  element.append(image);
}

// A touch that has travelled less than this is a resting hand or a still dot.
const STILL_PX = 28;
// A stamp starts to follow the finger after this much travel; less is a tap.
const DRAG_START_PX = 10;

// Her own picture as a button face: a kept PNG, or a live canvas snapshot.
function pictureFace(source, className = 'studio-own-picture') {
  const face = document.createElement('span');
  face.className = className;
  face.setAttribute('aria-hidden', 'true');
  if (typeof source === 'string') {
    const image = new Image(); image.src = source; image.alt = '';
    face.append(image);
  } else if (source) face.append(source);
  return face;
}

function makeId(prefix) {
  const suffix = typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID().slice(0, 12)
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  return `${prefix}_${suffix}`;
}

function svgImage(markup) {
  return new Promise((resolve) => {
    if (!markup) { resolve(null); return; }
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  });
}

const rainbowInk = Array.from({ length: 256 }, (_, i) => rainbowAt(i / 256));
const reducedPaintMotion = () => settings.get().reducedMotion || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// How far a pen has to lean before the line opens into a soft band. A child's usual grip
// stands well above this, so ordinary drawing never changes by itself.
const LEAN_FROM = 40 * Math.PI / 180, LEAN_FULL = 22 * Math.PI / 180;
export function studioLean(altitudeAngle) {
  const angle = Number(altitudeAngle);
  if (!Number.isFinite(angle) || angle >= LEAN_FROM) return 0;
  const u = Math.min(1, (LEAN_FROM - angle) / (LEAN_FROM - LEAN_FULL));
  return u * u * (3 - 2 * u);
}

// Crayon on paper: the leaned band catches only the tooth of the page. The grain belongs
// to the page, not the line, so lines that cross or overlap never build up into beads.
const GRAIN = 96, GRAIN_STEPS = 4, grains = new Map();
function grainInk(ctx, color, lean, scale) {
  const level = Math.max(1, Math.min(GRAIN_STEPS, Math.ceil(lean * GRAIN_STEPS)));
  const key = color + level;
  let tile = grains.get(key);
  if (tile === undefined) {
    tile = makeSurface(GRAIN, GRAIN);
    const g = tile?.getContext?.('2d');
    if (g?.createImageData) {
      const image = g.createImageData(GRAIN, GRAIN), rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
      const cover = 1 - level / GRAIN_STEPS * .5;
      const noise = (x, y) => {
        let h = (((x + GRAIN) % GRAIN) * 374761393 + ((y + GRAIN) % GRAIN) * 668265263) >>> 0;
        h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
      };
      for (let y = 0; y < GRAIN; y++) for (let x = 0; x < GRAIN; x++) {
        // Neighbours averaged in, so the grain is soft clumps rather than television snow.
        const v = noise(x, y) * .4 + (noise(x + 1, y) + noise(x - 1, y) + noise(x, y + 1) + noise(x, y - 1)) * .15;
        const i = (y * GRAIN + x) * 4;
        image.data[i] = rgb[0]; image.data[i + 1] = rgb[1]; image.data[i + 2] = rgb[2];
        image.data[i + 3] = Math.round(255 * Math.max(0, Math.min(1, (cover - v) * 7 + .5)));
      }
      g.putImageData(image, 0, 0);
    } else tile = null;
    if (grains.size > 200) grains.clear();
    grains.set(key, tile);
  }
  const pattern = tile && ctx.createPattern?.(tile, 'repeat');
  if (!pattern) return null;
  try { pattern.setTransform?.(new DOMMatrix().scale(scale / 760)); } catch { /* the plain tile is fine */ }
  return pattern;
}

/** Where painting a stroke has got to, so the next frame only adds what is new. */
const newPass = () => ({ at: 0, tip: null, distance: 0, nextStar: 0, stars: [] });

/** Paint the stroke's line from where `pass` stopped. Returns the patch it touched. */
function paintLine(ctx, stroke, frame, pass) {
  const scale = Math.min(frame.width, frame.height);
  const width = stroke.width * scale;
  const starry = stroke.brush === 'sparkle' || stroke.brush === 'snow';
  const points = stroke.points;
  let patch = null;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (let i = pass.tip ? pass.at : 0; i < points.length; i++) {
    const b = points[i], a = pass.tip || b;
    const ax = frame.x + a.x * frame.width, ay = frame.y + a.y * frame.height;
    const dx = (b.x - a.x) * frame.width, dy = (b.y - a.y) * frame.height;
    const length = Math.hypot(dx, dy);
    if (pass.tip && i === pass.at && !length) continue;    // already painted to here
    const hue = Math.floor(((pass.distance + length / 2) / scale % 1) * 256);
    const rainbow = stroke.brush === 'rainbow';
    const ink = rainbow ? rainbowInk[hue] : stroke.color;
    const lean = ((a.s || 0) + (b.s || 0)) / 2;
    ctx.lineWidth = strokeWidthAt(width, .25 + .25 * (a.p + b.p), 'solid') * (1 + 2.6 * lean);
    ctx.strokeStyle = ctx.fillStyle = (lean > .04 && grainInk(ctx, rainbow ? rainbowInk[hue & ~7] : ink, lean, scale)) || ink;
    ctx.beginPath();
    if (length) { ctx.moveTo(ax, ay); ctx.lineTo(ax + dx, ay + dy); ctx.stroke(); }
    else { ctx.arc(ax, ay, ctx.lineWidth / 2, 0, 2 * Math.PI); ctx.fill(); }
    if (starry) {
      while (pass.nextStar <= pass.distance + length) {
        const t = length ? (pass.nextStar - pass.distance) / length : 0;
        pass.stars.push([ax + dx * t, ay + dy * t, width * .52, a.t + (b.t - a.t) * t]);
        pass.nextStar += width * 2.7;
      }
    }
    const reach = ctx.lineWidth / 2 + 2;
    patch = [Math.min(patch?.[0] ?? Infinity, ax - reach, ax + dx - reach), Math.min(patch?.[1] ?? Infinity, ay - reach, ay + dy - reach),
      Math.max(patch?.[2] ?? -Infinity, ax + reach, ax + dx + reach), Math.max(patch?.[3] ?? -Infinity, ay + reach, ay + dy + reach)];
    pass.distance += length;
    pass.tip = b; pass.at = i;
  }
  return patch;
}

function paintStars(ctx, stroke, stars, liveTime) {
  for (const [x, y, size, at] of stars) {
    const age = liveTime - at;
    const r = size * (age >= 0 && age < 330 ? 1 + .7 * Math.sin(Math.PI * age / 330) : 1);
    if (stroke.brush === 'snow') {
      ctx.strokeStyle = '#a6daef';
      ctx.lineWidth = Math.max(1, r * .16);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * i / 3;
        const dx = Math.cos(a) * r * 1.4, dy = Math.sin(a) * r * 1.4;
        ctx.moveTo(x, y);
        ctx.lineTo(x + dx, y + dy);
        ctx.moveTo(x + dx * .5 - dy * .24, y + dy * .5 + dx * .24);
        ctx.lineTo(x + dx * .72, y + dy * .72);
      }
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = '#fff7c1';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4, radius = i % 2 ? r * .26 : r;
      const px = x + Math.cos(angle) * radius, py = y + Math.sin(angle) * radius;
      if (!i) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }
}

function drawPaintStroke(ctx, stroke, frame, liveTime) {
  const pass = newPass();
  ctx.save();
  paintLine(ctx, stroke, frame, pass);
  paintStars(ctx, stroke, pass.stars, liveTime);
  ctx.restore();
}

function drawStroke(ctx, stroke, frame, liveTime = Infinity) {
  if (['rainbow','sparkle','plain','snow'].includes(stroke.brush)) return drawPaintStroke(ctx, stroke, frame, liveTime);

  const points = stroke.points || [];
  if (!points.length) return;
  const scale = Math.min(frame.width, frame.height);
  const canvasPoint = (point) => studioPaperToCanvas(point, frame.aspect, frame.width, frame.height);
  // studioPaperToCanvas returns coordinates inside a zero-origin frame; add the frame inset.
  const at = (point) => {
    const mapped = canvasPoint(point);
    return { x: frame.x + mapped.x, y: frame.y + mapped.y };
  };
  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(2, stroke.width * scale);
  if (points.length === 1) {
    const point = at(points[0]);
    ctx.beginPath();
    ctx.arc(point.x, point.y, ctx.lineWidth * 0.52, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const first = at(points[0]);
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i < points.length - 1; i += 1) {
      const point = at(points[i]);
      const next = at(points[i + 1]);
      ctx.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2);
    }
    const last = at(points[points.length - 1]);
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }
  ctx.restore();
}

export const studio = {
  id: "studio",

  _button(icon, label, className, onTap) {
    const visit = this._visit;
    let button;
    button = actionButton(icon, label, className, event => {
      if (!this._alive || visit !== this._visit || !button.isConnected) return;
      // Her other hand (or wrist) may still rest on the paper. A tap on a
      // control means that contact is resting: settle it, then act.
      this._releaseRestingInput();
      if (this._loading || this._saving) return;
      return onTap(event);
    }, () => this._alive && visit === this._visit && !this._loading && !this._saving);
    return button;
  },

  async mount(host, params = {}) {
    this._visit = (this._visit || 0) + 1;
    this._workshopOrigin = ['rolling-run', 'river-run', 'music-band', 'map'].includes(params.workshopReturnTo) ? params.workshopReturnTo : null;
    this._workshopReturnTo = this._workshopOrigin === 'rolling-run' ? 'rolling-run' : null;
    const visit = this._visit;
    this._alive = true;
    this.host = host;
    this._mode = "brush";
    this._twinkling = null;
    this._stampMotion = null;
    this._winter = christmasActive(settings.get());
    // Her colour, brush and stamp stay chosen when she pops out and comes back
    // (kept on the screen object for this app session; nothing new is stored).
    const colors = studioColorChoices(settings.get()), stamps = studioStampChoices(settings.get());
    const kept = this._chosen || {};
    this._brush = ['plain', 'rainbow', 'sparkle'].includes(kept.brush) ? kept.brush : 'plain';
    this._color = colors.some(item => item.id === kept.color) ? kept.color : colors[0].id;
    this._stamp = stamps.some(item => item.id === kept.stamp) ? kept.stamp : stamps[0].id;
    this._colorPage = trayPageOf(colors, this._color);
    this._stampPage = trayPageOf(stamps, this._stamp);
    this._edits = [];
    this._drag = null;
    this._trayDrag = null;
    this._keptKey = "";
    this._keptPng = "";
    this._trayKey = "";
    this._pager = null;
    this._lifted = null;
    this._picturePage = 0;
    this._assetPromises = new Map();
    this._liveStroke = null;
    this._liveStamp = null;
    this._loading = true;
    this._initialLoadFailed = false;
    this._initialLoadInFlight = false;
    this._saving = false;
    this._capacityKind = "";
    this._saveProblem = false;
    this._keptContent = "";
    this._renderFrame = 0;
    this._resizePending = false;
    this._remixOf = "";
    // In the new Valley December opens on plain paper too: a tree says "decorate me", and what
    // is going on here is a ride. The tree is one tap away.
    this._document = blankStudioDocument(this._winter ? { paper: nextHomeOn() ? 'plain' : 'winter-tree' } : {});
    this._kept = this._inkLayer = this._pass = this._swept = this._sweptFace = null;

    const root = document.createElement("div");
    root.className = "studio is-brush";
    root.innerHTML =
      '<main class="studio-main">' +
        '<section class="studio-materials" aria-label="art materials">' +
          '<div class="studio-tools" role="group" aria-label="choose brush or stamps"></div>' +
          '<div class="studio-tray" role="group"></div>' +
        '</section>' +
        '<section class="studio-paper" aria-label="drawing paper"><canvas class="studio-canvas"></canvas></section>' +
        '<nav class="studio-actions" aria-label="picture actions"></nav>' +
      '</main>' +
      '<div class="studio-overlay-host"></div>';
    host.appendChild(root);
    addScenery(root, "map", { foreground: false });
    this.root = root;
    this.canvas = root.querySelector(".studio-canvas");
    this.paper = root.querySelector(".studio-paper");
    this.startCue = document.createElement('div');
    this.startCue.className = 'studio-start-cue';
    this.startCue.setAttribute('aria-hidden', 'true');
    this.startCue.innerHTML = '<span class="studio-start-picture"></span>';
    this.paper.append(this.startCue);
    this.paperChoice = null;
    if (this._winter) {
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.className = 'studio-paper-choice';
      choice.innerHTML = '<img alt="" src="assets/art/final/christmas/tree.webp">';
      tapify(choice, () => {
        this._releaseRestingInput();
        if (this._editingBlocked() || studioPageMarked(this._document)) return;
        this._document.paper = this._document.paper === 'winter-tree' ? 'plain' : 'winter-tree';
        sfx.play('tap');
        this._autosave();
        this._updateActions();
        this._scheduleRender();
      });
      this.paperChoice = choice;
      this.paper.append(choice);
    }
    this.keptLine = document.createElement('div');
    this.keptLine.className = 'studio-kept-line';
    this.keptLine.setAttribute('aria-hidden', 'true');
    this.paper.append(this.keptLine);
    this._keptRows = [];
    void listStudioPictures().then(rows => {
      if (this._alive && this._visit === visit && !this._keptRows.length) this._hangPictures(rows);
    }).catch(() => {});
    this.tray = root.querySelector(".studio-tray");
    this.overlayHost = root.querySelector(".studio-overlay-host");

    this._home = homeButton();
    this._mute = muteButton();
    root.append(this._home, this._mute);
    this._homeTap = event => this._beforeHomeTap(event);
    root.addEventListener('click', this._homeTap, true);
    this._buildTools();
    this._buildActions();
    this._renderTray();
    this._buildCapacityCue();

    this._connectPen();
    // Runs before the pen sees the event: a new finger on the paper while a
    // still, resting contact owns it settles that contact so the finger draws.
    this._restingTouch = event => this._paperPointerDown(event);
    this.paper.addEventListener('pointerdown', this._restingTouch, true);
    this.resizeObserver = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => this._requestResize())
      : null;
    this.resizeObserver?.observe(this.paper);
    this._viewportResize = () => this._requestResize();
    window.addEventListener("resize", this._viewportResize);
    window.visualViewport?.addEventListener("resize", this._viewportResize);
    this._resizeNow();
    this._preloadStamps();
    this._installIdleHelp(root);

    await this._openInitialDocument(params, visit);
  },

  async _openInitialDocument(params, visit) {
    if (this._initialLoadInFlight || !this._alive || visit !== this._visit) return;
    this._initialLoadInFlight = true;
    this._initialLoadFailed = false;
    this._closeOverlay();
    try {
      const initial = await this._loadInitialDocument(params);
      if (!this._alive || visit !== this._visit) return;
      if (initial && (studioHasContent(initial) || (initial.paper && !nextHomeOn()))) {
        this._document = initial;
        this._loadPictureArt(initial);
        this._remixOf = initial.remixOf || "";
        this._scheduleRender();
        void this._recallKept(visit);
      }
      this._loading = false;
      this._edits = [];
      this._bringFriends(visit);
      // Closed the game right after clearing? Undo can still bring that page back today.
      if (!studioPageMarked(this._document)) void loadSweptPage().then(page => {
        if (!page || !this._alive || visit !== this._visit || this._swept || studioPageMarked(this._document)) return;
        this._swept = page;
        this._updateActions();
      });
      this._updateActions();
      // Coming back to a half-done picture is not a fresh, empty paper.
      if (!this._capacityKind && !(studioIdlePaperEmpty(this._document) && this._led())) speech.say(studioHasContent(this._document) ? "studio_remix" : this._document.paper === 'winter-tree' ? "christmas_paint" : "studio_intro");
    } catch {
      if (!this._alive || visit !== this._visit) return;
      this._initialLoadFailed = true;
      this._showInitialReadError(params, visit);
    } finally {
      if (this._alive && visit === this._visit) this._initialLoadInFlight = false;
    }
  },

  _showInitialReadError(params, visit) {
    const dialog = this._makeOverlay("paper could not open");
    dialog.classList.add("studio-initial-recovery");
    const message = document.createElement("p");
    pictureNotice(message, "Your saved paper could not open. Try again, or go home and ask a grown-up for help.");
    const actions = dialog.querySelector(".studio-dialog-actions");
    dialog.insertBefore(message, actions);
    const home = recoveryAction("home", "Home", () => {
      if (this._alive && visit === this._visit) void router.go(this._workshopReturnTo || "map", {}, { dir: "right" });
    });
    home.classList.add("studio-dialog-home");
    const retry = recoveryAction("replay", "Try again", () => {
      void this._openInitialDocument(params, visit);
    });
    retry.classList.add("studio-dialog-retry");
    actions.append(home, retry);
  },

  _installIdleHelp(root, clock = {}) {
    this._idleHelp?.(); this._offIdleSettings?.();
    const visit = this._visit, schedule = clock.delay || setTimeout, unschedule = clock.cancel || clearTimeout;
    // The voice invites twice per visit, then goes quiet; the picture keeps a silent nudge.
    this._idleSpoken = 0;
    this._namedTools = new Set();
    this._offIdleSettings = bus.on('settings:changed', () => { if (settings.get().reducedMotion) { this._idleMotion?.cancel?.(); this._idleMotion = null; } });
    this._idleHelp = installIdleHelp(root, {
      active: () => this._alive && this._visit === visit && router.current() === 'studio' && !router.isMoving() && !session.isBreakLocked() && !this._inputBlocked() && !this._capacityKind && !this._saveProblem && !this.pen?.drawing && !speech.isSpeaking() && !this._led() && studioIdlePaperEmpty(this._document),
      demonstrate: () => {
        this._updateStartCue(); const cue = this.startCue, picture = cue?.querySelector('.studio-start-picture'); if (!cue || !picture) return null;
        cue.classList.add('is-guided');
        const reduced = settings.get().reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const motion = !reduced && picture.animate?.([{translate:'-8px 0'},{translate:'8px 0'},{translate:'0 0'}], {duration:1200,iterations:1,easing:'ease-in-out'});
        this._idleMotion = motion || null; motion?.finished?.catch?.(() => {});
        let voiceOwned = !settings.get().muted && speech.isUnlocked() && !this._namedTools.has(this._mode) && this._idleVoiceTurn();
        if (voiceOwned) this._namedTools.add(this._mode);
        if (voiceOwned) Promise.resolve(speech.say(this._mode === 'stamp' ? 'studio_stamp' : 'studio_brush')).then(() => { voiceOwned = false; }, () => { voiceOwned = false; });
        let visualDone = false;
        const clearVisual = () => { if (visualDone) return; visualDone = true; motion?.cancel?.(); if (this._idleMotion === motion) this._idleMotion = null; cue.classList.remove('is-guided'); };
        const visualTimer = schedule(clearVisual, 2400);
        return () => { unschedule(visualTimer); clearVisual(); if (voiceOwned && speech.isSpeaking()) speech.cancel(); voiceOwned = false; };
      }, ...clock,
    });
  },

  /** In the new Valley somebody on the paper shows her what a line does (js/next/paint/stars.js). */
  _led() { return nextHomeOn() && this._mode !== 'stamp' && this._document?.paper !== 'winter-tree' && (this._friends ? this._friends.leads : !this._friendsFailed); },

  _idleVoiceTurn() {
    if ((this._idleSpoken || 0) >= STUDIO_IDLE_VOICE_LIMIT) return false;
    this._idleSpoken = (this._idleSpoken || 0) + 1;
    return true;
  },

  async _loadInitialDocument(params = {}) {
    // An earlier visit may still be exporting its immutable picture. Wait for
    // its draft-clearing commit before this visit accepts any new ink.
    await this._pendingSave;
    await this._pendingDraft;
    if (params.document) return normaliseStudioDocument(params.document);
    if (params.picture?.document) return normaliseStudioDocument(params.picture.document);
    return loadStudioDraft();
  },

  _inputBlocked() {
    return !this._alive || this._loading || this._saving || !!this._overlay || !!this._showAndTell;
  },

  _editingBlocked() {
    return this._inputBlocked() || !!this.pen?.drawing;
  },

  _connectPen() {
    if (!this.canvas || this.pen) return;
    this.pen = new PenInput(this.canvas, {
      allowFinger: !settings.get().penOnly,
      onStrokeStart: (point) => this._strokeStart(point),
      onStrokeMove: (point) => this._strokeMove(point),
      onStrokeEnd: (points, detail) => this._strokeEnd(points, detail),
    });
    // Local fallback for interrupted capture and older browsers that cannot capture
    // an outside release. Keep accepted ink, then start with a fresh pointer owner.
    this._outsideRelease = (event) => {
      if (this.pen?.drawing && this.pen.activeId === event.pointerId) this._settleInput();
    };
    // A line of ink is not over because a notice slid in or the capture went: her finger has not
    // lifted, and the pen keeps the line open for it (whenPaperMoves "hold", engine/pen.js).
    const kept = () => !this._drag && !!this.pen?.drawing && this.pen.whenPaperMoves === "hold";
    this._captureLost = (event) => { if (!kept()) this._outsideRelease(event); };
    this._interruptInput = (event) => { if (event?.type !== "blur" || document.hidden || !kept()) this._settleInput(); };
    this._visibilityInput = () => { if (document.hidden) { this._settleInput(); void flushStudioWrites(); } };
    this.canvas.addEventListener("lostpointercapture", this._captureLost);
    window.addEventListener("pointerup", this._outsideRelease);
    window.addEventListener("pointercancel", this._outsideRelease);
    window.addEventListener("blur", this._interruptInput);
    window.addEventListener("pagehide", this._interruptInput);
    this._saveNow = () => { void flushStudioWrites(); };
    window.addEventListener("pagehide", this._saveNow);
    document.addEventListener("visibilitychange", this._visibilityInput);
  },

  _disconnectPen() {
    this.canvas?.removeEventListener("lostpointercapture", this._captureLost);
    window.removeEventListener("pointerup", this._outsideRelease);
    window.removeEventListener("pointercancel", this._outsideRelease);
    window.removeEventListener("blur", this._interruptInput);
    window.removeEventListener("pagehide", this._interruptInput);
    window.removeEventListener("pagehide", this._saveNow);
    document.removeEventListener("visibilitychange", this._visibilityInput);
    const pointerId = this.pen?.activeId;
    this.pen?.destroy();
    this.pen = null;
    if (pointerId != null) {
      try { this.canvas?.releasePointerCapture(pointerId); } catch { /* capture already ended */ }
    }
  },

  _settleInput(reconnect = true, detail = {}) {
    if (!this.pen?.drawing && !this._liveStroke && !this._liveStamp && !this._drag) return false;
    const lastPenAt = this.pen?.lastPenAt;
    this._disconnectPen();
    this._strokeEnd([], { cancelled: true, ...detail });
    if (reconnect && this._alive) {
      this._connectPen();
      if (Number.isFinite(lastPenAt)) this.pen.lastPenAt = lastPenAt;
    }
    return true;
  },

  /** CSS pixels the live paper contact has travelled since it touched down. */
  _liveTravel() {
    if (this._drag) return this._drag.travel || 0;
    const points = this._liveStroke?.points;
    if (!points?.length || !this.canvas) return 0;
    const rect = this.canvas.getBoundingClientRect();
    const frame = studioPaperFrame(this._document.aspect, rect.width, rect.height);
    let travel = 0;
    for (let i = 1; i < points.length; i++) travel += Math.hypot((points[i].x - points[i - 1].x) * frame.width, (points[i].y - points[i - 1].y) * frame.height);
    return travel;
  },

  _liveInputStill() { return this._liveTravel() < STILL_PX; },

  // Home is her own tap: a hand resting on the paper must not hold her here.
  // Runs in the capture phase, before Home's own handler starts leaving.
  _beforeHomeTap(event) {
    const home = this._home;
    if (home && (event?.target === home || home.contains?.(event?.target))) this._releaseRestingInput();
  },

  _paperPointerDown(event) {
    if (event.pointerType !== 'touch' || !this.pen?.drawing || this.pen.activeType !== 'touch' || event.pointerId === this.pen.activeId) return;
    if (this._liveInputStill()) this._releaseRestingInput();
  },

  /**
   * A second contact (a tap on a control, or a new finger on the paper) means the
   * contact that owns the paper is a resting hand. End it: a real line or a
   * moved stamp stays, a still dot or an unplaced stamp under the palm is dropped.
   */
  _releaseRestingInput() {
    if (this._trayDrag) this._trayDragEnd(null, true);
    if (!this.pen?.drawing && !this._drag) return false;
    return this._settleInput(true, { discarded: this._liveInputStill(), resting: true });
  },

  _buildTools() {
    const host = this.root.querySelector(".studio-tools");
    const brush = this._button("brush", "paint brush", "studio-tool", () => this._setMode("brush"));
    brush.dataset.tool = "brush";
    brush.dataset.brush = 'plain';
    // Stamps wear a painted sticker sheet, never one stamp's own picture.
    const stamp = this._button("stamp", "picture stamps", "studio-tool", () => this._setMode("stamp"));
    stamp.dataset.tool = "stamp";
    // Rainbow and sparkle show the paint they make, not a stamp's picture.
    const tips = ['rainbow','sparkle'].map(kind => {
      // A second touch puts it back: it is a crayon like the others, not a mode to get stuck in.
      const tip = this._button('brush', kind + ' brush', 'studio-tool studio-brush-sample', () => this._setMode('brush', this._mode === 'brush' && this._brush === kind ? 'plain' : kind));
      tip.dataset.tool = 'brush'; tip.dataset.brush = kind;
      tip.classList.add('is-crayon');
      return tip;
    });
    // One box: every colour is a crayon, rainbow and sparkle lie with them, and one button swaps
    // the box for the stamps and back (css/next/paint-box.css shows only the one that is needed).
    host.append(brush, stamp, ...tips);
    if (!document.querySelector?.('link[href*="paint-box.css"]')) document.head?.append?.(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'css/next/paint-box.css' }));
    const box = document.createElement('span'); box.className = 'studio-box-face';
    box.append(...['#f2799b', '#5aa9e6', '#e8c73c'].map(c => crayon(c))); brush.replaceChildren(box);
    this._paintToolFaces();
    this._markTools();
  },

  /** The plain brush tip and the sparkle sample wear the colour she will paint. */
  _paintToolFaces() {
    const host = this.root?.querySelector?.('.studio-tools');
    if (!host?.querySelectorAll) return;
    const color = (STUDIO_COLOR_BY_ID[this._color] || STUDIO_COLORS[0]).value;
    const tip = host.querySelector('[data-brush="plain"] svg path:nth-of-type(2)');
    if (tip) tip.setAttribute('fill', color);
    // The rainbow crayon is every colour. The sparkle one is the crayon in her hand, with stars.
    for (const button of host.querySelectorAll('.studio-brush-sample')) {
      const sparkle = button.dataset.brush === 'sparkle', want = sparkle ? color : 'rainbow';
      if (button.dataset.wax === want) continue;
      button.dataset.wax = want;
      const stars = sparkle ? [0, 1, 2].map(i => Object.assign(new Image(), { src: 'assets/art/final/riverlight/star.webp', alt: '', className: 'studio-wax-star is-' + i })) : [];
      button.replaceChildren(crayon(want), ...stars);
    }
  },

  _markTools() {
    for (const button of this.root?.querySelectorAll?.("[data-tool]") || []) {
      const selected = button.dataset.tool === this._mode && (this._mode !== 'brush' || button.dataset.brush === this._brush);
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    }
  },

  /** Somebody to ride on her lines (js/next/paint). They live over the picture and never in it. */
  _bringFriends(visit) {
    if (this._friends || !nextHomeOn()) return;
    void import("../../next/paint/friends.js").then(({ Friends }) => {
      if (!this._alive || visit !== this._visit || this._friends) return;
      this._friends = new Friends(this, { crew: this._crew, calm: reducedPaintMotion });
    }).catch(error => { this._friendsFailed = true; this._updateStartCue(); console.info('[paint] nobody came', error?.name, error?.message); });
  },

  /** Her picture is kept and the paper is clean: someone may come by for her. Never while she draws. */
  _offerOnward() {
    const visit = this._visit;
    void import("../../next/draw/onward.js").then(({ offerOnward }) => {
      if (!this._alive || visit !== this._visit || this.pen?.drawing) return;
      this._onward?.destroy(); this._onward = offerOnward(this.root, { from: 'free', onGo: async () => !this._editingBlocked() });
    }).catch(() => {});
  },

  _buildCapacityCue() {
    const cue = document.createElement("div");
    cue.className = "studio-capacity-cue";
    cue.hidden = true;
    cue.setAttribute("role", "status");
    cue.setAttribute("aria-live", "polite");
    this._capacityIcon = document.createElement("span");
    this._capacityIcon.className = "studio-capacity-picture";
    this._capacityLabel = document.createElement("span");
    this._capacityLabel.className = "studio-capacity-label";
    this._capacityKeep = this._button("save", "keep this picture before fresh paper", "studio-capacity-keep", () => this._save());
    cue.append(this._capacityIcon, this._capacityLabel, this._capacityKeep);
    this.root.querySelector(".studio-main").appendChild(cue);
    this._capacityCue = cue;
    this._updateCapacityCue();
  },

  _updateCapacityCue() {
    const full = this._mode === "stamp"
      ? this._document.stamps.length >= STUDIO_INPUT_CAPACITY.stamps
      : this._document.strokes.length >= STUDIO_INPUT_CAPACITY.strokes;
    const kind = this._liveStroke?.points.length >= STUDIO_INPUT_CAPACITY.points ? "lift" : full ? "paper" : "";
    const changed = this._capacityKind !== kind;
    this._capacityKind = kind;
    if (changed && kind) speech.say(kind === "lift" ? "art_lift_to_continue" : "studio_paper_full");
    if (!this._capacityCue) return;
    this._capacityCue.hidden = !kind;
    this._capacityCue.dataset.kind = kind;
    this.root.querySelector(".studio-main").classList.toggle("has-capacity-cue", !!kind);
    this._capacityIcon.innerHTML = ICONS[kind === "lift" ? "lift" : "save"];
    this._capacityCue.setAttribute("aria-label", kind === "lift" ? "Lift up, then draw another line." : "Keep your picture, then try a fresh page.");
    this._capacityKeep.hidden = kind === "lift";
    this._capacityKeep.disabled = this._inputBlocked();
  },

  _buildActions() {
    const host = this.root.querySelector(".studio-actions");
    this.undoButton = this._button("undo", "undo last thing", "studio-undo", () => this._undo());
    this.clearButton = this._button("clear", "clear the paper", "studio-clear", () => this._askClear());
    this.picturesButton = this._button("pictures", "my pictures", "studio-pictures", () => this._showPictures());
    this.saveButton = this._button("save", "keep my picture", "studio-save", () => this._save());
    this.guideButton = this._button("guide", "draw with a guide", "studio-guide", () => {
      if (this._editingBlocked()) return;
      sfx.play("tap");
      // The new picture room in the new Valley, the old one in the old.
      void router.go(nextHomeOn() ? "draw-along" : "bridge");
    });
    // No broom out here: keeping a picture gives her fresh paper, and nothing of hers is lost.
    host.append(this.undoButton, this.picturesButton, this.saveButton);
    if (settings.isRegionEnabled("bridge")) host.appendChild(this.guideButton);
    if (this._workshopReturnTo) {
      this._returnToHill = this._button("back", "back to the hill with my current run", "studio-return", () => {
        if (this._editingBlocked()) return;
        void router.go(this._workshopReturnTo);
      });
      const hill = document.createElement("img");
      hill.src = "assets/art/final/rolling-run/ramp-v1.webp"; hill.alt = "";
      hill.style.cssText = "width:100%;height:100%;object-fit:contain";
      this._returnToHill.replaceChildren(hill);
      host.appendChild(this._returnToHill);
    }
    this._updateActions();
  },

  _setMode(mode, brush = 'plain') {
    if (this._editingBlocked()) return;
    if (mode !== "brush" && mode !== "stamp") return;
    this._mode = mode;
    if (mode === 'brush') this._brush = brush;
    this._remember();
    this.root.classList.toggle("is-brush", mode === "brush");
    this.root.classList.toggle("is-stamp", mode === "stamp");
    this._markTools();
    this._renderTray();
    this._updateStartCue();
    this._updateCapacityCue();
    sfx.play(mode === 'brush' ? 'brush_load' : 'tap');
    // Changing colours and brush tips is play. Share the two reminders with idle help.
    this._namedTools ??= new Set();
    if (!this._namedTools.has(mode) && !settings.get().muted && !speech.isSpeaking() && this._idleVoiceTurn()) {
      this._namedTools.add(mode);
      speech.say(mode === "brush" ? "studio_brush" : "studio_stamp");
    }
  },

  _trayList() {
    if (this._mode !== "brush") return studioStampChoices(settings.get());
    // Snow ink is for the dark tree paper. On white paper it would draw nothing she can see.
    return studioColorChoices(settings.get()).filter(item => item.id !== 'snow' || this._document?.paper === 'winter-tree');
  },

  /** The paper changed under her crayon: take away one that would not show, offer one that would. */
  _fitCrayons() {
    if (!this.tray || this._mode !== 'brush') return;
    const list = this._trayList();
    if (!list.some(item => item.id === this._color)) { this._color = list[0].id; this._paintToolFaces(); }
    this._renderTray();
  },

  _remember() {
    this._chosen = { color: this._color, brush: this._brush, stamp: this._stamp };
  },

  _renderTray() {
    if (!this.tray) return;
    const isBrush = this._mode === "brush";
    const list = this._trayList();
    const page = isBrush ? { items: list, page: 0, pages: 1 } : trayPage(list, this._stampPage);
    // Rebuild only when the page itself changes; a pick just moves the ring.
    const key = `${this._mode}:${page.page}:${list.length}:${isBrush ? list[0].id : ''}`;
    if (key === this._trayKey && this.tray.children?.length) { this._refreshTraySelection(); return; }
    this._trayKey = key;
    this.tray.setAttribute("aria-label", isBrush ? "choose a color" : "choose a picture stamp");
    const cells = [];
    for (const item of page.items) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "studio-choice tap";
      button.dataset.choice = item.id;
      button.setAttribute("aria-label", item.label);
      if (isBrush) {
        const swatch = document.createElement("span");
        swatch.className = "studio-swatch";
        swatch.style.backgroundColor = item.value;
        button.appendChild(swatch);
        button.classList.add('is-crayon'); button.appendChild(crayon(item.value));
      } else {
        this._appendStampPreview(button, item);
        this._installTrayDrag(button, item);
      }
      if (isBrush) {
        tapify(button);
        onPress(button, () => this._pickChoice("color", item.id));
      } else tapify(button, () => this._pickChoice("stamp", item.id));
      cells.push(button);
    }
    // Always six cells: the arrow and every tile keep their place while she pages.
    const room = isBrush ? 0 : STUDIO_TRAY_CELLS - (page.pages > 1 ? 1 : 0);
    while (cells.length < room) {
      const gap = document.createElement("span");
      gap.className = "studio-choice-gap";
      gap.setAttribute("aria-hidden", "true");
      cells.push(gap);
    }
    if (page.pages > 1) {
      this._pager ||= paintArrow(this._button("next", "more", "studio-page", () => this._turnTrayPage()), 'next');
      this._pager.setAttribute("aria-label", isBrush ? "more colors" : "more stamps");
      this._pager.dataset.page = `${page.page + 1} of ${page.pages}`;
      cells.push(this._pager);
    }
    this.tray.replaceChildren(...cells);
    this._refreshTraySelection();
  },

  _refreshTraySelection() {
    const isBrush = this._mode === "brush";
    // The rainbow brush paints every colour, so no single swatch is ringed.
    const chosen = isBrush ? (this._brush === "rainbow" ? "" : this._color) : this._stamp;
    for (const button of this.tray?.querySelectorAll?.(".studio-choice") || []) {
      const selected = button.dataset.choice === chosen;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    }
  },

  _turnTrayPage() {
    if (this._editingBlocked()) return;
    const list = this._trayList();
    if (this._mode === "brush") this._colorPage = nextTrayPage(list, this._colorPage);
    else this._stampPage = nextTrayPage(list, this._stampPage);
    sfx.play("tap");
    this._renderTray();
    this._updateStartCue();
  },

  _pickChoice(kind, id) {
    this._releaseRestingInput();
    if (this._editingBlocked()) return;
    // The click that ends a drag from the tray is not a second choice.
    if (this._trayDragEndedAt && performance.now() - this._trayDragEndedAt < 450) return;
    if (kind === "color") {
      this._color = id;
      // A colour chosen under the rainbow brush means that colour: the plain
      // brush takes it. Sparkle keeps its sparkles in the new colour.
      if (this._brush === "rainbow") { this._brush = "plain"; this._markTools(); }
      this._paintToolFaces();
    } else this._stamp = id;
    this._remember();
    sfx.play(this._mode === 'brush' ? 'brush_load' : 'tap');
    this._refreshTraySelection();
    this._updateStartCue();
  },

  // Dragging a stamp from the tray: a picture of it follows her finger and lands
  // where she lifts on the paper. Lifting anywhere else lets it float away.
  _installTrayDrag(button, item) {
    button.addEventListener("pointerdown", event => {
      if (event.button > 0 || this._trayDrag || this._mode !== "stamp") return;
      this._releaseRestingInput();
      if (this._editingBlocked()) return;
      this._trayDrag = { pointerId: event.pointerId, item, button, startX: event.clientX, startY: event.clientY, moved: false, outside: true };
      try { button.setPointerCapture?.(event.pointerId); } catch { /* the window listeners below still end it */ }
      this._trayRelease = up => this._trayDragEnd(up, up.type !== "pointerup");
      window.addEventListener("pointerup", this._trayRelease);
      window.addEventListener("pointercancel", this._trayRelease);
    });
    button.addEventListener("pointermove", event => this._trayDragMove(event));
    button.addEventListener("pointerup", event => this._trayDragEnd(event, false));
    button.addEventListener("pointercancel", event => this._trayDragEnd(event, true));
  },

  _trayDragMove(event) {
    const drag = this._trayDrag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DRAG_START_PX) return;
      if (!this._alive || this._editingBlocked()) return;
      drag.moved = true;
      this._stamp = drag.item.id;
      this._remember();
      this._refreshTraySelection();
      drag.stamp = this._newStamp(drag.item);
      drag.ghost = this._makeGhost(drag.stamp);
      this._updateStartCue();
    }
    drag.outside = !this._onCanvas(event.clientX, event.clientY).inside;
    this._placeGhost(drag.ghost, event.clientX, event.clientY, drag.outside);
  },

  _trayDragEnd(event, cancelled) {
    const drag = this._trayDrag;
    if (!drag || (event && drag.pointerId !== event.pointerId)) return;
    this._trayDrag = null;
    window.removeEventListener("pointerup", this._trayRelease);
    window.removeEventListener("pointercancel", this._trayRelease);
    try { drag.button.releasePointerCapture?.(drag.pointerId); } catch { /* already released */ }
    if (!drag.moved) return; // a tap: its click chooses the stamp
    this._trayDragEndedAt = performance.now();
    const spot = event ? this._onCanvas(event.clientX, event.clientY) : { inside: false };
    const room = this._document.stamps.length < STUDIO_INPUT_CAPACITY.stamps;
    if (!cancelled && spot.inside && room && this._alive && !this._editingBlocked()) {
      this._dropGhost(drag.ghost);
      this._fitAspect(spot.point);
      this._setStampAt(drag.stamp, spot.point);
      this._commitStamp(drag.stamp);
      this._animateStamp(drag.stamp, "land");
    } else {
      this._dropGhost(drag.ghost, !cancelled);
      if (!room) this._updateActions();
    }
    this._updateStartCue();
  },

  _appendStampPreview(host, definition) {
    // Reuse the decoded painting so a tile never flashes blank while paging.
    const source = definition.kind === "art" && (art.getOriginal(definition.art) || this._resolvedAsset(definition.id));
    if (definition.kind === 'art') {
      const image = source ? source.cloneNode() : new Image();
      if (!source) image.src = 'assets/art/final/' + definition.art + '.webp';
      image.alt = "";
      image.draggable = false;
      host.appendChild(image);
      return;
    }
    const drawing = definition.drawing || definition.id;
    host.innerHTML = drawingSVG(drawing, { title: "", className: "studio-stamp-svg" });
  },

  _normalPoint(point) {
    const rect = this.canvas.getBoundingClientRect();
    const mapped = studioCanvasToPaper(point, this._document.aspect, rect.width, rect.height);
    return {
      x: mapped.x,
      y: mapped.y,
      p: Math.max(0, Math.min(1, Number(point.p) || 0.5)),
      t: Math.max(0, Number(point.t) || 0),
      inside: mapped.inside,
    };
  },

  /** A later point of the line in hand, on the paper as it lay when the line began. */
  _linePoint(point) {
    const frame = this._lineFrame;
    if (!frame) { const mapped = this._normalPoint(point); delete mapped.inside; return mapped; }
    const on = (value, start, size) => Math.max(0, Math.min(1, Number.isFinite((value - start) / size) ? (value - start) / size : 0));
    const mapped = {
      x: on(point.x, frame.x, frame.width),
      y: on(point.y, frame.y, frame.height),
      p: Math.max(0, Math.min(1, Number(point.p) || 0.5)),
      t: Math.max(0, Number(point.t) || 0),
    };
    const lean = this._lineType === 'pen' ? studioLean(point.altitudeAngle) : 0;
    const before = this._liveStroke?.points.at(-1)?.s || 0;
    const eased = before + (lean - before) * .3;
    if (eased > .02) mapped.s = Math.round(eased * 1000) / 1000;
    return mapped;
  },

  /**
   * Add a point only when it says something new. A Crayon can report 240 a second: ones
   * closer than a pixel are tremor, and one lying on the straight line between its
   * neighbours can go without the picture changing. Points inside a line only; never a
   * line itself.
   */
  _keepPoint(points, next) {
    const frame = this._lineFrame, last = points.at(-1);
    if (!frame || !last) { points.push(next); return true; }
    const px = (a, b) => [(b.x - a.x) * frame.width, (b.y - a.y) * frame.height];
    const [dx, dy] = px(last, next);
    if (Math.hypot(dx, dy) < 1.25) return false;
    const before = points.length > 2 ? points.at(-2) : null;
    if (before) {
      const [lx, ly] = px(before, next), long = Math.hypot(lx, ly);
      const [mx, my] = px(before, last);
      const same = Math.abs(last.p - next.p) < .03 && Math.abs((last.s || 0) - (next.s || 0)) < .04;
      if (same && long > 0 && long <= 14 && mx * dx + my * dy > 0 && Math.abs(mx * ly - my * lx) / long < .3) {
        points[points.length - 1] = next;
        return true;
      }
    }
    points.push(next);
    return true;
  },

  // Extend an existing sheet only when a child actually marks in its margin.
  // Map its marks with one uniform scale, preserving circles and portraits.
  _fitAspect(point) {
    const rect = this.canvas.getBoundingClientRect();
    const page = this._document;
    const aspect = Math.max(.45, Math.min(2.5, rect.width / rect.height));
    if (!studioPageMarked(page)) page.aspect = aspect;
    if (aspect === page.aspect || studioCanvasToPaper(point, page.aspect, rect.width, rect.height).inside) return false;
    const old = studioPaperFrame(page.aspect, rect.width, rect.height);
    const next = studioPaperFrame(aspect, rect.width, rect.height);
    const scale = Math.min(old.width, old.height) / Math.min(next.width, next.height);
    const move = mark => {
      mark.x = (old.x - next.x + mark.x * old.width) / next.width;
      mark.y = (old.y - next.y + mark.y * old.height) / next.height;
    };
    for (const stroke of page.strokes) { stroke.points.forEach(move); stroke.width *= scale; }
    for (const stamp of page.stamps) { move(stamp); stamp.size *= scale; }
    page.aspect = aspect;
    this._edits = []; // earlier positions belong to the old sheet
    return true;
  },

  _strokeStart(point) {
    if (this._onward) { this._onward.destroy(); this._onward = null; }
    if (this._inputBlocked()) return;
    bus.emit("stroke:start", { screen: this.id });
    const rect = this.canvas.getBoundingClientRect();
    const page = this._document;
    this._fitAspect(point);
    const mapped = this._normalPoint(point);
    if (!mapped.inside) return;
    delete mapped.inside;
    // One look at where the paper sits per line; nothing moves it while she draws.
    this._lineFrame = studioPaperFrame(page.aspect, rect.width, rect.height);
    this._lineType = this.pen?.activeType || '';
    // A line is finished in the frame it began in, whatever the page does meanwhile, and is
    // kept in paper units; a stamp she is carrying goes where her finger is.
    if (this.pen) this.pen.whenPaperMoves = this._mode === "stamp" ? "follow" : "hold";
    const lean = this._lineType === 'pen' ? studioLean(point.altitudeAngle) : 0;
    if (lean > .02) mapped.s = Math.round(lean * 1000) / 1000;
    if (this._mode === "stamp") {
      const frame = studioPaperFrame(page.aspect, rect.width, rect.height);
      const tapped = [...page.stamps].reverse().find(stamp => {
        const radius = stamp.size * Math.min(frame.width, frame.height) * .43;
        return Math.hypot((stamp.x - mapped.x) * frame.width, (stamp.y - mapped.y) * frame.height) < radius;
      });
      if (tapped) {
        // A tap wiggles it at once; if her finger travels, she is carrying it.
        this._animateStamp(tapped, 'wiggle');
        const at = studioPaperToCanvas(tapped, page.aspect, rect.width, rect.height);
        this._drag = { kind: 'move', stamp: tapped, start: { x: point.x, y: point.y }, offset: { x: at.x - point.x, y: at.y - point.y }, travel: 0, moved: false, outside: false, from: { x: tapped.x, y: tapped.y } };
      } else {
        this._placeStamp(mapped, true);
        if (this._liveStamp) this._drag = { kind: 'new', stamp: this._liveStamp, start: { x: point.x, y: point.y }, offset: { x: 0, y: 0 }, travel: 0, moved: false, outside: false };
      }
      return;
    }
    if (this._document.strokes.length >= STUDIO_INPUT_CAPACITY.strokes) {
      this._updateActions();
      return;
    }
    const color = STUDIO_COLOR_BY_ID[this._color] || STUDIO_COLORS[0];
    this._liveStroke = {
      id: makeId("stroke"),
      color: color.value,
      brush: color.id === 'snow' && this._brush === 'plain' ? 'snow' : this._brush || 'plain',
      width: this.pen?.activeType === 'touch' ? .046 : .032,
      points: [mapped],
    };
    sfx.play(this._liveStroke.brush === 'snow' ? 'ink_touch' : 'brush_dab');
    if (this._liveStroke.brush === 'sparkle' && !reducedPaintMotion()) this._twinkling = this._liveStroke.id;
    this._friends?.begin();
    this._scheduleRender();
    this._updateActions();
  },

  _strokeMove(point) {
    if (this._drag) {
      if (this.pen?.points.length > 1) this.pen.points.length = 1;
      this._dragMove(point);
      return;
    }
    if (!this._liveStroke) {
      if (this.pen?.points.length > 1) this.pen.points.length = 1;
      return;
    }
    if (this._liveStroke.points.length >= STUDIO_INPUT_CAPACITY.points) {
      if (this.pen?.points.length > STUDIO_INPUT_CAPACITY.points) this.pen.points.length = STUDIO_INPUT_CAPACITY.points;
      return;
    }
    if (this._liveStroke.brush === 'snow') sfx.scratch(point.v);
    if (!this._keepPoint(this._liveStroke.points, this._linePoint(point))) return;
    if (this._liveStroke.points.length === STUDIO_INPUT_CAPACITY.points) this._updateCapacityCue();
    this._scheduleRender();
  },

  _strokeEnd(_points, detail = {}) {
    if (this._liveStroke) {
      const line = this._liveStroke;
      sfx.stopScratch();
      // A touch the system took back before it went anywhere was not a mark she made.
      const nothing = this._friends?.tapped?.(this._liveTravel()) || (detail.cancelled && this._lineType === 'touch' && this._liveTravel() < 10);
      if (!detail.discarded && !nothing) {
        this._document.strokes.push(this._liveStroke);
        this._document.actions.push({ kind: "stroke", id: this._liveStroke.id });
        this._document.updatedAt = Date.now();
        this._autosave();
      }
      this._liveStroke = null;
      this._friends?.end(this._document.strokes.includes(line) ? line : null);
    }
    if (this._drag) this._dragEnd(detail);
    if (this._liveStamp) {
      if (!detail.discarded) this._commitStamp(this._liveStamp);
      this._liveStamp = null;
    }
    bus.emit("stroke:end", { screen: this.id, cancelled: !!detail.cancelled });
    if (this._resizePending) this._resizeNow();
    this._scheduleRender();
    this._updateActions();
  },

  /** Canvas-relative point for a screen position, and whether it is on the paper. */
  _onCanvas(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const point = { x: clientX - rect.left, y: clientY - rect.top };
    return { point, inside: point.x >= 0 && point.y >= 0 && point.x <= rect.width && point.y <= rect.height };
  },

  _dragMove(point) {
    const drag = this._drag;
    drag.travel = Math.max(drag.travel, Math.hypot(point.x - drag.start.x, point.y - drag.start.y));
    if (!drag.moved) {
      if (drag.travel < DRAG_START_PX) return;
      drag.moved = true;
      if (this._stampMotion?.id === drag.stamp.id) this._stampMotion = null;
      drag.ghost = this._makeGhost(drag.stamp);
      this._lifted = drag.stamp.id;
      this._scheduleRender();
      this._updateStartCue();
    }
    const rect = this.canvas.getBoundingClientRect();
    drag.finger = { x: point.x, y: point.y };
    drag.at = { x: point.x + drag.offset.x, y: point.y + drag.offset.y };
    // Her finger off the paper means "take it away"; the picture fades to say so.
    drag.outside = point.x < 0 || point.y < 0 || point.x > rect.width || point.y > rect.height;
    this._placeGhost(drag.ghost, rect.left + drag.at.x, rect.top + drag.at.y, drag.outside);
  },

  _dragEnd(detail = {}) {
    const drag = this._drag;
    this._drag = null;
    this._lifted = null;
    const page = this._document;
    if (drag.kind === 'new') {
      if (!drag.moved) return; // a tap: the live stamp lands below as before
      this._liveStamp = null;
      if (detail.discarded || drag.outside) { this._dropGhost(drag.ghost, drag.outside && !detail.discarded); return; }
      this._dropGhost(drag.ghost);
      this._fitAspect(drag.finger);
      this._setStampAt(drag.stamp, drag.at);
      this._commitStamp(drag.stamp);
      this._animateStamp(drag.stamp, 'land');
      return;
    }
    if (!drag.moved) return; // a tap on a placed stamp: it wiggled
    const stamp = drag.stamp;
    if (!page.stamps.includes(stamp) || detail.discarded || (drag.outside && detail.cancelled)) { this._dropGhost(drag.ghost); return; }
    if (drag.outside) {
      // Carried off the paper: it goes, and Undo can bring it back.
      const stampIndex = page.stamps.indexOf(stamp);
      const actionIndex = page.actions.findIndex(action => action.kind === 'stamp' && action.id === stamp.id);
      page.stamps.splice(stampIndex, 1);
      if (actionIndex >= 0) page.actions.splice(actionIndex, 1);
      this._edits.push({ type: 'remove', stamp: { ...stamp }, stampIndex, actionIndex, actions: page.actions.length });
      page.updatedAt = Date.now();
      this._dropGhost(drag.ghost, true);
      this._autosave();
      return;
    }
    this._dropGhost(drag.ghost);
    const remapped = this._fitAspect(drag.finger);
    const actionIndex = page.actions.findIndex(action => action.kind === 'stamp' && action.id === stamp.id);
    if (!remapped) this._edits.push({ type: 'move', id: stamp.id, from: { ...drag.from }, actionIndex, actions: page.actions.length });
    this._setStampAt(stamp, drag.at);
    // What she just carried sits on top, where she saw it while carrying it.
    if (actionIndex >= 0) page.actions.push(...page.actions.splice(actionIndex, 1));
    page.updatedAt = Date.now();
    this._animateStamp(stamp, 'land');
    this._autosave();
  },

  _setStampAt(stamp, canvasPoint) {
    const rect = this.canvas.getBoundingClientRect();
    const spot = studioCanvasToPaper(canvasPoint, this._document.aspect, rect.width, rect.height);
    stamp.x = spot.x;
    stamp.y = spot.y;
  },

  _ghostSize(stamp) {
    const rect = this.canvas.getBoundingClientRect();
    const aspect = studioPageMarked(this._document) ? this._document.aspect : rect.width / rect.height;
    const frame = studioPaperFrame(aspect, rect.width, rect.height);
    const base = Math.min(frame.width, frame.height) * stamp.size;
    const image = this._resolvedAsset(stamp.stamp);
    const ratio = Math.max(0.55, Math.min(1.8, (image?.naturalWidth || image?.width || 1) / (image?.naturalHeight || image?.height || 1)));
    return { width: ratio >= 1 ? base : base * ratio, height: ratio >= 1 ? base / ratio : base };
  },

  _makeGhost(stamp) {
    const ghost = document.createElement('span');
    ghost.className = 'studio-stamp-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    const definition = STUDIO_STAMP_BY_ID[stamp.stamp];
    if (definition) this._appendStampPreview(ghost, definition);
    const size = this._ghostSize(stamp);
    ghost.style.width = `${size.width}px`;
    ghost.style.height = `${size.height}px`;
    ghost.style.setProperty('--ghost-turn', `${stamp.rotation || 0}deg`);
    this.root.append(ghost);
    return ghost;
  },

  _placeGhost(ghost, clientX, clientY, outside) {
    if (!ghost) return;
    const box = this.root.getBoundingClientRect();
    ghost.style.left = `${clientX - box.left}px`;
    ghost.style.top = `${clientY - box.top}px`;
    ghost.classList.toggle('is-leaving', !!outside);
  },

  _dropGhost(ghost, away = false) {
    if (!ghost) return;
    if (away) sfx.play('whoosh');
    if (!away || reducedPaintMotion() || !ghost.animate) { ghost.remove(); return; }
    const motion = ghost.animate([{ opacity: .45, scale: '.85' }, { opacity: 0, scale: '.3' }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
    motion.finished.then(() => ghost.remove(), () => ghost.remove());
  },

  _newStamp(definition, point = { x: .5, y: .5 }) {
    const box = this.canvas.getBoundingClientRect();
    const aspect = studioPageMarked(this._document) ? this._document.aspect : box.width / box.height;
    const frame = studioPaperFrame(aspect, box.width, box.height);
    return {
      id: makeId("stamp"),
      stamp: definition.id,
      x: point.x,
      y: point.y,
      size: Math.max(.24, Math.min(.5, 152 / Math.min(frame.width, frame.height))),
      rotation: ((this._document.stamps.length % 3) - 1) * 4,
    };
  },

  _placeStamp(point, provisional = false) {
    if (this._document.stamps.length >= STUDIO_INPUT_CAPACITY.stamps) {
      this._updateActions();
      return;
    }
    const stamp = this._newStamp(STUDIO_STAMP_BY_ID[this._stamp] || STUDIO_STAMPS[0], point);
    this._animateStamp(stamp, 'land');
    if (provisional) this._liveStamp = stamp;
    else this._commitStamp(stamp);
    this._scheduleRender();
    this._updateActions();
  },

  _commitStamp(stamp) {
    if (this._document.stamps.length >= STUDIO_INPUT_CAPACITY.stamps) return;
    this._document.stamps.push(stamp);
    this._document.actions.push({ kind: "stamp", id: stamp.id });
    this._document.updatedAt = Date.now();
    this._autosave();
    this._scheduleRender();
    this._updateActions();
  },

  _animateStamp(stamp, kind) {
    if (!reducedPaintMotion()) this._stampMotion = { id:stamp.id, kind, start:performance.now() };
    const voice = STUDIO_STAMP_BY_ID[stamp.stamp]?.voice;
    // A stamp lands with one press. Touching it again lets the picture answer.
    sfx.play(kind === 'land' || !voice ? 'stamp_press' : voice);
    this._scheduleRender();
  },

  _autosave() {
    const visit = this._visit;
    const operation = saveStudioDraftSoon(this._document, { busy: () => !!(this._alive && visit === this._visit && this.pen?.drawing) });
    this._pendingDraft = operation;
    void operation.catch(() => {
      if (this._alive && visit === this._visit && this._pendingDraft === operation) this._saveProblem = true;
    });
  },

  _resetPaper() {
    // A fresh page keeps the paper she chose: plain stays plain in December.
    const paper = this._winter ? (this._document?.paper === 'plain' ? 'plain' : 'winter-tree') : undefined;
    this._document = blankStudioDocument(paper ? { paper } : {});
    this._remixOf = "";
    this._liveStroke = null;
    this._edits = [];
    this._swept = null;
    // Persist an empty draft through the same ordered, failure-tracked path as
    // drawing. A failed reset must not become an unhandled rejected deletion.
    this._autosave();
  },

  /** A line she drew to the stars goes up as stars, some rides later (js/next/paint/friends.js). */
  _letLineGo(id) {
    const page = this._document; if (this.pen?.drawing || this._liveStroke || !page.strokes.some(item => item.id === id)) return false;
    page.strokes = page.strokes.filter(item => item.id !== id); page.actions = page.actions.filter(action => action.id !== id);
    for (const edit of this._edits || []) { edit.actions--; if (edit.actionIndex > 0) edit.actionIndex--; }
    page.updatedAt = Date.now(); this._autosave(); this._scheduleRender(); this._updateActions(); return true;
  },

  _undo() {
    if (this._editingBlocked()) return;
    const page = this._document, edits = this._edits || [];
    const edit = edits.at(-1);
    // A carried or removed stamp is the last thing only until she adds another mark.
    if (edit && edit.actions === page.actions.length) {
      edits.pop();
      if (edit.type === 'move') {
        const stamp = page.stamps.find(item => item.id === edit.id);
        const index = page.actions.findIndex(action => action.kind === 'stamp' && action.id === edit.id);
        if (stamp) { stamp.x = edit.from.x; stamp.y = edit.from.y; }
        if (index >= 0 && edit.actionIndex >= 0) page.actions.splice(edit.actionIndex, 0, ...page.actions.splice(index, 1));
      } else if (edit.type === 'remove' && !page.stamps.some(item => item.id === edit.stamp.id)) {
        page.stamps.splice(Math.min(edit.stampIndex, page.stamps.length), 0, edit.stamp);
        page.actions.splice(Math.max(0, Math.min(edit.actionIndex, page.actions.length)), 0, { kind: 'stamp', id: edit.stamp.id });
      }
      page.updatedAt = Date.now();
    } else if (page.actions.length) {
      this._document = undoStudioDocument(page);
    } else if (this._swept) {
      // Nothing left on the fresh page: one more Undo brings back the one she cleared.
      this._document = this._swept;
      this._swept = null;
      this._loadPictureArt(this._document);
      void rememberSweptPage(null).catch(() => {});
    } else return;
    this._autosave();
    this._scheduleRender();
    this._updateActions();
    sfx.play("tap");
  },

  _askClear() {
    if (this._editingBlocked()) return;
    if (!studioPageMarked(this._document)) return;
    speech.say("studio_clear_ask");
    const overlay = this._makeOverlay("clear the picture?");
    // "Keep" wears her own picture, so it never looks like Undo's arrow.
    const keep = this._button("keep", "keep my picture", "studio-dialog-keep", () => this._closeOverlay());
    keep.replaceChildren(pictureFace(this._paperThumbnail()));
    const clear = this._button("clear", "yes, clear the paper", "studio-dialog-clear", () => {
      const page = this._document;
      this._sweptFace = pictureFace(this._paperThumbnail(96), 'studio-swept-face');
      this._resetPaper();
      this._swept = page;
      void rememberSweptPage(page).catch(() => {});
      this._closeOverlay();
      this._scheduleRender();
      this._updateActions();
      sfx.play("tap");
      speech.say("studio_clear_done");
    });
    overlay.querySelector(".studio-dialog-actions").append(keep, clear);
  },

  _paperThumbnail(max = 180) {
    const rect = this.canvas?.getBoundingClientRect?.();
    if (!rect?.width || !rect?.height) return null;
    const frame = studioPaperFrame(this._document.aspect, rect.width, rect.height);
    const ratio = (this.canvas.width || rect.width) / rect.width;
    const scale = max / Math.max(frame.width, frame.height);
    const thumb = document.createElement('canvas');
    thumb.width = Math.max(1, Math.round(frame.width * scale));
    thumb.height = Math.max(1, Math.round(frame.height * scale));
    try { thumb.getContext('2d')?.drawImage?.(this.canvas, frame.x * ratio, frame.y * ratio, frame.width * ratio, frame.height * ratio, 0, 0, thumb.width, thumb.height); }
    catch { /* an empty face is still a large, distinct button */ }
    return thumb;
  },

  /** The picture already kept for exactly this page, if any (no second copy). */
  _alreadyKept() {
    if (!this._keptKey || !this._keptPng || this._contentSignature() !== this._keptContent) return null;
    return { key: this._keptKey, png: this._keptPng };
  },

  // After leaving and coming back, the draft still names the picture it
  // continues; if nothing changed since, that picture is already kept.
  async _recallKept(visit) {
    const key = this._remixOf;
    if (!key) return;
    const signature = this._contentSignature();
    const row = await loadStudioPicture(key).catch(() => null);
    if (!this._alive || visit !== this._visit || this._remixOf !== key || this._keptKey) return;
    if (row?.png && this._contentSignature(row.document) === signature && this._contentSignature() === signature) {
      this._keptKey = row.key; this._keptPng = row.png; this._keptContent = signature;
    }
  },

  async _save() {
    if (this._editingBlocked()) return;
    this._saving = this._keeping = true;
    this._updateActions();
    const visit = this._visit;
    let operation;
    try {
      if (!studioHasContent(this._document)) { speech.say("studio_empty"); return; }
      // The heart again on an unchanged picture shows the kept one again
      // instead of filing an identical copy in her pictures.
      const kept = this._alreadyKept();
      if (kept) {
        sfx.play("success");
        await this._flyToLine(kept.key, kept.png);
        if (!this._alive || visit !== this._visit) return;
        this._showSaved({ key: kept.key }, kept.png);
        speech.say("studio_saved");
        return { key: kept.key, row: { png: kept.png } };
      }
      const document = normaliseStudioDocument(this._document);
      const remixOf = this._remixOf;
      operation = (async () => {
        const png = await this._makePNG(document);
        const saved = await saveStudioPicture(document, png, { remixOf });
        return { saved, png };
      })();
      this._pendingSave = operation;
      const { saved, png } = await operation;
      if (!this._alive || visit !== this._visit || !saved) return;
      this._keptContent = this._contentSignature(document);
      this._keptKey = saved.key;
      this._keptPng = png;
      this._saveProblem = false;
      void rememberSweptPage(null).catch(() => {});
      sfx.play("success");
      await this._flyToLine(saved.key, png);
      if (!this._alive || visit !== this._visit) return saved;
      this._showSaved(saved, png);
      speech.say("studio_saved");
      return saved;
    } catch (error) {
      if (this._alive && visit === this._visit) this._showSaveProblem(error);
    } finally {
      if (this._pendingSave === operation) this._pendingSave = null;
      if (this._alive && visit === this._visit) {
        this._saving = this._keeping = false;
        this._updateActions();
      }
    }
  },

  _setPicturesFace(button, png) {
    if (button && png) button.replaceChildren(pictureFace(png, 'studio-own-picture is-stack'));
  },

  _hangPictures(rows) {
    this._keptRows = rows.filter(row => row.png).slice(0,3).map(({key,png}) => ({key,png}));
    this._setPicturesFace(this.picturesButton, this._keptRows[0]?.png);
    if (this.picturesButton && !this._document.actions.length) this._updateActions();
    this.keptLine.replaceChildren(...this._keptRows.map(({png}) => {
      const picture = new Image();
      picture.src = png; picture.alt = '';
      return picture;
    }));
  },

  async _flyToLine(key, png) {
    if (!this.keptLine) return;
    this._hangPictures([{key,png}, ...this._keptRows.filter(row => row.key !== key)]);
    const target = this.keptLine.firstElementChild;
    if (!target || reducedPaintMotion() || !target.animate) return;
    const start = this.canvas.getBoundingClientRect();
    const end = target.getBoundingClientRect();
    const dx = start.left + start.width / 2 - end.left - end.width / 2;
    const dy = start.top + start.height / 2 - end.top - end.height / 2;
    const scale = Math.min(start.width / end.width, start.height / end.height) * .92;
    const flight = target.animate([
      {transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ') rotate(-2deg)'},
      {transform: 'translate(0,0) scale(1) rotate(2deg)'}
    ], {duration: 900, easing:'cubic-bezier(.4,0,.18,1)'});
    this._flight = flight;
    try { await flight.finished; } catch { /* leaving retires the flight */ }
    if (this._flight === flight) this._flight = null;
  },

  _showSaved(saved, png) {
    const overlay = this._makeOverlay("saved picture");
    overlay.classList.add("studio-saved-dialog");
    this._overlay?.classList?.add("is-kept");
    const preview = new Image();
    preview.className = "studio-saved-preview";
    preview.src = png;
    preview.alt = "your saved picture";
    const actions = overlay.querySelector(".studio-dialog-actions");
    const keepDrawing = () => {
      this._remixOf = saved.key;
      this._document.remixOf = saved.key;
      this._autosave();
      this._closeOverlay();
    };
    const keep = this._button("brush", "keep drawing", "studio-dialog-keep", keepDrawing);
    const fresh = this._button("new", "new picture", "studio-dialog-new", () => {
      this._resetPaper();
      this._closeOverlay();
      this._scheduleRender();
      this._updateActions();
      this._offerOnward();
    });
    // Two pictures, side by side and as big as each other: hers, to go on with, and the clean
    // sheet she would get. The card stays until she touches one of them.
    keep.classList.add("studio-after-choice"); keep.replaceChildren(preview);
    fresh.classList.add("studio-after-choice"); fresh.replaceChildren(this._cleanSheetFace());
    const choice = document.createElement("div"); choice.className = "studio-after"; choice.append(keep, fresh);
    const pictures = this._button("pictures", "my pictures", "studio-dialog-pictures", () => {
      this._closeOverlay();
      void this._showPictures();
    });
    this._setPicturesFace(pictures, png);
    const talk = this._button("talk", "show and tell about my picture", "studio-dialog-talk", () => {
      this._openShowAndTell(png);
    });
    const map = this._button("map", "show this picture on the valley map", "studio-dialog-map", () => {
      void this._pinCreation(saved.key, map);
    });
    // Her picture on the valley's picture line, where pinning puts it.
    const hang = document.createElement('span');
    hang.className = 'studio-hang-face';
    hang.setAttribute('aria-hidden', 'true');
    const line = new Image(); line.src = 'assets/art/final/home/picture-line.webp'; line.alt = ''; line.className = 'studio-hang-line';
    const mine = new Image(); mine.src = png; mine.alt = ''; mine.className = 'studio-hang-picture';
    hang.append(line, mine);
    map.replaceChildren(hang);
    map.setAttribute("aria-pressed", "false");
    overlay.insertBefore(choice, actions);
    if (!db.status().persistent) {
      overlay.classList.add("has-temporary-note");
      const notice = document.createElement("p"); notice.className = "studio-temporary-notice";
      pictureNotice(notice, "This picture is here while the app stays open. Ask a grown-up to keep a backup.");
      overlay.insertBefore(notice, actions);
    }
    const extras = document.createElement('div'); extras.className = 'studio-extra-actions';
    extras.hidden = true; extras.setAttribute('role', 'group'); extras.setAttribute('aria-label', 'More ways to use this picture');
    extras.append(pictures, talk, map);
    const more = this._button('more', 'more picture choices', 'studio-dialog-more', () => {
      extras.hidden = !extras.hidden;
      more.setAttribute('aria-expanded', String(!extras.hidden));
    });
    more.setAttribute('aria-expanded', 'false');
    actions.append(...[this._workshopButton(png, saved.key), more].filter(Boolean));
    overlay.append(extras);
  },

  /** What a new page will look like: the paper she is using, with nothing on it and a crayon ready. */
  _cleanSheetFace() {
    const face = document.createElement("span"); face.className = "studio-clean-sheet"; const add = (src, name) => { const image = new Image(); image.src = src; image.alt = ""; image.draggable = false; image.className = name; face.append(image); };
    if (this._document?.paper === "winter-tree") { face.classList.add("is-tree"); add("assets/art/final/christmas/tree.webp", "studio-clean-tree"); }
    add("assets/art/final/riverlight/red.webp", "studio-clean-crayon"); return face;
  },

  _workshopButton(png = "", sourceKey = "") {
    if (!settings.isActivityEnabled("toy-workshop")) return null;
    const button = this._button("pictures", "make a picture toy in the Toy Workshop", "studio-dialog-toy", () => {
      if (!this._alive || this._loading || this._saving || this.pen?.drawing) return;
      this._closeOverlay();
      void router.go("toy-workshop", { ...(sourceKey ? { sourceKey } : {}), ...(this._workshopOrigin ? { returnTo: this._workshopOrigin } : {}) });
    });
    button.replaceChildren();
    button.classList.toggle("has-picture", !!png);
    if (png) {
      const picture = new Image(); picture.src = png; picture.alt = "";
      picture.className = "studio-toy-picture"; button.append(picture);
    }
    const wheels = new Image();
    wheels.src = art.get("toy-workshop/wheels-v1")?.src || "assets/art/final/toy-workshop/wheels-v1.png";
    wheels.alt = ""; wheels.className = "studio-toy-wheels"; button.append(wheels);
    return button;
  },

  async _pinCreation(key, button) {
    if (!key || !button || button.disabled) return;
    button.disabled = true;
    const visit = this._visit;
    try {
      await selectCreationPicture(key);
      if (!this._alive || visit !== this._visit || !button.isConnected) return;
      button.classList.add("is-pinned");
      button.setAttribute("aria-pressed", "true");
      sfx.play("success");
    } catch (error) {
      if (this._alive && visit === this._visit) this._showSaveProblem(error);
    } finally {
      if (this._alive && visit === this._visit && button.isConnected) button.disabled = false;
    }
  },

  _openShowAndTell(png) {
    this._showAndTell?.destroy?.();
    const visit = this._visit;
    const panel = openShowAndTell({
      host: this.root,
      context: "picture",
      preview: png,
      onClose: () => { if (this._visit === visit && this._showAndTell === panel) this._showAndTell = null; },
    });
    this._showAndTell = panel;
  },

  async _showPictures() {
    if (this._editingBlocked()) return;
    const visit = this._visit, request = this._pictureRequest = (this._pictureRequest || 0) + 1;
    const signature = this._contentSignature();
    const stillCurrent = () => this._alive && visit === this._visit && request === this._pictureRequest && !this._editingBlocked() && signature === this._contentSignature();
    let pictures;
    try { pictures = await listStudioPictures(); }
    catch { if (stillCurrent()) this._showPictureReadError(); return; }
    if (!stillCurrent()) return;
    speech.say("studio_pictures");
    this._pictureRows = pictures;
    this._picturePage = Math.min(this._picturePage, Math.max(0, Math.ceil(pictures.length / 4) - 1));
    this._renderPicturesOverlay();
  },

  _showPictureReadError() {
    const dialog = this._makeOverlay("pictures could not open");
    const message = document.createElement("p");
    pictureNotice(message, "Pictures could not be opened. Your current paper is still here. Try again, or ask a grown-up for help.");
    const actions = dialog.querySelector(".studio-dialog-actions"); dialog.insertBefore(message, actions);
    const retry=this._button("next", "try opening my pictures again", "studio-dialog-retry", () => { this._closeOverlay(); void this._showPictures(); });
    // Dec 11: back to her paper is the card's own close cross, top right.
    dialog.prepend(paintClose(this._button("back", "back to my paper", "studio-dialog-close", () => this._closeOverlay())));
    actions.append(retry);
  },

  _renderPicturesOverlay() {
    const visit = this._visit;
    const rows = this._pictureRows || [];
    const overlay = this._makeOverlay("my pictures");
    overlay.classList.add("studio-pictures-dialog");
    const gallery = document.createElement("div");
    gallery.className = "studio-picture-grid";
    const pageRows = rows.slice(this._picturePage * 4, this._picturePage * 4 + 4);
    for (const row of pageRows) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "studio-picture tap";
      button.setAttribute("aria-label", "open this picture again");
      if (row.png) {
        const image = new Image();
        image.src = row.png;
        image.alt = "";
        button.appendChild(image);
      } else {
        button.innerHTML = ICONS.pictures;
      }
      tapify(button, () => { if (this._alive && visit === this._visit && button.isConnected && !this._saving && !this.pen?.drawing) this._openPicture(row); });
      gallery.appendChild(button);
    }
    if (!pageRows.length) {
      const empty = document.createElement("div");
      empty.className = "studio-picture-empty";
      empty.innerHTML = ICONS.new;
      empty.setAttribute("aria-label", db.status().persistent ? "no saved pictures yet" : "saved pictures may be unavailable");
      gallery.appendChild(empty);
    }
    const actions = overlay.querySelector(".studio-dialog-actions");
    // Dec 11: back to her paper is the card's own close cross, top right (a left
    // arrow here used to mean "back to my paper" beside a right arrow meaning "more").
    const close = paintClose(this._button("back", "back to my paper", "studio-dialog-close", () => this._closeOverlay()));
    overlay.prepend(close);
    actions.append(...[this._workshopButton()].filter(Boolean));
    if (rows.length > 4) {
      const next = paintArrow(this._button("next", "more pictures", "studio-dialog-next", () => {
        const pages = Math.ceil(rows.length / 4);
        this._picturePage = (this._picturePage + 1) % pages;
        this._renderPicturesOverlay();
      }), 'next');
      actions.appendChild(next);
    }
    overlay.insertBefore(gallery, actions);
    if (!db.status().persistent) {
      const warning=document.createElement("p");warning.className="studio-temporary-notice";
      pictureNotice(warning, "Pictures saved on this device may be unavailable right now. Ask a grown-up to check storage before closing.");
      overlay.insertBefore(warning, actions);
    }
  },

  _openPicture(row) {
    if (!this._alive || this._saving || this.pen?.drawing) return;
    if (studioHasContent(this._document) && this._contentSignature() !== this._keptContent) return this._askKeepBeforePicture(row);
    this._document = normaliseStudioDocument({ ...row.document, remixOf: row.key });
    this._loadPictureArt(this._document);
    this._keptContent = this._contentSignature();
    this._keptKey = row.key;
    this._keptPng = row.png || "";
    this._edits = [];
    this._remixOf = row.key;
    this._autosave();
    this._closeOverlay();
    this._scheduleRender();
    this._updateActions();
    sfx.play("tap");
    speech.say("studio_remix");
  },

  _contentSignature(source = this._document) {
    let page = source;
    try { page = normaliseStudioDocument(source); } catch { /* compare what is there */ }
    return JSON.stringify({ paper: page?.paper, strokes: page?.strokes, stamps: page?.stamps, actions: page?.actions });
  },

  _askKeepBeforePicture(row) {
    const visit = this._visit;
    const overlay = this._makeOverlay("Keep this picture before opening another");
    overlay.classList.add("studio-switch-dialog");
    const previews = document.createElement("div"); previews.className = "studio-switch-previews";
    const current = new Image(); current.alt = "your unfinished picture";
    const next = new Image(); next.src = row.png; next.alt = "the kept picture you chose";
    previews.append(current, next); overlay.insertBefore(previews, overlay.querySelector(".studio-dialog-actions"));
    void this._makePNG(this._document).then(png => { if (this._alive && visit === this._visit && overlay.isConnected) current.src = png; }).catch(() => {});
    const stay = this._button("brush", "keep drawing this picture", "studio-dialog-keep", () => this._closeOverlay());
    const keep = this._button("save", "keep this picture, then open the chosen picture", "studio-dialog-save", async () => {
      this._closeOverlay();
      const saved = await this._save();
      if (saved && this._alive && visit === this._visit) this._openPicture(row);
    });
    overlay.querySelector(".studio-dialog-actions").append(stay, keep);
  },

  _showSaveProblem(error) {
    this._saveProblem = true;
    const overlay = this._makeOverlay("Your picture is still here");
    overlay.classList.add("studio-save-problem");
    const message = document.createElement("p");
    pictureNotice(message, error?.code === "studio-capacity" ? "This picture is larger than can be kept here. Your marks are still on the paper." : "Saving could not finish. Your marks are still on the paper. Try again.");
    overlay.insertBefore(message, overlay.querySelector(".studio-dialog-actions"));
    overlay.querySelector(".studio-dialog-actions").append(
      this._button("brush", "return to my picture", "studio-dialog-keep", () => this._closeOverlay()),
      this._button("save", "try keeping my picture again", "studio-dialog-save", () => { this._closeOverlay(); void this._save(); }),
    );
  },

  _makeOverlay(label) {
    this._closeOverlay();
    const shade = document.createElement("div");
    shade.className = "studio-overlay";
    shade.innerHTML = `<section class="studio-dialog" role="dialog" aria-modal="true" aria-label="${label}"><div class="studio-dialog-actions"></div></section>`;
    this.overlayHost.appendChild(shade);
    this._overlay = shade;
    this._updateStartCue();
    return shade.querySelector(".studio-dialog");
  },

  _closeOverlay() {
    this._showAndTell?.destroy?.();
    this._showAndTell = null;
    this._overlay?.remove();
    this._overlay = null;
    if (this._document) this._updateActions();
  },

  _updateStartCue() {
    if (!this.startCue) return;
    const show = !this._loading && !this._saving && !this._overlay && !this._showAndTell &&
      !this.pen?.drawing && !this._liveStroke && !this._liveStamp && !this._drag && !this._trayDrag?.moved && !studioPageMarked(this._document);
    this.startCue.hidden = !show || this._document.paper === 'winter-tree' || this._led();
    if (this.startCue.hidden) return;
    const stamp = this._mode === 'stamp';
    const image = this.startCue.querySelector('.studio-start-picture');
    image.replaceChildren();
    if (stamp) this._appendStampPreview(image, STUDIO_STAMP_BY_ID[this._stamp] || STUDIO_STAMPS[0]);
    else image.innerHTML = '<svg viewBox="0 0 160 90" aria-hidden="true"><path d="M15 70Q40 15 65 50T135 25" fill="none" stroke="#9f78cc" stroke-width="9" stroke-linecap="round"/><path d="m123 17 14 7-9 13" fill="none" stroke="#79549d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  },

  _updateActions() {
    this._updateStartCue();
    if (!this.pen?.drawing) this._friends?.look();
    // A finger or palm on the paper no longer greys the controls: tapping one
    // settles that contact first (see _button and _releaseRestingInput).
    const blocked = !!(this._loading || this._saving);
    const hasActions = !!(this._document.actions.length || this._edits?.length || this._swept);
    const hasContent = !!(this._document.strokes.length || this._document.stamps.length);
    if (this.paperChoice) {
      const tree = this._document.paper === 'winter-tree';
      this.paperChoice.hidden = hasContent;
      this.paperChoice.disabled = blocked;
      this.paperChoice.dataset.paper = tree ? 'tree' : 'plain';
      this.paperChoice.setAttribute('aria-label', tree ? 'choose plain paper' : 'choose tree paper');
    }
    if (this.undoButton) {
      this.undoButton.hidden = !hasActions; this.undoButton.disabled = blocked || !hasActions;
      // The page she cleared sits on Undo while that is what Undo would bring back.
      const bringsBack = !!(this._swept && !this._document.actions.length && !this._edits?.length);
      this.undoButton.classList?.toggle?.('is-bringing-back', bringsBack);
      this.undoButton.setAttribute?.('aria-label', bringsBack ? 'bring my picture back' : 'undo last thing');
      if (bringsBack && this._sweptFace && !this._sweptFace.isConnected) this.undoButton.append?.(this._sweptFace);
      else if (!bringsBack) this._sweptFace?.remove?.();
    }
    if (this.clearButton) { this.clearButton.hidden = !hasContent; this.clearButton.disabled = blocked || !hasContent; }
    // Only what makes sense now. Clean paper: look at her pictures, or draw someone. Once there is
    // something on it: take back, or keep.
    const begun = hasContent || hasActions;
    if (this.picturesButton) { this.picturesButton.disabled = blocked; this.picturesButton.hidden = begun || !this._keptRows?.length; }
    if (this.guideButton) { this.guideButton.disabled = blocked; this.guideButton.hidden = begun; }
    this._fitCrayons();
    for (const button of this.root?.querySelectorAll(".studio-tool, .studio-choice, .studio-page") || []) button.disabled = blocked;
    if (this.saveButton) {
      this.saveButton.hidden = !hasContent;
      this.saveButton.classList.toggle("is-ready", hasContent);
      this.saveButton.disabled = blocked || !hasContent;
    }
    this._updateCapacityCue();
  },

  _preloadStamps() {
    for (const definition of studioStampChoices(settings.get())) {
      void this._stampAsset(definition).then(() => {
        if (this._alive) this._scheduleRender();
      });
    }
  },

  _loadPictureArt(doc) {
    const ids = new Set(doc.stamps.map(item => item.stamp));
    if (doc.paper === 'winter-tree') ids.add('winter-tree');
    for (const id of ids) {
      if (!this._assetPromises || !STUDIO_STAMP_BY_ID[id]) continue;
      void this._stampAsset(STUDIO_STAMP_BY_ID[id]).then(() => { if (this._alive) this._scheduleRender(); });
    }
  },

  _stampAsset(definition) {
    if (this._assetPromises.has(definition.id)) return this._assetPromises.get(definition.id);
    const promise = (() => {
      if (definition.kind === "art") {
        const image = art.getOriginal(definition.art);
        if (image) return Promise.resolve(image);
        return new Promise(resolve => {
          const asset = new Image();
          asset.onload = () => resolve(asset);
          asset.onerror = () => resolve(null);
          asset.src = 'assets/art/final/' + definition.art + '.webp';
        });
      }
      const drawing = definition.drawing || definition.id;
      return svgImage(drawingSVG(drawing, { title: "" }));
    })();
    this._assetPromises.set(definition.id, promise);
    return promise;
  },

  _requestResize() {
    this._resizeNow();
  },

  _resizeNow() {
    if (!this.canvas || !this.paper) return;
    this._resizePending = false;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this._scheduleRender();
    this._friends?.look();
  },

  _scheduleRender() {
    if (!this._alive || this._renderFrame) return;
    this._renderFrame = requestAnimationFrame(() => {
      this._renderFrame = 0;
      this._paintCanvas();
    });
  },

  _paintCanvas() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    // An empty page fills the paper area, so it does not widen at her first touch.
    if (!this._document.strokes.length && !this._document.stamps.length) this._document.aspect = Math.max(.45, Math.min(2.5, rect.width / rect.height));
    const ctx = this.canvas.getContext("2d");
    const dpr = this.canvas.width / rect.width;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const kept = this._settlePage(rect.width, rect.height, dpr);
    if (!kept) { this._drawDocument(ctx, rect.width, rect.height, this._document, this._liveStroke, this._liveStamp); return; }
    this._paintOver(ctx, kept, dpr);
  },

  /**
   * Everything finished on the page, painted once and kept. A new line is added on top;
   * anything else (undo, a moved stamp, a turned iPad, art that has just loaded) paints
   * it again from the page itself. So the cost of a frame no longer grows with how much
   * she has drawn. A mark that is still moving, and what lies over it, waits outside.
   */
  _settlePage(width, height, dpr) {
    const page = this._document, w = this.canvas.width, h = this.canvas.height;
    let kept = this._kept;
    if (!kept || kept.canvas.width !== w || kept.canvas.height !== h) {
      const canvas = makeSurface(w, h), ctx = canvas?.getContext?.('2d');
      if (!ctx) return null;
      kept = this._kept = { canvas, ctx, sheet: '', marks: [], waiting: [], revision: 0 };
    }
    const tree = page.paper !== 'winter-tree' ? 'plain' : this._resolvedAsset('winter-tree') ? 'tree' : 'tree-coming';
    const sheet = `${page.aspect}|${w}|${h}|${tree}`;
    const strokes = new Map(page.strokes.map(item => [item.id, item]));
    const stamps = new Map(page.stamps.map(item => [item.id, item]));
    const marks = [], waiting = [];
    for (const action of page.actions) {
      const stroke = action.kind === 'stroke' ? strokes.get(action.id) : null;
      const stamp = action.kind === 'stamp' ? stamps.get(action.id) : null;
      if (!stroke && !stamp) continue;
      const art = stamp ? this._resolvedAsset(stamp.stamp) : null;
      const mark = stroke ? { id: stroke.id, stroke, a: stroke.points.length, b: stroke.width, c: 0, d: 0, e: 0 }
        : { id: stamp.id, stamp, art, a: stamp.x, b: stamp.y, c: stamp.size, d: stamp.rotation, e: stamp.id === this._lifted || !art ? 1 : 0 };
      if (waiting.length || (stroke ? this._twinkles(stroke) : this._stampMoving(stamp))) waiting.push(mark);
      else marks.push(mark);
    }
    const same = (x, y) => x.id === y.id && x.a === y.a && x.b === y.b && x.c === y.c && x.d === y.d && x.e === y.e;
    const grown = kept.sheet === sheet && kept.marks.length <= marks.length && kept.marks.every((mark, i) => same(mark, marks[i]));
    const { ctx } = kept, frame = studioPaperFrame(page.aspect, width, height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!grown) this._drawSheet(ctx, width, height, page, frame);
    const from = grown ? kept.marks.length : 0;
    if (from < marks.length) {
      ctx.save();
      ctx.beginPath(); ctx.rect(frame.x, frame.y, frame.width, frame.height); ctx.clip();
      for (const mark of marks.slice(from)) this._drawMark(ctx, mark, frame);
      ctx.restore();
    }
    if (!grown || from < marks.length) kept.revision++;
    Object.assign(kept, { sheet, marks, waiting, frame });
    return kept;
  },

  _drawMark(ctx, mark, frame) {
    if (mark.stroke) drawStroke(ctx, mark.stroke, frame, this._twinkles(mark.stroke) ? performance.now() : Infinity);
    else if (!mark.e) this._drawStamp(ctx, mark.stamp, mark.art, frame);
  },

  /** Are this line's sparkles still popping? */
  _twinkles(stroke) {
    return stroke.id === this._twinkling && !reducedPaintMotion() && performance.now() - stroke.points.at(-1).t < 330;
  },

  _stampMoving(stamp) {
    const motion = this._stampMotion;
    return !!motion && motion.id === stamp.id && !reducedPaintMotion() && performance.now() - motion.start < 520;
  },

  /** Put the settled page on the canvas with what is in her hand over it. */
  _paintOver(ctx, kept, dpr) {
    const live = this._liveStroke, frame = kept.frame;
    const modern = live && ['rainbow', 'sparkle', 'plain', 'snow'].includes(live.brush);
    const starry = modern && (live.brush === 'sparkle' || live.brush === 'snow');
    const stamp = this._liveStamp && !(this._drag?.moved && this._drag.stamp === this._liveStamp) ? this._liveStamp : null;
    let pass = this._pass;
    const going = modern && !kept.waiting.length && !stamp && pass?.stroke === live && pass.revision === kept.revision;
    const onPaper = paint => { ctx.save(); ctx.beginPath(); ctx.rect(frame.x, frame.y, frame.width, frame.height); ctx.clip(); paint(); ctx.restore(); };
    if (!going) {
      copyPatch(ctx, kept.canvas, [0, 0, this.canvas.width / dpr, this.canvas.height / dpr], dpr);
      onPaper(() => {
        for (const mark of kept.waiting) this._drawMark(ctx, mark, frame);
        if (live && !modern) drawStroke(ctx, live, frame);
        const art = stamp && this._resolvedAsset(stamp.stamp);
        if (art) this._drawStamp(ctx, stamp, art, frame);
      });
      if (kept.waiting.length) this._scheduleRender();
      if (!modern) { this._pass = null; return; }
      pass = this._pass = Object.assign(newPass(), { stroke: live, revision: kept.revision, ink: null });
    }
    if (!starry) { onPaper(() => paintLine(ctx, live, frame, pass)); return; }
    // Stars lie over the whole line, so its ink is kept apart and only the patch that
    // changed is put together again: page, ink, then the stars that reach into it.
    const now = performance.now(), still = reducedPaintMotion() || live.brush === 'snow';
    if (!pass.ink) {
      const old = this._inkLayer;
      const canvas = old?.width === this.canvas.width && old.height === this.canvas.height ? old : makeSurface(this.canvas.width, this.canvas.height);
      const ink = canvas?.getContext?.('2d');
      if (!ink) { onPaper(() => drawPaintStroke(ctx, live, frame, still ? Infinity : now)); this._pass = null; return; }
      ink.setTransform(1, 0, 0, 1, 0, 0); ink.clearRect(0, 0, canvas.width, canvas.height); ink.setTransform(dpr, 0, 0, dpr, 0, 0);
      this._inkLayer = canvas; pass.ink = ink;
    }
    let patch = paintLine(pass.ink, live, frame, pass);
    const popping = still ? [] : pass.stars.filter(star => now - star[3] < 420);
    // Snowflakes reach past the line, so the newest one's whole patch is put together too.
    for (const [x, y, size] of [...popping, ...pass.stars.slice(-2)]) {
      const r = size * 2.6 + 2;
      patch = patch ? [Math.min(patch[0], x - r), Math.min(patch[1], y - r), Math.max(patch[2], x + r), Math.max(patch[3], y + r)] : [x - r, y - r, x + r, y + r];
    }
    if (!patch) return;
    const x = Math.max(0, Math.floor(patch[0] * dpr)), y = Math.max(0, Math.floor(patch[1] * dpr));
    const w = Math.min(this.canvas.width, Math.ceil(patch[2] * dpr)) - x, h = Math.min(this.canvas.height, Math.ceil(patch[3] * dpr)) - y;
    if (w <= 0 || h <= 0) return;
    copyPatch(ctx, kept.canvas, patch, dpr);
    onPaper(() => {
      ctx.beginPath(); ctx.rect(x / dpr, y / dpr, w / dpr, h / dpr); ctx.clip();
      ctx.drawImage(this._inkLayer, x, y, w, h, x / dpr, y / dpr, w / dpr, h / dpr);
      paintStars(ctx, live, pass.stars.filter(([sx, sy, size]) => sx + size * 2.6 > patch[0] && sx - size * 2.6 < patch[2] && sy + size * 2.6 > patch[1] && sy - size * 2.6 < patch[3]), still ? Infinity : now);
    });
    if (popping.length) this._scheduleRender();
  },

  _drawSheet(ctx, width, height, page, frame) {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#fffdf8";
    ctx.fillRect(0, 0, width, height);
    if (page.paper !== 'winter-tree') return;
    ctx.save();
    ctx.beginPath(); ctx.rect(frame.x, frame.y, frame.width, frame.height); ctx.clip();
    ctx.fillStyle = '#233e65';
    ctx.fillRect(frame.x, frame.y, frame.width, frame.height);
    const tree = this._resolvedAsset('winter-tree');
    if (tree) this._drawStamp(ctx, { x:.5, y:.52, size:.86, rotation:0 }, tree, frame);
    ctx.restore();
  },

  _drawDocument(ctx, width, height, document, liveStroke = null, liveStamp = null) {
    const frame = studioPaperFrame(document.aspect, width, height);
    this._drawSheet(ctx, width, height, document, frame);
    ctx.save();
    ctx.beginPath();
    ctx.rect(frame.x, frame.y, frame.width, frame.height);
    ctx.clip();
    const twinkleTime = stroke => {
      if (!this.canvas || ctx.canvas !== this.canvas || stroke.id !== this._twinkling || reducedPaintMotion()) return Infinity;
      const now = performance.now();
      if (now - stroke.points.at(-1).t < 330) this._scheduleRender();
      return now;
    };
    const strokes = new Map(document.strokes.map((item) => [item.id, item]));
    const stamps = new Map(document.stamps.map((item) => [item.id, item]));
    for (const action of document.actions) {
      if (action.kind === "stroke") {
        const stroke = strokes.get(action.id);
        if (stroke) drawStroke(ctx, stroke, frame, twinkleTime(stroke));
      } else if (action.kind === "stamp") {
        const stamp = stamps.get(action.id);
        const asset = stamp && this._resolvedAsset(stamp.stamp);
        // While she carries a stamp, its picture rides on her finger instead.
        const carried = stamp && ctx.canvas === this.canvas && stamp.id === this._lifted;
        if (stamp && asset && !carried) this._drawStamp(ctx, stamp, asset, frame);
      }
    }
    if (liveStroke) drawStroke(ctx, liveStroke, frame, twinkleTime(liveStroke));
    if (liveStamp && !(this._drag?.moved && this._drag.stamp === liveStamp)) {
      const asset = this._resolvedAsset(liveStamp.stamp);
      if (asset) this._drawStamp(ctx, liveStamp, asset, frame);
    }
    ctx.restore();
  },

  _resolvedAsset(id) {
    const promise = this._assetPromises?.get(id);
    return promise && promise._resolved || null;
  },

  _drawStamp(ctx, stamp, image, frame) {
    const base = Math.min(frame.width, frame.height) * stamp.size;
    const naturalWidth = image.naturalWidth || image.width || 1;
    const naturalHeight = image.naturalHeight || image.height || 1;
    const ratio = Math.max(0.55, Math.min(1.8, naturalWidth / naturalHeight));
    const drawWidth = ratio >= 1 ? base : base * ratio;
    const drawHeight = ratio >= 1 ? base / ratio : base;
    ctx.save();
    const point = studioPaperToCanvas(stamp, frame.aspect, frame.width, frame.height);
    ctx.translate(frame.x + point.x, frame.y + point.y);
    let tilt = stamp.rotation;
    const motion = this._stampMotion;
    if (motion && motion.id === stamp.id && ctx.canvas === this.canvas && !reducedPaintMotion()) {
      const t = Math.min(1, (performance.now() - motion.start) / 520);
      if (t < 1) {
        if (motion.kind === 'land') {
          const squash = .26 * Math.cos(t * Math.PI * 3) * (1 - t) ** 2;
          ctx.scale(1 + squash, 1 - squash);
        } else tilt += Math.sin(t * Math.PI * 4) * (1 - t) * 17;
        this._scheduleRender();
      }
    }
    ctx.rotate(tilt * Math.PI / 180);
    ctx.drawImage(image, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
    ctx.restore();
  },

  async _makePNG(studioDocument) {
    if (studioDocument.paper === 'winter-tree') await this._stampAsset(STUDIO_STAMP_BY_ID['winter-tree']);
    for (const stamp of studioDocument.stamps) {
      const definition = STUDIO_STAMP_BY_ID[stamp.stamp];
      if (definition) await this._stampAsset(definition);
    }
    const aspect = studioDocument.aspect;
    const width = aspect >= 1 ? 1200 : Math.round(1200 * aspect);
    const height = aspect >= 1 ? Math.round(1200 / aspect) : 1200;
    const canvas = window.document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    this._drawDocument(canvas.getContext("2d"), width, height, studioDocument);
    return canvas.toDataURL("image/png");
  },

  onBack() {
    // A back gesture mid-line is usually an accident at the screen edge: keep her here.
    if (!this._alive || this._loading || this._saving || this.pen?.drawing) return;
    if (this._showAndTell) {
      this._showAndTell.destroy();
      this._showAndTell = null;
      return;
    }
    if (this._overlay) { this._closeOverlay(); return; }
    void router.go(this._workshopReturnTo || "map", {}, { dir: "right" });
  },

  busy() {
    return !!(this._saving || this.pen?.drawing || this._overlay || this._showAndTell);
  },

  breakBusy() { return !!(this._saving || this.pen?.drawing); },
  async beforeLeave() {
    if (!this._alive) { await flushStudioWrites(); return true; }
    if (this._loading) {
      if (!this._initialLoadFailed || this._initialLoadInFlight) return false;
      // Never save the blank placeholder over the paper we could not read.
      // A prior failed write also prevents leaving until its outcome is resolved.
      try { await this._pendingSave; await this._pendingDraft; await flushStudioWrites(); return true; }
      catch { return false; }
    }
    // Exits nobody tapped for still wait for a held line; her own Home tap
    // settles a resting hand first (_beforeHomeTap).
    if ((this._saving && !this._keeping) || this.pen?.drawing) return false;
    const visit = this._visit;
    // Keeping a picture was her part. The door waits for the picture, never for its flight to the line.
    if (this._keeping) { try { await this._pendingSave; } catch { return false; } if (!this._alive || visit !== this._visit) return false; this._keeping = false; }
    this._saving = true; this._updateActions();
    try {
      // Gone home with the card still up: she had finished. It is in her pictures, exactly as it is,
      // and next time there is a clean sheet of the same paper.
      const finished = this._overlay?.classList?.contains("is-kept") && !!this._alreadyKept();
      await saveStudioDraft(finished ? blankStudioDocument({ paper: this._document.paper }) : this._document);
      await flushStudioWrites();
      if (!this._alive || visit !== this._visit) return false;
      this._saveProblem = false;
      this._pendingDraft = null;
      return true;
    } catch (error) {
      if (this._alive && visit === this._visit) this._showSaveProblem(error);
      return false;
    } finally {
      if (this._alive && visit === this._visit) { this._saving = false; this._updateActions(); }
    }
  },

  async beforeBreak() { await this._pendingSave?.catch(() => undefined); return this.beforeLeave(); },

  unmount() {
    this._crew = this._friends?.destroy() || this._crew; this._friends = null;
    this._onward?.destroy(); this._onward = null;
    this._idleHelp?.(); this._idleHelp = null; this._offIdleSettings?.(); this._offIdleSettings = null; this._idleMotion?.cancel?.(); this._idleMotion = null;
    this._flight?.cancel();
    this._flight = null;
    this.keptLine = null;
    if (this._trayDrag) this._trayDragEnd(null, true);
    this.paper?.removeEventListener('pointerdown', this._restingTouch, true);
    this._settleInput(false);
    this._alive = false;
    this._visit = (this._visit || 0) + 1;
    this._disconnectPen();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener("resize", this._viewportResize);
    window.visualViewport?.removeEventListener("resize", this._viewportResize);
    if (this._renderFrame) cancelAnimationFrame(this._renderFrame);
    this._renderFrame = 0;
    // Two screens' worth of pixels: hand them back at once.
    for (const surface of [this._kept?.canvas, this._inkLayer]) if (surface) surface.width = surface.height = 0;
    this._kept = this._inkLayer = this._pass = this._swept = this._sweptFace = null;
    this._home?.destroy?.();
    this._mute?.destroy?.();
    this._closeOverlay();
    this.root?.remove();
    this.root = null;
    this.canvas = null;
    this.paper = null;
    this.host = null;
  },
};

// Attach resolved values to their promise without an additional mutable cache.
const originalStampAsset = studio._stampAsset;
studio._stampAsset = function stampAssetWithValue(definition) {
  const promise = originalStampAsset.call(this, definition);
  if (!promise._studioTracked) {
    promise._studioTracked = true;
    promise.then((value) => { promise._resolved = value; });
  }
  return promise;
};

export default studio;
