import router, { homeButton, muteButton } from '../../world/router.js';
import { handWidth } from '../../engine/hands.js';
import { seasonNow, dayKey, uttarayanActive } from '../../data/season.js';
import { answer, hint, count, newStep } from '../voice.js';
import { QUIET } from '../timing.js';
import { Patience } from '../patience.js';
import { paperTaps } from '../paper-tap.js';
import { Sky } from './flight.js';
import { layout, flyOut, travel, prize, nearRope, wallSlots, launchLength } from './plan.js';
import { attempt, away, help, level, rival, won } from './progress.js';
import { StringSound } from './sound.js';
import { Invitation } from './invitation.js';
import { draw, loadRoof, saveRoof, recover, gather, peg, land, visit } from './save.js';
import { Lift } from './lift.js';
import { Studio, kiteImage } from './studio.js';
import { dayPlan, newSeason, settle, canLower, overRoof } from './festival.js';
import { DayTag } from './tag.js';
import { paint, loadArt } from './paint.js';

class Roof {
  constructor(host) {
    this.root = document.createElement('div');
    this.root.className = 'kite-roof';
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('aria-label', 'Pull down on the string');
    this.home = homeButton(); this.mute = muteButton();
    this.root.append(this.canvas,this.home,this.mute);
    // The crayons, Undo and spool already act on lift. Only these two wait for a click.
    paperTaps(this.root, () => {
      const paper = this.studio?.paper || this.tag?.paper;
      return this.gone || this.grip || this.studio?.held != null || paper?.live ? null : paper;
    }, '.home, .mute');
    Object.assign(this.root.style,{ position:'absolute', inset:'0', touchAction:'none', overflow:'hidden', background:'#aee4ff' });
    Object.assign(this.canvas.style,{ position:'absolute', inset:'0', width:'100%', height:'100%', touchAction:'none' });
    host.append(this.root);
    this.g = this.canvas.getContext('2d');
    this.patience = new Patience(4100,QUIET);
    this.sound = new StringSound();
    this.invitation = new Invitation();
    this.still = document.documentElement.classList.contains('reduced-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.phase = 'hold'; this.age = 0;
  }

  async start() {
    const [s, art] = await Promise.all([loadRoof(),loadArt()]);
    if (this.gone) return;
    this.art = art; this.s = s;
    const day = dayKey(seasonNow()), another = !!s.last && s.last !== day;
    visit(s,day);
    newSeason(s);
    this.plan = dayPlan(day);
    this.morning = this.plan.festival && !this.today.sun;
    if (this.morning) { this.today.sun = true; hint('gu_kite_sun',{was:'roof_sun',then:'roof_sun'}); }
    this.root.addEventListener('pointerdown',()=>{
      if (this.morning) { this.morning = false; this.dirty = true; }
    },true);
    this.images = new Map();
    this.step = level(s);
    this.offered = false;
    this.arrange();
    const returned = recover(s);
    // A tag, an unpegged prize or a lift from yesterday still belongs to her.
    // Give the family its quiet moment without writing over the saved phase.
    const resume = () => {
      this.greeting = null;
      if (s.now.lift) this.beginLift();
      else if (s.now.phase === 'rest' && s.lifts.length) {
        const {who,where} = s.lifts.at(-1);
        this.landing = {who,where};
        this.phaseTo('rest');
      } else if (s.now.won) {
        this.phaseTo('falling');
        this.age = 2;
      } else if (s.now.tag && s.days[s.now.tag]?.cut) this.openTag(s.now.tag);
      else if (!returned && (s.now.phase === 'draw' || another && s.now.phase === 'hold')) this.openPaper();
      else this.phaseTo('hold');
    };
    if (this.morning && (returned || s.now.lift || s.now.won || s.now.tag ||
        !['draw','hold'].includes(s.now.phase))) this.greeting = resume;
    else resume();
    // Dada is glad to see her. On the first visit of all he asks for a kite instead.
    if (!this.morning && s.visits>1 && ['hold','draw'].includes(this.phase)) hint('gu_kite_hello');
    this.save();
    this.observer = new ResizeObserver(() => this.arrange());
    this.observer.observe(this.root);
    const on = (type,fn) => this.canvas.addEventListener(type,fn);
    on('pointerdown',e => this.down(e));
    on('pointermove',e => this.move(e));
    on('pointerup',e => this.up(e));
    for (const type of ['pointercancel','lostpointercapture']) {
      on(type,e => { if (this.grip?.id === e.pointerId) this.release(); });
    }
    on('contextmenu',e => e.preventDefault());
    this.hide = () => { this.release(); this.last = 0; this.sound.stop(); this.save(); };
    document.addEventListener('visibilitychange', this.hide);
    window.addEventListener('blur', this.hide);
    this.tick(performance.now());
  }

  arrange() {
    const W = this.root.clientWidth, H = this.root.clientHeight;
    if (!W || !H || (this.L?.W === W && this.L.H === H)) return;
    this.release();
    const L = this.L = layout(W,H), k = Math.min(2,devicePixelRatio || 1);
    this.root.style.background = 'center / 100% 100% no-repeat url(assets/art/final/next/party/roof' + (L.tall ? '-tall' : '') + '.webp)';
    this.canvas.width = W*k; this.canvas.height = H*k;
    this.studio?.arrange();
    this.tag?.arrange();
    this.g.setTransform(k*L.U,0,0,k*L.U,0,0);
    if (this.lift) this.lift.resize(L);
    else if (!this.sky) this.sky = new Sky(L);
    else {
      this.sky.wide = L.wide; this.sky.hand = L.hand;
      if (this.sky.rival) Object.assign(this.sky.rival,{ from:L.other, kite:L.invite, crossed:null });
    }
    this.dirty = true;
  }

  phaseTo(name) {
    this.root.dataset.phase = this.phase = name;
    this.age = 0; this.dirty = true; this.showHand = 0;
    if (this.s) this.s.now.phase = name === 'flop' ? 'hold' : name;
  }
  get patches() { return this.s.kites.find(k => k.id === this.s.active)?.patches ?? this.s.redPatches; }
  get wall() { return wallSlots(this.L,this.s.kites,this.phase !== 'draw',this.s.active); }
  get losses() { return this.s.losses; }
  get today() { return this.s.days[this.s.last]; }
  get loose() {
    return !this.s.now.gift && !uttarayanActive();
  }
  get color() { return this.s.now.won || prize(this.loose ? this.s.rope.got.length : this.s.cuts); }
  save() { if (this.s) void saveRoof(this.s).catch(() => {}); }

  openPaper() {
    this.phaseTo('draw');
    this.studio = new Studio(this);
    if (!this.morning && this.s.visits === 1 && !this.s.draft.length && !this.askedDraw) {
      this.askedDraw = true; hint('gu_kite_draw',{was:'roof_draw',then:'roof_draw'});
    }
    this.save();
  }
  choose(id) {
    if (this.studio && draw(this.s,Date.now()) && !id) id = this.s.active;
    if (!id) return;
    this.studio?.stop();
    this.studio = null;
    this.s.active = id;
    newStep();
    this.phaseTo('hold');
    this.save();
  }
  openTag(day) {
    this.s.now.tag = day;
    this.tag = new DayTag(this,this.s.days[day]);
    this.phaseTo('tag');
    this.save();
  }
  closeTag() {
    this.tag.stop();
    this.tag = null; this.landing = null;
    delete this.s.now.tag;
    this.phaseTo('hold');
    this.save();
  }
  image(id) {
    if (!this.images.has(id)) this.images.set(id,kiteImage(this.art,this.s.kites.find(k=>k.id === id)));
    return this.images.get(id);
  }

  point(e) {
    const box = this.canvas.getBoundingClientRect();
    return [(e.clientX-box.left)/this.L.U,(e.clientY-box.top)/this.L.U];
  }
  down(e) {
    if (this.grip || this.studio?.paper.live || this.studio?.held != null || e.button > 0 || !['draw','hold','fly','falling','lift','rest'].includes(this.phase)) return;
    if (e.pointerType === 'touch' && Math.max(e.width,e.height) >= handWidth()) return;
    e.preventDefault();
    if (this.greeting) { this.greeting(); return; }
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    this.grip = { id:e.pointerId, point:this.point(e), start:this.point(e), far:0, started:Date.now(), anchor:this.point(e) };
    this.patience.touch(); this.showHand = 0;
    if (this.snack) { this.snack = false; this.release(); return; }
    // A pull left over from Dada's flight isn't a choice of the next rider.
    if (this.phase === 'rest') { this.grip.landing = true; return; }
    this.take();
  }
  take() {
    if (this.phase === 'hold' || this.phase === 'rest') {
      const [x,y] = this.grip.point;
      const choice = this.choices?.find(p=>Math.abs(p.x-x)<(p.half || .112) && Math.abs(p.y-y)<.164);
      if (choice) {
        this.release();
        if (choice.id === 'tag') { this.openTag(this.s.last); return; }
        if (choice.id === 'bag') {
          this.s.now.gift = !this.s.now.gift;
          this.settling = 0;
          this.save(); return;
        }
        if (choice.id === 'plate') {
          this.today.ate = true; this.today.food = choice.food;
          this.snack = true;
          this.choices = [];
          answer(choice.food === 'laddu' ? 'kite_gu_tal_na_ladu' : 'roof_'+choice.food);
          this.save();
          return;
        }
        this.s.rope = {who:choice.id,goal:choice.id === 'daddy' ? 7 : 8,got:[]};
        this.s.picked = true; this.landing = null;
        this.phaseTo('hold'); this.save();
        return;
      }
    }
    if (['draw','hold'].includes(this.phase)) {
      const [x,y] = this.grip.point;
      const pick = this.wall.find(b => Math.max(Math.abs(b.x-x),Math.abs(b.y-y)) < b.hit);
      if (pick) {
        this.release();
        if (pick.id === 'new') this.openPaper();
        else this.choose(pick.id);
        return;
      }
      if (this.phase === 'draw') {
        this.release();
        // Dada's own spool also offers to fly the paper.
        if (!this.studio.spool.hidden && Math.abs(x-this.L.dada[0]) < .09 &&
            Math.abs(y-this.L.dada[1]+.15) < .105) this.studio.spool.click();
        return;
      }
    }
    if (this.phase === 'rest') {
      const [x,y] = this.grip.point;
      const again = this.landing?.who === 'dada' && (this.landing.where === 'far'
        ? x > this.L.wide*.845 && Math.abs(y-this.L.other[1]) < .128
        : Math.abs(x-this.L.daddy[0]) < .119 && y > this.L.floor-.357);
      this.release(); this.landing = null;
      if (again) {
        this.s.now.lift = {who:'dada',replay:true}; this.beginLift();
      } else this.phaseTo('hold');
      this.save();
      return;
    }
    if (this.phase === 'hold' && this.s.lifts.length && this.grip.point[0] < this.L.wide*.15 && this.grip.point[1] > this.L.floor-.3) {
      this.release(); this.s.now.lift = {who:'dada',replay:true}; this.beginLift(); this.save();
      return;
    }
    if (this.phase === 'falling') {
      const [x,y] = this.grip.point;
      if (this.selected && nearRope(this.L,this.grip.point)) {
        this.release(); this.hang();
      } else if (this.prizeAt && Math.hypot(this.prizeAt[0]-x,this.prizeAt[1]-y) < .135) {
        this.selected = true;
        this.grip.prize = true; this.dirty = true;
        this.sound.cue('catch');
      } else this.release();
      return;
    }
    if (this.phase === 'fly' && this.s.now.gift) {
      this.grip.bag = canLower(this.L,this.sky,this.grip.start);
      this.bounce = 0;
    }
    this.sky.grab(); this.dirty = true;
  }
  move(e) {
    const p = this.grip;
    if (!p || p.id !== e.pointerId) return;
    const [x,y] = this.point(e), [a,b] = p.start;
    if (p.landing) {
      p.far = Math.max(p.far, Math.hypot(x-a,y-b)*this.L.U);
      return;
    }
    if (p.prize) { p.point = [x,y]; this.dirty = true; return; }
    if (p.bag && (p.lowered || Math.hypot(x-a,y-b)*this.L.U > 19)) {
      if (!p.lowered) this.settling = 0;
      p.lowered = p.point = [x,y];
      this.dirty = true;
      return;
    }
    if (Math.hypot(x-p.anchor[0],y-p.anchor[1])*this.L.U > 12) {
      p.anchor = [x,y]; this.settling = 0;
    }
    const k = this.phase === 'hold' ? this.L.launch : this.sky.kite;
    p.far = Math.max(0, travel(x-a,y-b,this.L.hand,k) * this.L.U);
    p.farthest = Math.max(p.farthest || 0,p.far);
    if (p.farthest - p.far > 35) p.turned = true;
    const delta = travel(x-p.point[0],y-p.point[1],this.L.hand,k)*this.L.U;
    this.sky.pull(delta/820);
    p.point = [x,y]; this.dirty = true;
  }
  release() {
    this.sky?.letGo(); this.grip = null;
    this.settling = 0;
    this.dirty = true;
  }
  up(e) {
    if (e.pointerId !== this.grip?.id) return;
    this.move(e);
    const { far, point, start, prize, started, turned } = this.grip;
    if (this.grip.landing) {
      if (far <= 34) this.take();
      else this.release();
      return;
    }
    // A quick touch should show what a steady hand would do. The bag
    // comes back up with the string, without credit for a tap.
    if (this.phase === 'fly' && this.s.now.gift && !this.grip.lowered &&
        overRoof(this.L,this.sky) && !this.still) this.bounce = Math.max(.14,this.settling || 0);
    this.release();
    if (prize && nearRope(this.L,point)) return this.hang();
    if (this.phase === 'fly') {
      if (this.loose && !this.sky.rival && gather(this.s,far,turned)) {
        this.sound.cue('catch');
        this.phaseTo('falling');
      }
      this.save();
      return;
    }
    if (this.phase !== 'hold') return;
    const distance = Math.hypot(point[0]-start[0],point[1]-start[1])*this.L.U;
    if (distance < 22) return;
    const length = launchLength(this.s.now.flops,this.easier);
    const tune = {toss:length/820};
    this.sky = new Sky({...this.L,tune});
    if (this.sky.launch(far/820)) {
      this.offered = true;
      this.phaseTo('fly');
      if (length < 130 && far < 130) help(this.s,'hint');
      delete this.s.now.flops;
      attempt(this.s,{started,miss:false,why:'launch',reach:far/820});
      this.s.launched = true; this.easier = false;
      this.patience = new Patience(QUIET,QUIET);
      this.save();
      if (!this.chagyo) { this.chagyo = true; answer('gu_kite_up'); }
      this.sound.cue('tug');
    } else {
      this.phaseTo('flop');
      if (far > 0 && !turned) this.s.now.flops = this.s.now.flops ? 2 : 1;
      this.patience.first = QUIET;
      if (distance >= 70-1e-6) {
        this.s.now.slips = (this.s.now.slips || 0)+1;
        attempt(this.s,{started,miss:true,why:'flop',reach:far/820});
      }
      this.sound.cue('slip');
      this.save();
    }
  }

  hang() {
    if (!peg(this.s)) return;
    this.selected = false; this.prizeAt = null;
    this.sound.cue('peg');
    count(this.s.rope.got.length,{speaker:'grandpa'});
    if (this.s.now.lift) this.beginLift();
    else this.phaseTo('hold');
    this.save();
  }

  beginLift() {
    this.lift = new Lift(this.L,this.s.now.lift,this.s.rope);
    this.sky = this.lift.sky;
    this.phaseTo('lift');
  }

  carry(dt) {
    const where = this.lift.step(dt);
    if (!where) return;
    this.release();
    this.landing = {where,who:this.s.now.lift.who};
    if (!this.lift.state.replay) this.s.picked = false;
    land(this.s,where);
    this.lift = null;
    this.phaseTo('rest');
    answer('ba_wah');
    this.save();
  }

  get opponent() {
    const day = seasonNow();
    if (this.s?.now.gift || !this.offered || !this.sky?.worked || day.getMonth() !== 0 || day.getDate() < 2) return null;
    if (!this.s.cuts) return this.invitation.visitor(this.s,this.sky,this.L,this.still);
    const spec = rival(this.s,this.step);
    if (this.invitation.waiting) return this.invitation.visitor(this.s,this.sky,this.L,this.still,spec);
    return { ...spec, from:this.L.other, kite:this.L.invite, wear:this.s.wear[spec.who] };
  }
  get riders() {
    return !!this.s.lifts.length && !this.s.picked && !this.s.rope.got.length;
  }
  fly(dt) {
    const s = this.sky;
    const prior = s.rival?.phase;
    s.step(dt);
    if (!this.loose && !this.s.now.gift &&
        this.invitation.step(s,this.grip,dt,!!this.s.cuts) && this.opponent) s.meet(this.opponent);
    if (this.loose && s.still < .8 && s.worked) s.k.sinkFree = .048;
    if (this.s.now.gift) {
      this.bounce = Math.max(0,(this.bounce || 0)-dt*.57);
      this.settling = settle(this.L,s,!!this.grip,dt,this.settling || 0,this.grip?.lowered);
      if (this.settling >= 1) {
        this.today.delivered = (this.today.delivered || 0)+1;
        this.s.now.gift = false;
        this.release(); this.sound.cue('catch'); answer('ba_wah');
        this.phaseTo('delivered'); this.save();
        return;
      }
    }
    if (this.opponent && !this.called && !this.grip) {
      this.called = true; hint('kite_gu_jo_patang');
    }
    if (s.still < .8 && s.worked) this.today.air += dt;
    if (s.rival) {
      this.s.wear[s.rival.who] = s.rival.wear;
      if (s.rival.phase === 'yank') this.s.now.yanked = true;
      if (s.rival.phase === 'warn' && prior !== 'warn') {
        this.sound.cue('reel');
        if (this.losses >= 2 && !this.warned) {
          this.warned = true; answer('gu_kite_slack',{was:'roof_let_out',then:this.slackSaid ? null : 'roof_let_out'}); this.slackSaid = true; help(this.s,'hint');
        }
      }
      if (s.rival.crossed && !this.grip && !this.s.calledPull) {
        this.s.calledPull = true; hint('kite_gu_khench');
      }
    }
    if (s.cut) {
      this.release();
      this.sound.cue('snap'); this.shout = true;
      this.invitation.reset();
      if (s.cut === 'his') {
        this.s.now.won = this.color;
        this.step = won(this.s,this.step,s.rival.who);
        this.warned = false;
      } else {
        attempt(this.s,{started:Date.now(),miss:true,why:'cut',reach:s.rival.wear});
        this.s.losses++; this.today.lost++;
        this.s.now.lost = this.s.active;
        this.s.now.retry = true;
      }
      this.phaseTo(s.cut === 'his' ? 'falling' : 'lost');
      if (s.cut === 'his' && this.plan.festival && !this.today.cheered) {
        this.today.cheered = true;
        this.sound.cue('shine');
      }
      this.save();
    } else {
      if (flyOut(s,this.s.cuts ? this.opponent : null) === 'left') {
        this.offered = true;
        this.invitation.reset();
        this.save();
      }
      if (s.down) {
        if (this.s.cuts || this.invitation.waiting) this.invitation.reset();
        this.s.now.slips = (this.s.now.slips || 0)+1;
        this.release(); this.phaseTo('hold'); this.save();
      }
    }
  }
  tick(now) {
    if (this.gone) return;
    this.frame = requestAnimationFrame(t => this.tick(t));
    if (document.hidden || !this.L) return;
    const dt = Math.min(.06,(now-(this.last || now))/1000);
    this.last = now; this.age += dt;
    if (this.greeting) {
      if (this.age < 2.6) {
        if (this.dirty) { paint(this); this.dirty = false; }
        return;
      }
      this.morning = false;
      this.greeting();
    }
    this.studio?.tick(dt);
    if (this.phase === 'fly') this.fly(dt);
    if (this.phase === 'lift') this.carry(dt);
    if (this.shout && this.age > .22) {
      this.shout = false;
      const who = this.sky.rival?.who;
      // Every third cut of hers, Dada shouts the other roof shout.
      answer(this.phase === 'lost' ? who !== 'veer' ? 'roof_'+who+'_win' : 'kite_gu_kai_po_che'
        : this.s.cuts % 3 === 0 ? 'kite_gu_lapet' : 'kite_gu_kai_po_che');
    }
    this.sound.step(this);
    if (this.phase === 'flop' && this.age > 1.15) this.phaseTo('hold');
    if (this.phase === 'delivered' && this.age > 1.9) this.phaseTo('hold');
    if (this.phase === 'rest' && this.riders && !this.askedWho && this.age > 2 && !this.grip && !this.snack) {
      this.askedWho = true; hint('gu_kite_who',{was:'roof_who',then:this.s.lifts.length<3 ? 'roof_who' : null});
    }
    if (this.phase === 'lost' && this.age > 2) {
      recover(this.s);
      answer('roof_try_again');
      this.phaseTo('hold');
      this.save();
    }
    if (this.phase === 'hold' && !this.s.launched && this.patience.tick(dt*1000,this.phase,!!this.grip)) {
      if (this.patience.shown <= 2) {
        this.showHand = .001; hint('gu_kite_pull',{was:'roof_pull',then:'roof_pull'}); help(this.s,'hint');
      }
      if (this.patience.shown === 2) this.easier = true;
      this.save();
    }
    if (this.showHand) {
      this.dirty = true;
      this.showHand += dt/.98;
      if (this.showHand > 1.3) this.showHand = 0;
    }
    const busy = !['hold','rest','draw','tag'].includes(this.phase) && !(this.phase === 'falling' && this.age > 2.2)
      && !(this.lift && !this.lift.active && this.age > 2.5);
    if (busy || this.dirty) { paint(this); this.dirty = false; }
  }
  stop() {
    this.gone = true;
    this.sound.stop();
    if (this.s) away(this.s);
    this.tag?.stop();
    this.studio?.stop();
    this.save();
    cancelAnimationFrame(this.frame);
    this.observer?.disconnect();
    document.removeEventListener('visibilitychange',this.hide);
    window.removeEventListener('blur',this.hide);
    this.home.destroy?.(); this.mute.destroy?.(); this.root.remove();
  }
}

let roof;
export const screen = {
  id:'ba-roof',
  async mount(host) { roof = new Roof(host); roof.phaseTo('hold'); await roof.start(); },
  unmount() { roof?.stop(); roof = null; },
  onBack() { void router.go('map',{}, { dir:'right' }); },
  busy:() => !!(roof?.grip || roof?.studio?.paper.live || roof?.tag?.paper.live),
  breakBusy:() => !!(roof?.grip || roof?.studio?.paper.live || roof?.tag?.paper.live),
  get _roof() { return roof; },
};
export default screen;
