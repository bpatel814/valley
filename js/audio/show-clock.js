// Follow the same recorded action on desktop and iPad. When media is
// unavailable, hand the remaining action to live cues without replaying
// an entrance or jumping back to the first pose.
export function showClock(track, start, duration) {
  let position = 0, last = start, live = !track?.active;
  return now => {
    const delta = Math.max(0, now - last);
    last = now;
    if (!live) {
      const media = track.position?.();
      if (track.active && Number.isFinite(media)) {
        // A seek to the end on a newly assigned media element is stale.
        if (media <= position + delta + 350) {
          position = Math.max(position, media);
          return Math.min(duration, position);
        }
      }
      track.stop();
      live = true;
    }
    position += delta;
    return Math.min(duration, position);
  };
}

// Older scenes also marked every little tween with a click or a slide.
// When the recording cannot play, give the actor and the contact room.
const motion = new Set(['toy_click', 'shop_pick', 'slide_up', 'slide_down', 'whoosh', 'shop_hop']);
export function liveCues(cues) {
  if (cues.length <= 7) return cues;
  const result = [];
  for (const cue of cues) {
    const prev = result.at(-1);
    if (!prev || cue[0] - prev[0] >= (prev[1] === cue[1] ? 650 : 395)) {
      result.push(cue);
    } else if (motion.has(prev[1]) && !motion.has(cue[1])) {
      result[result.length - 1] = cue;
    }
  }
  return result;
}
