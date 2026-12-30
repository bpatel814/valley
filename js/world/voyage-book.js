// A picnic kept on the Stories shelf. No writes to Stories, the trip or learning records.
import { isPreviewRouteEnabled } from '../data/preview-access.js';
import settings from "../state/settings.js";
import { readVoyage } from "../state/voyage.js";
import { personPose } from "../data/people.js";
import { createRiverSound } from "./river-sound.js";
import { arrowArt } from "./way-back.js";
import { iconSVG } from "./router.js";

const art = "assets/art/final/";
const river = art + "riverlight/";
const still = () => document.documentElement.classList.contains("reduced-motion") ||
  matchMedia("(prefers-reduced-motion: reduce)").matches;

function element(tag, cls, parent) {
  const node = document.createElement(tag);
  node.className = cls;
  parent?.append(node);
  return node;
}

function picture(src, cls, parent) {
  const img = element("img", cls, parent);
  img.alt = "";
  img.draggable = false;
  img.src = src;
  return img;
}

export async function picnicShelf() {
  if (!settings.isActivityEnabled("stories")) return null;
  // A missing or unreadable optional journal must never block the original shelf.
  try {
    const { book } = await readVoyage();
    const pages = book.slice(0, 3).filter(t => t?.strokes?.length).map(trip => ({ trip }));
    if (pages.length) return {
      pages, current: 0,
      illustrate: button => picture(river + "door.webp", "", button),
    };
  } catch { /* normal story library */ }
  return null;
}

function line(ctx, color, points) {
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const p of points) ctx.lineTo(...p);
  ctx.stroke();
}

// The same drawing appears on the big cloth, the album tabs and the moving boat.
function cloth(parent, page, cls, trace = false, invitation = false) {
  const frame = element("span", "vb-cloth " + cls, parent);
  const { trip } = page;
  if (!invitation && trip.ink?.startsWith("data:image/png")) picture(trip.ink, "vb-stamp", frame);
  const canvas = element("canvas", "", frame);
  canvas.width = canvas.height = trace ? 768 : 192;
  const ctx = canvas.getContext("2d");
  ctx.scale(canvas.width, canvas.height);
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.lineWidth = .036;
  ctx.globalAlpha = trace ? .31 : 1;
  const strokes = invitation ? trip.invite : trip.strokes;
  for (const s of strokes) if (s.points.length) line(ctx, s.color, s.points);
  ctx.globalAlpha = 1;
  return { frame, canvas, ctx };
}

// Cut her drawing into tiny lengths of thread. Only a moving finger following a
// thread can recolour it. Crossing the line, tapping and retracing a finished
// section can't keep earning distance. Both fingers can work at once.
function prepare(strokes, parts) {
  const bits = [];
  const need = Array(parts).fill(0);
  let length = 0;
  for (const s of strokes) {
    for (let i = 1; i < s.points.length; i++) {
      const [x, y] = s.points[i - 1], dx = s.points[i][0] - x, dy = s.points[i][1] - y;
      const d = Math.hypot(dx, dy), n = Math.ceil(d / .021);
      // Bound work even on an imported journal full of very long zigzags.
      if (bits.length + n > 3200) break;
      for (let j = 0; j < n; j++) {
        const a = [x + dx * j / n, y + dy * j / n], b = [a[0] + dx / n, a[1] + dy / n];
        bits.push({ a, b, color: s.color, dx: dx/d, dy: dy/d, d: d/n, stroke: s });
      }
      length += d;
      if (s.part < parts) need[s.part] += d;
    }
  }
  return { bits, goal: Math.min(1.8, length * .75), inked: 0, misses: 0,
    need: need.map(d => Math.min(.17, d*.42)) };
}

function follow(state, ctx, a, b, radius, finger) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
  const nearby = [];
  for (const bit of state.bits) {
    if (Math.abs(dx * bit.dx + dy * bit.dy) < d * .76) continue;
    const x = (bit.a[0] + bit.b[0])/2 - a[0], y = (bit.a[1] + bit.b[1])/2 - a[1];
    const t = (x * dx + y * dy) / d;
    if (t < -.014 || t > d + .014) continue;
    const away = Math.abs(x * dy - y * dx) / d;
    if (away < radius) nearby.push({ bit, away });
  }
  // Keep each pen run close to a real mark. A long sweep across the sheet
  // shouldn't catch all three bands of a rainbow just because they intersect.
  nearby.sort((a, b) => a.away - b.away);
  const part = nearby[0]?.bit.stroke.part;
  let matched = 0;
  for (const { bit } of nearby) if (bit.stroke.part === part) matched += bit.d;
  finger.moved += d;
  finger.along += Math.min(d, matched);
  if (finger.along + .05 < .58 * finger.moved || matched + .03 < .45 * d) return 0;
  let used = 0;
  for (const { bit } of nearby) {
    if (bit.done || bit.stroke.part !== part) continue;
    bit.done = true;
    if (bit.stroke.part < state.need.length) state.need[bit.stroke.part] -= bit.d;
    line(ctx, bit.color, [bit.a, bit.b]);
    used += bit.d;
    if (used > d * 1.3) break;
  }
  state.inked += used;
  return used;
}

// A brief crayon demonstration follows the next unfinished part of HER line.
// The guide never leaves marks and never drives the puppet stage.
function hint(state, crayon) {
  const useful = state.bits.findIndex(bit => !bit.done && state.need[bit.stroke.part] > 0);
  const first = useful >= 0 ? useful : state.bits.findIndex(bit => !bit.done);
  if (first < 0) return;
  const start = state.bits[first];
  const path = [start.a];
  let length = 0;
  for (const bit of state.bits.slice(first)) {
    if (bit.stroke !== start.stroke || length >= .4) break;
    path.push(bit.b);
    length += bit.d;
  }
  const frames = path.map(([x, y]) => ({ left: x*100 + "%", top: y*100 + "%" }));
  crayon.hidden = false;
  if (still()) {
    Object.assign(crayon.style, frames[0]);
  } else {
    crayon.animate(frames, { duration: 1450, easing: "ease-in-out", fill: "both" });
    crayon.animate([{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .8 }, { opacity: 0 }],
      { duration: 1650, fill: "both" });
  }
}

function tracing(sheet, state, weather, active, sound) {
  const { frame, canvas, ctx } = sheet;
  for (const bit of state.bits) if (bit.done || state.finished) line(ctx, bit.color, [bit.a, bit.b]);
  if (state.finished || !state.goal) return () => {};
  const crayon = picture(river + "red.webp", "vb-crayon", canvas.parentElement);
  const fingers = new Map();
  let demo;
  const quiet = () => {
    clearTimeout(demo);
    crayon.hidden = true;
    crayon.getAnimations().forEach(animation => animation.cancel());
  };
  const offer = ms => {
    quiet();
    if (!state.finished) demo = setTimeout(() => {
      if (!active() || !frame.isConnected) return;
      hint(state, crayon);
      if (!still()) demo = setTimeout(() => {
        if (!active() || !frame.isConnected) return;
        quiet();
        hint(state, crayon);
      }, 6500);
    }, ms);
  };
  const point = e => {
    const rect = canvas.getBoundingClientRect();
    return [(e.clientX - rect.x) / rect.width, (e.clientY - rect.y) / rect.height];
  };
  frame.onpointerdown = e => {
    if (!active() || state.finished || e.button !== 0) return;
    frame.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { start: point(e), moved: 0, along: 0, ink: 0 });
    offer(2000);
  };
  frame.onpointermove = e => {
    const f = fingers.get(e.pointerId);
    if (!f || !active() || state.finished) return;
    const end = point(e);
    const d = Math.hypot(end[0] - f.start[0], end[1] - f.start[1]);
    if (d < .016) return;
    const r = Math.max(.064, 17/canvas.clientWidth) + Math.min(3, state.misses) * .012;
    const ink = follow(state, ctx, f.start, end, r, f);
    f.start = end;
    f.ink += ink;
    if (!ink) return;
    if (state.inked >= state.goal && state.need.every(d => d <= 0)) {
      state.finished = true;
      for (const bit of state.bits) if (!bit.done) line(ctx, bit.color, [bit.a, bit.b]);
    } else sound.play("rub", .72, 4 - end[1]*8);
    offer(2200);
    weather(fraction(state));
  };
  frame.onpointerup = frame.onpointercancel = frame.onlostpointercapture = e => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    if (f.moved > .05 && f.ink < .05) state.misses++;
    if (f.moved > .03) offer(f.ink ? 2000 : 450);
  };
  const reset = () => fingers.clear();
  window.addEventListener("blur", reset);
  window.addEventListener("resize", reset);
  offer(490);
  return () => {
    window.removeEventListener("blur", reset);
    window.removeEventListener("resize", reset);
    reset();
    quiet();
  };
}

function fraction(state) {
  return state.finished ? 1 : Math.min(.94, state.inked/(state.goal || 1));
}

const lerp = (a, b, k) => a + (b - a) * k;
const interval = (time, a, b) => Math.max(0, Math.min(1, (time-a)/(b-a)));
const arc = k => 4*k*(1-k);

// All positions are in one square of the bay. Puppet anchors are at the feet.
// Change drawings on contact so the spring, the catch and the laugh read muted.
function puppet(stage, poses, h, flip = false) {
  const body = element("span", "vb-puppet", stage);
  body.style.height = h + "%";
  const frames = Object.entries(poses).map(([pose, src]) => {
    const img = picture(src, "", body);
    if (flip) img.style.transform = "scaleX(-1)";
    // This pose has ~20% empty paper above Daddy's hair.
    if (pose === "head-look") Object.assign(img.style, { transformOrigin: "bottom", transform: "scale(1.22)" });
    return [pose, img];
  });
  let last;
  return (pose, x, y, angle = 0) => {
    if (last !== pose) {
      for (const [name, image] of frames) image.hidden = name !== pose;
      last = pose;
    }
    body.style.left = x + "%";
    body.style.top = y + "%";
    body.style.transform = "translate(-50%,-100%) rotate(" + angle + "deg)";
  };
}

function theatre(root, page, settled, done, sound) {
  const { trip } = page;
  const stage = element("div", "vb-stage", root);
  stage.setAttribute("aria-hidden", "true");
  const catOnBoat = trip.spot === "sail", mama = trip.parent === "mama", hat = trip.gag === "hat";
  const actor = (id, ...poses) => Object.fromEntries(poses.map(p => [p, river + id + "-" + p + ".webp"]));
  const family = Object.fromEntries(["looking", "catching", "tasting", mama ? "crosseyed" : "head-look"]
    .map(p => [p, personPose(trip.parent, p)]));
  const cat = puppet(stage, actor("cat", "peek", "leap", "land", "laugh"), 20);
  const boat = element("span", "vb-boat", stage);
  picture(river + "mast.webp", "vb-mast", boat);
  cloth(boat, page, "vb-flying");
  picture(river + "hull.webp", "vb-hull", boat);
  const parent = puppet(stage, family, 58, mama);
  const bear = puppet(stage, actor("bear", "sit", "wow", "laugh"), 26);
  const basket = puppet(stage, { idle: river + "basket.webp" }, 20);
  const scoop = puppet(stage, { ice: art + "ice-cream-shop/" + trip.flavor + ".webp" }, 12);
  const draw = (fraction, t = 0) => {
    const dock = 19 + 12 * fraction;
    const peek = interval(fraction, .1, .75);
    const leap = interval(t, 220, 660), fall = interval(t, 660, 1050);
    const fly = interval(t, 640, 1350), jolt = interval(t, 1350, 1640);
    boat.style.left = dock + "%";
    boat.style.transform = "translateX(-50%) rotate(" +
      (still() ? 0 : Math.sin(6 * Math.PI * fraction)*1.6 + (catOnBoat ? arc(leap)*5 : 0)) + "deg)";
    const surprise = mama ? "crosseyed" : "head-look";
    const pose = t >= 1350 ? (hat ? surprise : "tasting") : t > 300 || fraction >= .58 ? "catching" : "looking";
    parent(pose, 79, 80 + 1.2*arc(jolt), 3*arc(jolt));
    bear(t > 1600 ? "laugh" : t > 650 ? "wow" : "sit", 47, 83, -8*arc(fall));
    basket("idle", 16, 80, catOnBoat ? 0 : -9*arc(leap));
    const takeoff = catOnBoat ? [dock + 9*peek, 36] : [16, 81 - peek*8];
    if (t < 220) cat("peek", ...takeoff, -12*arc(interval(t, 0, 220)));
    else if (t < 660) cat("leap", lerp(takeoff[0], 38, leap), lerp(takeoff[1], 65, leap) - 18*arc(leap));
    else if (t < 1050) cat("leap", lerp(38, 32, fall), lerp(65, 89, fall) - 5*arc(fall), 16*fall);
    else cat(t < 1550 ? "land" : "laugh", 32, 89);
    stage.firstElementChild.style.zIndex = t < 220 ? 0 : 2;
    const x = hat ? 79 : (mama ? 78 : 74);
    const y = hat ? 24 : 43;
    scoop(!hat && t > 1350 ? "" : "ice", lerp(48, x, fly), lerp(60, y, fly) - 22*arc(fly) + arc(jolt),
      335*fly + 14*arc(jolt));
  };
  let frame = 0, last = 0;
  const act = fraction => {
    if (fraction === 1) {
      if (still()) { draw(1, 1800); done(); return; }
      const start = performance.now();
      const sounds = [[215, "leap"], [637, "pop"], [1350, hat ? "splat" : "catch"]];
      const step = now => {
        const t = now - start;
        draw(1, t);
        while (sounds.length && t >= sounds[0][0]) {
          const [time, effect] = sounds.shift();
          if (t - time < 145 && !document.hidden) sound.play(effect, .8);
        }
        if (t < 1780) frame = requestAnimationFrame(step);
        else done();
      };
      frame = requestAnimationFrame(step);
    } else {
      if (last < .16 && fraction >= .16) sound.play("wake");
      last = fraction;
      draw(fraction);
    }
  };
  last = fraction(settled);
  draw(last, settled.finished ? 1800 : 0);
  return { act, close: () => cancelAnimationFrame(frame) };
}

export function openPicnicBook(main, shelf, { tap, active, sail }) {
  let stop;
  const sound = createRiverSound();
  function render() {
    stop?.();
    const page = shelf.pages[shelf.current], { trip } = page;
    const root = element("section", "voyage-book");
    main.replaceChildren(root);
    const button = (host, cls, label, action) => {
      const btn = element("button", "tap " + cls, host);
      btn.type = "button";
      btn.setAttribute("aria-label", label);
      return tap(btn, action);
    };
    const strokes = page.invitation ? trip.invite : trip.strokes;
    const state = page.trace ??= prepare(strokes, page.invitation ? ({ mama: 4, ba: 3 }[trip.parent] || 2) : 3);
    const sheet = cloth(root, page, "vb-sheet", true, page.invitation);
    sheet.frame.setAttribute("role", "img");
    sheet.frame.setAttribute("aria-label", "Trace your " + (page.invitation ? "invitation" : "sail") + " together");
    const tabs = element("div", "vb-tabs", root);
    if (shelf.pages.length > 1) shelf.pages.forEach((saved, index) => {
      const tab = button(tabs, "vb-tab", "Picnic with " + saved.trip.parent + ", " + saved.trip.flavor + " " + (index+1), () => {
        if (shelf.current === index) return;
        shelf.current = index;
        sound.play("page");
        render();
      });
      tab.setAttribute("aria-pressed", String(index === shelf.current));
      cloth(tab, saved, "vb-kept");
      picture(art + "ice-cream-shop/" + saved.trip.flavor + ".webp", "vb-flavor", tab);
    });
    const actions = element("div", "vb-actions", root);
    // Take turns with Dad. Each re-telling switches between the two things
    // she actually drew on this trip. No marks are added to her learning record.
    const replay = button(actions, "vb-replay", page.invitation ? "trace the sail again" : "trace the invitation together", () => {
      page.invitation = !page.invitation;
      page.trace = null;
      sound.play("page");
      render();
    });
    replay.innerHTML = iconSVG("replay");
    cloth(replay, page, "vb-kept", false, !page.invitation);
    replay.hidden = !state.finished;
    if (isPreviewRouteEnabled("riverlight") && settings.isActivityEnabled("riverlight")) {
      const launch = button(actions, "more-pill vb-launch", "sail again with this drawing", () => sail(trip));
      picture(river + "door.webp", "", launch);
      launch.append(arrowArt("next"));
    }
    const scene = theatre(root, page, state, () => { replay.hidden = false; }, sound);
    const endTrace = tracing(sheet, state, scene.act, active, sound);
    stop = () => { endTrace(); scene.close(); };
  }
  render();
  sound.play("page");
  return () => { stop?.(); sound.dispose(); };
}
