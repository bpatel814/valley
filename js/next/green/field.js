import { greenArt, shapeOf } from '../square-plan.js';
import { snowySeason } from '../../data/season.js';
import { button, place, picture, wave, hand, ball, friends, smile, girl, laugh, src, bunny, strides, goodbye } from './art.js';
import { clamp } from './play.js';

const glow = 'drop-shadow(0 0 4px #fffbe8) drop-shadow(0 0 14px #ffbf3f)';
const shadow = 'drop-shadow(0 5px 2px #502d5147)';

// The paw and body come from the same pose. Overlap at the elbow so the
// shoulder stays still while the paw turns. Coordinates use the square actor.
const arms = {
  bear:['69% 55%', '79% 27%,96% 25%,96% 63%,74% 60%,76% 41%,79% 37%', '67% 53%,79% 38%,80% 26%,98% 28%,98% 66%,68% 63%'],
  puppy:['15% 54%', '0% 40%,13% 40%,13% 63%,0% 63%', '0% 40%,14% 40%,17% 49%,21% 54%,13% 62%,0% 63%'],
  tinu:['28% 55%', '7% 35%,21% 35%,25% 45%,18% 55%,5% 53%', '4% 35%,21% 34%,27% 42%,32% 55%,24% 62%,4% 50%'],
  chellar:['73% 53%', '80% 43%,86% 32%,100% 32%,100% 60%,78% 58%', '66% 55%,81% 44%,84% 29%,100% 30%,100% 60%,70% 65%'],
  squirrel:['78% 39%', '81% 16%,100% 14%,100% 47%,82% 44%', '74% 41%,80% 30%,80% 16%,98% 12%,98% 50%,77% 47%'],
  penguin:['24% 51%', '0% 29%,10% 29%,18% 39%,15% 56%,0% 56%', '0% 29%,12% 29%,28% 45%,25% 58%,0% 53%'],
};

function actor(parent, label, key) {
  const el = button(label), art = picture(key);
  el.style.filter = shadow;
  el.append(art); parent.append(el);
  return el;
}
function pose(el, id) {
  if (!el.firstChild.src.endsWith(src(id))) el.firstChild.src = src(id);
}

export function field(root, state, name, calm, art) {
  let W, H, D, me, size, palm, near, far, gap, cue;
  let paw;
  const ground = picture(ball, { objectFit:'cover', height:'108%', width:'112%', left:'-6%', top:'-5%' });
  root.append(ground);
  const group = new Map();
  for (const id of state.faces) {
    const friend = friends[id], el = actor(root, friend.name, friend.rest);
    el.dataset.friend = id;
    if (id === state.busy) {
      pose(el, friend.busy);
      if (friend.snack) el.append(picture(friend.snack, { width:'45%', left:'26%', height:'40%', top:'57%' }));
    }
    group.set(id, el);
  }
  const child = actor(root, 'Walk to a friend', girl);
  const toy = actor(root, 'Roll the ball', ball);
  const hi = actor(root, 'Hold to wave', wave);
  hi.firstChild.style.transformOrigin = '50% 90%';
  const ring = document.createElement('span');
  ring.hidden = true;
  Object.assign(ring.style, { position:'absolute', inset:'0', borderRadius:'50%', pointerEvents:'none',
    maskImage:'radial-gradient(closest-side,transparent 88%,#000 90%)',
    webkitMaskImage:'radial-gradient(closest-side,transparent 88%,#000 90%)' });
  hi.append(ring);
  function hold(fraction) {
    ring.hidden = false;
    ring.style.background = 'conic-gradient(#198b72 '+(100*fraction)+'%,#fff5bf 0)';
    if (!calm) hi.style.transform = 'scale('+(1+fraction*.15)+')';
  }
  const tag = document.createElement('span');
  tag.textContent = name;
  Object.assign(tag.style, { position:'absolute', textAlign:'center', fontWeight:'900', color:'#733e28',
    textShadow:'0 1px 0 #fff', pointerEvents:'none', transform:'rotate(-3deg)', borderRadius:'22px',
    background:'#fffbe9', border:'3px solid #814835', boxShadow:'0 4px 2px #502d5128' });
  root.append(tag);
  const hint = picture(hand, { zIndex:'5', inset:'auto' });
  root.append(hint);
  const point = id => group.get(id);
  const joined = () => ['join','ball','send','catch','return','done'].includes(state.phase);
  const look = (id, kind) => {
    const key = id === 'tinu' && art.bunny && bunny[kind];
    pose(point(id),key || friends[id][kind]);
    if (key) point(id).firstChild.style.transform = kind === 'wave' ? '' : 'scaleX(-1)';
  };
  const center = el => ({ x:el.offsetLeft+el.offsetWidth/2, y:el.offsetTop+el.offsetHeight/2 });
  const roll = (x, y, spin = 0) => {
    place(toy, x, y+D/2, D);
    toy.firstChild.style.transform = 'rotate('+spin+'rad)';
  };
  function farewell(el,id) {
    const ready=art.waving?.has(id);
    pose(el,ready ? goodbye[id] : friends[id].reach);
    if (!ready) return;
    el.firstChild.style.transform='';
    el.style.scale=['bear','chellar','squirrel'].includes(id) ? '-1 1' : '';
    if (id==='puppy') el.style.rotate='34deg';
    if (calm || paw) return;
    const [origin,cut,arm]=arms[id];
    el.firstChild.style.clipPath='polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,'+cut+','+cut.split(',')[0]+')';
    paw=picture(goodbye[id],{clipPath:'polygon('+arm+')',transformOrigin:origin});
    el.append(paw);
  }
  function waveBack(elapsed) {
    if (calm) return;
    const beat=Math.sin(elapsed*Math.PI/250);
    if (paw) paw.style.transform='rotate('+beat*14+'deg)';
    const tilt=paw && state.who==='puppy' ? 34 : 0;
    point(state.who).style.rotate=(tilt+beat*(paw ? 3 : 9))+'deg';
  }
  function layout() {
    W = root.clientWidth; H = root.clientHeight;
    const edge = Math.min(W,H), tall = W < H, withFriend = joined();
    const bg = greenArt(shapeOf(W,H), snowySeason());
    if (!ground.src.endsWith(bg)) ground.src = bg;
    D = Math.max(88,edge*.156);
    size = Math.max(105,edge*(tall ? .345 : .32));
    palm = Math.max(92,edge*.175);
    gap = Math.max(88,edge*(tall ? .248 : .218));
    const ours = state.faces.indexOf(state.who);
    const lanes = [W*.19,W*.5,W*.81];
    const facing = ours !== 0 ? 1 : -1;
    const waiting = state.phase === 'wave' || state.phase === 'reply' || state.phase === 'no';
    const high = H*(tall ? .545 : .575);
    let passers = 0;
    for (let i=0; i<state.faces.length; i++) {
      const id = state.faces[i], el = point(id), active = i === ours;
      const side = withFriend && !active;
      const a = side ? Math.max(edge*.13,68) : active && withFriend ? size*(id==='tinu' ? .82 : 1.03) : gap;
      const x = side ? W*(tall ? (passers++ ? .84 : .16) : (passers++ ? .585 : .415)) :
        active && withFriend ? W*(tall ? .52 : .825) : lanes[i];
      const y = side ? H*(tall ? .495 : .498) : active && withFriend ? H*(tall ? .54 : .73) : high + (i===1 ? -edge*.054 : 0);
      place(el, x, y, a);
      const facesRight = ['squirrel','chellar','bear'].includes(id);
      el.firstChild.style.transform = facesRight === (x>W*.5) ? 'scaleX(-1)' : '';
      el.style.filter = state.busy===id || side ? shadow : !withFriend && !waiting ? shadow+' '+glow : shadow;
      el.style.pointerEvents = side || state.busy===id ? 'none' : '';
      el.disabled = side || state.busy === id;
      if (state.phase==='done' && active) farewell(el,id);
      else if (id==='tinu' && art.bunny) {
        if (state.busy===id) look(id,'sit');
        else if (state.phase==='join') look(id,'run');
        else if (withFriend && active) look(id,'sit');
        else if (!withFriend && state.phase!=='no') look(id,'wave');
      }
    }
    const body = Math.max(88,size*.78), space = edge*.01;
    const reach = body/2+palm*.58+space;
    const homeX = withFriend ? (tall ? W*.29 : W*.16) : waiting ?
      clamp(lanes[ours]-facing*gap*.67, facing<0 ? reach+palm*.56 : body*.56,
        facing>0 ? W-reach-palm*.56 : W-body*.56) : W*.4;
    me = { x:homeX, y:H*(withFriend ? tall ? .835 : .805 : tall ? .81 : .9) };
    place(child,me.x,me.y,body,size);
    child.disabled = withFriend;
    child.style.pointerEvents = withFriend ? 'none' : '';
    child.firstChild.style.transform = waiting && facing===-1 ? 'scaleX(-1)' : '';
    pose(child,state.phase==='done' ? laugh : withFriend && art.play ? smile : girl);
    near = withFriend ? {
      x:tall ? W*.534 : Math.max(W*.253,me.x+size*.42), y:me.y-D*.41,
    } : { x:me.x+body/2+D/2+space, y:me.y-D*.36 };
    if (withFriend) {
      const player = point(state.who);
      far = { x:tall ? W*.52 : W*.825-size*.35, y:player.offsetTop+player.offsetHeight-D*(tall ? .07 : .39) };
      if (state.phase==='ball') look(state.who,state.who==='tinu' && art.bunny ? 'sit' : 'rest');
    }
    hi.hidden = !['wave','reply'].includes(state.phase);
    hi.style.transform = '';
    ring.hidden = true;
    const hx = clamp(me.x+facing*reach,palm*.56,W-palm*.56);
    place(hi,hx,me.y-size*.24,palm,palm);
    hi.style.filter = shadow+' '+glow;
    const tw = Math.max(96,edge*.22);
    tag.hidden = state.phase!=='reply';
    place(tag,me.x,me.y+edge*.058,tw,tw*.32);
    Object.assign(tag.style, { fontSize:tw*.208+'px', lineHeight:tw*.29+'px' });
    toy.hidden = waiting || state.phase==='join';
    toy.style.filter = ['ball','return'].includes(state.phase) ? shadow+' '+glow : shadow;
    roll(near.x,near.y);
  }
  function walk(x,y) {
    place(child,clamp(x,size*.4,W-size*.4), clamp(y+size*.5,size,H), Math.max(88,size*.78),size);
    roll(clamp(x+size*.39,D*.5,W-D*.5), clamp(y+size*.39,D*.5,H-D*.5));
  }
  function runIn(elapsed) {
    if (calm || state.who !== 'tinu' || !art.bunny) return;
    const actor = point('tinu'), t = clamp(elapsed / 880,0,1);
    if (t===1) { actor.style.transform = ''; look('tinu','sit'); return; }
    if (art.run) pose(actor, strides[Math.floor(8*t)%4]);
    const x = (1-t)*(W-actor.offsetLeft-actor.offsetWidth-4);
    const y = (1-t)*H*.14 + Math.abs(Math.sin(t*Math.PI*4))*H*.014;
    actor.style.transform = 'translate('+x+'px,'+(-y)+'px) scale('+(.68+.32*t)+')';
  }
  function findFriend(x,y) {
    let answer = null, nearest=gap*.93;
    for (const [id, el] of group) {
      const p=center(el), d=Math.hypot(p.x-x,p.y-y);
      if (d < nearest && state.busy!==id) { nearest=d; answer=id; }
    }
    return answer;
  }
  function hush() { cue?.cancel(); hint.hidden = true; }
  function showMove() {
    if (calm) return;
    hush();
    const from = state.phase==='wave' ? center(hi) : state.phase==='walk' ? center(child) : near;
    const to = state.phase==='ball' ? far : state.phase==='wave' ? from :
      center(point(state.faces[1] === state.busy ? state.faces[0] : state.faces[1]));
    const w = Math.max(56,D*.72);
    place(hint,from.x+w*.18,from.y+w*.81,w);
    hint.hidden = false;
    cue = hint.animate([
      { opacity:0 }, { opacity:1, transform:'scale(.88)',offset:.22 },
      { opacity:1, transform:'translate('+(to.x-from.x)+'px,'+(to.y-from.y)+'px) scale(.9)',offset:.82 },
      { opacity:0,transform:'translate('+(to.x-from.x)+'px,'+(to.y-from.y)+'px)' }
    ],{duration:1850, easing:'ease-in-out',fill:'forwards'});
  }
  hint.hidden = true;
  return { child, toy, hi, hold, point, layout, look, roll, findFriend, walk, runIn, waveBack, showMove, hush,
    get size(){return D;}, get near(){return near;}, get far(){return far;} };
}
