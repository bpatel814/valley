export const style = `
.hw-yard, .hw-yard * { box-sizing:border-box; }
.hw-yard { position:absolute; overflow:hidden; inset:0; background:80% 50%/max(117%,150vh) auto no-repeat url('./assets/art/final/next/party/yard.webp') #f6c676; touch-action:none; }
.hw-yard.hw-left { background-position:20% 50%; }
.hw-yard img { object-fit:contain; pointer-events:none; user-select:none; -webkit-user-drag:none; }
.hw-actor { position:absolute; width:32%; height:47%; bottom:10%; left:3.5%; pointer-events:none; }
.hw-actor::before { content:""; position:absolute; width:68%; height:9%; bottom:-2%; left:16%; background:#76412854; border-radius:50%; filter:blur(.55vmin); }
.hw-costume { position:absolute; inset:0; }
.hw-person { position:absolute; width:100%; height:100%; object-position:bottom; }
.hw-cat { container-type:size; }
.hw-cat-view { position:absolute; overflow:hidden; width:100%; width:min(105cqw,106cqh); aspect-ratio:1; left:50%; bottom:-3.5%; translate:-50% 0; }
.hw-yard .hw-cat-sheet { position:absolute; width:300%; max-width:none; height:200%; object-fit:fill; }
.hw-yard .hw-cat-sheet[hidden] { display:none; }
.hw-cat-tag { position:absolute; width:18%; height:auto; translate:-50% -50%; rotate:-4deg; padding:.65%;
  background:center/100% 100% no-repeat url('./assets/art/final/next/words/card.webp'); filter:drop-shadow(0 2px 1px #532f2359); }
/* He faces the paper on both sides. His name stays readable. */
.hw-left:not(.hw-tall) .hw-cat-view, .hw-left:not(.hw-tall) .hw-cat-tag { scale:-1 1; }
.hw-actor[data-pose=BAT] .hw-costume { transform-origin:50% 0; }
.hw-actor[data-pose=BAT] .hw-person { height:90%; object-position:top; }
.hw-actor[data-pose=BAT]::before { opacity:.4; }
.hw-actor[data-pose=BAT]::after { content:""; position:absolute; left:-62.5%; width:225%; top:-30%; height:32%;
  border-bottom:.55vmin solid #946039; box-shadow:0 .23vmin 0 #63391f; border-radius:0 0 50% 50%; }
.hw-yard:not(.hw-tall,.hw-left) .hw-actor[data-pose=BAT]::after { clip-path:inset(0 17% -8% 0); }
.hw-yard.hw-left:not(.hw-tall) .hw-actor[data-pose=BAT]::after { clip-path:inset(0 0 -8% 17%); }
.hw-change { animation:hw-change .55s ease-out; transform-origin:50% 98%; }
.hw-actor[data-pose=BAT] .hw-change { animation:hw-swing .88s ease-out; }
.hw-worn { position:relative; width:fit-content; height:100%; margin:auto; }
.hw-worn .hw-person { position:relative; display:block; width:auto; max-width:none; }
.hw-tag { position:absolute; height:10%; }
.hw-actor[data-pose=SAT] .hw-worn { height:79%; top:21%; }
.hw-actor[data-pose=SAT] .hw-tag { background:#fff8d7; border:.24vmin solid #884413; border-radius:.7vmin; box-shadow:0 .28vmin .24vmin #532f2359; }
.hw-dream { position:absolute; width:23%; height:27%; top:9%; left:12%;
  background:center/contain no-repeat url('./assets/art/final/marks/cloud.webp'); filter:drop-shadow(0 .4vmin .54vmin #8f582f4d); }
.hw-dream img { position:absolute; width:66%; height:63%; left:17%; bottom:17%; }
.hw-dream .hw-choose { left:76%; bottom:8%; width:24%; height:30%; filter:drop-shadow(0 .3vmin .3vmin #7c453955); }
.hw-dream::before,.hw-dream::after { content:""; position:absolute; left:39%; bottom:-2%; width:11%; aspect-ratio:1; background:#eff9fc; border:.28vmin solid #916b48; border-radius:50%; }
.hw-dream::after { left:33%; bottom:-11%; width:6%; }
.hw-paper { position:absolute; container-type:size; inset:26% 3.5% 20% 38%; border-radius:4vmin; border:.58vmin solid #ad713e;
  box-shadow:inset 0 0 1.8vmin #e9b87585, inset 0 .6vmin 0 #fffdf0, 0 .75vmin 0 #ce9156,0 1.1vmin 0 #8d5736,0 2vmin 3.5vmin #6d381453;
  background:linear-gradient(110deg,#fff2cf,#fffae9 41%,#ffefc8); }
.hw-strip { position:absolute; inset:13% 4% 16%; }
/* The two readings take the pencil's spot below the ink. Leave the
   example and the word line in view, including on a turned tablet. */
.hw-options { top:100%; margin-top:-8px; }
.hw-paper:has(.hw-options) .hw-pencil { visibility:hidden; }
.hw-paper.hw-five .hw-strip { left:2.5%; right:2.5%; }
.hw-paper.hw-two .hw-strip { top:19%; bottom:23%; }
.hw-paper.hw-two .hw-model:not(.hw-turned) { left:12%; width:76%; }
.hw-eraser { position:absolute; right:4%; bottom:0; width:10%; aspect-ratio:1; min-width:54px; min-height:54px; transform:translateY(24%) rotate(-7deg); border:0; border-radius:50%; background:#fff6d7; box-shadow:0 .4vmin .6vmin #6b472d55; padding:1%; }
.hw-eraser img {width:100%;height:100%;}
.hw-eraser[hidden],.hw-tag[hidden],.hw-crayon[hidden] { display:none; }
.hw-pencil { position:absolute; top:77%; height:22%; min-height:54px; width:24%; margin-left:-4%; border:0; background:transparent; padding:0; }
/* A square takes its size from the shorter of the strip height and its
   share of the width. Keep the pencil just outside the actual writing area. */
@supports (width:1cqw) {
  .hw-pencil { top:calc(48.5% + min(15.333cqw,35.5cqh)); }
  .hw-five .hw-pencil { top:calc(48.5% + min(9.5cqw,35.5cqh)); }
  .hw-two .hw-pencil { top:calc(48% + min(23cqw,29cqh)); }
}
.hw-touch { position:absolute; width:39%; height:78%; top:12%; left:0; filter:drop-shadow(0 .35vmin .15vmin #82462566); }
.hw-crayon { position:absolute; pointer-events:none; left:36%; top:25%; width:55%; height:auto;
  transform-origin:3% 3%; translate:-3% -3%; transform:rotate(-21deg); filter:drop-shadow(0 .4vmin .4vmin #80403247); }
.hw-pencil.hw-mystery { margin-left:-5%; width:26%; height:19%; top:77.5%; background:linear-gradient(#fffdfa,#ffebbb);
  border:.4vmin solid #a96836; border-radius:5vmin; box-shadow:inset 0 0 0 .33vmin #fff8e6,0 .4vmin #cc8b47,0 .58vmin #8e552c; }
.hw-mystery .hw-touch { display:none; }
.hw-mystery::before { content:"?"; position:absolute; display:grid; place-items:center; inset:0 50% 0 3%;
  background:center/contain no-repeat url('./assets/art/final/marks/cloud.webp'); color:#91407a; font:bold 4.5vmin/1 Georgia,serif; }
.hw-mystery .hw-crayon { width:37%; left:47%; top:35%; }
.hw-choose { animation:hw-invite .8s ease-in-out 4s 2; }
.hw-pencil .hw-touch { animation:hw-invite .8s ease-in-out 1.5s 2; }
@keyframes hw-invite { 50% { transform:translateY(-.65vmin) scale(1.1); } }
.hw-pencil:active { transform:translateY(3px); }
.hw-yard.hw-left .hw-paper { left:3.5%; right:38%; }
.hw-yard.hw-left .hw-actor { right:3.5%; left:auto; }
.hw-yard.hw-left .hw-dream { right:12%; left:auto; }
.hw-yard.hw-tall { background-image:url('./assets/art/final/next/party/yard-tall.webp'); background-size:auto 164%; background-position:center 100%; }
.hw-yard.hw-tall .hw-paper { inset:54% 5% 7%; }
.hw-yard.hw-tall .hw-dream { left:50%; width:38%; top:10%; height:22%; }
.hw-yard.hw-tall .hw-dream::before { left:15%; bottom:-1%; }
.hw-yard.hw-tall .hw-dream::after { left:8%; bottom:-9%; }
.hw-yard.hw-tall .hw-actor { left:5%; width:46%; bottom:49%; height:35%; }
.hw-yard.hw-tall .hw-actor[data-pose=BAT]::after { left:-160%; width:420%; top:-40%; height:42%; }
.hw-yard.hw-tall .hw-dream { z-index:1; }
.hw-dream { pointer-events:none; }
.hw-go-cat { pointer-events:auto; }
@media (min-width:680px) {
  .hw-yard.hw-tall:has(.hw-kept) .hw-dream { top:max(12%,142px); height:21%; }
}
.hw-yard [hidden] { display:none!important; }
.hw-model { position:absolute; display:flex; align-items:center; justify-content:space-evenly; top:1%; height:19%; width:92%; left:4%; padding:0; border:0; color:#754535; font:700 clamp(24px,6vmin,68px)/1 Arial,sans-serif; background:none; opacity:1; }
.hw-model span { flex:1; text-align:center; font-family:Arial,sans-serif; }
.hw-model:disabled { color:#754535; -webkit-text-fill-color:#754535; pointer-events:none; }
.hw-model.hw-turned { width:24%; left:38%; height:18%; }
.hw-turned img { height:100%; width:100%; }
.hw-unicorn { position:absolute; width:14%; height:27%; right:-3%; top:-14%; transform:rotate(6deg); }
.hw-go-cat { position:absolute; inset:0; background:transparent; border:none; cursor:pointer; padding:0; }
/* On the first name, the cat offers another page. Keep it out of the
   thought bubble, which means "write this", and away from the paper. */
.hw-yard.hw-name .hw-dream {
  inset:auto auto 2% 2%; width:clamp(68px,min(15vmin,12vw),136px); height:auto;
  aspect-ratio:1.15; background:none;
}
.hw-yard.hw-name.hw-left .hw-dream { left:auto; right:2%; }
.hw-yard.hw-name.hw-tall .hw-dream { inset:26% 3% auto auto; width:clamp(72px,16vmin,144px); }
.hw-name .hw-dream::before,.hw-name .hw-dream::after { content:none; }
.hw-name .hw-go-cat { background:left center/auto 100% no-repeat url('./assets/art/final/ui/button_base.webp'); }
.hw-name .hw-go-cat img { left:16%; bottom:20%; width:55%; height:62%; }
.hw-name .hw-go-cat .hw-switch { left:auto; right:0; bottom:1%; width:41%; height:47%; }
.hw-name .hw-go-cat:active { transform:translateY(3px); }
.hw-question { position:absolute; left:25%; top:12%; width:50%; height:74%; text-align:center; color:#91407a; font:bold 11vmin/1.5 system-ui; }
.hw-nap { position:absolute; bottom:0; width:100%; aspect-ratio:3.76; }
.hw-catnap { position:absolute; bottom:67%; width:32%; left:31%; }
.hw-line { position:absolute; top:0; height:19%; left:33%; right:max(10%,100px); }
.hw-yard.hw-left .hw-line { left:5%; right:max(33%,216px); }
.hw-yard.hw-tall .hw-line { height:11.5%; left:max(16%,124px); right:max(16%,100px); }
.hw-yard.hw-tall.hw-left .hw-line { left:5%; right:max(24%,212px); }
/* Reserve the system corner once for the entire line. Never allow a
   single peg to step sideways over its neighbour when the iPad turns. */
html[data-ipad-chrome="fullscreen"] .hw-yard.hw-tall .hw-line { left:max(25%,202px); }
html[data-ipad-chrome="fullscreen"] .hw-yard.hw-left .hw-line { left:max(12%,116px); }
html[data-ipad-chrome="fullscreen"] .hw-line .steps-aside { translate:none; }
@media (max-width:679px) {
  html[data-ipad-chrome="fullscreen"].hand-left .hw-yard > .home.steps-aside { translate:none; }
  html .hw-yard.hw-tall .hw-line,html[data-ipad-chrome="fullscreen"] .hw-yard.hw-tall .hw-line {
    left:3%; right:6%; top:90px; height:clamp(70px,10vh,95px); z-index:3;
  }
  .hw-yard.hw-tall:has(.hw-kept) .hw-actor { height:min(31%,calc(51% - 164px)); }
  .hw-yard.hw-tall:has(.hw-kept) .hw-dream { top:max(20%,168px); height:min(21%,calc(46% - 168px)); }
  .hw-yard.hw-tall:has(.hw-kept) .hw-actor[data-pose=BAT]::after { top:-40%; }
}
.hw-rope { position:absolute; width:100%; left:0; height:55%; top:0; object-fit:fill!important; }
.hw-kept { position:absolute; width:18%; height:53%; min-height:46px; padding:0; border:none; background:center/100% 100% no-repeat url('./assets/art/final/next/words/card.webp'); filter:drop-shadow(0 3px 2px #85491948); }
.hw-kept canvas { position:absolute; left:7%; top:13%; height:78%; width:86%; }
.hw-kept img { position:absolute; height:48%; width:26%; top:-27%; left:37%; }
.hw-next-cards { position:absolute; left:90%; top:28%; width:12%; height:57%; min-height:48px; min-width:48px; padding:0; background:transparent; border:none; }
.hw-next-cards img { width:100%; height:100%; }
@media (min-width:680px) {
  .hw-kept, .hw-next-cards, .hw-pencil, .hw-model.hw-turned { min-height:88px; }
  .hw-kept, .hw-next-cards { min-width:88px; }
  .hw-next-cards { left:auto; right:0; }
  .hw-short-line .hw-kept { width:22%; }
  .hw-model.hw-turned { top:min(1%,calc(19% - 94px)); }
}
.hw-finished .home { filter:drop-shadow(0 0 4px #fffbe4) drop-shadow(0 0 10px #ffdf4a); animation:hw-invite .9s ease-in-out .25s 2; }
.hw-finished:not(.hw-tall) .hw-actor[data-pose=BAT] { bottom:16%; height:54%; }
.hw-yard.hw-tall.hw-finished .hw-actor { left:27%; }
.hw-paper-job { position:absolute; inset:15% 4% 5%; }
.hw-back { position:absolute; left:0; bottom:7%; width:30%; height:67%; object-position:bottom; }
.hw-real-paper { position:absolute; width:65%; right:2%; top:12%; aspect-ratio:1.67; }
.hw-real-mat { position:absolute; width:100%; height:100%; }
.hw-paper-prompt { position:absolute; top:17%; left:15%; height:35%; width:27%; }
.hw-asking { display:flex; align-items:center; justify-content:center; gap:4%; }
/* Keep the note anchored to the painted shirt (460 by 640) on rotation. */
.hw-paper-answer { position:relative; width:min(46%,50vh); aspect-ratio:460/640; padding:0; background:none; border:none; }
.hw-answer-back, .hw-stuck img:first-child { display:block; width:100%; height:100%; }
.hw-stuck { position:absolute; left:32%; top:39%; width:36%; transform:rotate(-6deg); filter:drop-shadow(0 .45vmin .25vmin #38291fb3); }
.hw-stuck .hw-paper-prompt { width:80%; left:10%; height:82%; top:9%; }
.hw-tall .hw-paper-job .hw-back { left:30%; width:40%; top:0; height:43%; }
.hw-tall .hw-real-paper { top:46%; width:96%; }
@keyframes hw-change { from { transform:scale(.88); } 54% {transform:scale(1.04);} }
@keyframes hw-swing { from { transform:rotate(-16deg); } 38% {transform:rotate(10deg);} 70% {transform:rotate(-5deg);} }
.reduced-motion .hw-yard * { animation:none!important; }
@media(prefers-reduced-motion: reduce) { .hw-yard * { animation:none!important; } }
`;
