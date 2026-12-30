// Home after the crossing. A hand can lift one corner at a time, or leave
// the toys here and go straight back outside. This page has no save of its own.
import { isPreviewRouteEnabled } from '../data/preview-access.js';
import settings from "../state/settings.js";
import { loadMeadowLabel } from "../state/meadow-labels.js";
import router from "./router.js";
import bus from "./bus.js";

const art = "assets/art/final/";
const river = art + "riverlight/";
const clamp = x => Math.min(1, Math.max(0, x));
const phase = (t, a, b) => clamp((t-a)/(b-a));
const arc = k => 4*k*(1-k);
const mix = (a,b,k) => a + (b-a)*k;

async function nameTag(root) {
  if (!settings.isActivityEnabled("meadow")) return;
  const word = settings.get().valleyProfile === "veer" ? "VEER" : "RAYNA";
  const label = await loadMeadowLabel(word).catch(() => null);
  if (!label || !root.isConnected) return;
  const tag = document.createElement("button");
  tag.type = "button";
  tag.className = "gn-tag";
  tag.setAttribute("aria-label", "Visit my handwritten name in the meadow");
  const canvas = document.createElement("canvas");
  canvas.width = 100 * word.length + 110;
  canvas.height = 160;
  const g = canvas.getContext("2d");
  g.translate(55, 30);
  g.lineJoin = g.lineCap = "round";
  label.snapshots.forEach(({ strokes }, i) => {
    g.strokeStyle = label.inkColors?.[i] || ["#9f3951","#3b608e","#28796d","#83519c","#80432d"][i];
    g.lineWidth = 9;
    for (const stroke of strokes) {
      g.beginPath();
      g.moveTo(stroke[0].x,stroke[0].y);
      for (const p of stroke) g.lineTo(p.x,p.y);
      g.stroke();
    }
    g.translate(100,0);
  });
  tag.append(canvas);
  tag.onclick = () => router.go("meadow", {word, mode: settings.get().learningLevel || "explore", viewingSaved: true});
  root.append(tag);
}

function sew(sail, ink, trip, ratio) {
  const cloth = document.createElement("canvas");
  cloth.width = cloth.height = 512;
  const ctx = cloth.getContext("2d");
  ctx.scale(512,512);
  ctx.drawImage(sail,0,0,1,1);
  ctx.translate((1-ratio)/2,0);
  ctx.scale(ratio,1);
  if (ink?.naturalWidth) ctx.drawImage(ink,.32,.55,.36,.36);
  ctx.lineCap = ctx.lineJoin = "round";
  for (const s of trip.strokes || []) {
    if (!s.points.length) continue;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = .036;
    ctx.beginPath();
    ctx.moveTo(...s.points[0]);
    for (const p of s.points) ctx.lineTo(...p);
    ctx.stroke();
  }
  return cloth;
}

export function openGoodnight(host, { trip = {}, sound, voice, again, calm = false, souvenir, quilt: initialPull = 0, remember = () => {} }) {
  const root = document.createElement("div"), canvas = document.createElement("canvas");
  const boat = document.createElement("button");
  root.className = "goodnight";
  root.dataset.tucked = "false";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Pull your sail up to tuck Bear and Chellar in");
  boat.type = "button";
  boat.className = "gn-again";
  boat.setAttribute("aria-label", "Return to the lake");
  boat.onclick = again;
  root.append(canvas);
  if (again && isPreviewRouteEnabled('riverlight')) root.append(boat);
  host.append(root);
  void nameTag(root);
  const ctx = canvas.getContext("2d");
  const mama = trip.parent === "mama";
  const frames = {};
  let W, H, U, frame, start, previous, quilt, end, alive = true;
  let pull = initialPull, target = initialPull, hand = .5, lift = 0, lastHint = 0;
  let opening = true, landed = false;
  let kiss = -1e5, breath = -1e5, blink = -1e5, lastSound = -1e5;
  const fingers = new Map();
  const play = (name, vol = .75) => { if (alive && !document.hidden) sound?.play(name,vol); };
  function request() {
    if (!frame && alive) frame = requestAnimationFrame(paint);
  }
  function load(key, src = river + key + ".webp") {
    const img = frames[key] = new Image();
    img.onload = () => { if (key === "sail" || key === "ink") quilt = null; request(); };
    img.src = src;
  }
  for (const key of ["cat-sit","cat-peek","cat-crouch","cat-leap","cat-land","sail"]) load(key);
  for (const p of [0,1,2,3,6,7,8]) load("bear-sleep" + p);
  load("cat-sleep4");
  load("adult",art + (mama ? "people/mama/clapping" : "people/daddy/catching") + ".webp");
  load("kiss",art + (mama ? "gags/plays/kiss4" : "people/daddy/smooch") + ".webp");
  load("heart",art + "stickers/draw_heart.webp");
  if (["lotus","star"].includes(souvenir)) load(souvenir);
  if (trip.ink?.startsWith("data:image/png")) load("ink",trip.ink);

  function resize() {
    fingers.clear();
    quilt=null;
    W = root.clientWidth; H = root.clientHeight;
    U = Math.min(W*.91, H);
    const scale = Math.min(2,devicePixelRatio || 1,1800/Math.max(W,H));
    canvas.width = W*scale; canvas.height = H*scale;
    ctx.setTransform(scale,0,0,scale,0,0);
    request();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  resize();

  // Art is anchored at the feet. Mama's blowing-kiss pose is on the left
  // half of the old two-person painting. No stretching of the puppets.
  function draw(key,x,y,h,angle=0,flip=false,alpha=1) {
    const img = frames[key];
    if (!img?.naturalWidth || alpha <= 0) return;
    const blowing = key==="kiss" && mama;
    const w = blowing ? 230 : img.width;
    const dw = h*w/img.height;
    ctx.save();
    ctx.translate(x,y); ctx.rotate(angle);
    if (flip) ctx.scale(-1,1);
    if (blowing) {
      // Keep the outstretched hand, ending before Daddy's raised fingers.
      ctx.beginPath();
      ctx.rect(-dw*.5,-h,dw*.84,h);
      ctx.rect(-dw*.5,-h*.8,dw,h*.19);
      ctx.clip();
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(img,0,0,w,img.height,-dw/2,-h,dw,h);
    ctx.restore();
  }
  function shadow(x,y,w) {
    ctx.save();
    ctx.translate(x,y); ctx.scale(w,w*.17);
    const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
    gradient.addColorStop(0,"#30224170"); gradient.addColorStop(1,"#30224100");
    ctx.fillStyle = gradient; ctx.fillRect(-1,-1,2,2); ctx.restore();
  }
  function blanket(after, hint, breathLift) {
    if (!quilt && frames.sail.naturalWidth) quilt = sew(frames.sail,frames.ink,trip,Math.min(1,H/W*.86));
    if (!quilt) return;
    const w = Math.min(.59*W, .83*U), x = W*.49-w*.5;
    const tuck = phase(after, 150, 570);
    const top = H*.686 + .04*U - U*(.194*pull - .045*tuck) - hint;
    const bottom = H*1.015;
    // Cross-sections of the hem lag behind the held point, settling back
    // under the weight of the cloth. The kitten pulls one side back down.
    for (let i=0;i<64;i++) {
      const f = i/64;
      const tug = Math.exp(-26*(f-hand)**2)*lift;
      const paw = Math.exp(-80*(f-.26)**2)*arc(phase(after,930,1530));
      const hem = top + U*(.08*(f-.5)**2 - .052*tug - .06*paw - breathLift*Math.sin(Math.PI*f));
      ctx.drawImage(quilt,i*8,0,8,512, x+w*f,hem,w/64+.6,bottom-hem);
    }
    draw(souvenir,x+w*.09,top+U*.095,U*.103,-.14);
  }

  function paint(now) {
    frame=0;
    if (!alive || !W || !H) return;
    start ??= now;
    const dt = Math.min(60,now-(previous || now));
    previous = now;
    const elapsed = now-start;
    const after = end ? now-end : -1;
    if (opening && elapsed > 495 && voice?.ready()) {
      opening = false;
      if (!end) voice.say("voyage_quilt");
    }
    const k = calm ? 1 : 1-Math.exp(-dt/82);
    pull += (target-pull)*k;
    lift += ((fingers.size && !end ? 1 : 0)-lift)*k;
    const portrait = H > W;
    const parentX = W*(portrait ? .855 : .859), parentY = H*(portrait ? .60 : .82);
    const adultH = U*(portrait ? .41 : .615);
    const bearX = W*.565, bearY = H*.671;
    const catX = W*(portrait ? .26 : .274);
    const hintTime = now - (lastHint || start);
    const hint = calm || end || fingers.size ? 0 : arc(phase(hintTime,1300,2750)) + arc(phase(hintTime,6100,7550));
    const kissing = now-kiss;
    const fling = phase(kissing,340,1060);
    const sleep = now-breath;
    const swell = arc(phase(sleep,0,1670));
    const still = calm ? 0 : swell;
    ctx.clearRect(0,0,W,H);
    shadow(parentX,parentY,U*.18);
    const sending = kissing>=0 && kissing<1180;
    draw(sending ? "kiss" : "adult", parentX,parentY,adultH,calm ? 0 : -.092*arc(phase(kissing,0,1100)),mama);
    shadow(bearX,bearY,U*.235);
    const snooze = after >= 280;
    let bear = 0;
    if (snooze) bear = still > .66 ? 8 : still > .22 ? 7 : 6;
    else if (end || pull > .7) bear = 3;
    else if (pull > .29 || elapsed > 1460 && elapsed < 2350) bear = 2;
    else if (elapsed > 690 && elapsed < 1460 || now-blink < 670) bear = 1;
    const slouch = bear===3 ? .047 : 0;
    draw("bear-sleep"+bear,bearX,bearY+U*(.012*arc(phase(after,220,540))),
      U*(snooze ? .27 : .391-slouch),calm ? 0 : -.08*arc(phase(after,0,330)),snooze);
    const jump = calm ? Number(!!end) : phase(after,610,1110);
    const catY = H*.73;
    const cat = !end ? pull > .36 ? "peek" : "sit" : calm ? "sleep4" : after < 610 ? "crouch" :
      after < 1110 ? "leap" : after < 1300 ? "land" : after < 1890 ? "peek" : "sleep4";
    const cx = mix(catX,bearX-U*.287,jump);
    shadow(cx,catY,U*.13);
    draw("cat-"+cat,cx,mix(catY,bearY-.033*U,jump)-U*(calm ? 0 : .145*arc(jump)),
      U*(cat==="sleep4" ? .18 : cat==="leap" ? .17 : .242),.09*arc(jump));
    blanket(after,hint*U*.051,still*.009);
    if (sending && !calm) draw("heart",mix(parentX-adultH*.105,bearX,fling),
      mix(parentY-adultH*.57,bearY-U*.238,fling)-arc(fling)*U*.094,
      U*(.044+.044*arc(fling)),.19*arc(fling),false,phase(kissing,225,475)*(1-phase(kissing,975,1175)));
    if (end && !landed && after>=1110) {
      landed = true;
      if (!calm && after<1420) play("nestle",.86);
    }
    if (end && after>1840 && !root.dataset.asleep) {
      root.dataset.asleep = "true"; breath=now; play("snore",.65);
    }
    if (end && after>3700 && !root.dataset.kissed) {
      root.dataset.kissed = "true"; kiss=now; play("kiss",.65);
      voice?.say("grandma_goodnight");
    }
    if (fingers.size || Math.abs(target-pull)>.001 || lift>.001 || (!end && hintTime<7600) ||
        end && after<5100 || sleep<1700 || kissing<1200 || now-blink<700) request();
  }
  function tuck(now) {
    target=1; remember(1); end=now; fingers.clear(); root.dataset.tucked="true";
    bus.emit("voyage:score","asleep");
    play("sleep"); request();
  }
  const point = e => {
    const bounds = canvas.getBoundingClientRect();
    return {x:e.clientX-bounds.left,y:e.clientY-bounds.top};
  };
  canvas.onpointerdown = e => {
    if (e.button!==0) return;
    const p = point(e);
    if (p.x > .734*W && p.y < .82*H) {
      if (performance.now()-kiss>1550) { kiss=performance.now();play("kiss",.6);request(); }
      return;
    }
    if (end) {
      if (performance.now()-end>5020 && performance.now()-breath>1850) {
        breath=performance.now();play("bubble",.5);request();
      }
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,p); request();
  };
  canvas.onpointermove = e => {
    const prev=fingers.get(e.pointerId);
    if (!prev || end) return;
    const p=point(e), delta=prev.y-p.y;
    if (Math.abs(delta)<2) return;
    fingers.set(e.pointerId,p);
    if (delta<0 || prev.y < .37*H) return;
    hand = clamp(.5+(p.x-W*.49)/Math.min(.59*W,.83*U));
    target = clamp(target+delta/(U*.215));
    const now=performance.now();
    if (target>=.96) tuck(now);
    else if (now-lastSound>190) { play("quilt",.8);lastSound=now; }
    request();
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (fingers.delete(e.pointerId)) {
      if(target>0)remember(target);
      lastHint=performance.now();
      if (e.type==="pointerup" && target===0 && lastHint-blink>1200) {
        blink=lastHint; play("yawn",.52);
      }
      request();
    }
  };
  const blur=()=>fingers.clear();
  window.addEventListener("blur",blur);
  return () => {
    alive=false; cancelAnimationFrame(frame); observer.disconnect();
    window.removeEventListener("blur",blur); root.remove();
  };
}
