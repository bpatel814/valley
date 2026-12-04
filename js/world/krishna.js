// Little Kanha for Ba and Dada's mandir: the Valley's own baby Krishna, drawn
// here in code as one character so every pose is the same child.
// Poses: 'sit' (pot in his lap), 'shh' (finger to his lips, a sly look),
// 'scoop' (butter on its way to his mouth), 'yum' (eyes shut, buttery grin),
// 'tease' (hands up by his ears, fingers spread, tongue out, eyebrows up),
// 'wink' (one hand up, a wink) and 'peek' (peeping over his pot).

const INK = '#3a2622';
const SKIN = '#6c9be0', SKIN_SHADE = '#4f7cc7', SKIN_LIGHT = '#9cc0f4';
const HAIR = '#2a2130', HAIR_LIGHT = '#4c4060';
const BUTTER = '#fffbea', BUTTER_SHADE = '#efe2bb';
const W = 3.2; // outline width in viewBox units

const DEFS = `
<defs>
  <radialGradient id="kn-skin" cx="42%" cy="35%" r="72%">
    <stop offset="0" stop-color="${SKIN_LIGHT}"/><stop offset=".55" stop-color="${SKIN}"/><stop offset="1" stop-color="${SKIN_SHADE}"/>
  </radialGradient>
  <radialGradient id="kn-face" cx="46%" cy="42%" r="64%">
    <stop offset="0" stop-color="#a9c9f7"/><stop offset=".62" stop-color="${SKIN}"/><stop offset="1" stop-color="${SKIN_SHADE}"/>
  </radialGradient>
  <linearGradient id="kn-dhoti" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffd95e"/><stop offset="1" stop-color="#eaa52a"/>
  </linearGradient>
  <radialGradient id="kn-pot" cx="38%" cy="35%" r="70%">
    <stop offset="0" stop-color="#e8915a"/><stop offset=".6" stop-color="#c4653a"/><stop offset="1" stop-color="#9c4a28"/>
  </radialGradient>
  <linearGradient id="kn-gold" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffe794"/><stop offset="1" stop-color="#c48a26"/>
  </linearGradient>
  <linearGradient id="kn-feather" x1="0" y1="1" x2="0" y2="0">
    <stop offset="0" stop-color="#2f8f4c"/><stop offset=".55" stop-color="#47b878"/><stop offset="1" stop-color="#2aa0a0"/>
  </linearGradient>
  <radialGradient id="kn-hair" cx="45%" cy="30%" r="75%">
    <stop offset="0" stop-color="${HAIR_LIGHT}"/><stop offset=".5" stop-color="${HAIR}"/><stop offset="1" stop-color="#1c1622"/>
  </radialGradient>
</defs>`;

// Peacock feather standing up from the topknot, its eye facing us.
function feather() {
  return `<g class="kn-feather">
    <path d="M121 40 C121 30 122 20 124 8" fill="none" stroke="#7c8f3a" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M124 2 C140 4 148 18 144 30 C140 40 130 44 122 44 C112 44 104 38 102 28 C100 14 110 2 124 2Z" fill="url(#kn-feather)" stroke="${INK}" stroke-width="${W * .8}" stroke-linejoin="round"/>
    <path d="M106 32 L100 38 M140 34 L147 39 M110 38 L106 45 M136 40 L140 46" stroke="#3aa36a" stroke-width="2" stroke-linecap="round"/>
    <ellipse cx="123" cy="22" rx="13" ry="14" fill="#f1c95a"/>
    <ellipse cx="123" cy="23" rx="9.6" ry="10.4" fill="#1d9a96"/>
    <ellipse cx="123" cy="24" rx="5.8" ry="6.4" fill="#24418f"/>
    <ellipse cx="121" cy="22" rx="1.8" ry="2.4" fill="#cfe9ff" opacity=".85"/>
  </g>`;
}

function pot(x, y, s = 1) {
  return `<g class="kn-pot" transform="translate(${x} ${y}) scale(${s})">
    <path d="M-28 -8 C-36 6 -34 26 -18 34 C-6 40 6 40 18 34 C34 26 36 6 28 -8 Z" fill="url(#kn-pot)" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/>
    <path d="M-22 6 C-18 16 -10 20 0 20" fill="none" stroke="#f3ae80" stroke-width="3" stroke-linecap="round" opacity=".7"/>
    <path d="M-20 -14 L20 -14 L26 -8 L-26 -8 Z" fill="#d9783f" stroke="${INK}" stroke-width="${W * .9}" stroke-linejoin="round"/>
    <path d="M-30 6 C-12 14 12 14 30 6" fill="none" stroke="#e0453f" stroke-width="5" stroke-linecap="round"/>
    <path d="M-30 6 C-12 14 12 14 30 6" fill="none" stroke="#ffd24a" stroke-width="1.6" stroke-dasharray="2 4" stroke-linecap="round"/>
    <path d="M-19 -13 C-22 -24 -10 -30 -2 -26 C4 -34 18 -28 16 -18 C22 -16 22 -12 19 -12 Z" fill="${BUTTER}" stroke="${INK}" stroke-width="${W * .8}" stroke-linejoin="round"/>
    <path d="M-8 -20 C-4 -23 2 -22 4 -19" fill="none" stroke="${BUTTER_SHADE}" stroke-width="2.4" stroke-linecap="round"/>
  </g>`;
}

// A resting hand: a soft mitten.
function mitten(x, y, rot, flip = false) {
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${flip ? -1 : 1} 1)">
    <path d="M-10 -6 C-12 -14 -2 -17 4 -14 C10 -16 14 -10 12 -4 C14 2 10 9 2 10 C-6 11 -12 6 -10 -6Z" fill="url(#kn-skin)" stroke="${INK}" stroke-width="${W * .85}" stroke-linejoin="round"/>
    <path d="M-3 -12 L-2 -5 M3 -13 L3 -6" stroke="${INK}" stroke-width="1.4" stroke-linecap="round" opacity=".55"/>
  </g>`;
}

// An open hand, palm toward us, fingers spread upward and the thumb toward his ear.
function openHand(x, y, rot, flip = false) {
  const fingers = [[-9, -17, -20, 9.5], [-2, -20, -6, 10.5], [6, -19, 9, 10], [12, -13, 26, 8.5]]
    .map(([fx, fy, r, len]) => `<ellipse cx="${fx}" cy="${fy}" rx="4.4" ry="${len}" transform="rotate(${r} ${fx} ${fy + 7})" fill="url(#kn-skin)" stroke="${INK}" stroke-width="${W * .72}"/>`).join('');
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${flip ? -1 : 1} 1)"><g class="kn-hand">
    ${fingers}
    <ellipse cx="-15" cy="2" rx="4.2" ry="8.5" transform="rotate(-50 -15 2)" fill="url(#kn-skin)" stroke="${INK}" stroke-width="${W * .72}"/>
    <ellipse cx="0" cy="0" rx="13" ry="12" fill="url(#kn-skin)" stroke="${INK}" stroke-width="${W * .85}"/>
    <ellipse cx="0" cy="0" rx="11.4" ry="10.4" fill="url(#kn-skin)"/>
    <path d="M-5 3 Q0 7 6 3" fill="none" stroke="${SKIN_SHADE}" stroke-width="1.6" stroke-linecap="round"/>
  </g></g>`;
}

// Index finger up at his lips for "shh".
function shhHand(x, y) {
  return `<g transform="translate(${x} ${y})">
    <ellipse cx="0" cy="-23" rx="4.4" ry="14" fill="url(#kn-skin)" stroke="${INK}" stroke-width="${W * .72}"/>
    <path d="M-12 -4 C-14 -12 -6 -14 0 -11 C8 -13 13 -8 12 0 C12 8 6 12 -2 12 C-10 12 -13 4 -12 -4Z" fill="url(#kn-skin)" stroke="${INK}" stroke-width="${W * .85}" stroke-linejoin="round"/>
    <path d="M-6 -4 Q0 -1 7 -4 M-6 2 Q0 5 7 2" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round" opacity=".55"/>
  </g>`;
}

function arm(d) {
  return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="${SKIN}" stroke-width="11.6" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function bangle(x, y, r = 0) {
  return `<ellipse cx="${x}" cy="${y}" rx="8" ry="3.2" transform="rotate(${r} ${x} ${y})" fill="url(#kn-gold)" stroke="${INK}" stroke-width="1.6"/>`;
}

function eye(cx, cy, { lid = 0, look = 0, up = 0 } = {}) {
  // lid: 0 open .. 1 half closed (cheeky). look: pupil shift in x. up: pupil shift in y.
  const top = cy - 14 + lid * 9;
  return `<g class="kn-eye">
    <path d="M${cx - 11} ${cy} C${cx - 11} ${top} ${cx + 11} ${top} ${cx + 11} ${cy} C${cx + 11} ${cy + 15} ${cx - 11} ${cy + 15} ${cx - 11} ${cy}Z" fill="#fffdf6" stroke="${INK}" stroke-width="2"/>
    <clipPath id="kn-eye-${cx}"><path d="M${cx - 11} ${cy} C${cx - 11} ${top} ${cx + 11} ${top} ${cx + 11} ${cy} C${cx + 11} ${cy + 15} ${cx - 11} ${cy + 15} ${cx - 11} ${cy}Z"/></clipPath>
    <g clip-path="url(#kn-eye-${cx})">
      <circle cx="${cx + look}" cy="${cy + 2 + up}" r="9" fill="#7a4325"/>
      <circle cx="${cx + look}" cy="${cy + 2 + up}" r="5.6" fill="#22161a"/>
      <circle cx="${cx + look + 3}" cy="${cy - 2 + up}" r="3" fill="#fff"/>
      <circle cx="${cx + look - 3}" cy="${cy + 6 + up}" r="1.4" fill="#fff" opacity=".85"/>
    </g>
    <path d="M${cx - 12} ${cy + 1} C${cx - 11} ${top - 1} ${cx + 11} ${top - 1} ${cx + 12} ${cy + 1}" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>
  </g>`;
}

function eyes(look) {
  const happy = (cx) => `<path d="M${cx - 10} 120 Q${cx} 107 ${cx + 10} 120" fill="none" stroke="${INK}" stroke-width="3.8" stroke-linecap="round"/>`;
  if (look === 'happy') return happy(99) + happy(141);
  if (look === 'wink') return eye(99, 118) + happy(141);
  if (look === 'sly') return eye(99, 118, { lid: .55, look: 4 }) + eye(141, 118, { lid: .55, look: 4 });
  if (look === 'cheeky') return eye(99, 118, { lid: .2, look: 2 }) + eye(141, 118, { lid: .2, look: 2 });
  if (look === 'up') return eye(99, 118, { up: -3, look: 1 }) + eye(141, 118, { up: -3, look: 1 });
  return eye(99, 118) + eye(141, 118);
}

function brows(kind) {
  if (kind === 'raised') return `<path d="M86 96 Q98 86 110 94" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M130 94 Q142 86 154 96" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>`;
  if (kind === 'sly') return `<path d="M86 101 Q98 97 110 100" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M130 97 Q142 88 154 95" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>`;
  return `<path d="M87 100 Q98 94 109 99" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M131 99 Q142 94 153 100" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
}

function mouth(kind) {
  if (kind === 'o') return `<ellipse cx="120" cy="147" rx="6.5" ry="7.5" fill="#8c2f3f" stroke="${INK}" stroke-width="2.6"/>
    <ellipse cx="120" cy="150" rx="3.6" ry="2.8" fill="#ef8aa0"/>`;
  if (kind === 'tongue') return `<path d="M106 141 Q120 154 134 141 Q120 147 106 141Z" fill="#8c2f3f" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
    <path class="kn-tongue" d="M113 145 C112 160 128 161 127 145 Z" fill="#f2849b" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M120 147 L120 154" stroke="#d4607a" stroke-width="1.6" stroke-linecap="round"/>`;
  if (kind === 'side') return `<path d="M107 142 Q120 152 134 140 Q121 146 107 142Z" fill="#8c2f3f" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
    <path class="kn-tongue" d="M123 145 C125 158 138 156 134 142 Z" fill="#f2849b" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
  if (kind === 'grin') return `<path d="M104 139 Q120 159 136 139 Q120 145 104 139Z" fill="#8c2f3f" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M109 142 Q120 146 131 142 L130 144 Q120 148 110 144Z" fill="#fff"/>`;
  if (kind === 'smirk') return `<path d="M109 142 Q121 149 132 139" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>`;
  if (kind === 'none') return '';
  return `<path d="M109 141 Q120 151 131 141" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>`;
}

const SPOTS = {
  cheekL: [88, 138, 9, 6, -15], cheekR: [153, 136, 9, 6, 12], nose: [120, 131, 5, 3.6, 0],
  chin: [121, 160, 8, 4.5, 0], mustache: [120, 137, 12, 3.6, 0], brow: [146, 92, 7, 3.6, 18],
};
export const BUTTER_SPOTS = Object.freeze(Object.keys(SPOTS));

function smears(spots) {
  return spots.filter(id => SPOTS[id]).map(id => {
    const [x, y, rx, ry, r] = SPOTS[id];
    return `<g transform="rotate(${r} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${BUTTER}" stroke="${INK}" stroke-width="1.6"/>
      <ellipse cx="${x - rx * .3}" cy="${y - ry * .3}" rx="${rx * .35}" ry="${ry * .3}" fill="#fff"/></g>`;
  }).join('');
}

function head({ eyesLook, browKind, mouthKind, butter }) {
  // Curls: a scalloped edge of little bumps around the face, down to his jaw.
  // Soft curls: outlined once as a whole, so they read as hair, not beads.
  const locks = [[62, 92, 14], [56, 108, 14], [55, 124, 13], [58, 140, 12], [65, 154, 10], [75, 163, 8]];
  const all = [...locks, ...locks.map(([x, y, r]) => [240 - x, y, r])];
  const back = 'M58 110 C50 70 82 50 120 50 C158 50 190 70 182 110 C186 124 182 138 176 144 C172 112 68 112 64 144 C58 138 54 124 58 110Z';
  const hair = (fill, stroke) => all.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${stroke}/>`).join('') +
    `<path d="${back}" fill="${fill}" ${stroke} stroke-linejoin="round"/>`;
  const shine = locks.slice(1, 5).map(([x, y, r]) => `<path d="M${x - r * .5} ${y - r * .2} Q${x - r * .1} ${y - r * .7} ${x + r * .45} ${y - r * .45}" fill="none" stroke="${HAIR_LIGHT}" stroke-width="2" stroke-linecap="round"/>`).join('') +
    locks.slice(1, 5).map(([x, y, r]) => `<path d="M${240 - x + r * .5} ${y - r * .2} Q${240 - x + r * .1} ${y - r * .7} ${240 - x - r * .45} ${y - r * .45}" fill="none" stroke="${HAIR_LIGHT}" stroke-width="2" stroke-linecap="round"/>`).join('');
  return `<g class="kn-head">
    ${hair(INK, `stroke="${INK}" stroke-width="${W * 2}"`)}${hair('url(#kn-hair)', '')}${shine}
    <circle cx="120" cy="50" r="17" fill="url(#kn-hair)" stroke="${INK}" stroke-width="${W}"/>
    <path d="M106 58 C114 64 126 64 134 58" fill="none" stroke="url(#kn-gold)" stroke-width="5" stroke-linecap="round"/>
    <path d="M106 58 C114 64 126 64 134 58" fill="none" stroke="${INK}" stroke-width="1.2" stroke-dasharray="1 5" stroke-linecap="round"/>
    <ellipse cx="66" cy="126" rx="8.5" ry="11.5" fill="url(#kn-skin)" stroke="${INK}" stroke-width="${W}"/>
    <ellipse cx="174" cy="126" rx="8.5" ry="11.5" fill="url(#kn-skin)" stroke="${INK}" stroke-width="${W}"/>
    <circle cx="66" cy="141" r="4.6" fill="url(#kn-gold)" stroke="${INK}" stroke-width="1.5"/>
    <circle cx="174" cy="141" r="4.6" fill="url(#kn-gold)" stroke="${INK}" stroke-width="1.5"/>
    <path d="M70 116 C68 80 92 68 120 68 C150 68 172 82 170 118 C170 150 150 170 120 170 C90 170 70 150 70 116Z" fill="url(#kn-face)" stroke="${INK}" stroke-width="${W}"/>
    <ellipse cx="86" cy="141" rx="11" ry="7" fill="#ea86a6" opacity=".55"/>
    <ellipse cx="154" cy="141" rx="11" ry="7" fill="#ea86a6" opacity=".55"/>
    <path d="M70 100 C72 76 92 64 112 66 C104 70 100 78 100 84 C92 78 84 82 80 92 C78 88 74 92 70 100Z" fill="url(#kn-hair)" stroke="${INK}" stroke-width="${W * .7}" stroke-linejoin="round"/>
    <path d="M170 100 C168 76 148 64 128 66 C136 70 140 78 140 84 C148 78 156 82 160 92 C162 88 166 92 170 100Z" fill="url(#kn-hair)" stroke="${INK}" stroke-width="${W * .7}" stroke-linejoin="round"/>
    <path d="M92 74 C98 70 104 69 108 70" fill="none" stroke="#5d5070" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M113 76 L116 96 Q120 101 124 96 L127 76" fill="none" stroke="#fff4dc" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M120 84 L120 96" stroke="#e0353f" stroke-width="2.4" stroke-linecap="round"/>
    ${brows(browKind)}
    ${eyes(eyesLook)}
    <path d="M117 131 Q120 134 123 131" fill="none" stroke="#3f5f9e" stroke-width="2.2" stroke-linecap="round"/>
    ${mouth(mouthKind)}
    ${smears(butter)}
  </g>`;
}

function body() {
  return `<g class="kn-body">
    <path d="M36 256 C30 230 48 214 72 210 L168 210 C192 214 210 230 204 256 C198 276 170 282 120 282 C70 282 42 276 36 256Z" fill="url(#kn-dhoti)" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/>
    <path d="M46 258 C70 268 170 268 194 258" fill="none" stroke="#e07a2a" stroke-width="4" stroke-linecap="round"/>
    <path d="M80 232 C94 244 110 248 120 248 M160 232 C146 244 130 248 120 248" fill="none" stroke="#d99124" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="44" cy="252" rx="15" ry="10" fill="url(#kn-skin)" stroke="${INK}" stroke-width="${W}"/>
    <ellipse cx="196" cy="252" rx="15" ry="10" fill="url(#kn-skin)" stroke="${INK}" stroke-width="${W}"/>
    <path d="M37 256 C41 260 49 260 53 257" fill="none" stroke="url(#kn-gold)" stroke-width="3.4"/>
    <path d="M187 257 C191 260 199 260 203 256" fill="none" stroke="url(#kn-gold)" stroke-width="3.4"/>
    <path d="M78 216 C74 190 90 168 120 168 C150 168 166 190 162 216 C150 226 90 226 78 216Z" fill="url(#kn-skin)" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/>
    <ellipse cx="120" cy="206" rx="3" ry="2.2" fill="#3f5f9e" opacity=".7"/>
    <path d="M80 214 C100 224 140 224 160 214 L160 222 C140 232 100 232 80 222Z" fill="#f6c744" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M94 172 C102 186 138 186 146 172" fill="none" stroke="url(#kn-gold)" stroke-width="4" stroke-linecap="round"/>
    <path d="M90 174 C98 200 142 200 150 174" fill="none" stroke="${INK}" stroke-width="5.6" stroke-linecap="round"/>
    <path d="M90 174 C98 200 142 200 150 174" fill="none" stroke="#ffe6a0" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="0.1 6"/>
    <path d="M114 194 L120 204 L126 194 Z" fill="url(#kn-gold)" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="120" cy="196" r="2.6" fill="#d9434f"/>
  </g>`;
}

const POSES = {
  sit:   { eyes: 'open',   brows: 'normal', mouth: 'smile',  pot: 'lap' },
  shh:   { eyes: 'sly',    brows: 'sly',    mouth: 'smirk',  pot: 'lap', shh: true },
  scoop: { eyes: 'up',     brows: 'raised', mouth: 'o',      pot: 'lap', scoop: true },
  yum:   { eyes: 'happy',  brows: 'normal', mouth: 'grin',   pot: 'lap' },
  tease: { eyes: 'cheeky', brows: 'raised', mouth: 'tongue', pot: 'side', hands: 2 },
  wink:  { eyes: 'wink',   brows: 'raised', mouth: 'side',   pot: 'side', hands: 1 },
  peek:  { eyes: 'up',     brows: 'raised', mouth: 'none',   pot: 'front' },
};
export const KRISHNA_POSES = Object.freeze(Object.keys(POSES));

/** The whole child as an SVG string. `butter` lists smear spots on his face. */
export function krishnaSVG({ pose = 'sit', butter = [], label = 'Little Kanha with his pot of butter' } = {}) {
  const p = POSES[pose] || POSES.sit;
  let arms = '', hands = '';
  if (p.hands) {
    arms = arm('M88 184 C64 182 52 160 54 132') + (p.hands === 2 ? arm('M152 184 C176 182 188 160 186 132') : arm('M152 184 C166 200 166 214 156 224'));
    hands = openHand(56, 122, -12) + (p.hands === 2 ? openHand(184, 122, 12, true) : mitten(156, 226, -10, true));
  } else if (p.shh) {
    arms = arm('M88 184 C76 204 82 224 98 232') + arm('M152 184 C148 180 134 180 124 178');
    hands = mitten(100, 232, 10) + shhHand(120, 172);
  } else if (p.scoop) {
    arms = arm('M88 184 C76 204 82 224 98 232') + arm('M152 184 C166 168 158 154 144 152');
    hands = mitten(100, 232, 10) + mitten(140, 150, -40, true) +
      `<path d="M128 146 C126 136 138 132 144 138 C150 134 156 144 148 150 Z" fill="${BUTTER}" stroke="${INK}" stroke-width="2"/>`;
  } else if (p.pot === 'front') {
    arms = arm('M88 184 C74 196 78 206 90 210') + arm('M152 184 C166 196 162 206 150 210');
    hands = mitten(92, 208, 30) + mitten(148, 208, -30, true);
  } else {
    arms = arm('M88 184 C76 204 80 224 96 232') + arm('M152 184 C164 204 160 224 144 232');
    hands = mitten(98, 232, 10) + mitten(142, 232, -10, true);
  }
  const bangles = p.hands
    ? bangle(58, 140, 70) + (p.hands === 2 ? bangle(182, 140, -70) : bangle(158, 214, -60))
    : p.shh ? bangle(96, 224, 30) + bangle(136, 168, 60) : bangle(92, 224, 30) + bangle(148, 224, -30);
  const head_ = head({ eyesLook: p.eyes, browKind: p.brows, mouthKind: p.mouth, butter });
  const lapPot = pot(120, 242, 1), sidePot = pot(50, 258, .8), frontPot = pot(120, 196, 1.55);
  const tilt = p.hands === 2 ? 'rotate(-6 120 130)' : p.hands === 1 ? 'rotate(5 120 130)' : '';
  // Each drawing gets its own gradient and clip ids, so two on one page never mix.
  const uid = 'kn' + (++serial) + '-';
  return markup(p, pose, label, arms, hands, bangles, head_, lapPot, sidePot, frontPot, tilt).replace(/(id="|url\(#)kn-/g, '$1' + uid);
}

let serial = 0;

/** The pot of makhan on its own, for the offering Rayna taps. */
export function makhanPotSVG(label = 'A pot of butter for Kanha') {
  const uid = 'kn' + (++serial) + '-';
  return `<svg class="kn-svg" viewBox="-40 -40 80 84" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${DEFS}${pot(0, 4, 1)}</svg>`
    .replace(/(id="|url\(#)kn-/g, '$1' + uid);
}
function markup(p, pose, label, arms, hands, bangles, head_, lapPot, sidePot, frontPot, tilt) {
  return `<svg class="kn-svg" viewBox="0 0 240 300" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg" data-pose="${pose}">
    ${DEFS}
    <ellipse cx="120" cy="282" rx="94" ry="9" fill="#5b3a1e" opacity=".22"/>
    <g class="kn-upper" transform="${tilt}">${feather()}</g>
    ${body()}
    ${p.pot === 'side' ? sidePot : ''}
    ${arms}${bangles}
    ${p.pot === 'lap' ? lapPot : ''}
    <g class="kn-upper" transform="${tilt}">${head_}</g>
    ${p.pot === 'front' ? frontPot : ''}
    ${hands}
  </svg>`;
}
