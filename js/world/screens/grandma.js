// Ba's room: a calm family vignette built from today's real local keepsakes.

import router, { homeButton, muteButton, iconSVG } from "../router.js";
import art from "../art.js";
import * as gallery from "../../parent/gallery.js";
import scrapbook from "../scrapbook.js";
import session from "../../state/session.js";
import progress from "../../state/progress.js";
import storyState from "../../state/stories.js";
import discoveryState from "../../state/discovery.js";
import { getStory, choiceAt } from "../../data/stories.js";
import { discoveryMission, discoveryVariation } from "../../data/discovery.js";
import { drawingById, drawingSVG } from "../../data/drawings.js";
import { openMandir } from "../mandir.js";
import speech from "../../audio/speech.js";
import sfx from "../../audio/sfx.js";
import settings from "../../state/settings.js";
import { personPose } from "../../data/people.js";
import { decorateChristmasHouse, addChristmasRoom } from "../family-christmas.js";
import {christmasActive, snowySeason, halloweenActive, seasonHero, valleyLandscape} from "../../data/season.js";
import {valleyProfile} from "../../data/valley-profiles.js";

let visit = 0;
let host = null;
let mute = null;
let timer = 0;
let busy = false;

const REST_ICON = '<svg viewBox="0 0 96 96" aria-hidden="true"><path d="M64 13c-6 3-10 10-10 17 0 13 12 23 25 20-5 13-17 22-32 22-21 0-37-16-37-36 0-19 15-35 34-36 8 0 15 2 20 6Z" fill="#f6d778" stroke="#634c45" stroke-width="5" stroke-linejoin="round"/><path d="M37 48c-13-15-31 3-17 17l17 16 17-16c14-14-4-32-17-17Z" fill="#ef9ab6" stroke="#634c45" stroke-width="5"/></svg>';
const STORY_ICON = '<svg viewBox="0 0 96 96" aria-hidden="true"><path d="M48 24C35 14 19 14 11 18v54c13-6 25-3 37 5 12-8 24-11 37-5V18c-15-5-27-1-37 6Z" fill="#fff8d8" stroke="#634c45" stroke-width="5" stroke-linejoin="round"/><path d="M48 24v51" stroke="#634c45" stroke-width="4"/><path d="m28 29 5 10 11 2-8 7 2 11-10-6-10 6 2-11-8-7 11-2Z" fill="#f4c76d"/></svg>';
const DISCOVERY_ICON = '<svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="40" cy="39" r="25" fill="#d9f2e1" stroke="#634c45" stroke-width="6"/><path d="m58 57 23 23" stroke="#634c45" stroke-width="10" stroke-linecap="round"/><path d="M40 20v38M21 39h38" stroke="#78b996" stroke-width="5" stroke-linecap="round"/><circle cx="40" cy="39" r="8" fill="#ffe27d"/></svg>';

function reduced() {
  return settings.get().reducedMotion || document.documentElement.classList.contains("reduced-motion") ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function imageFor(key, cls = "") {
  const source = art.get(key);
  if (!source || !source.src) return null;
  const image = source.cloneNode();
  image.className = cls;
  image.alt = "";
  image.draggable = false;
  image.setAttribute("aria-hidden", "true");
  return image;
}

function storyPicture(spec) {
  const frame = document.createElement("span");
  frame.className = "today-story-picture";
  if (!spec) return frame;
  let image = null;
  if (spec.kind === "story") image = imageFor(`stories/${spec.id}`);
  else if (spec.kind === "character") image = imageFor(`characters/${spec.id}_idle`) || imageFor(`characters/${spec.id}`);
  else if (spec.kind === "drawing") image = imageFor(`stickers/draw_${spec.id}`);
  if (image) frame.appendChild(image);
  else {
    const fallback = drawingById(spec.kind === "drawing" ? spec.id : spec.fallback);
    frame.innerHTML = fallback ? drawingSVG(fallback, { title: "" }) : iconSVG("book");
  }
  return frame;
}

function storyKeepsake(card) {
  const item = card && getStory(card.storyId);
  if (!item) return null;
  const node = document.createElement("article");
  node.className = "today-keepsake today-story";
  node.setAttribute("aria-label", "today's picture story");
  const ribbon = document.createElement("span");
  ribbon.className = "today-keepsake-ribbon";
  ribbon.innerHTML = STORY_ICON;
  const scene = document.createElement("div");
  scene.className = "today-story-scene";
  card.choices.slice(0, 3).forEach((id, index) => {
    const picked = choiceAt(item, index, id);
    if (picked) scene.appendChild(storyPicture(picked.picture));
  });
  node.append(ribbon, scene);
  return node;
}

function drawingKeepsake(row) {
  if (!row || !row.png) return null;
  const frame = document.createElement("figure");
  frame.className = "today-keepsake today-drawing";
  frame.setAttribute("aria-label", "your saved picture");
  const image = document.createElement("img");
  if (row.png instanceof Blob) {
    image.src = URL.createObjectURL(row.png);
    pictureUrls.push(image.src);
  } else image.src = row.png;
  image.alt = "your saved picture";
  image.draggable = false;
  frame.appendChild(image);
  return frame;
}

function discoveryKeepsake(entry) {
  const mission = entry && discoveryMission(entry.missionId);
  const variation = mission && discoveryVariation(mission, entry.variationId);
  if (!mission || !variation) return null;
  const node = document.createElement("article");
  node.className = `today-keepsake today-discovery today-discovery--${mission.family}`;
  node.setAttribute("aria-label", "today's discovery");
  const glass = document.createElement("span");
  glass.className = "today-discovery-glass";
  glass.innerHTML = DISCOVERY_ICON;
  const tray = document.createElement("span");
  tray.className = "today-discovery-tray";
  const tokens = variation.options?.length ? variation.options.slice(0, 3).map((option) => option.picture) : [mission.icon];
  tokens.forEach((token, index) => {
    const part = document.createElement("i");
    part.style.setProperty("--today-part", String(index));
    part.dataset.token = String(token || mission.icon || "discovery");
    tray.appendChild(part);
  });
  node.append(glass, tray);
  return node;
}

function rewardStrip(summary) {
  const butterflies = Math.min(5, Number(summary.butterflies || 0));
  const total = Math.min(5, butterflies + Number(summary.gems || 0));
  if (!total) return null;
  const strip = document.createElement("div");
  strip.className = "today-rewards";
  strip.setAttribute("aria-label", "today's word gems and butterflies");
  for (let i = 0; i < total; i++) {
    const mark = document.createElement("span");
    mark.className = i < butterflies ? "today-reward today-reward--butterfly" : "today-reward today-reward--gem";
    mark.innerHTML = i < butterflies
      ? '<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M38 39C25 35 11 21 18 12c8-9 20 3 22 17 2-14 14-26 22-17 7 9-7 23-20 27 12 5 18 21 8 27-8 5-10-11-10-19 0 8-2 24-10 19-10-6-4-22 8-27Z" fill="#f09ab8" stroke="#634c45" stroke-width="4"/><path d="M40 28v31" stroke="#634c45" stroke-width="5" stroke-linecap="round"/></svg>'
      : '<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M14 28 29 12h22l15 16-26 39Z" fill="#8ed8f8" stroke="#634c45" stroke-width="4" stroke-linejoin="round"/><path d="M14 28h52M29 12l7 16 4 39 4-39 7-16" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3"/></svg>';
    strip.appendChild(mark);
  }
  return strip;
}

function recapSequence({ drawings, story, discovery }) {
  const keys = [];
  if (story) keys.push("grandma_recap_story");
  if (discovery) keys.push("grandma_recap_discovery");
  if (drawings.length) keys.push("grandma_recap_picture");
  return keys;
}

/** Select only completed records saved on the requested local day. Drafts are never
 * accepted here, so Ba cannot praise a story or discovery that was merely opened. */
export function todaysCompletions(day, { drawings = [], book = [], visits = [] } = {}) {
  const savedDrawings = Array.isArray(drawings) ? drawings.filter((row) => row && row.png && row.day === day) : [];
  const savedStories = Array.isArray(book) ? book.filter((card) => card && card.createdAt && session.today(card.createdAt) === day) : [];
  const savedDiscoveries = Array.isArray(visits) ? visits.filter((entry) => entry && entry.at && session.today(entry.at) === day) : [];
  return {
    drawings: savedDrawings,
    story: savedStories[0] || null,
    discovery: savedDiscoveries[savedDiscoveries.length - 1] || null,
  };
}

async function saySequence(keys, myVisit) {
  for (const key of keys) {
    if (myVisit !== visit) return;
    await speech.say(key);
  }
}

export function roomDestinations(isEnabled, sessionEnd = false) {
  if (sessionEnd) return {};
  const artRoute = ["studio", "bridge"].find(isEnabled);
  return {
    stories: isEnabled("stories") ? "stories" : null,
    scrapbook: isEnabled("treehouse") ? "treehouse" : null,
    paint: artRoute || null,
  };
}

export function finishingLines(completed) {
  const recap = recapSequence(completed);
  return recap.length ? [...recap, "grandma_rest_ready"] : ["grandma_time_for_break"];
}

let room = null;
let mandir = null;
const pictureUrls = [];

function leaveMandir() {
  if (!mandir || mandir.holding()) return;
  mandir.close(); mandir=null;
  if (room) { room.hidden=false; room.querySelector('.fh-room-mandir')?.focus?.(); }
}

function closeRoom() {
  pictureUrls.splice(0).forEach(url => URL.revokeObjectURL(url));
  stopMandirCall();
  mandir?.close(); mandir=null;
  clearTimeout(timer);
  visit += 1;
  room?.remove();
  room = null;
  host?.classList.remove("grandma-house");
}

function backOutside() {
  if (busy) return;
  sfx.play("door");
  speech.cancel();
  closeRoom();
  showStreet();
}

function roomPerson(guestId, index, myVisit, greetNext) {
  const person = PEOPLE[guestId];
  const ba = guestId === "ba";
  const costume = halloweenActive(settings.get()) && COSTUMES[guestId];
  const image = painted(christmasActive(settings.get()) ? personPose(guestId, "christmas-wave") : costume || personPose(guestId, "standing"), "fh-person-paint");
  const button = touchTarget(ba ? "fh-room-ba" : "fh-room-guest", `hug ${person.name}`, async () => {
    if (busy || myVisit !== visit) return;
    hugPerson(button, guestId, ba ? "chime" : "kiss");
    if (!ba) { greetNext?.(button); return; }
    busy = true;
    try {
      await speech.say("grandma_hug");
      if (myVisit === visit) await progress.awardSticker(progress.MILESTONES.grandmaHug);
    } catch (_) {
      // Affection still plays if the existing sticker write fails.
    } finally {
      if (myVisit === visit) busy = false;
    }
  });
  button.dataset.person = guestId;
  if (!ba) button.dataset.seat = String(index);
  button.append(image);
  return button;
}

function paintedButton(cls, label, props, action) {
  const button = touchTarget(cls, label, action);
  for (const prop of props) button.append(painted(HOUSE_ART + prop + ".webp", "fh-room-prop"));
  return button;
}

function addRoomChoices(destination, rest, myVisit) {
  const currentRoom = room;
  const isCurrent = () => myVisit === visit && !busy;
  if (rest) {
    const button = touchTarget("fh-room-rest", "all done and rest", () => {
      if (!isCurrent()) return;
      sfx.play("chime");
      const resting = node("div", "fh-room-rest-mark");
      resting.setAttribute("aria-label", "resting together");
      resting.innerHTML = REST_ICON;
      button.replaceWith(resting);
      currentRoom.classList.add("is-settled");
      busy = true;
      speech.say("grandma_rest_ready").finally(() => { if (myVisit === visit) busy = false; });
    });
    button.innerHTML = REST_ICON;
    room.append(button);
    return;
  }
  const shrine=touchTarget("fh-room-mandir","Visit the mandir with Ba and Dada",()=>{
    if(!isCurrent() || mandir) return;
    mandirFound = true; stopMandirCall();
    clearTimeout(timer); speech.cancel(); room.hidden=true;
    mandir=openMandir(host,leaveMandir);
  });
  shrine.append(painted(HOUSE_ART + "mandir-room.webp","fh-mandir-thumbnail"));
  shrine.append(painted(personPose("dada", "bell"), "fh-mandir-guide"));
  room.append(shrine);
  callFromMandir(shrine, myVisit);
  room.append(touchTarget("fh-room-window", "back outside through the window", backOutside),
    touchTarget("fh-room-door", "back outside through the door", backOutside));
  if (destination.stories || destination.scrapbook) room.append(painted(HOUSE_ART + "room-table.webp", "fh-room-table"));
  const choices = [
    ["stories", "make a picture story with Ba", ["room-book", "room-book", "room-book"], "chime", "left"],
    ["scrapbook", "open my family scrapbook", ["room-book"], "chime", "left"],
    ["paint", "make a picture together", ["room-easel"], "tap", "right"],
  ];
  for (const [name, label, props, sound, dir] of choices) {
    const route = destination[name];
    if (!route) continue;
    const button = paintedButton(`fh-room-${name}`, label, props, () => {
      if (!isCurrent()) return;
      sfx.play(sound);
      void router.go(route, {}, { dir });
    });
    button.dataset.route = route;
    room.append(button);
  }
}

// Until she has been to the mandir on this visit, Dada rings his bell from it
// now and then (a glow and the real bell sound), so the way in is never a
// secret. It waits for Ba's hello and for quiet, and stops after a few calls.
let mandirCall = 0;
let mandirFound = false;
function stopMandirCall() { clearTimeout(mandirCall); mandirCall = 0; }
function callFromMandir(shrine, myVisit) {
  let calls = 0;
  const later = ms => { stopMandirCall(); mandirCall = setTimeout(call, ms); };
  function call() {
    if (myVisit !== visit || mandirFound || mandir || !shrine.isConnected || room?.hidden || room?.querySelector(".fh-xmas-play")) return;
    if (busy || speech.isSpeaking?.() || document.hidden) { later(1500); return; }
    calls += 1;
    shrine.classList.add("is-calling");
    sfx.play("mandir_bell");
    const guide = shrine.querySelector(".fh-mandir-guide");
    animate(guide, [{ transform: "rotate(0)" }, { transform: "rotate(-5deg)" }, { transform: "rotate(4deg)" },
      { transform: "rotate(-3deg)" }, { transform: "rotate(0)" }], 900);
    setTimeout(() => shrine.classList.remove("is-calling"), 1700);
    if (calls < 4) later(calls === 1 ? 7000 : 10000);
  }
  // Her own taps elsewhere push the next call back; the first one comes soon.
  room.addEventListener("pointerdown", () => { if (calls && calls < 4 && !mandirFound) later(8000); }, { capture: true });
  later(reduced() ? 2600 : 3200);
}

function placeKeepsakes(cards) {
  if (!cards.length) {
    const portrait = node("div","fh-frame fh-family-portrait");
    portrait.setAttribute("role","img");
    portrait.setAttribute("aria-label","Ba, Rayna and Dada together");
    for (const id of ["ba", "rayna", "dada"]) {
      const sitter = node("span", "fh-portrait-person");
      sitter.append(painted(personPose(id, "standing"), ""));
      portrait.append(sitter);
    }
    room.append(portrait);
    return;
  }
  let showing = 0;
  const frame = touchTarget("fh-frame", "look at my keepsakes", () => {
    if (cards.length < 2 || busy) return;
    showing = (showing + 1) % cards.length;
    frame.replaceChildren(cards[showing]);
    sfx.play("tap");
    animate(cards[showing], [{ opacity: .65 }, { opacity: 1 }], 180);
  });
  if (cards.length === 1) frame.setAttribute("aria-label", "my keepsake in the picture frame");
  frame.append(cards[0]);
  room.append(frame);
}

async function mountRoom(el, params = {}) {
  const myVisit = ++visit;
  busy = true;
  el.classList.add("grandma-house");
  room = node("main", "fh-room");
  room.append(painted(HOUSE_ART + "room.webp", "fh-room-paint"), roomPerson("ba", 0, myVisit));
  const christmas = christmasActive(settings.get());
  const family = [...new Set([...met, ...(christmas ? ["hiralba"] : []), "dada"])].filter(id => id !== "ba");
  const waiting = family.slice(2);
  function atSeat(id, index) {
    return roomPerson(id, index, myVisit, button => {
      if (!waiting.length || button.disabled) return;
      button.disabled = true;
      setTimeout(() => {
        if (visit !== myVisit || !button.isConnected) return;
        const next = waiting.shift();
        waiting.push(id);
        button.replaceWith(atSeat(next, index));
      }, 850);
    });
  }
  family.slice(0, 2).forEach((id,index) => room.append(atSeat(id,index)));
  const destinations = roomDestinations(id => settings.isActivityEnabled(id), params.sessionEnd);
  addRoomChoices(destinations, params.sessionEnd, myVisit);
  if (christmas) addChristmasRoom(room, params.sessionEnd);
  el.prepend(room);

  const day = session.today();
  const [drawings, storyResult, discoveryResult] = await Promise.all([
    gallery.list().catch(() => []),
    storyState.load().catch(() => ({ book: [] })),
    discoveryState.load().catch(() => ({ visits: [] })),
  ]);
  if (myVisit !== visit) return;
  const completed = todaysCompletions(day, { drawings, book: storyResult?.book, visits: discoveryResult?.visits });
  const cards = [...completed.drawings.map(drawingKeepsake), storyKeepsake(completed.story),
    discoveryKeepsake(completed.discovery), rewardStrip(scrapbook.todaySummary(day))].filter(Boolean);
  if (!completed.drawings.length) {
    const lastDrawing = drawings.find(row => row?.png);
    if (lastDrawing) cards.unshift(drawingKeepsake(lastDrawing));
  }
  placeKeepsakes(cards);
  room.dataset.hasKeepsakes = String(cards.length > 0);
  if (halloweenActive(settings.get())) {
    const ghosts = node("div", "fh-room-ghosts");
    for (const row of drawings.filter(row => row.id === "ghost" && row.png).slice(0, 2)) {
      const ghost = painted(row.png, "fh-room-ghost");
      ghost.alt = "Your own saved ghost friend";
      ghosts.append(ghost);
    }
    if (ghosts.children.length) room.append(ghosts);
    const hero = seasonHero(valleyProfile(settings.get().valleyProfile), settings.get());
    if (hero.costume) room.append(painted(ART + "halloween/rayna-trex-source-head-v3-runtime.webp", "fh-room-season-child"));
  }
  busy = false;
  timer = setTimeout(() => {
    if (myVisit !== visit) return;
    if (params.sessionEnd) void saySequence(finishingLines(completed), myVisit);
    else void speech.say(completed.drawings.length || completed.story || completed.discovery ? "grandma_proud" : "grandma_hello");
  }, reduced() ? 30 : 280);
}

const ART = "assets/art/final/";
const HOUSE_ART = ART + "family-home/";
const PEOPLE = {
  hiralba: { name: "Hiral Ba", voice: "HIRALBA" },
  mama: { name: "Mama", voice: "MAMA", idle: "family_adult1_idle", cheer: "mommy" },
  daddy: { name: "Daddy", voice: "DADDY", idle: "family_adult2_idle", cheer: "daddy" },
  ba: { name: "Ba", voice: "BA", idle: "family_grandma_idle", wave: HOUSE_ART + "ba-greeting.webp", cheer: "ba" },
  veer: { name: "Veer", idle: "veer_idle", cheer: "veer" },
  ishan: { name: "Ishan", idle: "family_ishan_idle", cheer: "ishan" },
  dada: { name: "Dada", voice: "DADA", idle: "family_grandpa_idle", cheer: "grandpa" },
};
const characterArt = id => `${ART}characters/${id}.webp`;
const cheerArt = id => `${ART}family-cheer/celebrate_${id}.webp`;
const HOUSES = [
  { id: "family", label: "our house", guests: ["mama", "daddy"], panels: [
    { id: "window-left", x: 9.2, y: 49.9, w: 13, h: 19.4, hit: 14.1 },
    { id: "door", x: 31.8, y: 46.1, w: 20, h: 30.6, hit: 43.8 },
    { id: "window-right", x: 65.8, y: 45.7, w: 19.8, h: 23.4, hit: 76 },
  ] },
  { id: "grandparents", label: "Ba and Dada's house", guests: ["ba", "dada"], panels: [
    { id: "door", x: 32.2, y: 42.9, w: 20.8, h: 35.5, hit: 39.7 },
    { id: "window-right", x: 60.5, y: 43.8, w: 23.3, h: 25.7, hit: 73 },
  ] },
];

let street = null;
let homeControl = null;
const streetTimers = new Set();
const met = new Set();
const lastAtDoor = new Map();

export function nextDoorGuest(guests, previous, random = Math.random) {
  const available = guests.filter(guest => guest !== previous);
  return available[Math.floor(random() * available.length)];
}

function after(ms, then) {
  const stage = street;
  const timer = setTimeout(() => {
    streetTimers.delete(timer);
    if (stage && street === stage) then();
  }, ms);
  streetTimers.add(timer);
  return timer;
}

function stopTimer(timer) {
  clearTimeout(timer);
  streetTimers.delete(timer);
}

function closeStreet() {
  streetTimers.forEach(clearTimeout);
  streetTimers.clear();
  windowFace = null;
  street?.remove();
  street = null;
}

function loadStyles() {
  if (document.getElementById("family-home-styles")) return;
  const link = document.createElement("link");
  link.id = "family-home-styles";
  link.rel = "stylesheet";
  link.href = new URL("../../../css/family-home.css", import.meta.url).href;
  document.head.append(link);
}

function node(tag, cls) {
  const element = document.createElement(tag);
  element.className = cls;
  return element;
}

function painted(src, cls) {
  const image = node("img", cls);
  image.src = src;
  image.alt = "";
  image.draggable = false;
  return image;
}

function touchTarget(cls, label, onTap) {
  const button = node("button", `fh-target ${cls}`);
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.addEventListener("pointerdown", event => {
    if (!button.disabled && event.button === 0 && event.isPrimary) onTap(event);
  });
  button.addEventListener("click", event => {
    if (event.detail === 0) onTap(event);
  });
  return button;
}

function animate(element, frames, duration) {
  if (!reduced()) element.animate?.(frames, { duration, easing: "ease-out", composite: "add" });
}

function wiggle(element) {
  animate(element, [
    { transform: "rotate(0)" }, { transform: "rotate(-4deg)" },
    { transform: "rotate(3deg)" }, { transform: "rotate(0)" },
  ], 420);
}

function hop(element) {
  animate(element, [
    { transform: "translateY(0)" }, { transform: "translateY(-9%) scale(1.02)", offset: .47 },
    { transform: "translateY(0)" },
  ], 420);
}

function hugPerson(button, personId, sound = "kiss") {
  sfx.play(sound);
  animate(button.querySelector("img"), [
    { transform: "none" }, { transform: "translateY(-4%) scale(1.12) rotate(-6deg)", offset: .38 }, { transform: "none" },
  ], 480);
  const heart = painted(ART + "ui/heart.webp", "fh-heart");
  button.append(heart);
  animate(heart, [
    { transform: "translateY(10px) scale(.8)", opacity: .8 },
    { transform: "translateY(-19px)", opacity: 1, offset: .36 },
    { transform: "translateY(-53px)", opacity: 0 },
  ], 890);
  if (button.closest(".fh-street")) after(900, () => heart.remove());
  else setTimeout(() => heart.remove(), 900);
  if (personId === "ba" && sound === "kiss") void progress.awardSticker(progress.MILESTONES.grandmaHug).catch(() => {});
}

const WINDOW_GUESTS = [
  { id: "cat", src: ART + "stories/black-cat.webp" },
  { id: "dada" },
  { id: "pip", src: characterArt("pip_fly_1") },
  { id: "ba" },
  { id: "bear", src: HOUSE_ART + "plush_bear_idle.webp" },
  { id: "daddy" },
  { id: "spider", src: HOUSE_ART + "squishy_spider_idle.webp" },
  { id: "mama" },
  { id: "unicorn", src: HOUSE_ART + "plush_unicorn_kitty_idle.webp" },
];

let windowTurn = 0;
let windowFace = null;

function playWindow(where, surface, stage) {
  const guest = WINDOW_GUESTS[windowTurn++ % WINDOW_GUESTS.length];
  windowFace?.remove();
  const person = PEOPLE[guest.id];
  const image = painted(person && christmasActive(settings.get()) ? personPose(guest.id, "christmas-wave") : guest.src || person.wave || characterArt(person.idle), "fh-window-person");
  const face = node("span", "fh-window-face");
  face.dataset.face = guest.id;
  face.classList.toggle("fh-window-face--person", !!person);
  face.classList.toggle("fh-window-face--cat", guest.id === "cat");
  face.append(image);
  where.append(face);
  windowFace = face;
  sfx.play(sfx.familyCue(guest.id));
  wiggle(surface);
  hop(stage.querySelector(".fh-rayna"));
  if (person) met.add(guest.id);
  if (guest.id === "cat") {
    animate(image, [{ transform: "translateY(88%)" }, { transform: "translateY(58%)", offset: .24 },
      { transform: "translateY(56%)", offset: .58 }, { transform: "none" }], 530);
  } else {
    animate(image, [{ transform: "translateY(100%)" }, { transform: "translateY(-6%)", offset: .7 },
      { transform: "none" }], 240);
  }
  if (guest.id === "spider") after(250, () => { if (face === windowFace) wiggle(image); });
  after(880, () => {
    if (face !== windowFace) return;
    animate(image, [{ transform: "none" }, { transform: "translateY(110%)" }], 290);
    after(reduced() ? 0 : 270, () => {
      face.remove();
      if (face === windowFace) windowFace = null;
    });
  });
}

function playDoor(house, building, where, target, label, stage) {
  let phase = "ready";
  const christmas = christmasActive(settings.get());
  const guests = christmas && house.id === "grandparents" ? [...house.guests, "hiralba"] : house.guests;
  const wave = (id, person) => christmas ? personPose(id, "christmas-wave") : person.wave || characterArt(person.idle);
  let retiring = 0;
  let guestId;
  let face;
  let out;

  const setPhase = value => { phase = value; where.dataset.phase = value; };
  setPhase("ready");

  function returnInside() {
    if (phase !== "peeking" && phase !== "outside") return;
    stopTimer(retiring);
    setPhase("returning");
    target.setAttribute("aria-label", label);
    if (out) {
      const person = PEOPLE[guestId];
      out.disabled = true;
      const image = out.querySelector("img");
      image.src = wave(guestId, person);
      wiggle(image);
      animate(image, [{ transform: "none", opacity: 1 }, { transform: "none", opacity: 1, offset: .45 },
        { transform: "scale(.55) translateY(24%)", opacity: 0 }], 570);
    } else wiggle(face);
    after(reduced() ? 100 : 580, () => {
      face?.remove();
      out?.remove();
      face = out = null;
      setPhase("ready");
    });
  }

  function stay() {
    stopTimer(retiring);
    retiring = after(6000, returnInside);
  }

  function stepOut() {
    setPhase("outside");
    const person = PEOPLE[guestId];
    target.setAttribute("aria-label", label);
    face.remove();
    face = null;
    const image = painted(christmas ? personPose(guestId, "christmas-wave") : cheerArt(person.cheer), "fh-person-paint");
    out = touchTarget(`fh-person fh-person--${house.id}`, `hug ${person.name}`, () => {
      if (phase !== "outside") return;
      hugPerson(out, guestId);
      stay();
    });
    out.dataset.person = guestId;
    out.append(image);
    stage.append(out);
    hop(image);
    sfx.play(sfx.familyCue(guestId, "cheer"));
    stay();
  }

  function knock() {
    setPhase("knocking");
    const leaf = where.querySelector(".fh-door-leaf");
    sfx.play("knock");
    wiggle(leaf);
    // This cue contains both wooden knocks. Keep the second visible shiver.
    after(135, () => wiggle(leaf));
    after(315, () => {
      guestId = nextDoorGuest(guests, lastAtDoor.get(house.id));
      lastAtDoor.set(house.id, guestId);
      met.add(guestId);
      const person = PEOPLE[guestId];
      face = painted(wave(guestId, person), "fh-door-face");
      face.dataset.person = guestId;
      where.append(face);
      setPhase("peeking");
      target.setAttribute("aria-label", `${person.name} peeking out`);
      animate(face, [{ transform: "translateX(90%) rotate(4deg)" }, { transform: "none" }], 220);
      wiggle(face);
      hop(stage.querySelector(".fh-rayna"));
      sfx.play("door");
      void speech.say(`word_${person.voice}`);
      stay();
    });
  }

  const close = touchTarget("fh-house-close", `say goodbye at ${house.label}`, returnInside);
  building.prepend(close);
  close.classList.add("fh-close-when-guest");
  return () => {
    // Ba's door always lets her in: a knock, a face at the door, then inside.
    // (It used to open only from a thin strip of the doorway, so a tap on the
    // door itself played knock-knock forever and the room and mandir were lost.)
    if (house.id === "grandparents") {
      if (phase === "ready") {
        knock();
        after(reduced() ? 400 : 1150, () => { sfx.play("door"); openRoom(); });
      } else if (phase === "peeking" || phase === "outside") {
        sfx.play("door");
        openRoom();
      }
      return;
    }
    if (phase === "ready") knock();
    else if (phase === "peeking") stepOut();
    else if (phase === "outside") returnInside();
  };
}

function openRoom() {
  closeStreet();
  speech.cancel();
  void mountRoom(host);
}

const COSTUMES = { veer: ART + "halloween/veer-iron-man-v1.svg", ishan: ART + "halloween/ishan-lion-v1.svg" };

function addCousins(stage, seasonal = false) {
  const christmas = christmasActive(settings.get());
  const ishan = painted(christmas ? personPose("ishan", "christmas-wave") : seasonal ? COSTUMES.ishan : characterArt("family_ishan_idle"), "fh-person-paint");
  let ishanTimer = 0;
  function ishanPose(pose) {
    stopTimer(ishanTimer);
    met.add("ishan");
    ishan.src = christmas ? personPose("ishan", "christmas-wave") : seasonal ? COSTUMES.ishan : pose === "wave" ? HOUSE_ART + "ishan-greeting.webp" : cheerArt("ishan");
    ishan.dataset.pose = pose;
    if (pose === "wave") wiggle(ishan);
    else hop(ishan);
    ishanTimer = after(940, () => {
      ishan.src = christmas ? personPose("ishan", "christmas-wave") : seasonal ? COSTUMES.ishan : characterArt("family_ishan_idle");
      ishan.dataset.pose = "idle";
    });
  }
  const ishanTarget = touchTarget("fh-ishan", "wave to Ishan at the picnic", () => {
    sfx.play("tap");
    ishanPose("wave");
  });
  ishanTarget.append(ishan);

  const veer = painted(christmas ? personPose("veer", "christmas-wave") : seasonal ? COSTUMES.veer : characterArt("veer_idle"), "fh-person-paint");
  let pose = "hidden";
  let veerTimer = 0;
  function setVeer(state) {
    pose = state;
    veerTarget.dataset.pose = state;
    veerTarget.disabled = state === "hidden" || state === "hiding";
    if (state !== "hidden" && state !== "hiding") veer.src = christmas && state === "wave" ? personPose("veer", "christmas-wave") : seasonal ? COSTUMES.veer : characterArt(`veer_${state}`);
  }
  function growSleepy() {
    stopTimer(veerTimer);
    veerTimer = after(4100, () => {
      setVeer("sleepy");
      sfx.play("snore");
      veerTimer = after(1070, () => {
        setVeer("hiding");
        animate(veer, [{ transform: "none" }, { transform: "translate(-32%, 52%) scale(.45)", opacity: 0 }], 550);
        veerTimer = after(reduced() ? 80 : 540, () => setVeer("hidden"));
      });
    });
  }
  function happyVeer() {
    setVeer("happy");
    sfx.play(sfx.familyCue("veer"));
    hop(veer);
    growSleepy();
  }
  const veerTarget = touchTarget("fh-veer", "play with Veer", happyVeer);
  veerTarget.append(veer);
  setVeer("hidden");
  const bush = stage.querySelector(".fh-bush");
  const bushTarget = touchTarget("fh-bush-target", "the leafy bush", () => {
    wiggle(bush);
    if (pose === "hiding") return;
    if (pose !== "hidden") { happyVeer(); return; }
    sfx.play("boing");
    met.add("veer");
    setVeer("idle");
    ishanPose("clap");
    animate(veer, [{ transform: "translate(-38%, 48%) scale(.52)" }, { transform: "translateY(-14%)", offset: .64 },
      { transform: "none" }], 510);
    veerTimer = after(530, () => {
      if (pose !== "idle") return;
      setVeer("cheer");
      sfx.play(sfx.familyCue("veer"));
      growSleepy();
    });
  });
  stage.append(ishanTarget, veerTarget, bushTarget);
}

function keepStreetAlive(stage) {
  const panels = Array.from(stage.querySelectorAll(".fh-panel"));
  let current = -1;
  let wait = 0;
  function schedule() {
    stopTimer(wait);
    wait = after(5000, () => {
      current = (current + 1) % panels.length;
      const panel = panels[current];
      const surface = panel.matches('.fh-door-ajar, [data-kind="door"]:not([data-phase="ready"])')
        ? panel.querySelector(".fh-door-leaf") : panel.querySelector(".fh-panel-paint");
      panel.dataset.hint = "true";
      wiggle(surface);
      after(460, () => delete panel.dataset.hint);
      schedule();
    });
  }
  stage.addEventListener("pointerdown", schedule, { capture: true });
  stage.addEventListener("click", event => { if (event.detail === 0) schedule(); });
  schedule();
}

function showStreet() {
  const stage = node("main", "fh-street");
  street = stage;
  stage.append(
    painted(ART + "bg/shared/layer0.webp", "fh-sky"),
    painted(ART + "bg/meadow/layer1.webp", "fh-meadow"),
    painted(ART + "bg/meadow/layer2.webp", "fh-verge"),
  );
  const christmas = christmasActive(settings.get());
  const landscape = snowySeason() ? ART + "winter/orchard.webp" : valleyLandscape("garden", settings.get());
  if (landscape) stage.replaceChildren(painted(landscape, "fh-xmas-landscape"));
  for (const house of HOUSES) {
    const building = node("section", `fh-house fh-house--${house.id}`);
    building.append(painted(`${HOUSE_ART}${house.id}-home.webp`, "fh-house-paint"));
    for (const panel of house.panels) {
      const where = node("div", "fh-panel");
      Object.assign(where.style, { left: `${panel.x}%`, top: `${panel.y}%`, width: `${panel.w}%`, height: `${panel.h}%` });
      const path = `${HOUSE_ART}${house.id}-${panel.id}`;
      const type = panel.id === "door" ? "door" : "window";
      const open = house.id === "grandparents" && type === "door";
      where.dataset.kind = type;
      where.classList.toggle("fh-door-ajar", open);
      const surface = painted(`${path}.webp`, "fh-panel-paint");
      where.append(surface);
      if (type === "door") where.append(painted(`${path}way.webp`, "fh-doorway"), painted(`${path}-leaf.webp`, "fh-door-leaf"));
      building.append(where);
      const label = `${house.label}, ${panel.id.replace("-", " ")}`;
      let play = () => playWindow(where, surface, stage);
      const target = touchTarget("fh-panel-target", label, event => play(event));
      if (type === "door") play = playDoor(house, building, where, target, label, stage);
      target.dataset.panel = `${house.id}-${panel.id}`;
      target.style.left = `${panel.hit}%`;
      target.style.top = `${panel.y + panel.h / 2}%`;
      building.append(target);
    }
    if (house.id === "grandparents") {
      building.append(touchTarget("fh-threshold", "step through Ba's open doorway", () => {
        sfx.play("door");
        openRoom();
      }));
    }
    if (christmas) decorateChristmasHouse(building);
    stage.append(building);
  }
  stage.append(painted(HOUSE_ART + "picnic.webp", "fh-picnic"), painted(HOUSE_ART + "bush.webp", "fh-bush"));
  const hero = seasonHero(valleyProfile(settings.get().valleyProfile), settings.get());
  stage.append(painted(christmas ? personPose("rayna", "christmas-wave") : hero.costume ? ART + "halloween/rayna-trex-source-head-v3-runtime.webp" : `${ART}${hero.art}.webp`, "fh-rayna"));
  const seasonal = halloweenActive(settings.get());
  if (seasonal) stage.append(painted(ART + "halloween/pumpkin-paper-v1-runtime.webp", "fh-pumpkin"));
  addCousins(stage, seasonal);
  host.prepend(stage);
  keepStreetAlive(stage);
}

export async function mount(el, params = {}) {
  loadStyles();
  met.clear();
  mandirFound = false;
  windowTurn = 0;
  lastAtDoor.clear();
  host = el;
  host.classList.add("family-home");
  host.dataset.grandmaMode = params.sessionEnd ? "session-end" : "visit";
  homeControl = homeButton();
  mute = muteButton();
  host.append(homeControl, mute);
  // "Visit Ba" opens Ba's living room, where the mandir is. The family street
  // is just outside her door (the room's door and window lead out to it).
  if (params.sessionEnd || !params.street) return mountRoom(host, params);
  showStreet();
}

export function unmount() {
  closeStreet();
  homeControl?.destroy?.();
  homeControl = null;
  busy = false;
  clearTimeout(timer);
  timer = 0;
  closeRoom();
  mute?.destroy?.();
  mute = null;
  speech.cancel();
  if (host) {
    host.classList.remove("family-home");
    delete host.dataset.grandmaMode;
  }
  host = null;
}

export function onBack() {
  if (mandir) { leaveMandir(); return; }
  if (busy) return;
  const christmasBack = room?.querySelector('.fh-xmas-back');
  if (christmasBack) { christmasBack.click(); return; }
  if (room && host.dataset.grandmaMode === "visit") backOutside();
  else void router.go("map", {}, { dir: "right" });
}
export const screen = { id: "grandma", mount, unmount, onBack, busy: () => busy || !!mandir?.holding(), breakBusy: () => busy || !!mandir?.holding(), beforeLeave: () => !!host && !busy && !mandir?.holding(), beforeBreak: () => !!host && !busy && !mandir?.holding() };
export default screen;
