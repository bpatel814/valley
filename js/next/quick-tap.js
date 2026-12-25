// quick-tap.js - a finger's tap on something painted, right after a Crayon line.
// The paper does this itself now, by the one rule in engine/hands.js: give the PenInput
// `taps: true`. Rooms that still ask for it here get the same thing; their own `tap` is no
// longer called, because the tap arrives as a line that begins and ends in one place.
export function quickTaps(_canvas, pen) { pen.taps = true; return () => {}; }
