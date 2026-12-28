// Small enough to choose with pictures. A ribbon means the page is still on the desk.
import { SHOWS } from './tickets.js';
import { PICTURES, OWN, pictureById } from './pictures.js';
import { crayon } from '../crayon-box.js';
import { tapify } from '../../world/router.js';
import sfx from '../../audio/sfx.js';

const make = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
const icon = path => Object.assign(document.createElement('img'), { alt: '', draggable: false, src: 'assets/art/final/' + path + '.webp' });
function button(name, cls, act) {
  const b = make('da-album-' + cls, 'button');
  b.type = 'button'; b.setAttribute('aria-label', name); tapify(b, act); return b;
}

export function attachAlbum(room, sketch) {
  const book = button('Choose a drawing or take turns', 'book', () => {
    if (room.strip?.busy || room.phase !== 'draw' || !drawer.hidden) return;
    sfx.play('sheet_swish'); room.hush(); theatre = !!room.ticket;
    page = theatre ? Math.max(0, SHOWS.findIndex(spread => spread.includes(room.ticket))) : 0;
    for (const e of room.root.children) if (e !== drawer && !e.inert) { sleeping.push(e); e.inert = true; }
    drawer.hidden = false; paint(); close.focus({ preventScroll: true });
  });
  // One thumb-sized doorway. Two different pages and two wax sticks on the
  // cover show both things a player can do here, even before she can read.
  const paper = make('da-cover', 'span');
  paper.innerHTML = `<svg viewBox="0 0 144 102" aria-hidden="true">
    <path d="M10 17Q43 8 69 21Q99 7 134 15L139 83Q99 77 75 91H64Q42 80 6 86Z" fill="#a83738" stroke="#6e302b" stroke-width="5" stroke-linejoin="round"/>
    <path d="M11 16L67 24L126 12L134 77L72 85L11 78Z" fill="#e0b474" stroke="#844425" stroke-width="2"/>
    <path d="M10 14Q43 3 69 18Q97 2 130 11L134 72Q100 67 70 82Q38 67 10 76Z" fill="#fff3ce" stroke="#ac622d" stroke-width="2.5"/>
    <path d="M70 18L70 81M14 72Q42 64 65 77M75 77Q101 64 130 68" stroke="#deac68" stroke-width="2.5" fill="none"/>
    <path d="M22 8L38 6L39 30L30 24L22 31Z" fill="#db5549" stroke="#96392f" stroke-width="1.7"/>
  </svg>`;
  paper.append(sketch(PICTURES[0]), sketch(PICTURES[1]));
  const wax = make('da-cover-tools', 'span'), ribbon = make('da-cover-label', 'span');
  book.append(paper, wax, ribbon);
  let lastPair = '';
  room.showBook = (colors, index) => {
    const pair = colors || ['#ba3940','#1769a4'];
    const key = pair.join();
    if (lastPair !== key) {
      lastPair = key;
      wax.replaceChildren(...pair.map(c => crayon(c)));
    }
    book.dataset.turn = colors ? String(index) : '';
    ribbon.lang = colors ? 'gu' : 'en';
    ribbon.textContent = colors ? (index ? 'મારો વારો' : 'તારો વારો') : 'My book';
  };
  room.showBook();
  const drawer = make('da-album'), insides = make('da-album-inner'), pages = make('da-album-pages'), sleeping = [];
  drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-modal', 'true');
  drawer.setAttribute('aria-label', 'My picture book'); drawer.hidden = true;
  const shut = () => {
    for (const e of sleeping.splice(0)) e.inert = false;
    drawer.hidden = true; pages.replaceChildren(); book.focus({ preventScroll: true });
  };
  const close = button('Back to my paper', 'close', shut); close.append(icon('ui/close-x'));
  const turns = button('Take turns with two crayons', 'pair', () => {
    room.usePair(!room.together); showPair(); sfx.play('ink_touch');
  });
  const showPair = () => {
    turns.setAttribute('aria-pressed', String(room.together));
    const label = make('', 'span'); label.textContent = room.together ? 'Taking turns' : 'Take turns';
    turns.replaceChildren(crayon('#b8323f'), crayon('#1f6fb2'), label);
  };
  const title = button('Draw for a family show', 'title', () => {
    sfx.play('sheet_swish'); page = 0; theatre = !theatre; paint();
  });
  // A little folded curtain. The book on its reverse takes her back to the paper.
  const curtain = make('da-marquee', 'span');
  curtain.innerHTML = '<svg viewBox="0 0 86 62" aria-hidden="true"><rect x="5" y="6" width="76" height="51" rx="6" fill="#4d305f"/><path d="M4 4H82V15Q68 23 61 15Q43 31 25 15Q15 23 4 15Z M5 9H26Q27 26 16 32L24 56L3 58Z M81 9H60Q59 26 70 32L62 56L83 58Z" fill="#bc3f50" stroke="#8b2b41" stroke-width="3"/><path d="M5 34L17 32 M81 34L69 32 M4 5H82" stroke="#ffc35f" stroke-width="5" stroke-linecap="round"/><path d="M43 21L48 30L58 31L51 39L53 50L43 45L33 50L35 39L28 31L38 30Z" fill="#ffdd6c"/></svg>';
  const label = make('', 'span'); label.lang = 'gu';
  const next = button('Turn the page', 'next', () => {
    sfx.play('sheet_swish'); page = (page + 1) % (theatre ? SHOWS : spreads).length; paint();
  });
  const nums = make('da-album-mark', 'span'); next.append(icon('ui/page-arrow-right'), nums);
  const spreads = [PICTURES.slice(0, 7), PICTURES.slice(7)];
  let page = 0, theatre = false;
  function paint() {
    showPair();
    title.setAttribute('aria-label', theatre ? 'Back to my sketchbook' : 'Draw for a family show');
    label.textContent = theatre ? 'મારી ચોપડી' : 'ચાલ, હસીએ!';
    title.replaceChildren(theatre ? icon('next/day/book') : curtain, label);
    drawer.classList.toggle('is-show', theatre);
    nums.textContent = [1 + page, (theatre ? SHOWS : spreads).length].join(' / ');
    const cards = theatre ? SHOWS[page] : [...spreads[page], OWN];
    pages.replaceChildren(...cards.map(entry => {
      const ticket = theatre ? entry : null;
      const pic = ticket ? pictureById(ticket.picture) : entry;
      const here = room.pic.id === pic.id && ticket === room.ticket;
      const waiting = [room.save.now, ...(room.save.aside || [])].some(p => p?.id === pic.id);
      const b = button((waiting ? 'Continue ' : 'Draw ') + pic.label + (ticket ? ' • ' + ticket.title : ''), 'pic', () => {
        shut(); if (!here) void room.switchPicture(pic, ticket);
      });
      b.dataset.picture = pic.id; b.setAttribute('aria-current', String(here));
      if (waiting) b.classList.add('is-kept');
      b.append(pic.id === 'own' ? make('da-card-blank', 'span') : sketch(pic));
      if (ticket) {
        b.dataset.ticket = ticket.play;
        const face = icon(ticket.portrait); face.className = 'da-guest'; b.append(face);
      }
      return b;
    }));
  }
  drawer.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
  drawer.addEventListener('click', e => { if (e.target === drawer) shut(); });
  insides.append(turns, title, close, pages, next); drawer.append(insides);
  room.root.append(book, drawer);
  return drawer;
}
