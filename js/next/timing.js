// Milliseconds of foreground, hands-up time. A room advances its clock, not a wall timer.
export const NOTICE = 1300;
export const WORD_REACTION = 1000;
export const FIRST_WORD_REACTION = 2000;
export const NAME_REACTION = 3000;
export const WORD_SLIDE = 250;
export const QUIET = 12000;
export const TRY = 500;
export const ROAD_ARRIVAL = 3500;
export const ROAD_SKIP_AFTER = 1000;
export const FIRST_LOOK = 15000;
export const FIRST_NUDGE = 30000;
export const HELP_AT = Object.freeze([QUIET, 25000, 40000, 70000]);
export const SHAPE_AFTER = 4000;
export const PEN_PAUSE = 850;
export const TAKE_TURN = 3000;

// Prevent a background tab, a suspended frame or an active pointer advancing a hint.
export function idleClock(now = () => performance.now()) {
  let last = now();
  return (down = false, hidden = globalThis.document?.hidden) => {
    const time = now(), elapsed = time - last;
    last = time;
    return down || hidden || elapsed < 0 || elapsed > 750 ? 0 : elapsed;
  };
}
