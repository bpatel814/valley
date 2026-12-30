import { BUNNY } from '../tinu.js';

const snow = 'gags/more/snow/', dog = 'gags/plays/dog';
const pose = (name, rest, reach, laugh, busy, snack) => ({ name, rest, reach, laugh, busy, snack });
export const friends = {
  tinu: pose(BUNNY, snow+'ears2', snow+'ears4', snow+'ears5', snow+'ears1'),
  bear: pose('Bear', 'riverlight/bear-sit', 'riverlight/bear-reach', 'riverlight/bear-laugh', 'riverlight/bear-sleep6'),
  chellar: pose('Chellar', 'next/rangoli/chellar-sit', 'next/rangoli/chellar-reach', 'riverlight/cat-laugh', 'riverlight/cat-sleep6'),
  puppy: pose('Puppy', dog+'3', dog+'1', dog+'4', dog+'3', 'next/shop/cookie'),
  penguin: pose('Penguin', snow+'roll1', snow+'roll2', snow+'roll2', snow+'roll1', 'next/shop/fish'),
  squirrel: pose('Squirrel', snow+'pine1', snow+'pine2', snow+'pine5', snow+'pine5', snow+'pine6'),
};
export const girl = 'next/kites/rayna-watch', smile = 'next/green/play', laugh = 'people/rayna/kite-cheer';
export const bunny = { sit:'next/green/tinu-sit', run:'next/green/tinu-run', wave:'next/green/tinu-wave' };
export const goodbye = {
  bear:friends.bear.reach, puppy:dog+'2', tinu:bunny.wave, penguin:friends.penguin.reach,
  chellar:'riverlight/cat-reach', squirrel:snow+'pine3',
};
export const strides = [1,2,3,4].map(i => bunny.run+i);
export const wave = 'next/clinic/hand', ball = 'next/till/toy-ball', hand = 'ui/hand';
export const bush = 'family-home/bush', ears = snow+'ears4';
export const src = id => 'assets/art/final/' + id + '.webp';
export function picture(id, style = {}) {
  const el = new Image();
  el.src = src(id); el.alt = ''; el.draggable = false;
  Object.assign(el.style, { position:'absolute', inset:'0', width:'100%', height:'100%',
    pointerEvents:'none', objectFit:'contain', objectPosition:'50% 100%' }, style);
  return el;
}
export const ready = async (...ids) => {
  try {
    await Promise.all(ids.map(id => picture(id).decode()));
    return true;
  } catch { return false; }
};

// A missing cutout keeps only that friend at home. Never put a broken
// invitation in front of a finished drawing, even in a partial offline pack.
export async function gather() {
  const faces = new Set(), waving = new Set();
  const add = async ([id, { name, ...poses }]) => {
    if (await ready(...Object.values(poses).filter(Boolean))) faces.add(id);
  };
  const [base, play, rabbit, run] = await Promise.all([
    ready(ball, girl, laugh, wave, hand), ready(smile), ready(...Object.values(bunny)), ready(...strides),
    ...Object.entries(friends).map(add),
    ...Object.entries(goodbye).map(async ([id,pose])=>{ if (await ready(pose)) waving.add(id); })
  ]);
  return base && faces.has('puppy') && faces.size >= 4 ? { faces, play, bunny:rabbit, run, waving } : null;
}

export function button(label) {
  const el = document.createElement('button');
  el.type = 'button'; el.setAttribute('aria-label', label);
  Object.assign(el.style, { position:'absolute', padding:'0', margin:'0', border:'0', background:'none',
    boxShadow:'none', cursor:'pointer', touchAction:'none', WebkitTapHighlightColor:'transparent' });
  return el;
}
export function place(el, x, foot, width, height = width) {
  Object.assign(el.style, { left:(x - width/2)+'px', top:(foot-height)+'px', width:width+'px', height:height+'px' });
}
