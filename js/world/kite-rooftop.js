import { PEOPLE, personPose } from '../data/people.js';
import { iconSVG } from './router.js';
import progress from '../state/progress.js';
import sfx from '../audio/sfx.js';
import { seasonNow } from '../data/season.js';

const art = 'assets/art/final/';
export const kiteArt = art + 'marks/kite.webp';
const butterflies = art + 'characters/butterfly_open.webp';
const ribbon = art + 'stories/ribbon.webp';
const colors = ['marigold', 'peacock', 'rose'];
const angles = [0, 133, 290];
const winds = [
  { name:'Rising breeze', art:butterflies, stops:[[43,54],[58,37],[72,21],[86,28]] },
  { name:'A swooping ribbon', art:ribbon, stops:[[70,30],[58,48],[40,56],[26,36],[43,23]] },
  { name:'Round the sun', art:art+'home/sun.webp', stops:[[48,23],[66,20],[74,40],[54,53],[39,37],[48,23]] },
];
const rows = () => progress.get().journey?.keepsakes || [];
function node(tag, cls) {
  const el = document.createElement(tag);
  el.className = cls;
  return el;
}
function image(src, cls = '') {
  const el = node('img', cls);
  el.src = src; el.alt = ''; el.draggable = false;
  return el;
}
function button(label, cls, click) {
  const el = node('button', cls);
  el.type = 'button'; el.setAttribute('aria-label', label);
  el.addEventListener('click', click);
  return el;
}
function place(el, x, y) { el.style.left = x + '%'; el.style.top = y + '%'; }
function paper(color, tail = 0) {
  const el = node('span', 'kite-paper');
  el.style.setProperty('--kite-hue', (angles[color] || 0) + 'deg');
  el.append(image(kiteArt));
  for (let i = 0; i < tail; i++) {
    const bow = image(ribbon, 'kite-bow');
    bow.style.top = (84 + i*10) + '%'; el.append(bow);
  }
  return el;
}
function distantKites(host, date) {
  const mine = rows().filter(row => row?.season === 'uttarayan');
  const festival = date.getDate() === 14;
  const amount = Math.min(20, mine.length + (festival ? 10 : 2));
  for (let i = 0; i < amount; i++) {
    const row = mine[mine.length-1-i];
    const kite = paper(row?.kiteColor ?? i%3, row?.kiteTail ?? 0);
    kite.classList.add('kite-distant');
    kite.style.setProperty('--lean', ((i*23)%30-15)+'deg');
    place(kite, 7+(i*33)%87, 9+(i*13)%38);
    host.append(kite);
  }
}
export function paintJanuarySky(host, date = seasonNow()) {
  const sky = node('div','valley-kite-sky');
  sky.setAttribute('aria-hidden','true');
  distantKites(sky,date);
  host.append(sky);
  return sky;
}

// This is a visit to the family's roof, opened from the existing keepsake spot.
export function openKiteRoof(root, { onClose, showAlbum, date = seasonNow() }) {
  const view = node('dialog','kite-rooftop');
  view.setAttribute('aria-label','Fly kites with Dada');
  const sky = node('div','kite-flight-sky');
  distantKites(sky,date);
  const string = document.createElementNS('http://www.w3.org/2000/svg','svg');
  string.setAttribute('class','kite-cord'); string.setAttribute('viewBox','0 0 100 100');
  string.setAttribute('preserveAspectRatio','none'); string.setAttribute('aria-hidden','true');
  const line = document.createElementNS(string.namespaceURI,'path');
  const trail = document.createElementNS(string.namespaceURI,'path');
  trail.setAttribute('class','kite-flight-thread'); string.append(trail,line);
  const player = node('span','kite-player');
  const target = button('Fly to the butterfly','kite-wind-friend', () => advanceToTarget());
  const choices = node('div','kite-workbench');
  const family = node('div','kite-family');
  const dada = image(art+'people/dada/kite-spool.webp','kite-dada');
  const home = button('Back to my valley','kite-home',() => view.close());
  home.innerHTML = iconSVG('home');
  const album = showAlbum?.();
  view.append(sky, string, family, dada, target, player, choices, home);
  if (album) view.append(album);
  root.append(view); view.showModal();
  let pointer = null, flying = false, finished = false, saving = false;
  let x = 27, y = 57, stop = 0, color = 0, tail = 0, track = [];
  const savedCount = rows().filter(row => row?.season === 'uttarayan' && Number.isInteger(row.kiteColor)).length;
  let run = savedCount;
  let attempt = '', recipient = null;
  const wind = () => winds[run % winds.length];
  let hand = [19,73];
  function tieString() {
    const room = view.getBoundingClientRect(), sleeve = dada.getBoundingClientRect();
    if (room.width && sleeve.width) hand = [
      100*(sleeve.left-room.left+sleeve.width*.92)/room.width,
      100*(sleeve.top-room.top+sleeve.height*.28)/room.height,
    ];
  }
  const resize = new ResizeObserver(() => { tieString(); moveKite(x,y); });
  resize.observe(dada);
  function moveKite(nx, ny) {
    x = Math.min(93,Math.max(7,nx)); y = Math.min(67,Math.max(12,ny));
    place(player,x,y);
    line.setAttribute('d','M '+hand.join(' ')+' Q '+((x+hand[0])/2)+' '+Math.min(hand[1]+4,y+24)+' '+x+' '+y);
  }
  function drawTrack(points) {
    trail.setAttribute('d',points.map(([a,b],i) => (i?'L':'M')+a+' '+b).join(' '));
  }
  function keepPoint() {
    const last = track.at(-1);
    if (last && Math.hypot(x-last[0],y-last[1]) < 2) return;
    if (track.length >= 100) track = track.filter((_,i) => i%2 === 0);
    track.push([Math.round(x),Math.round(y)]);
    drawTrack(track);
  }
  function markPastFlights() {
    sky.querySelectorAll('button').forEach(el => el.remove());
    const past = rows().filter(row => row?.season === 'uttarayan' && row.kiteTrack?.length > 1).slice(-3);
    past.forEach((row,i) => {
      const forWhom = PEOPLE.find(p => p.id === row.kiteFor);
      const b = button('See my '+colors[row.kiteColor]+' flight'+(forWhom ? ' for '+forWhom.name : '')+' again','kite-memory-flight',() => {
        if (flying || saving) return;
        drawTrack(row.kiteTrack);
        const echo = paper(row.kiteColor,row.kiteTail);
        echo.classList.add('kite-echo'); sky.append(echo);
        const frames = row.kiteTrack.map(([a,b]) => ({left:a+'%',top:b+'%'}));
        place(echo,...row.kiteTrack.at(-1));
        if (document.documentElement.classList.contains('reduced-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches) {
          setTimeout(() => echo.remove(),1800);
        } else {
          const replay = echo.animate(frames,{duration:3200,easing:'linear'});
          replay.onfinish = () => echo.remove();
        }
        sfx.play('whoosh');
      });
      b.append(paper(row.kiteColor,row.kiteTail));
      if (forWhom) b.append(image(personPose(forWhom.id,'standing'),'kite-memory-face'));
      place(b,62+i*12,14+(i%2)*6); sky.append(b);
    });
  }
  function people() {
    family.replaceChildren();
    const cast = date.getDate() === 14 ? ['ba','hiralba','mama','daddy','veer','ishan','rayna'] : ['hiralba', ['mama','daddy','ba','veer','ishan','rayna'][run%6]];
    for (const id of cast) {
      const member = node('span','kite-relative');
      const img = image(personPose(id,id === 'hiralba' ? 'wave' : 'standing'));
      member.dataset.member = id; img.dataset.person = id; member.append(img); family.append(member);
    }
  }
  function refreshPaper() { player.replaceChildren(paper(color,tail)); }
  function options() {
    flying = false; finished = false; stop = 0; target.hidden = true;
    view.dataset.phase = 'choose'; choices.replaceChildren(); family.querySelector('.kite-treat')?.remove();
    moveKite(35,38); refreshPaper(); people(); drawTrack([]); markPastFlights();
    const pick = node('div','kite-colors');
    for (let i=0; i<colors.length; i++) {
      const b = button('Fly the '+colors[i]+' kite','kite-choice',() => {
        color = i; refreshPaper(); pick.replaceChildren();
        for (let n=0; n<3; n++) {
          const t = button('Launch with '+(n+1)+' ribbon'+(n?'s':''),'kite-choice',() => start(n+1));
          t.append(paper(color,n+1)); pick.append(t);
        }
        view.dataset.phase = 'tail'; sfx.play('place');
      });
      b.append(paper(i)); pick.append(b);
    }
    choices.append(pick);
  }
  function hint() {
    const step = wind().stops[stop];
    target.replaceChildren(image(wind().art));
    place(target,...step); target.hidden = false;
    target.setAttribute('aria-label','Fly along '+wind().name+', stop '+(stop+1));
    target.dataset.stop = String(stop);
    view.dataset.wind = String(run % winds.length);
  }
  function start(n) {
    tail = n; refreshPaper(); stop = 0; flying = true; track = []; recipient = null; keepPoint();
    attempt = 'kite-'+(globalThis.crypto?.randomUUID?.() || (Date.now()+'-'+Math.random().toString(36).slice(2)));
    view.dataset.phase = 'fly'; choices.replaceChildren(); sfx.play('whoosh'); hint();
    if (run >= winds.length) {
      const friend = PEOPLE.find(p => p.id === family.lastElementChild.dataset.member);
      const letter = button('Draw a sky picture for '+friend.name, 'kite-letter', () => {
        if (!flying) return;
        if (recipient) {
          if (track.length > 1) void land();
          return;
        }
        recipient = friend; target.hidden = true; track = []; keepPoint(); drawTrack(track);
        view.dataset.phase = 'letter'; letter.setAttribute('aria-label','Give my sky picture to '+friend.name);
        sfx.play('place');
      });
      letter.append(paper(color,tail)); family.lastElementChild.append(letter);
    }
  }
  async function land() {
    if (saving) return;
    saving = true; flying = false; finished = true; target.hidden = true;
    try {
      let row = rows().find(row => row?.season === 'uttarayan' && !Number.isInteger(row.kiteColor));
      if (!row) {
        await progress.recordPlay('kite',recipient ? 'Sky picture for '+recipient.name : wind().name,attempt);
        row = rows().find(row => row?.season === 'uttarayan' && !Number.isInteger(row.kiteColor));
      }
      if (row) await progress.decorateKite(row.id,color,tail,track,recipient?.id);
      if (!view.open) return;
      view.dataset.phase = 'land'; sfx.play('twinkle'); markPastFlights();
      family.querySelector('.kite-letter')?.remove();
      if (recipient) family.querySelector('[data-person="'+recipient.id+'"]').src = personPose(recipient.id,'cheer');
      const entered = paper(color,tail); entered.classList.add('kite-distant');
      place(entered,x,y); sky.append(entered);
      const treat = button('Share a sweet from Hiral Ba','kite-treat',() => {
        sfx.play('munch'); treat.remove();
        family.querySelector('[data-person="hiralba"]').src = personPose('hiralba','tasting');
      });
      treat.append(image(art+'family-home/mandir-prasad.webp')); family.querySelector('[data-member="hiralba"]').append(treat);
      const next = button('Choose another kite','kite-again',() => { run++; options(); });
      next.append(paper((color+1)%3,1)); choices.replaceChildren(next);
    } catch (error) {
      console.warn('Kite could not be saved',error);
      if (view.open) {
        const retry = button('Try keeping my kite again','kite-again',() => void land());
        retry.append(paper(color,tail)); choices.replaceChildren(retry);
      }
    } finally { saving = false; }
  }
  function aim(nx,ny) {
    if (!flying || finished) return;
    moveKite(nx,ny); keepPoint();
    if (recipient) return;
    const [tx,ty] = wind().stops[stop];
    const box = view.getBoundingClientRect();
    const dist = Math.hypot((x-tx)*box.width/100,(y-ty)*box.height/100);
    if (dist > Math.max(42,Math.min(box.width,box.height)*.094)) return;
    sfx.play(stop%2 ? 'ding' : 'sparkle');
    if (++stop === wind().stops.length) void land(); else hint();
  }
  function advanceToTarget() { if (flying) aim(...wind().stops[stop]); }
  function point(event) {
    const r = view.getBoundingClientRect();
    aim(100*(event.clientX-r.left)/r.width,100*(event.clientY-r.top)/r.height);
  }
  view.addEventListener('pointerdown',event => {
    if (!flying || event.button>0 || !event.isPrimary || event.target.closest('button')) return;
    pointer = event.pointerId; view.setPointerCapture(pointer); point(event);
  });
  view.addEventListener('pointermove',event => { if (event.pointerId === pointer) point(event); });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) view.addEventListener(type,event => {
    if (event.pointerId === pointer) pointer = null;
  });
  view.addEventListener('close',() => { resize.disconnect(); view.remove(); onClose?.(); },{once:true});
  options();
  return () => { if (view.open) view.close(); };
}
