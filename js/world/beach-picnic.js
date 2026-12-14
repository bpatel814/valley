import { TOYS } from '../data/people.js';
import settings from '../state/settings.js';
import progress from '../state/progress.js';
import speech from '../audio/speech.js';
import sfx from '../audio/sfx.js';
import { paintWayBack } from './way-back.js';
import { shareMilk } from './family-christmas.js';

const base = 'assets/art/final/hide/picnic-';
const snacks = [['berry','strawberry'],['biscuit','fish biscuit'],['melon','watermelon']];
const guests = [['cat','chellar'],['kitty','unicorn-kitty'],['bear','bear']];
const toy = id => TOYS.find(item => item.id === id);
function sprite(file) {
  const el = document.createElement('img');
  el.src = file; el.alt = ''; el.draggable = false;
  return el;
}
function control(label, cls, activate) {
  const el = document.createElement('button');
  el.type = 'button'; el.className = cls; el.setAttribute('aria-label',label);
  el.addEventListener('click',activate);
  return el;
}
function say(key) {
  if (!settings.get().muted && speech.isUnlocked()) return speech.say(key);
}
export function openPicnic(host, back, packSnack) {
  const view = document.createElement('section');
  view.className = 'beach-picnic';
  view.setAttribute('aria-label','A beach picnic with my toys');
  const blanket = sprite(base+'blanket.webp'); blanket.className = 'picnic-blanket';
  const friends = document.createElement('div'); friends.className = 'picnic-guests';
  const tray = document.createElement('div'); tray.className = 'picnic-snacks';
  const shells = document.createElement('div'); shells.className = 'picnic-shells';
  const allMeals = () => (progress.get().journey?.keepsakes || []).filter(x=>x.kind==='beach-picnic');
  const party = new Map();
  let chosen = 'berry';
  let servings = new Map();
  let pending = false;
  let mealId;
  let replay;
  let carry;
  let invited = false;
  const live = () => view.isConnected;
  function showShells() {
    shells.replaceChildren();
    const n=allMeals().length;
    shells.setAttribute('aria-label',n+' picnic shells collected');
    for(let i=0;i<Math.min(n,7);i++)shells.append(sprite(base+'shell.webp'));
  }
  function choose(id) {
    chosen=id;
    for(const button of tray.querySelectorAll('[data-snack]'))button.setAttribute('aria-pressed',String(button.dataset.snack===id));
  }
  function start() {
    mealId = 'picnic-'+(globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
    servings=new Map(); replay.hidden=true; tray.hidden=false;
    view.querySelector('.milk-tray')?.remove();
    view.querySelector('.shore-packed')?.remove();
    for (const [id,toyId] of guests) {
      const el=party.get(id);
      el.dataset.fed='false';
      el.replaceChildren(sprite(toy(toyId).art));
      el.setAttribute('aria-label','Give a snack to '+toy(toyId).name);
    }
    choose(snacks[allMeals().length%snacks.length][0]); showShells(); say('beach_picnic_choose');
  }
  async function feed(id,toyId) {
    const el=party.get(id);
    if(carry || !live())return;
    if(servings.has(id)) {
      sfx.play(id==='cat'?'purr':'giggle');
      return;
    }
    if(pending)return;
    servings.set(id,chosen);
    el.dataset.fed='true';
    el.firstElementChild.src=base+id+'.webp';
    const bite=sprite(base+chosen+'.webp'); bite.className='picnic-bite'; el.append(bite);
    if(id==='cat' && packSnack) {
      // One for Chellar, one to take along. Leave her choice visible while
      // she serves the others, without adding another button or another task.
      packSnack(chosen);
      const packed=document.createElement('span');
      packed.className='shore-packed';
      packed.append(sprite('assets/art/final/riverlight/basket.webp'),sprite(base+chosen+'.webp'));
      view.append(packed);
    }
    el.setAttribute('aria-label','Greet '+toy(toyId).name);
    sfx.play(id==='cat'?'purr':id==='bear'?'giggle':'chime');
    if(servings.size<guests.length) { say('beach_picnic_yum'); return; }
    pending=true;
    let shellLine;
    try {
      const order=guests.map(([k])=>servings.get(k)).join('-');
      await progress.recordPlay('beach-picnic',order,mealId);
      if(live()) {showShells();sfx.play('twinkle');shellLine=say('beach_picnic_shell');}
    } finally {
      pending=false;
      if(live()){
        tray.hidden=true;replay.hidden=false;
        const dessert = shareMilk(view, [
          { el:party.get('bear'), name:'Bear', x:.62, y:.39, align:1 },
          { el:party.get('kitty'), name:'Unicorn Kitty', x:.34, y:.47, align:1 },
        ]);
        // Leave the shell line intact. No late question if she's already sharing.
        dessert.addEventListener('pointerdown', () => { invited = true; }, { once:true });
        shellLine?.then(() => {
          if (invited || !dessert.isConnected || document.hidden || speech.isSpeaking()) return;
          invited = true;
          void say('milk_picnic');
        });
      }
    }
  }
  for(const [id,toyId] of guests) {
    const el=control('Give a snack to '+toy(toyId).name,'picnic-guest',()=>void feed(id,toyId));
    el.dataset.guest=id;friends.append(el);party.set(id,el);
  }
  for(const [id,name] of snacks) {
    const el=control('Choose the '+name,'picnic-snack',()=>{if(!carry){choose(id);sfx.play('tap');}});
    el.dataset.snack=id;el.append(sprite(base+'plate.webp'),sprite(base+id+'.webp'));tray.append(el);
    // The first finger may be resting on the glass. Whichever finger (or
    // pen) actually moves carries this bite until it lets go.
    const starts=new Map();
    el.addEventListener('pointerdown',e=>{
      if(e.button>0||carry)return;
      starts.set(e.pointerId,[e.clientX,e.clientY]);
      try { el.setPointerCapture?.(e.pointerId); } catch { /* the finger has already lifted */ }
    });
    el.addEventListener('pointermove',e=>{
      const start=starts.get(e.pointerId);
      if(!start || (carry && carry.pointer!==e.pointerId))return;
      const dx=e.clientX-start[0],dy=e.clientY-start[1];
      if(!carry) {
        if(Math.hypot(dx,dy)<9)return;
        carry={pointer:e.pointerId};choose(id);el.classList.add('is-carrying');
      }
      el.lastElementChild.style.translate=dx+'px '+dy+'px';
    });
    function release(e) {
      if(!starts.delete(e.pointerId) || carry?.pointer!==e.pointerId)return;
      carry=null;el.classList.remove('is-carrying');el.lastElementChild.style.translate='';
      if(e.type!=='pointerup')return;
      const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-guest]');
      if(target && friends.contains(target)) {
        const [key,toyId]=guests.find(([k])=>k===target.dataset.guest);
        void feed(key,toyId);
      }
    }
    el.addEventListener('pointerup',release);
    el.addEventListener('pointercancel',release);
    el.addEventListener('lostpointercapture',release);
  }
  replay=control('Pack another picnic','picnic-repeat',start);
  replay.append(sprite(base+'shell.webp'));
  // Dec 11: the one way back from the picnic is the doorway, showing the cat game's
  // own door (her cat in its basket); the valley doorway steps aside meanwhile.
  const leave=paintWayBack(control('Back to beach hide and seek','picnic-back',back),'cat');
  view.append(blanket,friends,tray,shells,replay,leave);
  host.append(view);start();
  return ()=>view.remove();
}
