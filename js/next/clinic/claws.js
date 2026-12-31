// The day book and the clinic's framed print use the original short paw.
// The full-size painting (including yesterday's colours) lives with Kitten.
import { cleanMarks } from '../shop/save.js';
import { printMarks } from '../shop/paper.js';
import { make, pic } from '../kitten/pieces.js';
import { shape, shortClaws } from '../kitten/plan.js';
import { maskInk, sheen } from '../kitten/tools.js';

export { shortClaws as CLAWS, POLISH, clawAt } from '../kitten/plan.js';

export function clinicPrint(s) {
  const marks = cleanMarks([...s.faded, ...s.marks], 4000);
  if (s.day === 1) return marks;
  const {height, claws} = shape(s.day);
  for (const m of marks) for (const q of m.p) {
    const i = claws.reduce((a, [x], b) => Math.abs(x - q[0]) < Math.abs(claws[a][0] - q[0]) ? b : a, 0);
    const [, y, , ry] = claws[i], [, cy, , radius] = shortClaws[i];
    q[1] = Math.round((cy + (q[1] * height / 1000 - y) * radius / ry) * 1000 / 901);
  }
  return marks;
}

export function paintedPaw(marks) {
  const el = make('span', 'kc-mini'), canvas = make('canvas', 'kc-paint');
  maskInk(canvas, shape(1));
  printMarks(canvas, marks, { width: 260, height: 234 });
  el.append(pic(shape(1).art), canvas, sheen(shape(1)));
  return el;
}
