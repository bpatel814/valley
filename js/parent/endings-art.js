// A painted picture's file, found the way the game finds it: the art manifest's entry
// first (js/world/art.js: WebP, the PNG's WebP sibling, the PNG), else its own file
// under assets/art/final/ (the meadow's fallback). Used by the funny endings page and
// its little word screens.

let manifest = null;
const loadManifest = () => (manifest ||= fetch(new URL('assets/art/manifest.json', document.baseURI)).then(r => r.json()).catch(() => ({})));
const fromManifest = path => !path ? null : path.startsWith('assets/') ? path : 'assets/art/' + path.replace(/^\.?\//, '');

/** Every file a picture key can be, in the order the game tries them. */
export async function artFiles(key) {
  if (!key) return [];
  const entry = (await loadManifest())[key] || {};
  const png = fromManifest(entry.png);
  return [...new Set([fromManifest(entry.webp), png && png.replace(/\.png$/, '.webp'), png, 'assets/art/final/' + key + '.webp'].filter(Boolean))];
}

/** The first of these files that loads here (or the first, if none does). */
export async function firstThatLoads(files) {
  for (const src of files) {
    const image = new Image();
    image.src = src;
    try { await image.decode(); return src; } catch { /* try the next */ }
  }
  return files[0] || '';
}

const found = new Map();
/** The file a picture key loads from here, tried once per key. */
export function artFile(...keys) {
  const id = keys.join('|');
  if (!found.has(id)) found.set(id, Promise.all(keys.filter(Boolean).map(artFiles)).then(lists => firstThatLoads([...new Set(lists.flat())])));
  return found.get(id);
}
