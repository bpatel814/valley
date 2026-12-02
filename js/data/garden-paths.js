// Fixed, versioned subjects keep a partly drawn paper on exactly the same guide.
const subjects = [
  ['slide','Bear’s slide','hide/plush_bear_idle',[
    'M23 22 L78 76','M13 17 L48 45 Q55 51 87 79','M8 14 L37 32 Q46 38 46 47 Q47 57 57 61 L93 85']],
  ['waves','Sailing waves','marks/growing/boat',[
    'M16 57 Q32 32 50 56 Q68 79 84 56','M10 55 Q23 26 37 54 Q51 82 65 54 Q78 27 92 54','M5 56 Q16 20 28 54 Q38 84 50 53 Q61 21 73 55 Q86 82 96 48']],
  ['mountains','Mountain peaks','marks/rocket',[
    'M15 72 L40 31 L65 72 L85 41','M9 75 L31 28 L49 65 L69 23 L91 73','M4 78 L19 43 L31 60 L46 19 L63 69 L78 35 L96 73']],
  ['loops','Looping coaster','marks/growing/coaster',[
    'M12 69 C40 70 74 32 53 26 C28 20 29 76 85 65','M8 74 C39 72 53 23 33 23 C12 25 30 91 65 59 C87 38 78 23 65 33 C45 59 71 81 92 60','M5 71 C28 69 38 35 24 30 C8 26 15 75 42 65 C65 58 61 24 48 27 C29 36 49 84 74 61 C93 40 85 25 75 35 C63 56 77 73 96 56']],
  ['spiral','Snail spiral','marks/growing/snail',[
    'M82 60 C86 25 35 16 22 46 C10 77 51 90 63 65 C68 52 54 43 47 52','M87 55 C91 19 49 9 26 30 C1 54 20 89 51 86 C81 84 85 49 63 39 C41 29 30 51 38 65 C45 76 61 66 57 55','M91 60 C99 18 48 1 22 24 C-1 49 7 89 44 92 C81 96 93 61 78 39 C64 17 32 25 27 46 C20 73 49 85 64 67 C77 49 54 38 46 48 C37 59 51 67 56 56']],
  ['window','Family window','marks/growing/window',[
    'M26 25 L76 25 L76 75 L26 75 Z','M17 18 L83 18 L83 82 L17 82 Z','M11 13 L89 13 L89 87 L11 87 Z|M50 15 L50 86']],
  ['tent','Camping tent','marks/growing/tent',[
    'M20 77 L51 23 L82 77 Z','M14 82 L49 16 L86 82 Z','M8 85 L46 13 L92 85 Z|M35 84 L48 59 L60 84']],
  ['balloon','Balloon and string','stickers/draw_balloon',[
    'M51 63 L51 87|M51 62 C24 59 24 21 50 19 C78 16 78 59 51 62 Z','M51 62 Q63 75 47 90|M51 62 C18 62 18 13 50 12 C82 12 83 59 51 62 Z','M51 62 C73 73 33 82 55 94|M51 62 C16 62 16 9 49 8 C86 7 88 58 51 62 Z']],
  ['beartrail','Lead Bear home','marks/growing/bear-home',[
    'M12 77 C35 78 21 37 49 43 C74 52 62 25 86 23','M7 78 C31 87 11 32 41 43 C70 57 42 77 66 74 C92 69 62 26 92 20','M4 81 C27 95 26 57 15 50 C1 38 34 14 43 37 C54 62 37 78 56 80 C82 84 88 63 71 52 C52 39 68 15 96 19']],
];

export const GARDEN_SUBJECTS = Object.freeze(subjects.map(([id,name,art,paths]) => ({
  id,name,art, levels: paths.map((path,index) => ({
    id: 'plot-' + id + '-' + (index+1), subject:id, stage:index+1, name, label:name,
    strokes:path.split('|'), phraseKey:'prewrite_plot_' + id, sound:name,
  })),
})));
export const GARDEN_PATHS = Object.freeze(Object.assign(Object.create(null),
  Object.fromEntries(GARDEN_SUBJECTS.flatMap(s => s.levels.map(level => [level.id,level])))));
export function nextGardenPath(id, plots = {}) {
  const drawn = GARDEN_PATHS[id];
  const index = drawn ? GARDEN_SUBJECTS.findIndex(s => s.id === drawn.subject) + 1 : 0;
  const next = GARDEN_SUBJECTS[index];
  if (!next) return 'rain';
  return (next.levels.find(level => !plots[level.id]) || next.levels[2]).id;
}

// Alternate the original seven papers with seven growing plots. Each seven
// still ends in a name letter; successive new circuits begin seven plots on.
export function nextGardenCircuit(id, nameTurns, nextLetter, plots = {}) {
  const drawn = GARDEN_PATHS[id];
  if (!drawn && nameTurns % 2 === 0) return 'rain';
  const start = Math.max(0, Math.floor((nameTurns - 1) / 2)) * 7 % GARDEN_SUBJECTS.length;
  const index = drawn ? GARDEN_SUBJECTS.findIndex(subject => subject.id === drawn.subject) : -1;
  const position = (index - start + GARDEN_SUBJECTS.length) % GARDEN_SUBJECTS.length;
  if (drawn && position >= 6) return nextLetter;
  const subject = GARDEN_SUBJECTS[drawn ? (index+1) % GARDEN_SUBJECTS.length : start];
  return (subject.levels.find(level => !plots[level.id]) || subject.levels[2]).id;
}
