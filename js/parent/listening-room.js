import { listeningCatalog } from './listening-catalog.js';
import { mountListeningRoom } from './listening-ui.js';
import { PHRASES } from '../data/phrases.js';
import { get } from '../state/db.js';
import { speakerOrder } from '../audio/speech.js';
import settings from '../state/settings.js';

const root = new URL('../../', import.meta.url);
async function read(path) {
  const r = await fetch(new URL(path, root), { cache: 'no-cache' });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
async function recorded(c) {
  for (const speaker of speakerOrder(PHRASES[c.key]?.speaker)) {
    const value = await get('voices', speaker + '/' + c.key);
    const blob = value instanceof Blob ? value : value?.blob;
    if (blob?.size) return blob;
  }
  return null;
}
try {
  const [manifest, previews] = await Promise.all([
    read('assets/voices/neural/manifest.json'),
    read('assets/audio-review/catalog.json'),
  ]);
  await settings.load();
  mountListeningRoom(listeningCatalog(manifest, previews), { assetRoot: root, recording: recorded });
} catch (e) {
  document.getElementById('now').textContent =
    'The catalog could not load. Reload this page to try again.';
}
