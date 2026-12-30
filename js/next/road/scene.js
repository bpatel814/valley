// The river is always one gap wide. Only the mapping to the glass changes
// when she turns it. The feet, ink, question and Mark stay in the same world.
import { WayScene, clamp, ease, lerp, soles } from '../draw/scene.js';
import { evenly, measure } from '../draw/way.js';
import { NOTICE } from '../timing.js';
import { BED, bend, bendInk, bridge, river } from './bridge.js';
import { bough, gust, hang, tug } from './branch.js';

const poses = ['sit', 'crouch', 'peek', 'reach', 'wow', 'laugh'];
export const pictures = {
  ...Object.fromEntries(['bear', 'cat'].flatMap(who => poses.map(pose =>
    [who + '-' + pose, 'riverlight/' + who + '-' + pose]))),
  ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => ['walk' + i, 'riverlight/walk' + i])),
  fish: 'riverlight/fish', splash: 'riverlight/splash', drop: 'next/road/wet-drop',
  stone: 'next/road/stone', print: 'next/road/paw-print', bank: 'next/draw/bank',
  think: 'next/road/bear-think', web: 'next/road/duck-print',
  look: 'next/road/bear-look', wet: 'next/road/engine-wet', heavy: 'next/road/engine-heavy',
  heron: 'next/road/heron', log: 'next/road/log',
  branch: 'next/road/branch', deep: 'next/road/deep', deepTall: 'next/road/deep-tall',
  spider: 'hide/squishy_spider_idle',
  gorge: 'next/draw/gorge', tall: 'next/draw/gorge-tall', duck: 'next/fire/duck',
  engine: 'next/fire/engine-calm', puff: 'next/fire/engine-full', laugh: 'next/fire/engine-laugh',
};

export function layout(W, H, state) {
  const tall = W / H < .92;
  const wider = state.stop === 1 && state.lap;
  const deep = state.stop === 5;
  const span = wider ? [.89, .84, .92, .86][(state.lap - 1) % 4] : deep ? .69 : .79;
  const width = Math.min(W * (wider ? .62 : .585), H * (state.width ?? span));
  const size = Math.min(H * .202, W * .175);
  const left = (W - width) / 2, grass = H * (deep ? .61 : tall ? .55 : .50);
  const toPage = ([x, y]) => [left + width * x, grass + width * y];
  const toGap = (x, y) => [(x - left) / width, (y - grass) / width];
  return { W, H, tall, left, width, grass, size, ink: Math.max(13, width * .034), toPage, toGap };
}

// Walk or drive along HER path, even over humps, backtracks and repairs.
// At a bend, back out along that same section. Never sink a braced section.
function motion(stop, result) {
  const { phase, time, duration, repeat, calm } = stop;
  const trying = phase === 'trying', through = phase === 'through';
  const load = !!result?.depth;
  const slide = calm || repeat ? 460 : 1010;
  const t = trying ? clamp(time / duration) : 1;
  const pull = !trying && load ? ease((time - slide * .21) / (slide * .79)) : 0;
  const out = !result ? 0 : trying ? ease(t / (load ? .76 : 1)) : 1 - pull;
  const arc = !load ? 0 : trying ? ease((t - .43) / .57) : 1 - pull;
  const arriving = through ? ease(time / (calm ? 200 : 540)) : 0;
  return { arc, out, arriving, t, pull, trying, through };
}

export class RiverScene extends WayScene {
  constructor(ctx, images, state, calm) {
    super({ ctx, images, calm });
    this.deep = state.stop === 5;
    this.preview = (state.stop === 4 || this.deep) && state.base > 0;
    this.duck = state.stop === 1 && state.lap > 0;
    this.loaded = this.preview;
    this.state = state;
  }
  place(w, h) { return layout(w, h, this.state); }
  read(lines, state) {
    const r = this.deep ? hang(lines, state) : bridge(lines, state);
    this.walk = measure(r.path);
    this.tracks = evenly(r.trail, .059);
    this.deck = lines.slice(0, state.base).map(line => ({ ...line,
      p: line.p.flatMap((p, i) => i ? evenly([line.p[i - 1], p], .015).slice(1) : [p]),
    }));
    return r;
  }
  missSound(r) {
    return r.depth || r.why === 'wet' || r.why === 'loose' ? 'pond_dip' : 'ink_step';
  }
  duration(r, calm, repeat) {
    if (calm) return 360;
    if (repeat) return 680;
    return r.depth ? 1100 : clamp(this.walk.total * 950, 480, 1440);
  }
  onBear(p) {
    if (!this.bearHit) return false;
    const [x, y] = this.L.toPage(p);
    const { bx, by, d } = this.bearHit;
    return Math.abs(x - bx) <= d && Math.abs(y - by) <= d;
  }

  backdrop(g) {
    const { W, H, tall, grass, left, width } = this.L;
    const { gorge, tall: portrait, bank } = this.images;
    const sky = (this.deep && this.images[tall ? 'deepTall' : 'deep']) || (tall ? portrait : gorge);
    if (sky) {
      const scale = Math.max(W / sky.width, H / sky.height);
      if (this.deep) {
        // Keep the water at the bottom of the sag even in portrait. Otherwise
        // the splash, drops and fish float in the sky when the glass turns.
        const horizon = (tall ? .82 : .86) * sky.height;
        const water = grass + width * (BED - .05);
        g.drawImage(sky, 0, 0, sky.width, horizon, 0, 0, W, water);
        g.drawImage(sky, 0, horizon, sky.width, sky.height - horizon, 0, water - 1, W, H - water + 1);
      } else g.drawImage(sky, (W - sky.width * scale) / 2, H - sky.height * scale, sky.width * scale, sky.height * scale);
    }
    if (!bank) return;
    const rim = .177, lip = .775;
    const k = Math.max((H - grass) / (bank.height * (1 - rim)), (left + width * .02) / (bank.width * lip));
    for (const flip of [false, true]) {
      g.save();
      g.translate(flip ? left + width : left, grass);
      if (flip) g.scale(-1, 1);
      g.drawImage(bank, -lip * bank.width * k, -rim * bank.height * k, bank.width * k, bank.height * k);
      g.restore();
    }
  }

  drop(x, y, d) {
    const { ctx, kit } = this;
    if (d < 1) return;
    ctx.save();
    ctx.shadowColor = 'rgba(6,52,82,.86)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 1.8;
    kit.draw('drop', x, y, null, d * 1.13);
    ctx.restore();
  }
  waterline(x, y, size) {
    const { ctx, kit } = this;
    // Water in front of the loose end. There is no rock in the gorge.
    kit.draw('splash', x, y, size * 4.7, null, 0, .5, .71, false, .88);
    ctx.save();
    ctx.lineWidth = Math.max(1.7, size * .12);
    for (const [w, dy] of [[1.28, .24],[2.15, .46]]) {
      ctx.beginPath();
      ctx.ellipse(x, y + dy * size, w * size, w * size * .18, 0, -.32, Math.PI + .32);
      ctx.strokeStyle = '#f6fffa';
      ctx.shadowColor = '#157988';
      ctx.shadowBlur = 3;
      ctx.stroke();
    }
    ctx.restore();
  }
  mark(r, u, time) {
    const { ctx, kit, L, tracks } = this;
    // The missed tie has swung down. No drop hangs from empty sky.
    if (!tracks?.length || u <= 0 || r.why === 'loose' || (r.loose?.hanging && !r.drip)) return;
    ctx.save();
    ctx.globalAlpha = u;
    if (r.depth) {
      // A row of evenly spaced drops bank to bank looked like a drawing
      // prompt. Keep just the wet bottom of the bend, with a hanging bead
      // where her post runs out. No mark extends toward the missing part.
      const [x, y] = L.toPage(r.weight);
      const bead = L.ink;
      if (r.loose || r.drip) {
        const [tx, ty] = L.toPage(r.drip || r.loose.tip);
        const upside = !r.drip && (this.deep ? !r.loose.anchored : r.loose.anchored);
        const hang = upside ? -1 : 1;
        if (r.drip) {
          this.waterline(tx, ty - bead * .55, bead * .94);
        } else this.drop(tx, ty + hang * bead * .52, bead * 1.06);
        if (!upside && !this.calm && time < 1860) {
          const t = (time % 620) / 620;
          this.drop(tx, ty + bead * (.85 + t * t * 2), bead * (1 - t));
        }
      } else {
        if (!this.deep) this.waterline(x, y + bead * .3, bead * .81);
        this.drop(x, y, bead * 1.06);
        for (const i of [-1, 1]) {
          const p = tracks[Math.round((tracks.length - 1) / 2 + i * (tracks.length - 1) * .105)];
          if (p) this.drop(...L.toPage(p), bead * (1.06 - Math.abs(i) * .23));
        }
      }
    } else {
      ctx.shadowColor = '#572e20';
      ctx.shadowBlur = 3;
      ctx.shadowOffsetY = 1.6;
      for (let i = tracks.length - 1; i >= 0; i -= 2) {
        const [x, y] = L.toPage(tracks[i]);
        kit.draw(this.duck ? 'web' : 'print', x, y - L.ink * .78, L.ink * .91, null, 1.1);
      }
    }
    ctx.restore();
  }
  // The patient look gives nothing away. The later nudge happens off her ink.
  helpAt(stop, bed) {
    const { help, helpTime, result, live } = stop;
    if (live || stop.phase !== 'quiet' || (help < 3 && helpTime >= 4000)) return;
    const { kit, L } = this;
    const alpha = 1 - ease((helpTime - 2800) / 1200);
    if (help === 2) {
      if (this.deep) {
        const a = [.14, bough(stop.state).y];
        const b = [.14, a[1] + .22 * ease(helpTime / 1500)];
        kit.stroke([L.toPage(a), L.toPage(b)], '#fffbed', 4, alpha);
        kit.draw('spider', ...L.toPage(b), L.size * .42, null, 0, .5, .2, false, alpha);
      } else if (this.loaded) {
        const left = (result?.at[0] ?? .5) >= .5;
        kit.draw('heron', ...L.toPage([left ? .20 : .80, bed + .06]), null,
          L.width * .26, 0, .34, .89, !left, alpha);
      } else {
        // A tiny crossing down the bank, away from Bear and her problem.
        const w = Math.min(L.size * 1.20, L.left * .86);
        const x = L.left + L.width * .26, y = L.grass + (L.H - L.grass) * .65;
        const u = ease(helpTime / 2100);
        kit.draw('log', x, y, w, null, 0, .5, .32, false, alpha);
        kit.draw('duck', x + (u - .5) * w * .66, y, null, w * .42, 0, .5, .98, false, alpha);
      }
    }
    if (help >= 3) {
      const x = (result?.drip || stop.fallen ? result?.weight : result?.at)?.[0] ?? .5;
      const anchor = this.deep ? bough(stop.state).y : bed;
      const pair = result?.loose && !result.drip && !stop.fallen
        ? [result.at, [x, result.loose.anchored ? 0 : anchor]]
        : [[x, anchor], [x, 0]];
      const [a,b] = (result?.gap ?? (this.loaded ? pair : [[0,0],[1,0]])).map(L.toPage);
      const length = Math.hypot(b[0]-a[0], b[1]-a[1]);
      // Leave the last part to her, even when the gap is very short.
      const first = Math.min(.53, Math.max(1/3, 96 / Math.max(1,length)));
      const mark = [a, a.map((n,i) => lerp(n,b[i],first * (help === 4 ? 1.5 : 1)))];
      kit.stroke(mark, '#65432d', L.ink * .77, .66, L.ink * .86);
      kit.stroke(mark, '#fff7cf', L.ink * .55, 1, L.ink * .86);
    }
  }

  paint(stop) {
    const { ctx, kit, L, loaded, calm } = this;
    const { lines, phase, state, live, time } = stop;
    const r = stop.result;
    const { bed } = river(state);
    const { arc, out, arriving, pull, trying, through, t } = motion(stop, r);
    const resting = phase === 'quiet' && !live;
    const intro = phase === 'opening' && !live && !calm ? ease(time / 705) : 1;
    const notice = resting && r && state.notice && time <= NOTICE + 860;
    const look = resting && stop.help === 1 && stop.helpTime < 2000;
    const inspect = notice || look || (resting && stop.greeting > 0);
    const checking = r && (trying || through || phase === 'quiet');
    const moving = checking && !live;
    // The load leaves a small wet crease in the weakest span, never a
    // second road to trace. It springs back on contact. Even its lowest
    // point stays within the normal tolerance for joining a repair.
    const creased = resting && r?.depth;
    const crease = ([x,y]) => {
      const t = (x - r.left) / r.span;
      if (t <= 0 || t >= 1) return [x,y];
      return [x,y + Math.min(.065,r.depth) * Math.pow(1-Math.abs(2*t-1),2) * pull];
    };
    const deckBends = moving && arc > 0;
    const stand = Math.min(L.left * .53, L.size * .76) / L.width;
    // The extra parcel must clear the low, full-screen iPad door.
    const heavy = state.lap && !this.deep;
    const parcel = heavy && !L.tall ? Math.max(132, (L.left - 116) / .58) : Infinity;
    const engine = Math.min(L.left * 1.04, L.size * 1.42, parcel);
    const start = loaded ? -(heavy ? .205 : .40) * engine / L.width : -stand;
    const branch = this.deep && bough(state);
    const wind = this.deep && trying && !live && !calm ? gust(state.lap, t) : 0;
    if (this.deep) {
      const y = L.toPage([0, branch.y])[1];
      const reach = L.left + L.width * 1.04;
      kit.draw('branch', 0, y, reach, null, wind, 0, .87);
    } else if (loaded) {
      const stones = state.lap ? [.32, .68] : [.5];
      for (const x of stones) kit.draw('stone', ...L.toPage([x, bed]), L.width * (state.lap ? .21 : .26), null, 0, .5, .06);
    }
    // The original ink stays in the book. When a leg has no footing the
    // part joined to the road moves with it and the loose end stays wet.
    for (let i = 0; i < lines.length; i++) {
      if ((deckBends || creased) && i < state.base) {
        this.ink(ctx, this.deck[i], p => L.toPage(bendInk(creased ? crease(p) : p, r, arc, this.deep ? BED : bed)), L.ink);
      } else if (creased && r.drip && !stop.fallen && i === lines.length - 1) {
        this.ink(ctx,lines[i],p => {
          const [x,y] = crease(p);
          const share = clamp((r.drip[1]-p[1]) / .15);
          return L.toPage([x,lerp(p[1],y,share)]);
        },L.ink);
      } else if (wind && i >= state.base) {
        this.ink(ctx, lines[i], p => L.toPage(tug(p, branch, wind, L.left / L.width)), L.ink);
      } else {
        this.ink(ctx, lines[i], L.toPage, L.ink);
      }
    }
    stop.paintFalling?.(this);
    if (creased && pull > 0) {
      const p = this.walk.point(r.travel);
      const [x,y] = L.toPage(bend(crease(p),r,arc)), b = L.ink;
      const fold = [[-.22,-.56],[.16,-.2],[-.11,.07],[.25,.48]].map(([u,v]) => [x+u*b,y+v*b]);
      kit.stroke(fold,'#542329',b*.23,pull);
      kit.stroke(fold.map(([u,v])=>[u-b*.11,v]),'#ffd9a5',b*.08,pull);
      this.drop(x+b*.15,y+b*.95,b*1.18*pull);
      this.drop(x-b*.79,y+b*.51,b*.74*pull);
    }
    if (phase === 'quiet' && r) this.mark(r, ease(time / (calm ? 80 : 470)), time);
    this.helpAt(stop, bed);
    let foot = [start, 0], tilt = 0;
    if (moving && (loaded || r.path.length > 1)) {
      // The wheel centre is behind his nose. Let his trunk meet Bear on
      // the far bank without driving through him.
      const park = loaded && r.solved ? engine * .35 / L.width : 0;
      const d = (r.travel ?? (this.walk.total - park)) * out;
      const p = this.walk.point(d);
      foot = [p[0] + start * (1 - ease(out / .29)), p[1]];
      if (deckBends) foot = bend(foot, r, arc);
      tilt = calm ? 0 : clamp(this.walk.lean(d), -.23, .23) * ease(out / .25) * (1 - arriving);
      if (through && !loaded) foot[0] += arriving * stand * (L.tall ? .06 : .21);
    }
    const crossed = through && arriving > .95;
    const depart = stop.walkingOn || 0;
    const watching = loaded || this.duck;
    let bear = watching ? [1 + stand, 0] : foot;
    if (!watching && intro < 1) bear = [lerp(-L.left / L.width - .09, -stand, intro), 0];
    if (!watching && resting && r?.path?.length > 1 && !r.solved) {
      // Keep the end of the line clear for the next stroke.
      bear = this.walk.point(Math.max(0, this.walk.total - .12 * ease(time / 680)));
    }
    // A few steps along the bank together. Leave room for both faces in
    // portrait, even on the last frame while the next scene is arriving.
    const right = (L.left - L.size * .50) / L.width;
    const walkTo = watching ? right : Math.max(stand*.31, right - L.size*.75/L.width);
    if (depart) bear = [lerp(bear[0], 1 + walkTo, depart), bear[1]];
    if (this.duck) {
      const [x, y] = L.toPage(foot);
      const dip = trying && !calm ? Math.sin(time / 56) * L.size * .025 : 0;
      kit.shadow(x, y, L.size * .29);
      kit.draw('duck', x, y - dip, null, L.size * .76, tilt, .5, .99);
    } else if (!loaded) {
      const ahead = Math.min(right, stand * (through ? 1.09 : 1));
      const [x, y] = L.toPage([1 + lerp(ahead,right,clamp(depart*1.22)), 0]);
      kit.shadow(x, y, L.size * .34);
      const hop = depart ? L.size * .08 * Math.abs(Math.sin(depart*10)) : 0;
      this.figure('cat', through ? 'laugh' : inspect ? 'crouch' : 'sit', x, y-hop, L.size * .95, { flip: true });
    }
    const [bx, by] = L.toPage(bear);
    const d = Math.max(44, L.size * .51);
    this.bearHit = { bx, by: by - L.size * .48, d };
    const pose = through ? 'laugh' : resting ? 'sit' : 'reach';
    const walking = depart || (!watching && (intro < 1 || (trying && this.walk.total > .03) || (through && !crossed)));
    const baseY = by - (bear[0] > 0 && bear[0] < 1 ? L.ink * .5 : 0);
    kit.shadow(bx, baseY, L.size * .40);
    if (walking && !calm) {
      const frame = Math.floor(time / 95) % 8;
      const img = this.images['walk' + frame];
      if (img) kit.draw('walk' + frame, bx, baseY, img.width * L.size / 240, null, tilt, ...soles[frame]);
    } else if (resting && this.images.look) {
      const lean = inspect && !calm ? (watching ? -.12 : .12) : 0;
      kit.draw('look', bx, baseY, null, L.size, lean, .5, .99, watching);
    } else {
      this.figure('bear', pose, bx, baseY, L.size,
        { flip: watching, angle: inspect ? (watching ? -.18 : .18) : 0 });
    }
    if (loaded) {
      const [x, y] = L.toPage(foot);
      const wheels = y - (foot[0] > .02 && foot[0] < .98 ? L.ink * .53 : 0);
      if (r?.depth && (resting || deckBends)) {
        const [fx,fy] = L.toPage(r.drip && resting
          ? [clamp(r.drip[0] + .03,.12,.88),Math.max(bed+.08,r.drip[1]+.08)]
          : [r.at[0] < .55 ? Math.max(.71, r.at[0] + .20) : Math.min(.29, r.at[0] - .20), bed + .095]);
        kit.draw('fish', fx, Math.min(fy,L.H-L.size*.22), L.size * .50, null, 0, .5, .5, r.at[0] < .55);
      }
      kit.shadow(x, wheels, engine * .46);
      const pose = heavy && this.images.heavy ? 'heavy' : through ? 'laugh'
        : resting && r?.depth && this.images.wet ? 'wet' : deckBends ? 'puff' : 'engine';
      kit.draw(pose, x, wheels, engine, null, tilt, .39, .985);
      if (deckBends && arc > .76) {
        kit.draw('splash', x, wheels, engine * .73, null, 0, .5, .70, false, ease((arc - .76) / .24));
      }
      if (resting && pull > 0 && time < 1550 && !calm) {
        const t = (time % 330) / 330;
        this.drop(x + .16 * engine, wheels + L.size * .33 * t, L.ink * (1 - t));
      }
    }
    if (live) this.ink(ctx, live, L.toPage, L.ink);
  }
}
