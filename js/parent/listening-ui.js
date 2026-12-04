export function mountListeningRoom(catalog, { assetRoot, recording }) {
  const el = (id) => document.getElementById(id);
  const audio = new Audio();
  audio.preload = 'none';
  let marked = new Set(),
    theme = '',
    playing = null,
    token = 0,
    tour = null,
    onlyMarked = false,
    ownedURL = null,
    timer = null,
    pendingEnd = null;
  try {
    marked = new Set(JSON.parse(localStorage.getItem('valley.audioReview.marks') || '[]'));
    theme = localStorage.getItem('valley.audioReview.theme') || '';
  } catch {}
  const rows = el('rows'),
    places = el('place'),
    search = el('search'),
    now = el('now');
  const byId = new Map(catalog.map((c) => [c.id, c]));
  const groupNames = [...new Set(catalog.map((c) => c.place))].sort();
  for (const name of groupNames) places.add(new Option(name, name));
  function setTheme(dark) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    el('theme').setAttribute('aria-pressed', String(dark));
  }
  setTheme(theme ? theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
  el('theme').onclick = () => {
    setTheme(document.documentElement.dataset.theme !== 'dark');
    try {
      localStorage.setItem('valley.audioReview.theme', document.documentElement.dataset.theme);
    } catch {}
  };
  const normalized = (s) => s.toLocaleLowerCase().replaceAll('_', ' ');
  const button = (text, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.onclick = fn;
    return b;
  };
  function updateFlagButton(b, id) {
    const on = marked.has(id);
    b.textContent = on ? 'Marked' : 'Mark for review';
    b.setAttribute('aria-pressed', String(on));
  }
  function mark(id) {
    if (!id) return;
    if (marked.has(id)) marked.delete(id);
    else marked.add(id);
    try {
      localStorage.setItem('valley.audioReview.marks', JSON.stringify([...marked]));
    } catch {}
    if (playing) updateFlagButton(el('mark-current'), playing.id);
    render();
  }
  const openGroups = new Set(['Mandir']);
  function render() {
    const q = normalized(search.value.trim()),
      subset = catalog.filter(
        (c) =>
          (!onlyMarked || marked.has(c.id)) &&
          (!places.value || c.place === places.value) &&
          (!q || normalized(c.key + ' ' + c.label + ' ' + c.detail).includes(q)),
      );
    rows.replaceChildren();
    el('count').textContent =
      subset.length + ' of ' + catalog.length + ' cues · ' + marked.size + ' marked';
    for (const name of groupNames) {
      const part = subset.filter((c) => c.place === name);
      if (!part.length) continue;
      const group = document.createElement('details'),
        summary = document.createElement('summary'),
        list = document.createElement('div');
      summary.textContent = name + ' (' + part.length + ')';
      group.append(summary, list);
      group.open = !!q || !!places.value || onlyMarked || openGroups.has(name);
      const fill = () => {
        if (list.childNodes.length) return;
        for (const c of part) {
          const row = document.createElement('div');
          row.className = 'row' + (marked.has(c.id) ? ' flagged' : '');
          const words = document.createElement('div');
          words.className = 'words';
          const label = document.createElement('span');
          label.textContent = c.label;
          const small = document.createElement('span');
          small.className = 'secondary';
          small.textContent =
            c.kind +
            ' · ' +
            c.key +
            (c.file ? '' : ' · Family recording') +
            (c.detail ? ' · ' + c.detail : '');
          words.append(label, small);
          const playButton = button('▶ Play', () => void playOne(c));
          playButton.setAttribute('aria-label', 'Play ' + c.label);
          playButton.disabled = !c.file && !recording;
          const flag = button('Mark', () => mark(c.id));
          updateFlagButton(flag, c.id);
          flag.setAttribute('aria-label', 'Mark ' + c.label + ' for review');
          row.append(words, playButton, flag);
          list.append(row);
        }
      };
      if (group.open) fill();
      group.ontoggle = () => {
        if (group.open) {
          openGroups.add(name);
          fill();
        } else openGroups.delete(name);
      };
      rows.append(group);
    }
  }
  function stop(message = 'Stopped.') {
    token++;
    tour = null;
    clearTimeout(timer);
    audio.onended = audio.onerror = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    if (ownedURL) {
      URL.revokeObjectURL(ownedURL);
      ownedURL = null;
    }
    if (pendingEnd) {
      pendingEnd(false);
      pendingEnd = null;
    }
    playing = null;
    el('stop').disabled = true;
    el('mark-current').hidden = true;
    el('tour').setAttribute('aria-pressed', 'false');
    now.textContent = message;
  }
  async function run(c, my, prefix = '') {
    let src = c.file ? new URL(c.file, assetRoot).href : '',
      blob;
    if (recording && c.kind === 'Line') blob = await recording(c).catch(() => null);
    if (my !== token) return false;
    if (ownedURL) {
      URL.revokeObjectURL(ownedURL);
      ownedURL = null;
    }
    if (blob) {
      ownedURL = URL.createObjectURL(blob);
      src = ownedURL;
    }
    if (!src) {
      now.textContent = 'No recording for “' + c.label + '” on this device.';
      return false;
    }
    playing = c;
    el('stop').disabled = false;
    el('mark-current').hidden = false;
    updateFlagButton(el('mark-current'), c.id);
    now.textContent = prefix + c.place + ' · ' + c.label;
    return new Promise((resolve) => {
      const done = (ok) => {
        if (my !== token) return;
        audio.onended = audio.onerror = null;
        pendingEnd = null;
        if (!ok) now.textContent = 'Playback unavailable · ' + c.label;
        resolve(ok);
      };
      pendingEnd = resolve;
      audio.onended = () => done(true);
      audio.onerror = () => done(false);
      audio.volume = c.gain;
      audio.src = src;
      const promise = audio.play();
      if (promise) promise.catch(() => done(false));
    });
  }
  async function playOne(c) {
    stop('Loading…');
    const my = token;
    if ((await run(c, my)) && token === my) now.textContent = 'Played · ' + c.label;
    if (my === token) el('stop').disabled = true;
  }
  const order = [
    'line/ui_hi_rayna',
    'line/ui_map_invite',
    'effect/music_play',
    'effect/family_mama',
    'line/word_MAMA',
    'effect/family_daddy',
    'line/word_DADDY',
    'effect/family_dada',
    'effect/family_hiralba',
    'effect/family_ba',
    'effect/family_veer',
    'effect/family_ishan',
    'effect/family_rayna',
    'line/hide_chellar',
    'effect/meow',
    'line/hide_tracks',
    'effect/purr',
    'line/hide_pick',
    'line/hide_choose_seeker',
    'line/hide_there',
    'line/shop_intro',
    'effect/shop_scoop',
    'line/shop_serve',
    'effect/shop_bell',
    'line/shop_mama',
    'line/doctor_tools',
    'effect/doctor_heartbeat',
    'effect/doctor_plaster',
    'line/doctor_thanks',
    'effect/music_mandir',
    'effect/mandir_bell',
    'effect/mandir_wick',
    'effect/mandir_petals',
    'effect/mandir_aarti',
    'effect/krishna_flute',
    'effect/krishna_giggle',
    'line/prewrite_bed',
    'effect/scratch',
    'line/story_ui_choose',
    'effect/music_winter',
    'effect/unwrap',
    'line/christmas_open',
    'effect/music_calm',
    'line/beach_picnic_choose',
    'effect/splash',
    'line/word_RAYNA',
    'line/hide_crumbs',
    'effect/sleigh',
    'effect/music_halloween',
    'line/story_ui_replay',
    'effect/hatch',
    'line/prewrite_plot_spiral',
    'effect/bubble',
    'line/shop_cocoa',
    'line/doctor_bear',
    'effect/twinkle',
    'line/christmas_cookies',
    'line/doctor_listen',
    'line/prewrite_plot_window',
    'effect/boing',
    'line/hide_another',
    'effect/place',
    'line/hide_nap',
    'effect/giggle',
    'line/shop_two',
    'line/shop_ishan',
    'effect/knock',
    'line/shop_next',
    'effect/door',
    'line/story_ui_book',
    'line/shop_dada',
    'effect/sparkle',
  ];
  const itinerary = [];
  let ms = 0;
  for (const id of order) {
    const c = byId.get(id);
    if (!c?.file) continue;
    const length = c.ms + 350;
    if (ms + length > 119000) continue;
    itinerary.push(c);
    ms += length;
  }
  const seconds = Math.round(ms / 1000);
  el('tour').textContent = 'Play two-minute tour';
  el('tour').disabled = !itinerary.length;
  el('tour').onclick = async () => {
    stop('Starting tour…');
    const my = token;
    tour = true;
    el('tour').setAttribute('aria-pressed', 'true');
    el('stop').disabled = false;
    for (const [i, c] of itinerary.entries()) {
      if (my !== token) return;
      await run(c, my, i + 1 + ' / ' + itinerary.length + ' · ');
      if (my !== token) return;
      await new Promise((r) => {
        pendingEnd = r;
        timer = setTimeout(() => {
          pendingEnd = null;
          r();
        }, 20);
      });
    }
    if (tour && my === token) stop('Tour complete. ' + marked.size + ' marked for review.');
  };
  el('stop').onclick = () => stop();
  el('mark-current').onclick = () => mark(playing?.id);
  el('marked').onclick = () => {
    onlyMarked = !onlyMarked;
    el('marked').setAttribute('aria-pressed', String(onlyMarked));
    render();
  };
  el('download').onclick = () => {
    const text = [...marked]
      .map((id) => byId.get(id))
      .filter(Boolean)
      .map((c) => c.place + ' | ' + c.kind + ' | ' + c.key + ' | ' + c.label)
      .join('\n');
    const url = URL.createObjectURL(new Blob([text || 'No sounds marked.'], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'valley-sound-review.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  search.oninput = places.onchange = render;
  window.addEventListener('pagehide', () => stop());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  render();
  now.textContent = 'Ready to listen.';
  return { tourSeconds: seconds, tourCount: itinerary.length };
}
