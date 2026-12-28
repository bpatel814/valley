// The five family tryouts use the same ink and the same clock in the
// theatre and on the drawing page. Time is milliseconds of story, not wall time.
import { pictureEdition } from '../audio/show-cut.js';
import { stories } from './stories.js';

const root = 'assets/art/final/';
const image = async path => {
  const img = new Image();
  img.src = path;
  try { await img.decode(); } catch { await img.decode(); }
  return img;
};
function between(ms,keys) {
  const i = keys.findIndex(k=>k[0]>ms);
  if(i<=0) return keys[i===0?0:keys.length-1].slice(1);
  const a=keys[i-1], b=keys[i], u=(ms-a[0])/(b[0]-a[0]);
  return a.slice(1).map((n,j)=>n+(b[j+1]-n)*u);
}

export async function loadStory(key, inkURL, {inline=false}={}) {
  const {scene: original,files,place} = stories[key];
  const scene = pictureEdition(key, original);
  // Only the separate theatre has scenery. Draw along contributes the landscape.
  const seated=inline && (key==='pan'||key==='glove');
  const [art,back,table,...images]=await Promise.all([
    image(inkURL),inline ? null : image(root+'gags/five/'+place+'.webp'),
    seated ? image(root+'family-home/room-table.webp') : null,...files.map(f=>image(root+f+'.webp'))
  ]);
  // One transform for live play, the resting picture and the pancake target.
  function layout(w,h) {
    const page=seated ? 132 : 100;
    const scale=Math.min(w/(seated?126:120), h/page);
    return {scale,top:(h-scale*page)/2};
  }
  function paint(canvas,t,light=0) {
    const ctx=canvas.getContext('2d');
    const {width:w,height:h}=canvas;
    const {scale,top}=layout(w,h);
    const pageH=scale*100, pageW=Math.min(w,pageH*1.72);
    ctx.clearRect(0,0,w,h);
    ctx.save();
    if(back) {
      const cover=Math.max(pageW/back.width,pageH/back.height);
      ctx.fillStyle=key==='flight'||key==='dadap'?'#1e2b40':'#342431';
      ctx.fillRect(0,0,w,h);
      ctx.beginPath();ctx.rect((w-pageW)/2,top,pageW,pageH);ctx.clip();
      ctx.drawImage(back,(w-back.width*cover)/2,top+pageH-back.height*cover,back.width*cover,back.height*cover);
    }
    ctx.translate(w/2,top);
    ctx.scale(scale,scale);
    ctx.imageSmoothingQuality='high';
    function draw(img,x,y,size,angle=0,ax=.5,ay=.5,flip=false) {
      if(size<=0)return;
      const width=size*img.width/img.height;
      ctx.save();
      ctx.translate(x,y);
      if(angle)ctx.rotate(angle*Math.PI/180);
      if(flip)ctx.scale(-1,1);
      ctx.drawImage(img,-width*ax,-size*ay,width,size);
      ctx.restore();
    }
    const body=(pose,x,y,h,a=0,flip=false)=>draw(images[pose-1],x,y,h,a,.5,1,flip);
    const ink=(x,y,size,a=0,ax=.5,ay=.5,flip=false)=>draw(art,x,y,size/Math.max(1,art.width/art.height),a,ax,ay,flip);
    if(table){
      // Mama and Dada were painted to the waist. Keep the entering
      // figures behind the near edge of the little table.
      ctx.save();
      ctx.beginPath();ctx.rect(-60,-8,120,108);ctx.clip();
    }
    scene.paint({t,ctx,images,art,body,ink,track:(...keys)=>between(t,keys)});
    if(table){
      ctx.restore();
      ctx.drawImage(table,-62,91,124,41);
    }
    if(light>0) {
      ctx.translate(26,75);
      ctx.scale(1,.78);
      const g=ctx.createRadialGradient(0,0,15,0,0,33);
      g.addColorStop(0,'rgba(255,240,158,0)');
      g.addColorStop(.52,'rgba(255,247,190,.53)');
      g.addColorStop(1,'rgba(255,234,166,0)');
      ctx.fillStyle=g;ctx.globalAlpha=light;ctx.fillRect(-34,-34,68,68);
    }
    ctx.restore();
  }
  return {key,paint,scene,layout,seated};
}

// Reuse one real media element across gestures on iOS. Its playhead drives
// the poses, including after an interruption. No synth fallback.
let player;
export function prime() {
  if(player)return;
  const a=player=new Audio('assets/audio/ending-silence.mp3');
  a.preload='auto';
  a.play()?.catch(()=>{if(a===player && a.src.endsWith('/ending-silence.mp3'))player=null;});
}

// Size the playing and replay canvases identically, including on rotation.
export function sizePicture(canvas,w,h) {
  const d=Math.min(devicePixelRatio||1,1900/Math.max(1,w),1536/Math.max(1,h));
  canvas.width=Math.max(1,Math.round(w*d));
  canvas.height=Math.max(1,Math.round(h*d));
}

export function present(story,{host,level=()=>1, onClose=()=>{}, quick=false}={}) {
  const {key,paint,scene:{duration,waitAt}}=story;
  const el=document.createElement(host?'div':'dialog');
  if(host) el.setAttribute('role','group');
  el.setAttribute('aria-label','A picture comes to life');
  el.id='five-stage';
  el.innerHTML=`<style>
    #five-stage{position:absolute;inset:0;box-sizing:border-box;padding:0;margin:0;width:100%;max-width:none;height:100%;max-height:none;overflow:hidden;border:0;background:transparent;touch-action:none;user-select:none;-webkit-user-select:none}
    dialog#five-stage{position:fixed;background:#ffefd6}
    dialog#five-stage::backdrop{background:#f7e5ca}
    #five-stage canvas{display:block;width:100%;height:100%;outline:none;touch-action:none}
    #five-stage button{position:absolute;top:max(16px,env(safe-area-inset-top));left:max(16px,env(safe-area-inset-left));border:0;background:#fffff0;color:#523c39;border-radius:50%;font:700 30px/1 system-ui;width:56px;height:56px;box-shadow:0 2px 6px #441f1920}
    #five-stage button[hidden]{display:none}
    #five-stage [aria-label="Continue"]{left:50%;top:50%;transform:translate(-50%,-50%);width:72px;height:72px}
    </style>
    <canvas tabindex="0" role="button" aria-label="Pause the story"></canvas>
    <button hidden aria-label="Back">‹</button>
    <button hidden aria-label="Continue">▶</button>`;
  if(host) host.replaceChildren(el); else document.body.append(el);
  const [canvas,back,resume]=el.querySelectorAll('canvas,button');
  let t=quick?duration:0,frame,closed=false,since=0,offset=0,waiting=false,paused=false,done=false;
  let frameAt=0, resyncs=0, suspect=false;
  let usingAudio=false,lastPlay=0,nowAt=0,request=0;
  const audio=player ||= new Audio();
  function size(){
    if(closed)return;
    const w=el.clientWidth,h=el.clientHeight;
    sizePicture(canvas,w,h);
    paint(canvas,t);
  }
  const observer=new ResizeObserver(size);
  function stop(){
    if(closed)return;
    closed=true;request++;cancelAnimationFrame(frame);audio.pause();
    document.removeEventListener('visibilitychange',visibility);
    window.removeEventListener('pagehide',hold);
    observer.disconnect();
    if(!host) el.close();
    el.remove();onClose();
  }
  function quiet(){
    usingAudio=false;audio.pause();offset=t;since=performance.now();
  }
  function volume(){
    const gain=level();
    audio.muted=!(gain>0);
    try {audio.volume=Math.max(0,Math.min(1,gain));} catch {}
    return gain>0;
  }
  function run(fresh){
    if(closed)return;
    const id=++request;
    el.dataset.state='playing';
    back.hidden=resume.hidden=true;
    canvas.setAttribute('aria-label','Pause the story');
    waiting=paused=false;
    frameAt=since=lastPlay=performance.now();
    if(fresh){
      offset=t;
      audio.src='assets/audio/five/'+key+(t>0?'-turn':'')+'.mp3';
      nowAt=0;
    }
    if(!volume())quiet();
    else {
      if(!fresh&&!usingAudio) { since=performance.now();offset=t; }
      else {
        usingAudio=true;
        // A rejected file should never leave a child tapping Continue
        // forever. A real interruption still holds the scene below.
        try {
          audio.play()?.catch(()=>{if(request===id&&!closed&&usingAudio)quiet();});
        } catch { quiet(); }
      }
    }
    frame=requestAnimationFrame(tick);
  }
  function tick(now){
    if(closed||paused)return;
    if(waiting) {
      const glow=.5-.5*Math.cos((now-since)*.0028);
      paint(canvas,t,glow);frame=requestAnimationFrame(tick);return;
    }
    const elapsed=Math.max(0,now-frameAt);
    frameAt=now;
    if(usingAudio) {
      if(!volume())quiet();
      else if(audio.error||audio.ended) quiet();
      else {
        const m=audio.currentTime;
        if(m>nowAt){nowAt=m;lastPlay=now;}
        if(now-lastPlay>1800 && !resyncs){quiet();frame=requestAnimationFrame(tick);return;}
        // A media clock jump must not cut straight to the last pose.
        if(resyncs && now-lastPlay>750)quiet();
        else if(unexpectedSeek(t,offset+m*1000,elapsed)){
          // Confirm twice before seeking. A single bad read needs no
          // intervention, especially on streams without range requests.
          if(!suspect){suspect=true;frame=requestAnimationFrame(tick);return;}
          suspect=false;
          nowAt=Math.max(0,(t-offset)/1000);
          lastPlay=now;
          try { audio.currentTime=nowAt; } catch { quiet(); }
          if(++resyncs>2 || (!audio.seeking && Math.abs(audio.currentTime-nowAt)>.4))quiet();
        } else { suspect=false; nowAt=m; t=Math.max(t,offset+m*1000); }
      }
    } else t=offset+Math.max(0,now-since);
    if(waitAt && !turned && t>=waitAt){
      audio.pause();
      t=waitAt;since=now;waiting=true;
      el.dataset.state='waiting';
      canvas.setAttribute('aria-label','Flip the pancake');
      back.hidden=false;
    }
    t=Math.min(t,duration);
    paint(canvas,t);
    if(t>=duration){
      done=true;audio.pause();el.dataset.state='held';stop();return;
    }
    frame=requestAnimationFrame(tick);
  }
  function hold(){
    if(closed||paused||waiting||done)return;
    request++;paused=true;cancelAnimationFrame(frame);
    audio.pause();back.hidden=resume.hidden=false;
    canvas.setAttribute('aria-label','Continue the story');
    el.dataset.state='paused';
  }
  function visibility(){ if(document.hidden)hold(); }
  let turned=false;
  function action(event){
    if(closed||document.hidden)return;
    if(waiting) {
      if(event?.detail>0){
        const box=canvas.getBoundingClientRect();
        const {scale:unit,top}=story.layout(box.width,box.height);
        const x=(event.clientX-box.left-box.width/2)/unit;
        const y=(event.clientY-box.top-top)/unit;
        if(Math.hypot(x-26,y-75)>42)return;
      }
      turned=true;cancelAnimationFrame(frame);run(true);return;
    }
    if(paused){run(false);return;}
    // A second pan tap can arrive late on a busy tablet. Protect the
    // first second of the actual flip, including a slow audio start.
    if(turned && t<waitAt+1000)return;
    if(performance.now()-since>650)hold();
  }
  canvas.onclick=action;
  canvas.onkeydown=e=>{if(!e.repeat&&(e.key==='Enter'||e.key===' ')){e.preventDefault();action();}};
  back.onclick=stop;resume.onclick=action;
  el.oncancel=e=>{e.preventDefault();stop();};
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',hold);
  if(!host) el.showModal();
  else el.onkeydown=e=>{
    // Keep the replay button's key handler away from the active controls.
    if(e.key==='Enter'||e.key===' ')e.stopPropagation();
    if(e.key==='Escape')stop();
  };
  size();observer.observe(el);
  canvas.focus({preventScroll:true});
  if(quick)stop();else run(true);
  return stop;
}

// Ignore ordinary frame jitter and sub-second audio buffering.
export function unexpectedSeek(t,media,elapsed) {
  return media-t > Math.min(400,elapsed)+450;
}
