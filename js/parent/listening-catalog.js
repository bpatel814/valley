import { BREAK_REMINDERS } from '../data/break-reminders.js';
import { PHRASES, textFor } from '../data/phrases.js';
import { guideInstead } from '../data/voice-reuse.js';
import { NAMES } from '../audio/sfx.js';
import { MANDIR_LINES } from '../data/mandir-phrases.js';
import { BA_LINES } from '../data/ba-phrases.js';

// The groups cover both the current Valley and places a parent can restore.
const groups = [
  ['Cookie mystery', /^cat_/],
  ['Fire rescue', /^fire_/],
  ['Shop', /^(mkt_|order_)/],
  ['Rangoli', /^rg_/],
  ['Mandir', /^(mandir_)/],
  ['Ba’s house', /^ba_/],
  ['Ice cream shop', /^shop_/],
  ['Doctor', /^(dr_|doctor_)/],
  ['Kitten', /^kitten_/],
  ['Ball game', /^green_/],
  ['Hide and seek', /^(hide_|beach_picnic_)/],
  [
    'Family at home',
    /^(family_|christmas_(choose_gift|give|open|cookies)|grandma_|grandpa_|veer_|mama_|papa_)/,
  ],
  [
    'Names and letters',
    /^(word_|letter_|sound_|lower_|digit_|meadow_|phon|unicorn_|present_|gift_|name_)/,
  ],
  ['Pen garden', /^(garden_|prewrite_|caterpillar_|hatch_)/],
  ['Drawing and paint', /^(draw|studio_|object_|christmas_paint|bridge_|paint_)/],
  ['Stories', /^(story_|winter_story_|storybook_|tale_)/],
  ['Kites and festivals', /^(kite|uttarayan|festival_)/],
  ['Valley and welcome', /^(ui_|christmas_|map_|visit_|winter_|ms_|praise_|retry_)/],
  ['Halloween', /^(halloween_|boo_|oct_)/],
  ['Picture Post', /^(picture_post_|message_day_|post_)/],
  ['Garden Café', /^(cafe_|garden_cafe_)/],
  ['Music Band', /^music_/],
  ['Rolling Run', /^roll/],
  ['Water Garden', /^wg_/],
  ['River Run', /^(river_|rr_)/],
  ['Play stage', /^play_stage_/],
  ['Toy machine', /^toy_(?!click$)/],
  ['Toy workshop', /^(toy_|workshop_)/],
  ['Town tracks', /^town_/],
  ['Picture puzzles', /^puzzle_/],
  ['Picnic', /^picnic_/],
  ['Show and tell', /^show_and_tell_/],
  ['Build lab', /^build_/],
  ['Discovery', /^discovery_/],
  ['Animal corner', /^(living_animal|cat_|animal_)/],
];
const featureLabels = {
  mandir_bell: 'Hanging brass bell',
  mandir_wick: 'Diya catching',
  mandir_petals: 'Marigold petals',
  mandir_aarti: 'Aarti melody',
  shop_bell: 'Counter bell',
  shop_scoop: 'Metal scoop through ice cream',
  doctor_heartbeat: 'Stethoscope heartbeat',
  doctor_plaster: 'Peel and press the plaster',
  scratch: 'Pen on paper',
  music_play: 'Everyday valley music',
  music_calm: 'Quiet valley music',
  music_winter: 'Christmas valley music',
  music_halloween: 'Halloween valley music',
  music_mandir: 'Mandir strings and birds',
};
const title = (key) => key.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
function group(key) {
  return groups.find(([, pattern]) => pattern.test(key))?.[0] || 'Shared play and older places';
}
export function listeningCatalog(manifest, previews) {
  const fx = [
    ...new Set([
      ...NAMES,
      ...Object.keys(previews).filter((key) => key.startsWith('band_')),
      'scratch',
      'music_play',
      'music_calm',
      'music_winter',
      'music_halloween',
      'music_mandir',
    ]),
  ];
  return [
    ...fx.map((key) => ({
      id: 'effect/' + key,
      key,
      kind: key.startsWith('music_') ? 'Music' : 'Effect',
      place: key.startsWith('band_')
        ? 'Music Band'
        : key === 'music_mandir'
          ? 'Mandir'
          : key.startsWith('music_')
            ? 'Valley music'
            : key.startsWith('family_')
              ? 'Family greetings'
              : key === 'scratch'
                ? 'Drawing and paint'
                : group(key) === 'Shared play and older places'
                  ? 'Shared sound effects'
                  : group(key),
      label: featureLabels[key] || title(key),
      file: previews[key] ? 'assets/audio-review/' + previews[key].file : '',
      ms: previews[key]?.ms || 0,
      gain: 1,
    })),
    ...Object.entries(BREAK_REMINDERS).map(([key, r]) => ({
      id: 'break/' + key,
      key,
      kind: 'Reminder',
      label: r.text,
      place: 'Parent corner',
      file: r.file,
      ms: 0,
      gain: 0.8,
    })),
    ...Object.keys(PHRASES).map((key) => {
      const label = textFor(key);
      const take = id => {
        const row = id && manifest.entries?.[id];
        return row && row.text === textFor(id) && /^pack\/[\w-]+\.mp3$/.test(row.file) ? row : null;
      };
      const entry = take(key) || take(guideInstead(key));
      return {
        id: 'line/' + key,
        key,
        label,
        kind: 'Line',
        place: key.startsWith('garden_cafe_') ? 'Garden Café' : group(key),
        detail: entry && entry.text !== label ? 'Guide says “' + entry.text + '”' : (MANDIR_LINES[key] || BA_LINES[key])?.meaning || '',
        file: entry ? 'assets/voices/neural/' + entry.file + '?v=' + entry.audioHash : '',
        ms: entry ? entry.durationMs : 0,
        gain: 0.8,
      };
    }),
  ];
}
