// The wall shows the actual thank-you drawings, including the print she made
// in Kitten's visit. Only patient and treatment names come from the save.
import progress from '../../state/progress.js';
import sfx from '../../audio/sfx.js';
import { paintClose } from '../../world/way-back.js';
import { pictureOf } from '../entry.js';
import { make, press, pic } from '../kitten/pieces.js';
import { paintedPaw } from './claws.js';
import { CAUSES, FRIENDS, cardArt, toolArt, wallPictures } from './plan.js';

function drawing(row, save) {
  if (row.id !== 'kitten') return pictureOf(cardArt(row.id));
  const print = make('span', 'cl-print');
  print.append(paintedPaw(save.claws), pic('stickers/draw_heart'));
  return print;
}

export function stampArt({ cause, tool }) {
  if (!cause) return tool && toolArt(tool);
  const why = CAUSES[cause];
  if (why.fix === 'claws') return null;
  if (why.fix === 'hand') return why.hides || 'assets/art/final/music-band/bell-v1.webp';
  return toolArt(why.fix);
}

// Mama's original welcome picture stays in the frame until the first visit.
function pictures(save) {
  const rows = wallPictures(save, progress.get()?.journey);
  return rows.length ? rows : [{ id: 'mama', welcome: true }];
}

export function hang(frame, save) {
  const rows = pictures(save), latest = rows.at(-1);
  const count = latest.welcome ? 0 : rows.length;
  frame.dataset.cards = String(count);
  frame.setAttribute('aria-label', count ? 'Open the thank-you wall, ' + count + (count === 1 ? ' picture' : ' pictures') : 'Open Mama’s welcome picture');
  frame.replaceChildren(drawing(latest, save));
  if (count > 1) frame.prepend(drawing(rows.at(-2), save));
}

export function openWall(room) {
  const rows = pictures(room.save).reverse();
  const wall = make('section', 'cl-wall');
  wall.setAttribute('role', 'dialog');
  wall.setAttribute('aria-modal', 'true');
  wall.setAttribute('aria-label', 'Thank-you drawings');
  const board = make('div', 'cl-board');
  const cards = make('div', 'cl-cards');
  cards.style.setProperty('--across', Math.ceil(Math.sqrt(rows.length)));
  const close = paintClose(press('cl-put-back', 'Close the wall'));
  close.addEventListener('click', () => room.closeWall());
  board.append(pic('next/clinic/thank-you-wall', 'cl-felt'), cards, close);
  wall.append(board);

  for (const row of rows) {
    const who = FRIENDS[row.id];
    const card = press('cl-thank', row.welcome ? 'Mama’s welcome picture' : 'A thank-you from ' + who.name);
    card.dataset.id = row.id;
    card.append(drawing(row, room.save));
    const stamp = stampArt(row);
    if (stamp) card.append(pictureOf(stamp, 'cl-stamp'));
    card.addEventListener('click', () => {
      if (rows.length === 1) {
        room.hop(card, .4);
        sfx.play(who.sound);
        return;
      }
      const large = !card.classList.contains('is-large');
      card.classList.toggle('is-large', large);
      card.setAttribute('aria-expanded', String(large));
      for (const other of cards.children) other.hidden = large && other !== card;
      sfx.play(large ? who.sound : 'place');
      room.move(card, [{scale: '.9'}, {scale: '1'}], {duration: 230});
    });
    cards.append(card);
  }
  room.host.append(wall);
  cards.firstChild.focus({preventScroll: true});
  sfx.play('place');
  if (!rows[0].welcome) room.say('doctor_thanks');
  return wall;
}
