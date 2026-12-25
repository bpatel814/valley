// The family street outside Ba's house: our house and Ba and Dada's house side
// by side, knock-knock at the doors, peekaboo at the windows, and the cousins at
// the picnic. Ba's room (grandma.js) opens it through showStreet() and gets back
// in through the enterBa callback; this file owns only the street.
//
// FOLDED AWAY, Dec 9 2026 (round 6). The street had nothing to get better at and
// its natural game (who went behind which door) is the one hide and seek and the
// mandir's Kanha already play. Nothing is deleted and it saves nothing of hers.
// To bring it back: Grown-ups > Play > "Family street outside Ba's house", or set
// STREET_OPEN_BY_DEFAULT to true. Ba's room asks streetOpen() before its window
// leads out here.

import progress from "../../state/progress.js";
import speech from "../../audio/speech.js";
import sfx from "../../audio/sfx.js";
import settings from "../../state/settings.js";
import { personPose } from "../../data/people.js";
import { decorateChristmasHouse } from "../family-christmas.js";
import {christmasActive, snowySeason, halloweenActive, seasonHero, valleyLandscape} from "../../data/season.js";
import {valleyProfile} from "../../data/valley-profiles.js";

const STREET_OPEN_BY_DEFAULT = false;

/** Is the street open? Only a grown-up's explicit choice overrides the default. */
export function streetOpen(prefs = settings.get()) {
  const choice = prefs && prefs.familyStreet;
  return typeof choice === "boolean" ? choice : STREET_OPEN_BY_DEFAULT;
}

function reduced() {
  return settings.get().reducedMotion || document.documentElement.classList.contains("reduced-motion") ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
const streetTimers = new Set();
// Who she met at a door or window this visit; Ba's room seats them.
export const met = new Set();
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

export function closeStreet() {
  streetTimers.forEach(clearTimeout);
  streetTimers.clear();
  windowFace = null;
  street?.remove();
  street = null;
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
        after(reduced() ? 400 : 1150, () => { sfx.play("door"); enterBa(); });
      } else if (phase === "peeking" || phase === "outside") {
        sfx.play("door");
        enterBa();
      }
      return;
    }
    if (phase === "ready") knock();
    else if (phase === "peeking") stepOut();
    else if (phase === "outside") returnInside();
  };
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

let host = null;
let enterBa = () => {};

// The whole house answers a tap, not only the 96 px circles on its doors and
// windows: a roof or a wall goes to the nearest door or window, and while
// someone is at the door, any tap on the house is for them.
function wholeHouse(building, house, plays) {
  const target = touchTarget("fh-house-target", house.label, event => {
    const atDoor = plays.find(item => item.type === "door" && (item.where.dataset.phase || "ready") !== "ready");
    if (atDoor) { atDoor.play(event); return; }
    const box = building.getBoundingClientRect();
    const x = box.width && Number.isFinite(event.clientX) && event.clientX > 0 ? (event.clientX - box.left) / box.width * 100 : 50;
    plays.reduce((best, item) => Math.abs(item.hit - x) < Math.abs(best.hit - x) ? item : best).play(event);
  });
  target.setAttribute("tabindex", "-1");
  building.prepend(target);
}

// Rayna herself giggles and hops when she is tapped.
function raynaTarget(stage) {
  return touchTarget("fh-rayna-target", "Rayna", () => {
    sfx.play('laugh_rayna');
    hop(stage.querySelector(".fh-rayna"));
  });
}

/** Clear what the street remembers between visits (call when the screen mounts). */
export function resetStreet() {
  met.clear();
  windowTurn = 0;
  lastAtDoor.clear();
}

/** Paint the street into `el`. `onEnterBa` runs when she goes in at Ba's door. */
export function showStreet(el, onEnterBa) {
  host = el;
  enterBa = onEnterBa || (() => {});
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
    const plays = [];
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
      plays.push({ type, where, hit: panel.hit, play: event => play(event) });
    }
    wholeHouse(building, house, plays);
    if (house.id === "grandparents") {
      building.append(touchTarget("fh-threshold", "step through Ba's open doorway", () => {
        sfx.play("door");
        enterBa();
      }));
    }
    if (christmas) decorateChristmasHouse(building);
    stage.append(building);
  }
  stage.append(painted(HOUSE_ART + "picnic.webp", "fh-picnic"), painted(HOUSE_ART + "bush.webp", "fh-bush"));
  const hero = seasonHero(valleyProfile(settings.get().valleyProfile), settings.get());
  stage.append(painted(christmas ? personPose("rayna", "christmas-wave") : hero.costume ? ART + "halloween/rayna-trex-source-head-v3-runtime.webp" : `${ART}${hero.art}.webp`, "fh-rayna"));
  stage.append(raynaTarget(stage));
  const seasonal = halloweenActive(settings.get());
  if (seasonal) stage.append(painted(ART + "halloween/pumpkin-paper-v1-runtime.webp", "fh-pumpkin"));
  addCousins(stage, seasonal);
  host.prepend(stage);
  keepStreetAlive(stage);
}
