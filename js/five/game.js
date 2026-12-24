// Every Draw along ending plays on the drawing screen, including replays and
// reduced-motion poses. Use transparent actors and props here. Only the
// standalone review theatre owns a backdrop.
import {loadStory,present,prime,sizePicture} from './stage.js';
import music from '../audio/music.js';
import {isMuted,effectsGain} from '../audio/sfx.js';
import speech from '../audio/speech.js';
import {endingReplays} from '../world/ending-replays.js';
import {cropDrawing} from '../world/drawing-gag.js';

export function arm(host, eligible) {
  const touch=()=>{ if(eligible() && !isMuted() && effectsGain()>0) prime(); };
  host.addEventListener('pointerup',touch,{capture:true});
  host.addEventListener('touchend',touch,{capture:true,passive:true});
  host.addEventListener('keydown',touch,{capture:true});
}

export function tryStory({preview,gag,png,freeze=()=>{},active=()=>true,
  stage:reviewStage,still=false,startAfter}) {
  const alive=()=>on && preview.isConnected && active();
  let on=true, close, timer, ready=false;
  const replay=endingReplays(()=>ready && alive());
  const pause=ms=>new Promise(resolve=>{timer=setTimeout(resolve,ms);});
  async function show(){
    const [crop]=await Promise.all([cropDrawing(png),pause(startAfter ?? (preview.dataset.dressed==='true'?3000:1750))]);
    if(!crop||!alive()) return;
    const story=await loadStory(gag.play,crop.src,{inline:true});
    if(!still) {
      for(let ms=0;ms<7500 && speech.isSpeaking() && alive();ms+=120)await pause(120);
      await pause(250);
    }
    if(!alive())return;
    const stage=reviewStage || document.createElement('div');
    stage.className='bridge-gag is-ready';
    Object.assign(stage.dataset,{gag:gag.id,play:gag.play});
    Object.assign(stage.style,{position:'absolute',pointerEvents:'auto',zIndex:1,touchAction:'manipulation',cursor:'pointer'});
    if(!reviewStage)preview.after(stage);
    const final=document.createElement('canvas');
    Object.assign(final.style,{width:'100%',height:'100%',display:'block',pointerEvents:'none'});
    function fit(){
      const a=preview.getBoundingClientRect(),b=stage.parentElement.getBoundingClientRect();
      const extra=story.seated ? a.height*.10 : 0;
      Object.assign(stage.style,{left:a.left-b.left+'px',top:a.top-b.top-extra+'px',width:a.width+'px',height:a.height+2*extra+'px'});
      if(ready) {
        sizePicture(final,stage.clientWidth,stage.clientHeight);
        story.paint(final,story.scene.duration);
      }
    }
    fit();
    const resize=new ResizeObserver(()=>{if(alive())fit();});
    resize.observe(preview); resize.observe(stage.parentElement);
    cleanup=()=>resize.disconnect();
    const reduced=()=>document.documentElement.classList.contains('reduced-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
    function act(){
      if(!alive())return;
      const prior=stage.dataset.phase==='done';
      stage.dataset.phase=prior?'again':'act';
      stage.dataset.finished='false';ready=false;
      const musicWasOn=!still&&!music.isMuted();
      if(musicWasOn)music.mute(true);
      function settle(){
        if(musicWasOn&&!isMuted())music.mute(false);
        if(!alive())return;
        stage.replaceChildren(final);
        stage.setAttribute('role','button');
        stage.setAttribute('aria-label','Play again: '+gag.title);
        stage.tabIndex=0;
        ready=true; fit(); stage.dataset.phase='done'; stage.dataset.finished='true';
      }
      if(still||reduced()){ settle();return; }
      stage.removeAttribute('role');
      stage.removeAttribute('aria-label');
      stage.removeAttribute('tabindex');
      try {close=present(story,{host:stage,level:()=>isMuted()?0:effectsGain()/.56,onClose:settle});}
      catch {settle();}
    }
    freeze();
    preview.disabled=true;
    preview.style.visibility='hidden';
    if(!still){
      replay.shown(gag.id);
      replay.bind(stage,()=>gag.id,act);
    }
    act();
  }
  let cleanup;
  void show().catch(()=>{ /* Leave her working picture in place on a missing asset. */ });
  return ()=>{on=false;clearTimeout(timer);replay.cancel();close?.();cleanup?.();};
}
