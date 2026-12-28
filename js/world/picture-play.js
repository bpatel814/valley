// Stage units: 100 high, x=0 down the middle. Bodies are painted exposures.
// Positions and prop trajectories interpolate between beats, on the same
// clock as the soundtrack. No change to a saved drawing, tag or letter.
import { scenes } from './picture-scenes.js';
import { gagArt } from '../data/drawing-gags.js';
import sfx from '../audio/sfx.js';
import { editFor, poseAt } from '../audio/show-cut.js';
import { showClock, liveCues } from '../audio/show-clock.js';

export async function preparePlay(play) {
  try {
    return await Promise.all(gagArt({play}).map(async key => {
      // One transient decode failure must not discard all the other poses.
      for (let attempt = 0; ; attempt++) {
        const image = new Image();
        image.src = 'assets/art/final/' + key + '.webp';
        try { await image.decode(); return image; }
        catch (error) {
          if (image.complete && image.naturalWidth) return image;
          if (attempt) throw error;
          await new Promise(resolve => setTimeout(resolve, 240));
        }
      }
    }));
  } catch { return null; }
}

// Reuse her actual letter canvases on the flying tag, including their colours.
function tagCopy(tag) {
  const copy = document.createElement('canvas');
  copy.width = 420;
  copy.height = 160;
  const ctx = copy.getContext('2d');
  ctx.fillStyle = '#fff4c5';
  ctx.strokeStyle = '#7d451b';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.roundRect(6,6,408,148,35);
  ctx.fill(); ctx.stroke();
  const letters = [...tag.querySelectorAll('canvas')];
  const size = Math.min(134,390/letters.length);
  letters.forEach((letter,i) => ctx.drawImage(letter,210+(i-letters.length/2)*size,80-size/2,size,size));
  if (!letters.length) { // Parent gallery uses a printed sample.
    ctx.font = 'bold 112px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#533588';
    ctx.fillText(tag.textContent,210,120,380);
  }
  return copy;
}

// For copies of letters with a physical contact point, retain all ink and
// move just the surrounding blank paper. Never modify the word she wrote.
export function fitLetter(source) {
  if (!source?.getContext) return source;
  const {width:w,height:h}=source;
  if (!w || !h) return source;
  const rgba=source.getContext('2d').getImageData(0,0,w,h).data;
  let left=w,right=-1,top=h,bottom=-1;
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) if (rgba[(y*w+x)*4+3]>30) {
    left=Math.min(left,x); right=Math.max(right,x);
    top=Math.min(top,y); bottom=Math.max(bottom,y);
  }
  if (right<0) return source;
  const side=Math.ceil(Math.max(right-left+1,bottom-top+1)/.74);
  const copy=document.createElement('canvas');
  copy.width=copy.height=side;
  copy.getContext('2d').drawImage(source,Math.floor((side-1-right-left)/2),Math.floor((side-1-bottom-top)/2));
  return copy;
}

export function at(ms, ...keys) {
  const i = keys.findIndex(k => k[0] > ms);
  if (i <= 0) return keys[i === 0 ? 0 : keys.length - 1].slice(1);
  const a = keys[i-1], b = keys[i];
  const u = (ms-a[0])/(b[0]-a[0]);
  return a.slice(1).map((n,j) => n + (b[j+1]-n)*u);
}

export async function performPlay({ stage, play, images, art, letter, tag, sound, alive, still }) {
  const { duration: original, paint } = scenes[play];
  const cut = editFor(play, original), duration = cut.at(-1)[0];
  const cues = liveCues(scenes[play].cues);
  const canvas = document.createElement('canvas');
  const bounds = stage.getBoundingClientRect();
  const scale = Math.max(1, Math.min(9, Math.min(bounds.width/120,bounds.height/100)*2));
  canvas.width = Math.round(120*scale);
  canvas.height = Math.round(100*scale);
  Object.assign(canvas.style, { position:'absolute', inset:0, margin:'auto', width:'100%', height:'100%', objectFit:'contain', pointerEvents:'none' });
  stage.replaceChildren(canvas);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale,scale);
  ctx.translate(60,0);
  ctx.imageSmoothingQuality = 'high';
  // The tag stays tappable. A copy of her O leaves DOG intact.
  const prop = tag ? tagCopy(tag) : letter ? (play === 'dog' ? letter : fitLetter(letter)) : art;
  const draw = (img,x,y,h,angle=0,ax=.5,ay=.5,flip=false) => {
    if (!img || h <= 0) return;
    const w = h * img.width / img.height;
    ctx.save();
    ctx.translate(x,y);
    if (angle) ctx.rotate(angle*Math.PI/180);
    if (flip) ctx.scale(-1,1);
    ctx.drawImage(img,-w*ax,-h*ay,w,h);
    ctx.restore();
  };
  const body = (pose,x,y,h,angle=0,flip=false) => draw(images[pose-1],x,y,h,angle,.5,1,flip);
  const ink = (x,y,size,angle=0,ax=.5,ay=.5,flip=false) =>
    draw(prop,x,y,size/Math.max(1,prop.width/prop.height),angle,ax,ay,flip);
  const track = !still && alive() && sfx.endingTrack?.(play, true);
  const clock = showClock(track, performance.now(), duration);
  let cue = 0;
  stage.dataset.play = play;
  stage.dataset.finished = 'false';
  while (alive()) {
    const elapsed = still ? duration : clock(performance.now());
    const t = poseAt(cut, elapsed);
    ctx.clearRect(-61,0,122,102);
    paint({t, body, ink, ctx, track:(...keys)=>at(t,...keys)});
    if (!still) while (cue < cues.length && cues[cue][0] <= t) {
      const [atMs, key] = cues[cue++];
      if (!track?.active && t - atMs < 140) sound(key);
    }
    if (elapsed === duration) break;
    await new Promise(requestAnimationFrame);
  }
  if (alive()) stage.dataset.finished = 'true';
  if (track) track.stop();
}
