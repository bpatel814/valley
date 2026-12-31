import { greenArt, shapeOf } from '../square-plan.js';
import { snowySeason } from '../../data/season.js';
import { button, place, picture, wave, hand, ball, friends, girl, smile, src, bunny, strides, goodbye, rolling, five } from './art.js';
import { clamp } from './play.js';

const glow = 'drop-shadow(0 0 4px #fffbe8) drop-shadow(0 0 14px #ffbf3f)';
const shadow = 'drop-shadow(0 5px 2px #502d5147)';

// Contact points on each painted palm, in its square after facing left.
const palms = {
  puppy:[.09,.40], tinu:[.073,.375], bear:[.115,.40],
  chellar:[.056,.4], penguin:[.152,.356], squirrel:[.053,.39],
};

function actor(parent, label, key) {
  const el = button(label), art = picture(key);
  el.style.filter = shadow;
  if (key !== wave) el.style.background = 'radial-gradient(ellipse 48% 5% at 50% 97%, #58374640, transparent)';
  el.append(art); parent.append(el);
  return el;
}
function pose(el, id) {
  if (!el.firstChild.src.endsWith(src(id))) el.firstChild.src = src(id);
}

export function field(root, state, name, calm, art) {
  let W, H, D, me, size, palm, near, far, gap, cue;
  const ground = picture(ball, { objectFit:'cover', height:'108%', width:'112%', left:'-6%', top:'-5%' });
  root.append(ground);
  const group = new Map();
  for (const id of state.faces) {
    const friend = friends[id], el = actor(root, friend.name, friend.rest);
    el.dataset.friend = id;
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
  const joined = () => ['incoming','offer','give','join','accept','ball','send','catch','return','five','done'].includes(state.phase);
  const palmTap = button('Paw five');
  root.append(palmTap);
  const reason = document.createElement('span');
  reason.textContent = 'Not right now.\nI’m eating.';
  reason.setAttribute('role','status');
  Object.assign(reason.style,{ position:'absolute', pointerEvents:'none', color:'#5c321e', background:'#fff8df',
    boxShadow:'0 4px 6px #68371f25', border:'2px solid #884726', fontWeight:'800', lineHeight:'1.1', textAlign:'center',
    whiteSpace:'pre-line', borderRadius:'2em', padding:'.44em .65em' });
  root.append(reason);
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
  function meet(edge, tall) {
    const still = state.phase === 'five', id = state.who, partner = point(id);
    const h = edge * (tall ? .435 : .41), w = h * .825;
    const a = h * .9, [u,v] = palms[id];
    const x = W * .52, y = H * (tall ? .568 : .53);
    const space = still ? edge * .035 : -edge * .005;
    pose(child,five);
    place(child,x - space - .455*w,y+.64*h,w,h);
    child.firstChild.style.transform = '';
    pose(partner,art.waving.has(id) ? goodbye[id] : friends[id].reach);
    partner.firstChild.style.transform = id==='bear' ? 'scaleX(-1)' : '';
    place(partner,x+space+(.5-u)*a,y+(1-v)*a,a);
    const hit = Math.max(92,edge*.202);
    place(palmTap,x,y+hit/2,hit);
    palmTap.style.zIndex='4';
    roll(x,y+h*.72);
    toy.style.filter = shadow;
    toy.style.pointerEvents = 'none';
    if (still) {
      child.style.pointerEvents = '';
      child.disabled = false;
    }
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
    const n = state.faces.length;
    const lanes = (n===1 ? [.68] : n===2 ? [.32,.68] : n===3 ? [.2,.5,.8] : [.145,.38,.62,.855]).map(x=>x*W);
    const ending = ['five','done'].includes(state.phase);
    palmTap.hidden = state.phase!=='five';
    reason.hidden = state.phase!=='no';
    const facing = lanes[ours] < W*.42 ? -1 : 1;
    const waiting = state.phase === 'wave' || state.phase === 'reply' || state.phase === 'no';
    const high = H*(tall ? .515 : .545);
    if (n===4) gap=Math.min(gap,W*.215);
    for (let i=0; i<state.faces.length; i++) {
      const id = state.faces[i], el = point(id), active = i === ours;
      el.hidden = withFriend && !active;
      if (el.hidden) { el.disabled=true; continue; }
      const a = withFriend ? size*(id==='tinu' ? .82 : 1.03) : gap;
      const x = withFriend ? W*(tall ? .604 : .795) : lanes[i];
      const y = withFriend ?
        H*(tall ? .544 : .716) : high - (i===1 || n===4 && i===2 ? edge*.034 : 0);
      place(el, x, y, a);
      const eating = id === state.busy || id === state.eating;
      const facesRight = eating || ['squirrel','chellar','bear'].includes(id);
      el.firstChild.style.transform = facesRight === (x>W*.5) ? 'scaleX(-1)' : '';
      el.style.filter = !eating && !withFriend && !waiting ? shadow+' '+glow : shadow;
      el.style.pointerEvents = state.busy===id ? 'none' : '';
      el.disabled = state.busy === id;
      el.toggleAttribute('data-snack',eating);
      if (eating) {
        pose(el,friends[id].busy);
        if (active && !reason.hidden) {
          const width = Math.min(W*.57, Math.max(160,edge*.304));
          Object.assign(reason.style,{ width:width+'px', fontSize:clamp(edge*.03,16,30)+'px',
            left:clamp(x-width/2,6,W-width-6)+'px', bottom:(H-y+a+edge*.012)+'px' });
        }
      } else if (id==='tinu' && art.bunny) {
        if (state.phase==='join' && active) look(id,'run');
        else if (withFriend || state.phase==='no') look(id,'sit');
        else look(id,'wave');
      } else if (!active || !['catch','return'].includes(state.phase)) look(id,'rest');
    }
    const body = Math.max(88,size*.78), space = edge*.01;
    const reach = body/2+palm*.58+space;
    const homeX = withFriend ? (tall ? W*.29 : W*.16) : waiting ?
      clamp(lanes[ours]-facing*gap*.67, facing<0 ? reach+palm*.56 : body*.56,
        facing>0 ? W-reach-palm*.56 : W-body*.56) : W*.4;
    me = { x:homeX, y:H*(withFriend ? tall ? .865 : .83 : tall ? .81 : .9) };
    place(child,me.x,me.y,body,size);
    child.disabled = withFriend;
    child.style.pointerEvents = withFriend ? 'none' : '';
    child.firstChild.style.transform = waiting && facing===-1 ? 'scaleX(-1)' : '';
    pose(child,withFriend ? rolling : girl);
    near = withFriend ? {
      x:me.x+size*.44, y:me.y-D*.39,
    } : { x:me.x+body/2+D/2+space, y:me.y-D*.36 };
    if (withFriend) {
      const player = point(state.who);
      far = { x:tall ? W*.556 : W*.795-size*.36, y:player.offsetTop+player.offsetHeight-D*(tall ? .09 : .37) };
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
    toy.style.filter = ['offer','ball','return'].includes(state.phase) ? shadow+' '+glow : shadow;
    roll(near.x,near.y);
    if (state.phase==='incoming') roll(far.x,far.y);
    if (ending) meet(edge,tall);
  }
  function walk(x,y) {
    if (art.play) pose(child,smile);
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
    const to = ['offer','ball'].includes(state.phase) ? far : state.phase==='wave' ? from :
      center(point(state.faces.find(id=>id!==state.busy && id!==state.eating)));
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
  return { child, toy, hi, hold, point, layout, look, roll, findFriend, walk, runIn, palmTap, showMove, hush,
    get size(){return D;}, get near(){return near;}, get far(){return far;} };
}
