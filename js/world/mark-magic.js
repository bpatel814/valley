import { GARDEN_PATHS } from "../data/garden-paths.js";
import { growMark } from "./growing-mark-magic.js";
import { christmasActive } from "../data/season.js";
import settings from "../state/settings.js";
import sfx from "../audio/sfx.js";

const artRoot = "assets/art/final/";
const SVG_NS = "http://www.w3.org/2000/svg";
const BAND_COLORS = ["#f49c95", "#ffc884", "#fbdf93", "#a5d991", "#8fccec", "#c3a7eb"];

export function gardenSprite(key, className = "") {
  const img = document.createElement("img");
  img.className = className;
  img.src = artRoot + key + ".webp";
  img.alt = "";
  img.draggable = false;
  return img;
}

export function inkGeometry(strokes, box) {
  return strokes.filter(stroke => stroke.length > 1).map(stroke => stroke.map(({x, y}) => ({
    x: box.x + x * box.w / 100,
    y: box.y + y * box.h / 100,
  })));
}

function track(points) {
  let total = 0;
  const distances = points.map((p, i) => {
    if (i) total += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
    return total;
  });
  return { points, distances, total };
}

function sprite(layer, key, name, size, { x, y }, interactive = false) {
  const img = gardenSprite(key, "mark-magic__sprite mark-magic__" + name);
  img.style.width = size + "px";
  img.style.height = size + "px";
  if (interactive) {
    const button = document.createElement("button");
    button.className = "mark-magic__sprite mark-magic__pop";
    button.type = "button";
    button.setAttribute("aria-label", "Pop bubble");
    img.className = "";
    button.style.width = size + "px";
    button.style.height = size + "px";
    button.style.left = x + "px";
    button.style.top = y + "px";
    button.append(img);
    layer.append(button);
    return button;
  }
  img.style.left = x + "px";
  img.style.top = y + "px";
  layer.append(img);
  return img;
}

function paintLines(layer, strokes, colors, width, separation = 0) {
  const canvas = document.createElementNS(SVG_NS, "svg");
  canvas.setAttribute("class", "mark-magic__lines");
  canvas.setAttribute("aria-hidden", "true");
  for (const points of strokes) {
    colors.forEach((color, band) => {
      const path = document.createElementNS(SVG_NS, "polyline");
      path.setAttribute("points", points.map((p, i) => {
        const a = points[Math.max(0, i - 1)];
        const b = points[Math.min(points.length - 1, i + 1)];
        const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const shift = (band - (colors.length - 1) / 2) * separation;
        return (p.x - (b.y - a.y) * shift / d) + "," + (p.y + (b.x - a.x) * shift / d);
      }).join(" "));
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", color);
      path.setAttribute("stroke-width", width);
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
      canvas.append(path);
    });
  }
  layer.append(canvas);
  return canvas;
}

export function playMarkMagic(item, paper, tracer, reduced) {
  if (!tracer?.box || !tracer.snapshot) return null;
  const strokes = inkGeometry(tracer.snapshot().strokes, tracer.box);
  if (!strokes.length) return null;
  const tracks = strokes.map(track).sort((a, b) => b.total - a.total);
  const ink = tracks[0];
  // Cap keyframes while preserving the path she drew, including the final point.
  const stride = Math.max(1, Math.ceil(ink.points.length / 100));
  const route = ink.points.filter((_, i) => i % stride === 0 || i === ink.points.length - 1);
  const start = route[0];
  const end = route.at(-1);
  const w = paper.clientWidth, h = paper.clientHeight;
  const xs = ink.points.map(p => p.x), ys = ink.points.map(p => p.y);
  const bounds = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  const center = { x: (bounds.left + bounds.right) / 2, y: (bounds.top + bounds.bottom) / 2 };
  const layer = document.createElement("div");
  layer.className = "mark-magic";
  layer.dataset.magic = item;
  const winter = christmasActive(settings.get());
  if (winter) layer.dataset.season = "christmas";
  paper.append(layer);
  const animations = [];
  const timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, reduced ? Math.min(ms, 160) : ms));
  const motion = (el, frames, options) => {
    if (reduced || !el.animate) return;
    const animation = el.animate(frames, { fill: "both", ...options });
    animation.finished?.catch(() => {});
    animations.push(animation);
  };
  const travel = (el, points, duration, options = {}) => {
    const { rotate, delay = 0, fade = false } = options;
    const { distances, total } = track(points);
    const frames = points.map(({ x, y }, i) => {
      const previous = points[Math.max(0, i - 1)], next = points[Math.min(points.length - 1, i + 1)];
      const angle = rotate ? rotate(previous, next, distances[i]) : 0;
      return { left: x + "px", top: y + "px", transform: "translate(-50%, -50%) rotate(" + angle + "deg)",
        offset: total ? distances[i] / total : i / (points.length - 1), opacity: fade && i === points.length - 1 ? 0 : 1 };
    });
    motion(el, frames, { duration, delay });
  };
  const pulse = (el, startScale, duration, delay = 0) => motion(el, [
    { transform: "translate(-50%, -50%) scale(" + startScale + ")", opacity: 0 },
    { transform: "translate(-50%, -50%) scale(1.04)", opacity: 1, offset: .8 },
    { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
  ], { duration, delay, easing: "ease-out" });

  const plot = GARDEN_PATHS[item];
  if (plot) {
    layer.dataset.subject = plot.subject;
    growMark(plot.subject,{ layer,route,strokes,start,end,center,bounds,w,h,reduced,sprite,travel,paintLines,pulse,later,motion,sfx });
  }
  if (item === "rain") {
    const mama = sprite(layer, "marks/growing/mama-umbrella", "mama-umbrella", h * .39,
      { x: Math.max(h*.18, Math.min(w-h*.18, end.x+h*.19)), y: Math.min(h*.78,end.y-h*.11) });
    pulse(mama,.7,450,420);
    sprite(layer, "marks/cloud", "cloud", h * .39, { x: start.x, y: Math.max(h * .11, start.y - h * .04) });
    for (let i = 0; i < 3; i++) {
      const drop = sprite(layer, winter ? "christmas/home/snowflake" : "stories/raindrop", "drop", h * (.17 - i * .026), reduced ? route[Math.floor(route.length * (i + 1) / 4)] : start);
      travel(drop, route, 850, { delay: i * 205 });
    }
    const flower = sprite(layer, winter ? "christmas/snowman" : "stickers/draw_flower", "flower", h * .40,
      { x: end.x, y: Math.min(h * .9, end.y - h * .08) });
    pulse(flower, .16, 580, 850);
  }

  if (item === "path") {
    const leaf = sprite(layer, "ui/leaf_badge", "leaf", h * .30, { x: end.x, y: end.y });
    const crawly = sprite(layer, "characters/caterpillar_idle", "crawler", h * .44,
      { x: reduced ? end.x - h * .15 : start.x, y: end.y });
    travel(crawly, route.map(p => ({...p, x: p.x - h * .075, y: p.y - h * .075})), 1180);
    later(1130, () => {
      crawly.src = artRoot + "characters/caterpillar_nibble.webp";
      sfx.play("nibble");
      motion(leaf, [{ opacity: 1 }, { opacity: 0, transform: "translate(-50%,-50%) scale(.2)" }], { duration: 300 });
      if (reduced) leaf.remove();
    });
  }

  if (item === "hill" && winter) {
    const path = route.map(p => ({ x: p.x, y: p.y - h * .10 }));
    const sled = sprite(layer, "christmas/sleigh", "sled", h * .36, reduced ? path.at(-1) : path[0]);
    travel(sled, path, 1500, { rotate: (a,b) => Math.max(-25, Math.min(25, (b.y-a.y) / (Math.abs(b.x-a.x) || 1) * 45)) });
    sfx.play("sleigh");
  } else if (item === "hill") {
    const ball = sprite(layer, "stories/ball", "ball", h * .32, reduced ? center : start);
    const raised = route.map(p => ({ x: p.x, y: p.y - h * .12 }));
    travel(ball, [...raised, {x: end.x + h * .16, y: end.y - h * .23},
      {x: end.x + h * .29, y: end.y + h * .025}, { x: end.x + h * .45, y: end.y - h * .11 }], 1680,
      { rotate: (_a, _b, distance) => distance * 2.6, fade: true });
    later(1050, () => sfx.play("boing"));
  }

  if (item === "rainbow") {
    const bands = paintLines(layer, [ink.points], BAND_COLORS, h * .018, h * .017);
    sprite(layer, "stickers/draw_rainbow", "glint", h * .17, { x: center.x, y: Math.max(h * .12, bounds.top - h * .08) });
    motion(bands, [{ opacity: .1 }, { opacity: 1 }], { duration: 580 });
    if (winter) {
      const colors = ["red", "gold", "blue", "heart"];
      for (let i = 0; i < 7; i++) {
        const distance = ink.total * (i + .5) / 7;
        const j = ink.distances.findIndex(value => value >= distance);
        const bulb = sprite(layer, "christmas/ornament-" + colors[i % colors.length], "bulb", h * .16, ink.points[Math.max(0, j)]);
        pulse(bulb, .25, 235, i * 140);
      }
    } else {
    const y = Math.min(h * .76, bounds.top + h * .31);
    const unicorn = sprite(layer, "characters/unicorn_cheer", "unicorn", h * .43, { x: reduced ? center.x : bounds.left, y });
    travel(unicorn, [{x:bounds.left,y}, {x: center.x - h * .12,y:y-h*.035}, {x:center.x,y},
      {x:center.x+h*.14,y:y-h*.04}, {x:bounds.right,y}], 1500, { delay: 350 });
    }
  }

  if (item === "bubble") {
    const diameter = Math.max(64, Math.min(h * .86, Math.max(bounds.right - bounds.left, bounds.bottom - bounds.top) * 1.12));
    const bubble = sprite(layer, "marks/bubble", "bubble", diameter, center, true);
    paintLines(layer, [ink.points], ["#dbbfec"], h * .022);
    travel(bubble, [center, { x: center.x + h * .12, y: center.y - h * .14 },
      { x: center.x - h * .085, y: center.y - h * .34 },
      { x: center.x + h * .20, y: -diameter * .44 }], 1950, { delay: 160, fade: true });
    let popped = false;
    const pop = event => {
      if (popped) return;
      event.preventDefault();
      event.stopPropagation();
      popped = true;
      sfx.play("bubble");
      // Retire the flight at its current screen coordinates before the pop.
      const bx = bubble.getBoundingClientRect(), px = paper.getBoundingClientRect();
      for (const animation of animations) animation.cancel?.();
      bubble.style.left = bx.left + bx.width / 2 - px.left + "px";
      bubble.style.top = bx.top + bx.height / 2 - px.top + "px";
      bubble.style.pointerEvents = "none";
      motion(bubble, [{ transform: "translate(-50%,-50%) scale(.96)", opacity: 1 },
        { transform: "translate(-50%,-50%) scale(1.18)", opacity: 0 }], { duration: 210 });
      if (reduced) bubble.remove();
    };
    bubble.addEventListener("pointerdown", pop);
    bubble.addEventListener("click", pop);
  }

  if (item === "rocketTrail") {
    const rocket = sprite(layer, "marks/rocket", "rocket", h * .44, reduced ? center : start);
    travel(rocket, [...route, { x: end.x + h * .07, y: h * .22 }, { x: end.x + h * .13, y: -h * .40 }], 1780,
      { rotate: (a, b) => Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + 90, fade: true });
  }

  if (item === "cross") {
    const anchors = tracks.slice(0, 2).map(({ points }) => points);
    const mid = anchors.length === 2 ? { x: (center.x + (anchors[1][0].x + anchors[1].at(-1).x) / 2) / 2,
      y: (center.y + (anchors[1][0].y + anchors[1].at(-1).y) / 2) / 2 } : center;
    const kite = sprite(layer, "marks/kite", "kite", h * .8, { x: mid.x, y: mid.y + h * .14 });
    const sticks = paintLines(layer, anchors, ["#a97b59"], h * .019);
    motion(kite, [{ opacity: .28 }, { opacity: 1 }, { translate: (w * .44) + "px " + (-h * .75) + "px", rotate: "17deg", opacity: 0 }],
      { duration: 1930, easing: "ease-in-out" });
    motion(sticks, [{ opacity: 1 }, { opacity: .9 }, { translate: (w * .44) + "px " + (-h * .75) + "px", rotate: "17deg", opacity: 0 }],
      { duration: 1930, easing: "ease-in-out" });
  }

  const sound = { rain: winter ? "snow" : "drip", rainbow: winter ? "jingle" : "twinkle", rocketTrail: "rocket", cross: "whoosh" }[item];
  if (sound) sfx.play(sound);

  return {
    duration: reduced ? (item === "bubble" ? 1200 : 650) : 2250,
    stop() {
      timers.forEach(clearTimeout);
      animations.forEach(animation => animation.cancel?.());
      layer.remove();
    },
  };
}


export function playScribbleWind(paper, tracer, snapshot, reduced) {
  if (reduced || !paper || !tracer?.box || !tracer.inkCanvas?.style || !document.createElementNS) return null;
  const strokes = inkGeometry(snapshot.strokes, tracer.box);
  if (!strokes.length) return null;
  const layer = document.createElement("div");
  layer.className = "mark-magic garden-scribble-wind";
  layer.setAttribute("aria-hidden", "true");
  paper.append(layer);
  const latest = strokes.pop();
  const h = paper.clientHeight;
  if (strokes.length) paintLines(layer, strokes, ["#c3a7eb"], h * .018);
  const windInk = paintLines(layer, [latest], ["#bb9be1"], h * .023);
  tracer.inkCanvas.style.visibility = "hidden";
  const motions = [];
  function motion(node, frames, duration) {
    const run = node.animate?.(frames, {duration, easing:"ease-in", fill:"both"});
    if (!run) return;
    run.finished?.catch(() => {});
    motions.push(run);
  }
  motion(windInk, [{translate:"0 0",rotate:"0deg",opacity:1},
    {translate:"20px -12px",rotate:"-8deg",opacity:.84,offset:.42},
    {translate:"44% -35%",rotate:"32deg",opacity:0}], 650);
  [0.15,.28,.49,.65,.83].forEach((fraction,i) => {
    const p = latest[Math.round((latest.length - 1) * fraction)];
    const leaf = sprite(layer, "ui/leaf_badge", "wind-leaf", h * (.095 + i * .01), p);
    motion(leaf, [{translate:"0 0", rotate:"0deg",opacity:0},
      {translate:"15px -13px",rotate:"-28deg",opacity:1,offset:.25},
      {translate:(190 + i * 38) + "px " + (-110 - i * 18) + "px",rotate:(74-i*36)+"deg",opacity:0}], 655);
  });
  return () => {
    motions.forEach(motion => motion.cancel());
    layer.remove();
    tracer.inkCanvas.style.visibility = "";
  };
}

