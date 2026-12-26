// What becomes of the ice cream she made: they hold it up and eat it from the top down, one lick a
// scoop and one coin a lick, counted. The taller it was, the sillier it ends: a dab on the nose after
// two scoops, a scoop on the head after three, a brain freeze after four or more.
/** On each tasting picture, in shares of it: the nose, and the top of the head. */
const FACE = { rayna: [.575, .285, .485, .045], mama: [.58, .315, .47, .03], daddy: [.46, .32, .45, .03], dada: [.47, .25, .5, .02], chellar: [.63, .42, .53, .17], hiralba: [.57, .32, .53, .03], ishan: [.51, .37, .5, .02], bear: [.67, .35, .5, .11], ba: [.5, .31, .55, .04], 'unicorn-kitty': [.64, .43, .56, .1], veer: [.62, .35, .52, .05], santa: [.58, .325, .45, .03] };
export const jokeFor = (n) => (n >= 4 ? 'freeze' : n === 3 ? 'hat' : n === 2 ? 'nose' : '');
/** Where the painting of the customer really is inside its box (contained, held to the top). In the pixels of `scene`. */
export function faceOf(scene, guest, who) {
  const img = guest?.querySelector('img'); if (!img?.naturalWidth) return null; const s = scene.getBoundingClientRect(), g = guest.getBoundingClientRect(), W = img.offsetWidth, H = img.offsetHeight, k = Math.min(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k, x = g.left - s.left + (W - w) / 2, y = g.top - s.top, [a, b, c, d] = FACE[who] || FACE.mama;
  return { nose: [x + a * w, y + b * h], head: [x + c * w, y + d * h], w: Math.min(w, h * .55) };
}
/** Beside the mouth, a little to the right, all of it above the counter's edge. */
export function heldBox(face, tall, W, H) {
  const h = Math.min(H * .34, face.w * 1.05), w = h * .8, x = Math.min(W * .97 - w, face.nose[0] + w * .10), up = Math.max(0, tall - 2) * .06; return { x, y: Math.max(4, face.nose[1] - h * (.42 - up)), w, h };
}
/** One lick: the topmost thing goes. Returns what is left to lick. */
export function lick(stack, calm) {
  const top = stack.querySelector('.scoop-top'), ball = [...stack.querySelectorAll('.scoop-ball')].at(-1), swirl = stack.querySelector('.scoop-swirl'), coils = Number(stack.dataset.coils) || 0, gone = (el) => { if (!el) return; if (calm || !el.animate) { el.remove(); return; } el.dataset.gone = 'true'; el.classList.remove('scoop-ball', 'scoop-top', 'scoop-also'); el.classList.add('scoop-eaten'); el.animate([{ scale: 1, opacity: 1 }, { scale: '1.12 .7', opacity: 1, offset: .35 }, { scale: .2, opacity: 0 }], { duration: 300, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}).then(() => el.remove()); };
  if (ball) { for (const el of stack.querySelectorAll('.scoop-also:not(canvas)')) { el.style.bottom = getComputedStyle(el).bottom; gone(el); } if (stack.querySelectorAll('.scoop-ball').length < 2) stack.querySelector('canvas.scoop-also')?.remove(); ball.style.bottom = getComputedStyle(ball).bottom; if (top?.tagName === 'CANVAS') { if (stack.querySelectorAll('.scoop-ball').length < 2) top.remove(); } else if (top) { top.style.bottom = getComputedStyle(top).bottom; gone(top); } gone(ball); return; }   // her sauce goes with the scoop it lies on
  if (swirl && coils > 1) { stack.dataset.coils = coils - 1; swirl.src = swirl.src.replace(/-\d(\.webp.*)$/, `-${coils - 1}$1`); swirl.style.height = [0, 31, 45, 59][coils - 1] + '%'; stack.style.setProperty('--swirl-h', [0, 31, 45, 59][coils - 1] + '%'); return; }
  stack.querySelectorAll('.scoop-also').forEach(gone); gone(top); gone(swirl);
}
