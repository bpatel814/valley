import { TOYS } from '../data/people.js';
import settings from '../state/settings.js';
import progress from '../state/progress.js';
import speech from '../audio/speech.js';
import sfx from '../audio/sfx.js';
import { paintWayBack } from './way-back.js';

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
  if (!settings.get().muted && speech.isUnlocked()) void speech.say(key);
}
export function openPicnic(host, back) {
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
  let suppress = false;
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
    if(servings.has(id)) {
      sfx.play(id==='cat'?'purr':'giggle');
      return;
    }
    if(pending)return;
    servings.set(id,chosen);
    el.dataset.fed='true';
    el.firstElementChild.src=base+id+'.webp';
    const bite=sprite(base+chosen+'.webp'); bite.className='picnic-bite'; el.append(bite);
    el.setAttribute('aria-label','Greet '+toy(toyId).name);
    sfx.play(id==='cat'?'purr':id==='bear'?'giggle':'chime');
    if(servings.size<guests.length) { say('beach_picnic_yum'); return; }
    pending=true;
    try {
      const order=guests.map(([k])=>servings.get(k)).join('-');
      await progress.recordPlay('beach-picnic',order,mealId);
      if(live()) {showShells();sfx.play('twinkle');say('beach_picnic_shell');}
    } finally {
      pending=false;
      if(live()){tray.hidden=true;replay.hidden=false;}
    }
  }
  for(const [id,toyId] of guests) {
    const el=control('Give a snack to '+toy(toyId).name,'picnic-guest',()=>void feed(id,toyId));
    el.dataset.guest=id;friends.append(el);party.set(id,el);
  }
  for(const [id,name] of snacks) {
    const el=control('Choose the '+name,'picnic-snack',()=>{if(!suppress){choose(id);sfx.play('tap');}});
    el.dataset.snack=id;el.append(sprite(base+'plate.webp'),sprite(base+id+'.webp'));tray.append(el);
    let startAt=null;
    el.addEventListener('pointerdown',e=>{
      if(e.button>0||e.isPrimary===false)return;
      choose(id);startAt=[e.clientX,e.clientY];el.setPointerCapture?.(e.pointerId);
    });
    el.addEventListener('pointermove',e=>{
      if(startAt)el.lastElementChild.style.translate=(e.clientX-startAt[0])+'px '+(e.clientY-startAt[1])+'px';
    });
    el.addEventListener('pointercancel',()=>{el.lastElementChild.style.translate='';startAt=null;});
    el.addEventListener('pointerup',e=>{
      if(!startAt)return;
      const moved=Math.hypot(e.clientX-startAt[0],e.clientY-startAt[1])>9;
      startAt=null;el.lastElementChild.style.translate='';
      const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-guest]');
      if(moved && target && friends.contains(target)) {
        suppress=true;setTimeout(()=>{suppress=false;},0);
        const [key,toyId]=guests.find(([k])=>k===target.dataset.guest);
        void feed(key,toyId);
      }
    });
  }
  replay=control('Pack another picnic','picnic-repeat',start);
  replay.append(sprite(base+'shell.webp'));
  // Dec 11: the one way back from the picnic is the doorway, showing the beach where
  // hide and seek waits; the valley doorway steps aside meanwhile (css/way-back.css).
  const leave=paintWayBack(control('Back to beach hide and seek','picnic-back',back),'beach');
  view.append(blanket,friends,tray,shells,replay,leave);
  host.append(view);start();
  return ()=>view.remove();
}
