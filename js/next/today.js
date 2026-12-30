// today.js - for the grown-up: what she did today in the new Valley, in plain sentences, read
// from what the rooms already save with a date on it. Nothing is counted that is not there and
// nothing is written. The old rooms' tally is js/parent/today-tally.js.
import db from '../state/db.js';
import { listed, localDay } from './growth.js';
import { pictureById } from './along/pictures.js';
import { ROAD_SAVE, ROAD_WAYS, crossings } from './day/road.js';
import { cardWord } from './words/showable.js';
import { SHOP_DAY, projectedShop } from './business/save-day.js';
import { restoredShop } from './shop/save.js';

const PEOPLE = { ba: 'Ba', dada: 'Dada', daddy: 'Daddy', mama: 'Mama', veer: 'Veer', hiralba: 'Hiralba', ishan: 'Ishan', bear: 'Bear', chellar: 'Chellar' };
const WAYS = { gap: 'a bridge', wall: 'a way up a wall', rain: 'a cover from the rain', wind: 'a kite', dark: 'light in a tunnel', cart: 'a wheel for a cart', door: 'a name on a door' };
const TALES = { birthday: 'the birthday', doorway: 'Daddy in the doorway', glasses: 'the lost glasses', rain: 'the rain', rocket: 'Ba and the rocket' };
const list = value => (Array.isArray(value) ? value : []);
const only = values => [...new Set(values.filter(Boolean))];
const times = n => n === 1 ? '' : n === 2 ? ' twice' : ` ${n} times`;
const some = (n, one, many = one + 's') => n === 1 ? `${/^[aeiou]/.test(one) ? 'an' : 'a'} ${one}` : `${n} ${many}`;

// Story ink stays in the story box. Date the writing separately from the
// last stone, which can go into the sea the following day.
function mandirStories(book, today, lines) {
  const wrote = new Set(), shared = new Set(), played = [];
  function writing(page, completed) {
    if ((page?.writtenDay ?? completed) !== today) return false;
    const {word, cells} = page?.draft || {};
    if (!['RAM','SITA','SAND'].includes(word) || list(cells).length !== word.length ||
        ![...word].every((ch,i) => cells[i]?.char === ch && list(cells[i].paths).some(path => list(path).length))) return false;
    (page.together || cells.some(c => c.picked) ? shared : wrote).add(word);
    return true;
  }
  for (const [id, name] of [['stones','the bridge'],['squirrel','the squirrel']]) {
    const s = book.stories?.[id];
    if (!s) continue;
    let active = list(s.days).includes(today) || [s.firstOrder, ...list(s.latestOrders)].some(o => o?.day === today);
    for (const page of [s.first, ...list(s.last), s.now]) {
      if (page?.day === today) active = true;
      if (writing(page,page?.day)) active = true;
      if (writing(page?.extra,page?.day)) active = true;
    }
    if (writing(s.title) || writing(s.play?.inscription)) active = true;
    if (active) played.push(name);
  }
  if (played.length) lines.push(`Played the Mandir ${played.length === 1 ? 'story' : 'stories'} about ${listed(played)}.`);
  if (wrote.size) lines.push(`Wrote ${listed([...wrote])} at the Mandir.`);
  const together = [...shared].filter(word => !wrote.has(word));
  if (together.length) lines.push(`Wrote ${listed(together)} with Ba at the Mandir.`);
}

/** Pure. `rows`: the saved rows by key. -> { words, lines } */
export function newToday(rows = {}, today = localDay(Date.now())) {
  const now = item => Number(item?.at) > 0 && localDay(Number(item.at)) === today, row = key => (rows[key] && typeof rows[key] === 'object' ? rows[key] : {}), lines = [];
  const words = Object.entries(row('next:writing:v1').words || {}).filter(([word, w]) =>
    cardWord(word) && [w?.first, ...list(w?.recent)].some(e => e?.day === today)).map(([word]) => word);
  if (words.length) lines.push(`Wrote ${listed(words)}.`);
  const made = Object.entries(row('next:draw-along:v1').made || {}).filter(([, l]) => list(l).some(now)).map(([id]) => id === 'own' ? 'a picture of her own' : pictureById(id) && `${/^[aeiou]/i.test(pictureById(id).label) ? 'an' : 'a'} ${pictureById(id).label}`);
  if (only(made).length) lines.push(`Drew ${listed(only(made))}.`);
  const ways = only([...list(row('next:draw:v1').kept).filter(now).map(k => WAYS[k.act]),
    ...crossings(row(ROAD_SAVE), now).map(k => ROAD_WAYS[k.stop])]);
  if (ways.length) lines.push(`Drew what Bear needed: ${listed(ways)}.`);
  const road = row(ROAD_SAVE);
  const tried = only([...list(road.archive), ...list(road.goes?.recent)]
    .filter(e => e?.type === 'go' && e.miss === true && e.day === today &&
      !e.tap && !e.scribble && e.why !== 'knot' && Number.isInteger(e.stop))
    .map(e => ROAD_WAYS[e.stop]).filter(way => !ways.includes(way)));
  if (tried.length) lines.push(`Worked on ${listed(tried)} with Bear.`);
  if (list(row('next:draw:v1').kept).some(k => k.act === 'chase' && now(k))) lines.push('Ran away from Daddy along her own line, and wound him up in her loops.');
  const shop = rows[SHOP_DAY] ? projectedShop(restoredShop(row('next:shop')),rows[SHOP_DAY]) : row('next:shop');
  const bags = list(shop.bags).filter(now), who = only(bags.map(b => PEOPLE[b.who]));
  if (bags.length) lines.push(`Packed ${some(bags.length, 'bag')} in her shop, for ${listed(who)}.`);
  const sums = list(row('next:shop-numbers:v1').log).filter(e => now(e) && e.skill !== 'list' && e.skill !== 'price'), first = sums.filter(e => !e.missed && !e.shown).length;
  if (sums.length) lines.push(`Worked out ${some(sums.length, 'number job')} in the shop, ${first === sums.length ? (first === 1 ? 'right first time' : 'all right first time') : `${first || 'none'} right first time`}.`);
  const paid = list(row('next:shop-numbers:v1').log).filter(e => now(e) && e.skill === 'price').length; if (paid) lines.push(`Put the right coins in the drawer${times(paid)}.`);
  const toys = list(row('next:till:v1').toys).filter(now).length; if (toys) lines.push(`Brought ${some(toys, 'toy')} to life at the toy machine.`);
  const fires = list(row('next:fire:v1').kept).filter(now).length; if (fires) lines.push(`Put out ${some(fires, 'fire')} with the elephant engine.`);
  const thieves = list(row('next:cat-mystery:v1').caught).filter(now).length; if (thieves) lines.push(`Caught the cookie thief${times(thieves)}.`);
  const tales = Object.entries(row('next:stories:v1').pages || {}).filter(([id, p]) => TALES[id] && list(p).some(now)).map(([id]) => TALES[id]); if (tales.length) lines.push(`Told a story: ${listed(tales)}.`);
  const home = list(row('next:caterpillar:v1').flock).filter(now).length; if (home) lines.push(`Walked the caterpillar all the way home${times(home)}.`);
  const rides = row('next:paint-stars:v1').log; if (rides?.day === today && rides.rides) lines.push(`Drew ${some(rides.rides, 'ride')} to the stars in Paint${rides.best > 1 ? `, up to ${rides.best} stars with one line` : ''}.`);
  const rangoli = list(row('next:rangoli:v1').kept).filter(now).length; if (rangoli) lines.push(`Made ${some(rangoli, 'rangoli', 'rangolis')} on Ba’s step.`);
  const party = row('next:party:v1'); if ([party.now?.held, party.also?.held, ...list(party.past).map(p => p?.day)].includes(today)) lines.push('Gave a party.');
  mandirStories(row('next:story-box:v1'),today,lines);
  if (Object.values(row('next:tinu:v1').played || {}).includes(today)) lines.push('Played the ball game.');
  const kite = row('next:kites:v1').days?.[today];
  if (kite?.air > 0) lines.push('Flew a kite.');
  else if (kite?.made > 0) lines.push('Made a kite.');
  const prayer = row('next:mandir:v1').today;
  if (prayer?.day === today) {
    if (['closing','done'].includes(prayer.stage)) lines.push('Did aarti.');
    else if (prayer.circles > 0 || list(prayer.lit).length || list(prayer.arc).length > 1) lines.push('Started aarti.');
  }
  return { words, lines };
}

const KEYS = ['next:writing:v1', 'next:draw-along:v1', 'next:draw:v1', ROAD_SAVE, 'next:shop', SHOP_DAY, 'next:shop-numbers:v1', 'next:till:v1', 'next:fire:v1', 'next:cat-mystery:v1', 'next:stories:v1', 'next:caterpillar:v1', 'next:rangoli:v1', 'next:party:v1', 'next:paint-stars:v1',
  'next:story-box:v1','next:tinu:v1','next:kites:v1','next:mandir:v1'];
export async function gatherToday({ io = db, today } = {}) {
  const rows = {}; await Promise.all(KEYS.map(async key => { try { rows[key] = await io.get('kv', key); } catch { /* one unreadable row hides only itself */ } }));
  return newToday(rows, today);
}
