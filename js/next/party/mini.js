// The party as it stands on the home page: a small stage on the path in front of her shop,
// with the same empty places as the yard, and her own things in the ones she has filled.
import { pictureOf } from '../entry.js';
import { personPose } from '../../data/people.js';
import { PARTIES, needsOf, isReady } from './plan.js';
import { thing, letterSVG, BAND } from './things.js';

const ART = 'assets/art/final/', P = ART + 'next/party/';
const PENCIL = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 52 17 36 44 9q4-4 8 0l3 3q4 4 0 8L28 47Z" fill="#ffd34d" stroke="#5a3a2c" stroke-width="5" stroke-linejoin="round"/><path d="m12 52 5-16 11 11Z" fill="#fff3dc" stroke="#5a3a2c" stroke-width="5" stroke-linejoin="round"/></svg>';
const CLOTH = ['#ff8fa8', '#ffd34d', '#7fd08a', '#8fb8ff'];
const EMPTY = {
  kite: '<svg class="npm-ghost" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 5 93 46 50 93 7 46Z"/><path d="M50 5V93M7 46Q50 14 93 46" fill="none"/></svg>',
  cone: '<svg class="npm-ghost" viewBox="0 0 100 100" aria-hidden="true"><path d="M34 58 50 99 66 58Z"/><circle cx="50" cy="40" r="24"/></svg>',
  bag: '<svg class="npm-ghost" viewBox="0 0 100 100" aria-hidden="true"><path d="M18 34H82V96H18Z"/><path class="is-open" d="M34 34C34 6 66 6 66 34"/></svg>',
  cake: '<svg class="npm-ghost" viewBox="0 0 100 100" aria-hidden="true"><path d="M12 56H88V96H12Z"/><path d="M50 54V28"/><circle cx="50" cy="18" r="6"/></svg>',
};
const span = cls => { const el = document.createElement('span'); el.className = cls; return el; };
const drawing = html => { const el = span('npm-empty'); el.innerHTML = html; return el; };

/** One spot on the small stage, filled or not. */
function fill(id, kind, made) {
  if (kind === 'tune') { const row = span('npm-row'); for (const who of made ? made.beats.map(b => b.who) : ['', '', '', '', '']) { const l = span('npm-lantern' + (who ? ' is-lit' : '')); if (who) l.style.setProperty('--who', BAND[who]); l.append(pictureOf(P + 'lantern.webp'), document.createElement('b')); row.append(l); } return row; }
  if (kind === 'picture' && id === 'newyear') { const r = span('npm-rocket'), in_ = span('npm-panel'); in_.append(made ? thing('picture', made) : drawing(PENCIL)); r.append(pictureOf(P + 'rocket.webp'), in_); return r; }
  if (kind === 'word' && id === 'uttarayan') { const row = span('npm-flags'); CLOTH.forEach((c, i) => { const f = span('npm-flag' + (made ? '' : ' is-blank')); f.style.setProperty('--cloth', c); if (made) f.innerHTML = letterSVG(made.letters[i], i, '#5a2f22'); else if (!i) f.innerHTML = PENCIL; row.append(f); }); return row; }
  if (kind === 'word' && id === 'chellar') { const el = span('npm-box'), row = span('npm-letters'); if (made) row.innerHTML = made.letters.map((l, i) => `<i>${letterSVG(l, i)}</i>`).join(''); else row.innerHTML = PENCIL; el.append(pictureOf(P + 'box.webp'), row); return el; }
  if (kind === 'word' && !made) { const el = span('npm-banner'); el.append(pictureOf(P + 'banner.webp'), drawing(PENCIL)); return el; }
  return made ? thing(kind, made) : drawing(EMPTY[kind === 'picture' ? 'cake' : kind]);
}
const HOST = { chellar: () => pictureOf(ART + 'stories/black-cat.webp', 'npm-host'), uttarayan: () => pictureOf(personPose('dada', 'kite-spool'), 'npm-host'), newyear: () => pictureOf(personPose('daddy', 'looking'), 'npm-host'), bear: () => pictureOf(P + 'bear-asleep.webp', 'npm-host') };

export function miniParty(now) {
  const el = span('npm'); el.dataset.party = now.id; el.classList.toggle('is-ready', isReady(now) && !now.held); el.classList.toggle('is-held', !!now.held);
  // Balloons that sway, flags, and candy posts: a party at first sight, even as small as a thumb.
  el.append(pictureOf(P + 'balloons.webp', 'npm-balloons'), pictureOf(P + 'balloons.webp', 'npm-balloons is-right'), pictureOf(P + 'stage.webp', 'npm-stage'), HOST[now.id]());
  for (const { kind } of needsOf(now.id)) { const spot = span('npm-spot npm-spot--' + kind); spot.dataset.kind = kind; spot.classList.toggle('is-empty', !now.made[kind]); spot.append(fill(now.id, kind, now.made[kind])); if (kind === 'bag' && now.made.bag && !now.held) { const eyes = span('npm-eyes'); eyes.append(document.createElement('i'), document.createElement('i')); spot.append(eyes); } el.append(spot); } // somebody has climbed into the present
  return el;
}
export const labelOf = now => PARTIES[now.id].label;
