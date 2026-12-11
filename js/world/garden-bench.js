import { GARDEN_SUBJECTS, GARDEN_PATHS } from '../data/garden-paths.js';
import { getPrewritingGlyph } from '../data/prewriting.js';
import speech from '../audio/speech.js';
import sfx from '../audio/sfx.js';
import { paintArrow, paintClose } from './way-back.js';

const ns = 'http://www.w3.org/2000/svg';
function img(key) {
  const image = document.createElement('img');
  image.src = 'assets/art/final/' + key + '.webp';
  image.alt = ''; image.draggable = false;
  return image;
}
function control(label, action) {
  const button = document.createElement('button');
  button.type = 'button'; button.setAttribute('aria-label',label);
  button.addEventListener('click',action);
  return button;
}
function ink(glyph, kept) {
  const svg = document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 100 100'); svg.setAttribute('aria-hidden','true');
  const paths = kept ? kept.strokes.map(line => line.map(([x,y],i) => (i ? 'L' : 'M')+x+' '+y).join(' ')) : glyph.strokes;
  paths.forEach(d => {
    const path = document.createElementNS(ns,'path'); path.setAttribute('d',d); svg.append(path);
  });
  return svg;
}
function leaves(level) {
  const sprigs = document.createElement('span'); sprigs.className = 'garden-bed-leaves';
  for (let i=0;i<level;i++) sprigs.append(img('ui/leaf_badge'));
  return sprigs;
}
export function gardenBedButton(open) {
  const button = control('open my growing garden',open);
  button.className = 'garden-bed-entry'; button.append(img('marks/growing/bear-home'),img('ui/leaf_badge'));
  return button;
}
export function openGardenBench(host, plots, current, choose, close) {
  const dialog = document.createElement('dialog');
  dialog.className = 'garden-bench'; dialog.setAttribute('aria-label','My growing garden');
  let stage = GARDEN_PATHS[current]?.stage || 1;
  let page = 0;
  const pageSize = () => window.innerHeight < 525 ? 3 : 6;
  function dismiss() {
    if (!dialog.open) return;
    window.removeEventListener('resize',render);
    dialog.close(); dialog.remove(); close();
  }
  // Dec 11: the panel's own close cross (top right) and a painted arrow for more
  // pictures (right edge), the same discs as every other panel and page.
  const back = control('back to tracing',dismiss);
  back.className = 'garden-bench-back'; paintClose(back);
  const header = document.createElement('div'); header.className = 'garden-bench-levels';
  const grid = document.createElement('div'); grid.className = 'garden-bench-plots';
  const raised = document.createElement('div'); raised.className = 'garden-bench-grown';
  const next = control('more garden pictures',() => { page = (page+1) % Math.ceil(GARDEN_SUBJECTS.length/pageSize()); render(); });
  next.className = 'garden-bench-more'; paintArrow(next,'next');
  function render() {
    header.replaceChildren(); grid.replaceChildren(); raised.replaceChildren();
    for (const [i,label] of ['short broad trails','longer narrow trails','long winding trails'].entries()) {
      const button = control(label,() => { stage=i+1; render(); sfx.play('tap'); });
      button.dataset.stage = String(i+1); button.setAttribute('aria-pressed',String(i+1===stage)); button.append(leaves(i+1)); header.append(button);
    }
    const size = pageSize(); page %= Math.ceil(GARDEN_SUBJECTS.length/size);
    for (const subject of GARDEN_SUBJECTS.slice(page*size,(page+1)*size)) {
      const glyph=subject.levels[stage-1], kept=plots[glyph.id];
      const tile = control(subject.name+', trail '+stage,() => { dismiss(); choose(glyph.id); });
      tile.className='garden-bench-plot'; tile.dataset.plot=glyph.id;
      tile.classList.toggle('is-grown',!!kept);
      tile.append(ink(glyph,kept),img(subject.art)); grid.append(tile);
    }
    const latest = Object.entries(plots).sort((a,b)=>b[1].at-a[1].at).slice(0,7);
    for (const [id,kept] of latest.reverse()) {
      const glyph=GARDEN_PATHS[id] || getPrewritingGlyph(id); if (!glyph) continue;
      const bloom=control('trace my '+glyph.name+' again',()=>{ dismiss();choose(id); });
      bloom.append(ink(glyph,kept),img('stickers/draw_flower')); raised.append(bloom);
    }
    raised.hidden = !raised.childElementCount;
  }
  dialog.append(back,header,grid,next,raised);
  host.append(dialog); dialog.showModal(); render();
  dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
  window.addEventListener('resize',render);
  void speech.say('prewrite_bed');
  return dismiss;
}
