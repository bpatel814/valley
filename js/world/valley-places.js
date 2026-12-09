// The valley home is five places standing in the meadow (work order item 6,
// Nov 16 2026). Each place has one big thing that opens its best activity in a
// single tap, and its other activities stand beside it as smaller pictures, also
// one tap. No menus, no words. A parent's switches decide what stands there.
// `piano` is not a Valley route: it is a door to the separate Birthday Piano game.
export const VALLEY_DOORS = Object.freeze(['piano']);

export const VALLEY_PLACES = Object.freeze([
  { id: 'garden', label: 'Caterpillar garden', sound: 'nibble',
    routes: ['garden', 'water-garden', 'animal-friends', 'boo-hollow'] },
  { id: 'meadow', label: 'Unicorn meadow', sound: 'sparkle',
    routes: ['meadow', 'stories', 'rolling-run', 'river-run'] },
  { id: 'art', label: 'Art corner', sound: 'pop',
    routes: ['studio', 'bridge', 'picture-post', 'toy-workshop'] },
  { id: 'toys', label: 'Toy glade', sound: 'chime',
    routes: ['discovery', 'piano', 'town-tracks', 'build-lab', 'music-band'] },
  { id: 'family', label: 'Family treehouse', sound: 'chime',
    routes: ['treehouse', 'grandma', 'doctor', 'ice-cream-shop', 'play-stage', 'picnic'] },
].map(place => Object.freeze({ ...place, routes: Object.freeze(place.routes) })));

// What each activity looks like standing in the valley. `friend` is a living
// character (blinks, cheers); everything else is a picture from the art set.
export const VALLEY_THINGS = Object.freeze({
  garden: { friend: 'caterpillar', label: 'Garden: trace with the caterpillar' },
  meadow: { friend: 'unicorn', label: 'Write a name with the unicorn' },
  stories: { art: 'assets/art/final/home/storybook-door.webp', label: 'Stories' },
  studio: { art: 'assets/art/final/places/art.webp', label: 'Paint and stamp', easel: true },
  bridge: { art: 'assets/art/final/home/drawing-door.webp', label: 'Draw along' },
  discovery: { art: 'assets/art/final/characters/discovery_idle.webp', label: 'Puzzles' },
  'town-tracks': { art: 'assets/art/final/town-map.svg', label: 'Town' },
  treehouse: { art: 'assets/art/final/places/together.webp', label: 'Scrapbook' },
  'ice-cream-shop': {art:'assets/art/final/ice-cream-shop/door.webp', label:'Ice cream shop'},
  // `invite` is the picture in the family visitor's "follow me" bubble. The doctor's
  // door reads at that size; the tall, narrow Rayna-as-doctor layer was a blank oval.
  doctor: { art: 'assets/art/final/doctor/door.webp', layers: ['assets/art/final/doctor/rayna-welcome.webp'], label: 'Doctor Rayna: care for toys and family',
    invite: 'assets/art/final/doctor/door.webp' },
  grandma: { art: 'assets/art/final/home/family-house.webp', label: 'Visit Ba' },
  'play-stage': { art: 'assets/art/final/play-stage/play_stage_booth_front.webp', label: 'Play stage',
    layers: ['assets/art/final/play-stage/play_stage_curtain_left.webp', 'assets/art/final/play-stage/play_stage_curtain_right.webp'] },
  'water-garden': { art: 'assets/art/final/props/counting-flower.webp', label: 'Water garden' },
  // The cat answers her touch with its own meow, not the garden caterpillar's nibble.
  'animal-friends': { art: 'assets/art/final/home/basket.webp', layers: ['assets/art/final/stories/black-cat.webp'], label: 'Cat friend', sound: 'meow' },
  'boo-hollow': { art: 'assets/art/final/halloween/boo-path-v1-runtime.webp', label: 'Ghost friends' },
  'rolling-run': { art: 'assets/art/final/rolling-run/ramp-v1.webp', label: 'Rolling hill' },
  'river-run': { art: 'assets/art/final/river-run/dock-v1.webp', label: 'River' },
  'picture-post': { art: 'assets/art/final/picture-post/envelope.png', label: 'Picture mail' },
  'toy-workshop': { art: 'assets/art/final/toy-workshop/wheels-v1.png', label: 'Toy workshop' },
  'build-lab': { art: 'assets/art/final/characters/discovery_idle.webp', label: 'Build a bridge' },
  'music-band': { art: 'assets/art/final/music-band/drum-v1.png', label: 'Music' },
  // A door out of the Valley to the Birthday Piano (work order item 9, Nov 16 2026).
  piano: { art: 'assets/art/final/home/music-house.webp', label: 'Play the Birthday Piano', href: 'https://bpatel814.github.io/piano/', sound: 'sparkle' },
  picnic: { art: 'assets/art/final/garden-cafe/table-v1.png', label: 'Café and picnic' },
});

/**
 * The places to draw, in valley order, each with its big thing and its small ones.
 * `isOpen(route)` is the parent's switch (place and activity) and registration.
 * A place whose usual big thing is switched off promotes its next open activity;
 * a place with nothing open is not drawn. Every open route appears exactly once.
 */
export function valleyLayout(isOpen) {
  const seen = new Set();
  return VALLEY_PLACES.flatMap(place => {
    const open = place.routes.filter(route => !seen.has(route) && isOpen(route));
    open.forEach(route => seen.add(route));
    if (!open.length) return [];
    return [{ id: place.id, label: place.label, sound: place.sound, main: open[0], extras: open.slice(1) }];
  });
}

// Preferred positions are the centres of the painted things (and their feet).
// On small screens a newly enabled place can extend the same meadow to the right.
export const BIG_ROUTES = Object.freeze(['grandma', 'piano', 'garden', 'studio', 'meadow', 'animal-friends']);
export const HOME_ANCHORS = Object.freeze({
  'keepsake-tree': [.49,.59,.52,.54], 'family-visitor': [.63,.65,.68,.62],
  'ice-cream-shop': [.68,.8,.73,.72], doctor: [.80,.74,.62,.64],
  grandma: [.105,.59,.14,.58], piano: [.89,.59,.83,.49],
  garden: [.085,.97,.115,.91], meadow: [.247,.95,.42,.73],
  studio: [.916,.98,.875,.89], 'animal-friends': [.752,.96,.62,.94],
  treehouse: [.253,.52,.31,.43], stories: [.35,.54,.31,.55],
  discovery: [.448,.54,.52,.54], 'play-stage': [.55,.52,.69,.63],
  bridge: [.65,.55,.49,.87], hero: [.74,.595,.53,.718],
  sun: [.155,.215,.23,.16], 'cloud-west': [.253,.215,.41,.24],
  'cloud-east': [.799,.205,.77,.18], perch: [.71,.22,.67,.27],
  rainbow: [.50,.28,.53,.29], gallery: [.48,.73,.43,.71],
  flowers: [.5,.988,.32,.975], visitor: [.605,.815,.67,.795],
  friends: [.41,.80,.35,.78],
});

function closestSpot(wanted, occupied, width, height) {
  const {w, h, left, top, floor = 0} = wanted;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const limitX = width - w - 3, limitY = Math.min(height - h - 3, (wanted.ceiling || height) - h);
  if (limitX < 3 || limitY < 3) return null;
  const minY = Math.min(limitY, Math.max(3, floor - h));
  const xs = new Set([3, limitX, clamp(left, 3, limitX)]);
  const ys = new Set([minY, limitY, clamp(top, minY, limitY)]);
  for (const other of occupied) {
    xs.add(clamp(other.x - w - 8, 3, limitX)); xs.add(clamp(other.x + other.w + 8, 3, limitX));
    ys.add(clamp(other.y - h - 8, minY, limitY)); ys.add(clamp(other.y + other.h + 8, minY, limitY));
  }
  let best = null, cost = Infinity;
  for (const x of xs) for (const y of ys) {
    const distance = ((x - left) / width) ** 2 + ((y - top) / height) ** 2;
    if (distance >= cost || occupied.some(o => x < o.x + o.w + 8 && x + w + 8 > o.x && y < o.y + o.h + 8 && y + h + 8 > o.y)) continue;
    best = {x, y, w, h}; cost = distance;
  }
  return best;
}

export function placeInMeadow(items, width, height, controls = []) {
  const occupied = [...controls], positions = new Map();
  const tablet = height >= 600 && width >= 850;
  let extent = width;
  // When parents reopen the older places, lay their doors in avenues first.
  // This reserves an actual spot for each before the tree and saved art arrive.
  const doors = items.filter(item => VALLEY_THINGS[item.id]);
  if (tablet && doors.length > 10) {
    const top = height * .39;
    const columns = Math.ceil(Math.sqrt(doors.length * width / (height - top)));
    const rows = Math.ceil(doors.length / columns);
    const lane = width / columns, depth = (height - top - 8) / rows;
    doors.forEach((item, index) => {
      const scale = Math.min(1, (lane-12) / item.w, (depth-12) / item.h);
      const w = Math.floor(item.w * scale), h = Math.floor(item.h * scale);
      const x = Math.round((index % columns + .5) * lane - w / 2);
      const y = Math.round(top + (Math.floor(index / columns) + 1) * depth - h);
      const spot = {x, y, w, h};
      positions.set(item.id, spot);
      occupied.push(spot);
    });
  }
  // Place the day’s door and its guest together before scenery fills the spaces alongside it.
  const guest = items.find(item => item.near);
  const destination = guest && items.find(item => item.id === guest.near);
  const ordered = destination ? items.filter(item => item !== guest && item !== destination) : items;
  if (destination) ordered.splice(ordered.findIndex(item => item.id === 'keepsake-tree') + 1, 0, destination, guest);
  for (const item of ordered) {
    if (positions.has(item.id)) continue;
    const anchor = HOME_ANCHORS[item.id] || HOME_ANCHORS[item.kind] || [.5,.65,.5,.62];
    const x = anchor[tablet ? 2 : 0], y = anchor[tablet ? 3 : 1];
    const desired = { ...item, left: width * x - item.w / 2, top: height * y - item.h };
    const neighbour = item.near && positions.get(item.near);
    if (neighbour) {
      desired.left = neighbour.x + neighbour.w + item.w + 8 > width ? neighbour.x - item.w - 8 : neighbour.x + neighbour.w + 8;
      desired.top = neighbour.y + neighbour.h - item.h;
    }
    if (item.habitat === 'pond') {
      desired.left = width * .95 - item.w / 2;
      desired.top = height * .64 - item.h / 2;
    }
    if (item.habitat === 'sky') {
      desired.left = width * .68 - item.w / 2;
      desired.top = height * .31 - item.h;
      desired.ceiling = height * .44;
    }
    if (item.habitat === 'grass') desired.floor = height * .58;
    if (item.id === 'hero') desired.floor = Math.round(height * .55);
    if (VALLEY_THINGS[item.id]) desired.floor = Math.round(height * .51);
    if (item.kind === 'friends') desired.floor = Math.round(height * .59);
    if (item.id.startsWith('cloud-') || item.id === 'sun' || item.id === 'rainbow') desired.ceiling = Math.max(item.h + 3, height * .42);
    let spot = closestSpot(desired, occupied, width, height);
    if (!spot && tablet && desired.floor) {
      // The far bank is still part of the scene. Let the small visitors use
      // that row before extending the meadow for a crowded saved game.
      spot = closestSpot({...desired, floor:height * .43}, occupied, width, height);
    }
    if (!spot) {
      // Extend in touch-sized steps only when all collision-free spots are occupied.
      desired.left = extent - item.w / 2;
      do {
        extent += 24;
        spot = closestSpot(desired, occupied, extent, height);
      } while (!spot && height >= item.h + 6);
    }
    if (!spot) spot = {x: extent, y: 3, w: item.w, h: item.h};
    extent = Math.max(extent, spot.x + spot.w + 3);
    positions.set(item.id, spot);
    if (item.id === 'flowers') {
      // A small friend can sit in the unplanted part of the bed.
      const columns = Math.round((spot.w+8)/72);
      for (let i=0;i<item.count;i++) occupied.push({x:spot.x+(i%columns)*72,y:spot.y+Math.floor(i/columns)*72,w:64,h:64});
    } else occupied.push(spot);
  }
  return { positions, extent };
}



// The unqualified original Valley has its own shared save. Preserve that
// distinction even if its grown-up chose a child display portrait.
export function pianoAddress(world) {
  const base = VALLEY_THINGS.piano.href;
  return world === 'rayna' || world === 'veer' ? base + '?world=' + world : base;
}


// Pick the nearest free resting place to this door in the currently visible
// meadow. The full butterfly stays on screen and clear of every live target.
export function hintPerch(target, size, occupied, width, height) {
  return closestSpot({w:size,h:size,left:target.x+(target.w-size)/2,top:target.y+(target.h-size)/2}, occupied, width, height);
}
