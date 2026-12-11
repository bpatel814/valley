// Grown-ups > Funny endings: the way in to rayna/endings.html, the page with every
// funny ending to watch and mark. Her dad, Dec 11: "How can I view these easily? Or do
// I have to go through the game?" It opens in its own tab, so her game stays where it
// was, and the page itself saves nothing of hers. The phone link is the public one,
// like the play links in Grown-ups > Play (js/parent/share-links.js).
export const ENDINGS_PAGE = 'rayna/endings.html';
export const ENDINGS_PAGE_URL = 'https://bpatel814.github.io/valley/rayna/endings.html';

export function endingsSection({ doc = document, clipboard = globalThis.navigator?.clipboard } = {}) {
  const make = (tag, className, text) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };
  const section = make('section', 'rv-card rv-endings-card');
  section.append(make('h2', 'rv-h2', 'Funny endings'));
  section.append(make('p', 'rv-note', 'Every funny ending from Draw along, spelling words and name writing, by picture. Play any of them with its sounds, mark the funny ones, and copy your picks to send. It opens in its own tab and changes nothing in her game.'));
  const row = make('div', 'rv-btn-row');
  const open = make('a', 'rv-btn rv-btn-go', 'Open funny endings');
  open.href = ENDINGS_PAGE;
  open.target = '_blank';
  open.rel = 'noopener';
  open.style.textDecoration = 'none';
  row.append(open);
  section.append(row);

  const linkRow = make('div', 'rv-share-link-row');
  const label = make('label', '', 'Link for your phone');
  const field = make('input');
  field.type = 'text'; field.readOnly = true; field.value = ENDINGS_PAGE_URL; field.spellcheck = false;
  field.setAttribute('aria-label', 'Funny endings link');
  label.append(field);
  const copy = make('button', 'rv-btn', 'Copy link');
  copy.type = 'button';
  const status = make('p', 'rv-note');
  status.setAttribute('role', 'status');
  copy.addEventListener('click', async () => {
    try {
      if (typeof clipboard?.writeText !== 'function') throw new Error('Clipboard unavailable');
      await clipboard.writeText(ENDINGS_PAGE_URL);
      status.textContent = 'Link copied.';
    } catch (_) {
      field.focus(); field.select();
      status.textContent = 'Could not copy automatically. The link is selected above; use your device’s Copy option.';
    }
  });
  linkRow.append(label, copy);
  section.append(linkRow, status);
  return section;
}
