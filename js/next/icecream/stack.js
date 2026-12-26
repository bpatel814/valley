// Where her next scoop belongs, and what is wrong with the ones that are there. Pure, no DOM.
// A scoop taken out from under another leaves its place open, so that one wrong scoop can be
// changed without taking everything apart. That place may only stay open while it helps: she once
// built chocolate and vanilla upside down, had the vanilla taken off, and every vanilla she put
// back was pushed in underneath and called wrong again, for good (Dec 25).

/** The place left open in the stack, or null when the next scoop goes on top. */
export function openPlace(scoops, want = [], gap = null) {
  if (gap == null || gap < 0 || gap >= scoops.length) return null;
  const flat = scoops.filter((id, i) => id === want[i]).length, held = scoops.filter((id, i) => id === want[i < gap ? i : i + 1]).length;
  return held >= flat ? gap : null;
}
/** Her stack with one more scoop, where it belongs. */
export function withScoop(scoops, id, want, gap = null) { const out = [...scoops]; out.splice(openPlace(scoops, want, gap) ?? scoops.length, 0, id); return out; }
/** What the scoops need next. `wrong`: the lowest one that is not what they asked for (-1: none).
 * `need`: the scoop that is missing. One of the two is said, never both, and never a scoop that is right. */
export function nextFix(scoops, want = [], gap = null) {
  const open = openPlace(scoops, want, gap), wrong = scoops.findIndex((id, i) => id !== want[open != null && i >= open ? i + 1 : i]), at = open ?? scoops.length;
  return { wrong: open != null && wrong > open ? -1 : wrong, at, need: want[at] };
}
/** Where a scoop goes when she touches a tub. While she is putting an order right: into the wrong place that wants
 * this flavour, whatever lies there now. On a full cone: in place of the topmost wrong one, or else of the one on top.
 * Otherwise on top (or into the place she left open). She never has to take something off first. -1: it is there already. */
export function placeFor(scoops, id, want = [], { mending = false, limit = scoops.length, gap = null } = {}) {
  const open = openPlace(scoops, want, gap); if (open != null && scoops.length < limit) return scoops.length;
  const wrong = mending ? scoops.flatMap((one, i) => (one !== want[i] ? [i] : [])) : [], wants = wrong.find((i) => want[i] === id); if (wants != null) return wants;
  if (scoops.length < limit) return scoops.length;
  const at = wrong.at(-1) ?? scoops.length - 1; return scoops[at] === id ? -1 : at;
}
