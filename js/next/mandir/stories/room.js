import router, { homeButton, muteButton, makeButton, iconSVG } from '../../../world/router.js';
import music from '../../../audio/music.js';
import speech from '../../../audio/speech.js';
import db from '../../../state/db.js';
import { today } from '../../../state/session.js';
import { letterStages } from '../../writing-memory.js';
import { loadBa } from '../../ba/save.js';
import { newStep, tell } from '../../voice.js';
import { left } from '../../goes.js';
import { paperTaps } from '../../paper-tap.js';
import { STORY_KEY } from './stone.js';
import { loadBook } from './save.js';
import { alsoEnglish, available, begin, afterPlay, finish, names, validBook, titleWord } from './teller.js';
import { item, picture, printStone } from './shore.js';
import { Squirrel, squirrelPictures } from './squirrel.js';
import { Shore } from './stones.js';

import { button } from './stage.js';
import { panel, Telling, styles } from './pages.js';

let tail = Promise.resolve(true), room;

class Box {
  constructor(host,book,seenM,plate,lid,squirrel) {
    this.lid=lid;
    this.squirrel=squirrel;
    this.ready=!!squirrel;
    this.book=book;
    this.version=db.rowVersion('kv',STORY_KEY);
    this.seenM=seenM;
    this.plate=plate;
    this.bed=music.isPlaying();
    music.stop();
    item(host,'','style').textContent=styles;
    this.stage=item(host,'sb-stage');
    this.home=homeButton();
    this.mute=muteButton();
    this.back=makeButton({icon:'back',label:'Back to the mandir',cls:'sb-back btn--mint',onTap:()=>this.goBack()});
    host.append(this.home,this.mute,this.back);
    paperTaps(host,()=>this,'.sb-back,.sb-door,.sb-prasad,.sb-ba,.sb-lamp,.sq-done');
  }
  get busy() { return !!this.active?.busy; }
  get story() { return this.book.stories[this.id]; }
  get play() { return this.story?.play; }
  save() {
    if (this.closed || this.version!==db.rowVersion('kv',STORY_KEY) || !validBook(this.book)) return false;
    // Submit now. The database orders snapshots against restore and writer changes.
    tail=db.put('kv',STORY_KEY,structuredClone(this.book),this.version).then(value=>value!==false,()=>false);
    return tail;
  }
  clear() {
    this.active?.close();
    this.active=null;
    this.stage.replaceChildren();
    newStep();
    this.back.setAttribute('aria-label',this.id ? 'Back to the story box' : 'Back to the mandir');
  }
  doors(finished=false) {
    this.id=null;
    this.clear();
    const wood=item(this.stage,'sb-doors');
    wood.append(this.lid);
    const doors=item(wood,'sb-pair');
    for (const id of available(this.book,today(),this.ready)) {
      const story=this.book.stories[id];
      const label=id==='stones'?'The floating stones':'The little squirrel';
      const b=button(doors,label,'sb-door',null,()=>this.open(id));
      panel(b,id,story?.told ? 3 : 0,this.book,this.squirrel);
      b.setAttribute('aria-label',story?.play?.recorded ? 'Tell again. '+label:label);
      if (story?.title) printStone(item(b,'sb-title'),story.title);
      if (!story?.told || !story.play?.recorded) b.classList.add('sb-lit');
      else {
        picture(b,'family-home/mandir-diya-lit','sb-diya');
        item(b,'sb-replay','span').innerHTML=iconSVG('replay');
      }
    }
    if (this.plate?.day===today()) {
      button(wood,'Share prasad','sb-prasad','family-home/mandir-prasad',()=>router.go('ba-house',{visit:'prasad'}));
    }
    if (finished) void tell('ba_wah');
    else if (!this.book.seen) {
      this.book.seen=true;
      this.save();
      void tell('box_choose',alsoEnglish('box_choose'));
    }
  }
  open(id) {
    if (!begin(this.book,id,today(),this.ready)) { this.doors(); return; }
    this.id=id;
    this.save();
    this.advance();
  }
  completed() {
    afterPlay(this.play);
    if (this.play.step==='end') finish(this.story,today());
    this.save();
  }
  advance() {
    if (this.play.step==='end') {
      if (this.play.title && !this.story.title) {
        this.play.inscription ||= {word:titleWord(this.id),step:'write',draft:null,aided:false,together:false};
        this.clear();
        this.active=new Shore(this.stage,this,true);
        this.save();
        return;
      }
      finish(this.story,today());
      this.save();
      this.doors(!this.play.quiet);
      return;
    }
    this.clear();
    if (this.play.step==='show' || this.play.step==='play' && this.id==='squirrel') {
      this.active=new Squirrel(this.stage,this);
    } else if (this.play.step==='play') {
      this.active=new Shore(this.stage,this);
    } else this.active=new Telling(this.stage,this);
  }
  checkpoint() {
    if (this.active?.busy) return false;
    for (const id of names) {
      const s=this.book.stories[id];
      for (const key of Object.keys(s?.goes?.open || {})) s.goes=left(s.goes,Date.now(),key);
    }
    return this.save();
  }
  goBack() {
    if (this.active?.busy) return;
    if (this.id) { this.checkpoint(); this.doors(); }
    else void router.go('ba-house',{visit:'mandir'},{dir:'right'});
  }
  close() {
    this.closed=true;
    this.active?.close();
    this.home.destroy?.();
    this.mute.destroy?.();
    this.back.destroy?.();
    if (this.bed || speech.isUnlocked()) music.start();
  }
}

export default {
  id:'bridge-story',
  async mount(host,params={}) {
    await tail;
    const version=db.rowVersion('kv',STORY_KEY);
    // Reuse the decoded pictures on each return, including after a long telling.
    const lid=picture(document.createDocumentFragment(),'next/mandir/box','sb-box');
    const [book,seen,ba,squirrel]=await Promise.all([
      loadBook(db,version),letterStages(),loadBa(),squirrelPictures(),lid.decode().catch(()=>{}),
    ]);
    if (version!==db.rowVersion('kv',STORY_KEY)) throw Error('The story box changed.');
    room=new Box(host,book,seen.M!=null,ba.prasad,lid,squirrel);
    if (params.story) room.open(params.story);
    else room.doors();
  },
  unmount() { room?.close(); room=null; },
  beforeLeave:()=>room?.checkpoint(),
  busy:()=>!!room?.active?.busy,
  breakBusy:()=>!!(room?.active?.busy || room?.active?.action),
  onBack:()=>room?.goBack(),
};
