// Isolated Sound effects, each separated by a guard interval in the MP3.
const slots = [
  [0.1000, 0.5600, 'meow cat_mew kitten_ask kitty_peek'],
  [0.7300, 0.8400, 'cat_binky kitty_pop'],
  [1.6400, 0.4500, 'purr coil_purr lion_purr'],
  [2.1600, 0.4500, 'woof'],
  [2.6800, 0.3700, 'dunk_paws'],
  [3.1200, 1.3000, 'moo'],
  [4.4900, 0.3250, 'oink pig_snort'],
  [4.8850, 0.3550, 'duck_call'],
  [5.3100, 0.4679, 'tiny_peep joey_peep'],
  [5.8479, 0.5690, 'chick_call'],
  [6.4869, 1.3000, 'rooster_crow'],
  [7.8569, 0.9348, 'cub_roar lion_bellow roar'],
  [8.8616, 1.3000, 'whinny'],
  [10.2316, 0.4500, 'buzz'],
  [10.7516, 0.5200, 'place shop_thunk pouch_catch sack_land roo_land'],
  [11.3416, 0.2770, 'knock heel_tap'],
  [11.6886, 0.2620, 'toy_click magic_tap shop_slot'],
  [12.0206, 0.4500, 'shop_roll'],
  [12.5406, 0.5850, 'crunch munch crisp_bite chomp nibble shop_cookie'],
  [13.1956, 0.6265, 'milk_sip'],
  [13.8922, 0.5000, 'gulp milk_swallow'],
  [14.4622, 0.2930, 'kiss lip_pop'],
  [14.8252, 0.5921, 'mwah'],
  [15.4873, 0.5104, 'shop_lick lick_sweep'],
  [16.0677, 0.4500, 'pine_rustle mandir_petals'],
  [16.5877, 0.5050, 'wool_flap sheet_swish'],
  [17.1627, 0.4500, 'unwrap halloween_candy'],
  [17.6827, 0.4030, 'shop_rattle'],
  [18.1557, 0.4500, 'splash dunk_splash'],
  [18.6757, 0.4500, 'paddle sea_slosh'],
  [19.1957, 0.4700, 'drip dunk_drip'],
  [19.7357, 0.4805, 'bubble'],
  [20.2862, 0.4500, 'boing spring coil_release'],
  [20.8062, 0.3200, 'squeak shop_wobble'],
  [21.1962, 0.4650, 'snuffle mandir_sniff'],
  [21.7312, 1.3000, 'snore pillow_snore'],
  [23.1012, 0.8200, 'mandir_choo'],
  [23.9912, 0.9322, 'big_blow'],
  [24.9934, 0.6476, 'big_inhale'],
  [25.7110, 1.3000, 'rocket'],
  [27.0810, 0.4500, 'sparkle magic_tada'],
  [27.6010, 0.4500, 'shop_coin'],
  [28.1210, 1.2530, 'shop_bell'],
  [29.4440, 0.4500, 'giggle giggles chuckle frost_chortle'],
  [29.9640, 0.4500, 'baby_laugh pouch_laugh'],
  [30.4840, 0.6070, 'sticky'],
  [31.1610, 0.4500, 'whoosh'],
  [31.6810, 0.7161, 'cat_zip'],
  [32.4671, 0.3852, 'patter cat_scamp'],
  [32.9224, 0.8000, 'mouse_chat'],
  [33.7924, 0.1950, 'pop shop_pop soap_pop'],
  [34.0574, 0.1650, 'shop_pick'],
  [34.2924, 0.2560, 'draw velvet_scritch'],
];
const clips = new Map();
for (const [at, duration, names] of slots) {
  for (const key of names.split(' ')) clips.set(key, { at, duration });
}
const soft = new Set(['draw','velvet_scritch','pop','knock','sparkle','heel_tap','place','shop_pick']);
const active = new Set();
const last = new Map();
let buffer, loading, delay = 0, retry = 0;

// A laugh follows the person on screen, independent of the chosen narrator.
export const LAUGH_OWNERS = Object.freeze({
  laugh_daddy: 'papa', laugh_dada: 'grandpa', laugh_ba: 'grandma',
  laugh_mama: 'mama', laugh_veer: 'veer', laugh_rayna: 'rayna',
});
const laughKeys = Object.keys(LAUGH_OWNERS);
const laughSlots = new Map();
export function laughFor(who, fallback = 'giggle') {
  const key = 'laugh_' + who;
  if (!Object.hasOwn(LAUGH_OWNERS, key)) return fallback;
  // Giggle, giggles and chuckle share the same original recording.
  if (['giggle', 'giggles', 'chuckle'].includes(fallback)) return key;
  return ['cat_laugh', 'cat_chuckle', 'hoho'].includes(fallback) ? key + ':' + fallback : fallback;
}
export const LAUGH_NAMES = laughKeys.flatMap(key => [key, key + ':cat_laugh', key + ':cat_chuckle', key + ':hoho']);

// Keep at most one short reaction per person in memory. The original stays
// whole in Grown-ups and in the backup, including any quiet lead-in.
function shortLaugh(context, audio) {
  const samples = audio.getChannelData(0), rate = audio.sampleRate;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  if (!(peak >= .004)) return null;
  const edge = Math.max(.002, peak * .045);
  let a = 0, b = samples.length;
  while (Math.abs(samples[a]) < edge) a++;
  while (Math.abs(samples[b - 1]) < edge) b--;
  a = Math.max(0, a - Math.round(.035 * rate));
  b = Math.min(samples.length, b + Math.round(.05 * rate), a + Math.round(1.35 * rate));
  if (b - a < .10 * rate) return null;
  const clip = context.createBuffer(1, b - a, rate), out = clip.getChannelData(0);
  let power = 0, count = 0;
  for (let i = a; i < b; i++) {
    const x = samples[i];
    if (Math.abs(x) >= edge) { power += x * x; count++; }
    out[i - a] = x * Math.min(1, (i - a) / (.008 * rate), (b - i) / (.09 * rate));
  }
  return { clip, gain: Math.min(6, .57 / peak, .145 / Math.sqrt(power / count)) };
}

export function warmLaughs(context, read, changed) {
  if (!context?.decodeAudioData || (!changed && laughSlots.size === laughKeys.length)) return;
  for (const [key, owner] of Object.entries(LAUGH_OWNERS)) {
    if (changed ? changed !== key : laughSlots.has(key)) continue;
    const slot = {};
    laughSlots.set(key, slot);
    Promise.resolve().then(() => read(owner + '/' + key)).then(async row => {
      const blob = row?.blob ?? row;
      if (!blob?.size || blob.size > 5 * 1024 * 1024 || laughSlots.get(key) !== slot) return;
      const decoded = await context.decodeAudioData(await blob.arrayBuffer());
      if (laughSlots.get(key) === slot) slot.take = shortLaugh(context, decoded);
    }).catch(() => { /* unsupported local format keeps the original effect */ });
  }
}

let laughing = null, talking = '';
export function laughLevel(context, volume, speechKey = talking) {
  talking = speechKey;
  if (!laughing || !context) return;
  const { level, gain } = laughing;
  level.gain.setTargetAtTime(gain * volume * (talking ? .22 : 1), context.currentTime, .025);
}

// A late decode never starts a laugh after the moment has passed.
export function familyLaugh(key, context, out, volume) {
  const take = laughSlots.get(key)?.take;
  if (!take) return false;
  const now = context.currentTime;
  if (!volume || now < (last.get('family-laugh') ?? 0)) return true;
  const src = context.createBufferSource(), level = context.createGain();
  src.buffer = take.clip;
  level.gain.value = take.gain * volume * (talking ? .22 : 1);
  src.connect(level).connect(out);
  src.onended = () => {
    if (laughing?.level === level) laughing = null;
    active.delete(src); src.disconnect(); level.disconnect();
  };
  src.start(now);
  laughing = { level, gain: take.gain };
  active.add(src);
  last.set('family-laugh', now + Math.max(.82, take.clip.duration + .12));
  return true;
}

export function warmRooms(context) {
  if (buffer || loading || !context?.decodeAudioData || typeof fetch !== 'function' || Date.now() < retry) return;
  loading = fetch('assets/audio/valley.mp3')
    .then(r => { if (!r.ok) throw Error(); return r.arrayBuffer(); })
    .then(bytes => context.decodeAudioData(bytes))
    .then(b => {
      if (b.duration < 34.60 || b.duration > 34.71) throw Error();
      // A decoder retaining the MP3 padding also retains the leading
      // 1105-sample encoder delay. Gapless decoders already removed it.
      delay = b.duration > 34.64 ? 1105 / 48000 : 0;
      buffer = b;
    })
    .catch(() => { retry = Date.now() + 8000; })
    .finally(() => { loading = null; });
}

export function stopRooms() {
  laughing = null;
  for (const src of active) {
    try { src.stop(); src.disconnect(); } catch {}
  }
  active.clear();
  last.clear();
}

// A cache miss means use the existing immediate, quiet fallback.
// A second request for an already playing long reaction means stay quiet.
export function roomSound(name, ctx, out, foreground) {
  const slot = clips.get(name);
  if (!slot || !buffer) return false;
  const { at, duration } = slot;
  const now = ctx.currentTime;
  const walking = name === 'patter' && !foreground;
  const gap = walking ? .98 : duration > .66 ? duration * .68 : Math.min(.16, duration * .39);
  if (now - (last.get(slot) ?? -2) < gap) return true;
  function start(offset, rate, level) {
    const src = ctx.createBufferSource();
    const trim = ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    trim.gain.value = level;
    src.connect(trim).connect(out);
    src.onended = () => {
      active.delete(src);
      src.disconnect();
      trim.disconnect();
    };
    src.start(now + offset, at + delay, duration);
    active.add(src);
  }
  if (walking) {
    // Follow the customer down the lane. A staged cue remains a single step.
    start(0, .91, .95);
    start(.43, .95, .59);
    start(.84, .93, .30);
  } else {
    start(0, .972 + Math.random() * .056, foreground === 'ending' ? 1.1 : foreground ? 1.36 : soft.has(name) ? .53 : .93);
  }
  last.set(slot, now);
  return true;
}
