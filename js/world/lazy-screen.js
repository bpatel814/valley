// Earlier profiles and the demo still have their own rooms. Only mount
// requests their styles. Warming a module must not fetch them at startup.
const roomStyles = {
  garden: ['learning'], meadow: ['learning'], bridge: ['learning', 'bridge', 'riverlight'],
  'next-music': ['next/music-room'],
  studio: ['studio', 'show-and-tell'],
  moonpath: ['goodnight', 'riverlight'], riverlight: ['riverlight'],
  stories: ['voyage-book', 'stories', 'story-scenes-five', 'show-and-tell'],
  discovery: ['discovery'], treehouse: ['learning', 'family', 'show-and-tell'],
  'play-stage': ['discovery', 'play-stage'],
  picnic: ['learning', 'picnic', 'garden-cafe'], 'build-lab': ['learning', 'build-lab'],
  'water-garden': ['learning', 'water-garden'], 'picture-post': ['learning', 'picture-post'],
  'toy-workshop': ['learning', 'toy-workshop'], 'rolling-run': ['rolling-run'],
  'town-tracks': ['town-tracks'], 'music-band': ['music-band'],
  'animal-friends': ['learning', 'animal-friends', 'cat-toy', 'shore'],
  'river-run': ['learning', 'river-run'],
  'boo-hollow': ['boo-hollow', 'toy-workshop', 'creation-frame', 'show-and-tell'],
};
const styles = new Map();
function stylesheet(name) {
  if (styles.has(name)) return styles.get(name);
  const ready = new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    const path = '../../css/' + name + '.css';
    link.href = import.meta.resolve ? import.meta.resolve(path) : new URL(path, import.meta.url).href;
    const timer = setTimeout(() => link.onerror(), 8000);
    link.onload = () => { clearTimeout(timer); resolve(); };
    link.onerror = () => {
      clearTimeout(timer); link.remove(); styles.delete(name);
      reject(new Error('Missing room stylesheet: ' + name));
    };
    // Keep shared controls and accessibility overrides after the room.
    document.head.insertBefore(link, document.querySelector('link[href*="css/parent.css"]'));
  });
  styles.set(name, ready);
  return ready;
}

// A screen that fetches its code the first time it is opened (work order item 10).
// The router sees an ordinary screen: `mount` waits for the module, and every
// other property (onBack, busy, beforeLeave, ...) is read from the real screen,
// bound to it, once loaded. Before that, they are simply absent, as they would
// be on a screen that never mounted.
export function lazyScreen(id, importer) {
  let real = null, loading = null;
  const load = () => {
    if (real) return Promise.resolve(real);
    if (!loading) {
      loading = importer().then(module => { real = module.default; return real; })
        .catch(error => { loading = null; throw error; });
    }
    return loading;
  };
  const shell = {
    id,
    lazy: true,
    preload() { return load().catch(() => null); },
    async mount(el, params) {
      const sheets = Object.hasOwn(roomStyles, id) && globalThis.document?.head ? roomStyles[id] : [];
      const [screen] = await Promise.all([load(), ...sheets.map(stylesheet)]);
      return screen.mount(el, params);
    },
    unmount(...args) { return real?.unmount?.(...args); },
  };
  return new Proxy(shell, {
    get(target, key) {
      if (key in target) return target[key];
      const value = real?.[key];
      return typeof value === 'function' ? value.bind(real) : value;
    },
    has(target, key) { return key in target || (!!real && key in real); },
  });
}

/** Fetch the given screens' code in the background, one after another. */
export function preloadScreens(screens) {
  let chain = Promise.resolve();
  for (const screen of screens) if (screen?.lazy) chain = chain.then(() => screen.preload());
  return chain;
}
