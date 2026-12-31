export const styles = `
.kitten {
  position:absolute; inset:0; overflow:hidden; isolation:isolate; touch-action:none;
  background:#d8efd6 url(assets/art/final/next/kitten/care-mat.webp) center / 100% 100% no-repeat;
}
.kitten * { box-sizing:border-box; touch-action:none; }
.kitten button { appearance:none; display:grid; position:relative; place-items:center; padding:0; margin:0; border:0; background:none; cursor:pointer; }
.kitten img { width:100%; height:100%; object-fit:contain; pointer-events:none; user-select:none; }
.kitten .is-held { z-index:12; scale:1.09; }
.kitten .is-hot { filter:drop-shadow(0 0 11px white); }
.kitten .kpaw-table {
  width:min(62vw, 91vh * var(--ratio)); position:absolute; top:50%; left:50%; translate:-50% -50%;
}
.kitten .kpaw-towel {
  position:absolute; bottom:-4%; width:85%; left:7.5%; height:auto;
  filter:drop-shadow(0 5px 4px #64392840);
}
.kitten .kpaw-paw { position:relative; display:block; width:100%; }
.kitten .kpaw-table .kpaw-paw { filter:drop-shadow(0 6px 6px #64392833); }
.kitten .kpaw-paw > :is(img,canvas,.kpaw-rough) { position:absolute; width:100%; height:100%; inset:0; }
.kitten .kpaw-rough, .kitten .kpaw-filing { pointer-events:none; }
.kitten .kpaw-rough .kpaw-tip { position:absolute; object-fit:fill; transform-origin:50% 95%; }
.kitten .kpaw-tender .kpaw-tip { filter:drop-shadow(0 .9vmin .6vmin #ef7785d6); }
.kitten .kpaw-tip.kpaw-smooth { display:none; }
.kitten .kpaw-paw > .kpaw-filing { inset:auto; position:absolute; width:34%; height:auto; translate:-50% -50%; rotate:-9deg; filter:drop-shadow(1px 2px 3px #613e3277); }
.kitten .kpaw-ink { -webkit-mask-size:100% 100%; mask-size:100% 100%; cursor:crosshair; opacity:.95; }
.kitten .kpaw-worn { opacity:.47; pointer-events:none; }
.kitten .kpaw-small { pointer-events:none; -webkit-mask-image:linear-gradient(#000 50%,#0000 84%); mask-image:linear-gradient(#000 50%,#0000 84%); }
.kitten .kpaw-pad {
  position:absolute; bottom:20%; left:50%; translate:-50% 0; width:32%; aspect-ratio:1.18;
  filter:drop-shadow(0 .6vmin .4vmin #58313047);
}
.kitten .kpaw-pad img { position:absolute; }
.kitten .kpaw-pad .kpaw-guide { width:59%; height:69%; top:11%; transform:rotate(-13deg); }
.kitten .kpaw-held { filter:drop-shadow(0 0 12px #fff2b0); scale:.94; }
.kitten :is(.kpaw-held,.kpaw-warm)::after { content:''; position:absolute; width:39%; height:39%; right:-28%; top:-16%; background:center / contain no-repeat url(assets/art/final/ui/heart.webp); }
.kitten .kpaw-water { display:none; position:absolute; inset:0 -4% 18%; }
.kitten .kpaw-wet { display:block; }
.kitten .kpaw-lather { position:absolute; inset:0; opacity:.85; object-fit:fill; mask-image:radial-gradient(ellipse 51% 54%,black 90%,transparent); }
.kitten .kpaw-wet::before { content:''; position:absolute; inset:0 0 -23%; }
.kitten .kpaw-bubble { position:absolute; translate:-50% -50%; width:18%; aspect-ratio:1; border-radius:50%; filter:drop-shadow(0 3px 4px #1b637952); }
.kitten .kpaw-bubble img { position:absolute; }
.kitten .kpaw-tray,.kitten .kpaw-colors,.kitten .kpaw-tools { display:flex; flex-direction:column; align-items:center; justify-content:space-evenly; }
.kitten .kpaw-tray,.kitten .kpaw-colors { position:absolute; top:max(122px,15vh); bottom:7%; width:15vw; }
.kitten .kpaw-tray { left:3vw; }
.kitten .kpaw-tools { width:100%; gap:3vh; }
.kitten .kpaw-tool { width:100%; height:max(88px,14vh); }
.kitten :is(.kpaw-color,.kpaw-tool,.kpaw-show) img { filter:drop-shadow(0 .38vmin .22vmin #66382447); }
.kitten .kpaw-tool img { position:absolute; width:97%; max-height:98%; }
.kitten .kpaw-file img { rotate:-17deg; width:100%; }
.kitten .kpaw-file:disabled img { opacity:.4; }
.kitten .kpaw-show { width:min(100%,23vh); height:clamp(88px,24vh,208px); }
.kitten .kpaw-show img { position:absolute; }
.kitten .kpaw-show .kpaw-heart { right:-2%; top:8%; width:38%; height:32%; opacity:0; }
.kitten .kpaw-show.kpaw-ready .kpaw-heart { opacity:1; }
.kitten .kpaw-colors { right:3vw; }
.kitten .kpaw-color { width:min(100%, max(88px,14vh)); height:19%; max-height:140px; }
.kitten .kpaw-color img { position:absolute; height:87%; }
.kitten .kpaw-color[aria-pressed=true] { background:#fffbda; border:3px solid #d18c42; border-radius:50%; box-shadow:0 0 0 3px #fff9de; }
.kitten .kpaw-card { width:108%; padding:9% 4%; display:flex; justify-content:space-evenly; background:url(assets/art/final/next/kitten/idea.webp) center / 100% 100% no-repeat; rotate:-4deg; filter:drop-shadow(0 4px 2px #79462828); }
.kitten .kpaw-dot { width:21%; aspect-ratio:1; border-radius:50%; border:2px solid #835a52; }
.kitten .kpaw-cue[hidden] { display:none; }
.kitten .kpaw-cue { position:absolute; width:clamp(64px,10vmin,108px); height:auto; translate:-35% -20%; pointer-events:none; }
html.hand-left .kitten .kpaw-tray { left:auto; right:3vw; }
html.hand-left .kitten .kpaw-colors { left:3vw; right:auto; }
@media (orientation:portrait) {
  .kitten .kpaw-table { width:min(89vw,58vh * var(--ratio)); top:52%; }
  .kitten .kpaw-tray,.kitten .kpaw-tools,.kitten .kpaw-colors { flex-direction:row; }
  html .kitten .kpaw-tray,html.hand-left .kitten .kpaw-tray { left:50%; right:auto; translate:-50% 0; top:9.4vh; bottom:auto; width:70vw; height:12vh; }
  html.hand-left .kitten .kpaw-tray { left:44%; }
  .kitten .kpaw-tools { width:52%; height:100%; gap:2vw; }
  .kitten .kpaw-tool,.kitten .kpaw-show { width:46%; min-width:88px; height:100%; }
  .kitten .kpaw-show { width:22%; }
  .kitten .kpaw-card { position:absolute; top:-59%; width:40%; padding:1.8% 2%; }
  .kitten .kpaw-dot { width:17%; }
  html .kitten .kpaw-colors,html.hand-left .kitten .kpaw-colors { left:8%; right:8%; bottom:4.7%; width:auto; height:13%; top:auto; }
  .kitten .kpaw-color { height:100%; width:17%; }
}
@media (orientation:landscape) and (max-height:600px) {
  .kitten .kpaw-table { width:min(51vw,89vh * var(--ratio)); }
  html .kitten .kpaw-tray,html.hand-left .kitten .kpaw-tray { top:max(84px,22vh); width:18vw; }
  .kitten .kpaw-tools { height:64%; gap:0; }
  .kitten .kpaw-tool { height:50%; }
  .kitten .kpaw-show { height:33%; min-height:0; min-width:88px; }
  .kitten .kpaw-card { position:absolute; top:-24%; left:76%; width:min(90%,34vh); padding:3%; }
  html.hand-left .kitten .kpaw-card { left:auto; right:104%; }
  html .kitten .kpaw-colors,html.hand-left .kitten .kpaw-colors { top:max(86px,20vh); display:grid; width:23vw; grid-template-columns:repeat(2,1fr); grid-template-rows:repeat(3,1fr); }
  .kitten .kpaw-color { height:97%; width:96%; }
}
@media (orientation:portrait) and (max-width:600px) {
  html .kitten .kpaw-tray,html.hand-left .kitten .kpaw-tray { top:90px; height:12vh; width:92vw; }
  .kitten .kpaw-table { width:min(87vw,56vh * var(--ratio)); }
  html.hand-left .kitten .kpaw-card { left:17%; width:min(37%,calc(100vw - 192px)); top:-44px; }
  .kitten .kpaw-card { top:-49px; }
}
.kitten:not([data-phase="paint"]) { background:center bottom / cover no-repeat url(assets/art/final/next/square/green-wide.webp); }
@media (orientation:portrait) {
  .kitten:not([data-phase="paint"]) { background-image:url(assets/art/final/next/square/green-tall.webp); }
}
.kitten .kpaw-friend { position:absolute; height:min(64vh,85vw); aspect-ratio:424/540; bottom:29%; left:50%; translate:-47% 0; transform-origin:center bottom; }
.kitten .kpaw-cushion { position:absolute; left:50%; bottom:23%; translate:-50% 0; width:min(87vw,67vh); height:21%; }
.kitten .kpaw-float { position:absolute; width:33%; left:10%; top:53%; translate:-50% -50%; rotate:-62deg; }
.kitten .kpaw-raised { rotate:-42deg; }
.kitten .kpaw-float .kpaw-small { -webkit-mask-image:linear-gradient(#000 66%,#0000 79%); mask-image:linear-gradient(#000 66%,#0000 79%); }
.kitten .kpaw-box {
  position:absolute; display:flex; gap:2vw; left:50%; translate:-50% 0; bottom:1.4%;
  padding:1.6vmin 4vmin; background:center / 100% 100% no-repeat url(assets/art/final/next/kitten/toy-tray.webp);
  filter:drop-shadow(0 .5vmin .35vmin #58313047);
}
.kitten .kpaw-toy { width:min(24vw, max(88px,16vh)); aspect-ratio:1; }
.kitten .kpaw-toy img { position:absolute; width:94%; height:94%; }
.kitten .kpaw-prize { position:absolute; width:43%; height:37%; left:19%; top:56%; }
.kitten .kpaw-carrot { left:5%; top:42%; transform:rotate(180deg); }
.kitten .kpaw-stage { position:absolute; inset:0; }
.kitten .kpaw-pose { position:absolute; inset:6% 6% 4%; }
.kitten .kpaw-hand { position:absolute; width:20vmin; height:29vmin; bottom:3%; }
.kitten .kpaw-left { left:6%; rotate:-12deg; }
.kitten .kpaw-right { right:6%; rotate:12deg; transform:scaleX(-1); }
.kitten .kpaw-landing { position:absolute; width:min(93vh,99vw); height:min(93vh,99vw); left:50%; bottom:3%; translate:-50% 0; }
.kitten .kpaw-landing img { position:absolute; }
.kitten .kpaw-bear .kpaw-host { bottom:0; height:64%; }
.kitten .kpaw-bear .kpaw-landed { height:40%; top:4%; }
.kitten .kpaw-pot :is(.kpaw-planter,.kpaw-rim) { width:49%; height:49%; bottom:0; }
.kitten .kpaw-pot .kpaw-rim { clip-path:polygon(0 15%,16% 25%,20% 28%,32% 31%,50% 32%,68% 31%,80% 28%,84% 25%,100% 15%,100% 100%,0 100%); }
.kitten .kpaw-pot .kpaw-landed { height:50%; top:20%; rotate:8deg; }
.kitten .kpaw-pot :is(.kpaw-bloom,.kpaw-bloom2) { height:41%; width:27%; top:31%; left:17%; rotate:-23deg; }
.kitten .kpaw-pot .kpaw-bloom2 { left:auto; right:14%; rotate:30deg; }
.kitten .kpaw-daddy .kpaw-host { bottom:0; height:90%; left:7%; }
.kitten .kpaw-daddy .kpaw-landed { height:38%; width:39%; left:20%; top:16%; rotate:-8deg; transform:scaleX(-1); }
.kitten .kpaw-scarf .kpaw-host { height:95%; bottom:0; }
.kitten .kpaw-wool { width:58%; height:42%; right:19%; bottom:2%; }
.kitten .kpaw-scarf .kpaw-landed { height:35%; width:38%; right:10%; bottom:14%; rotate:16deg; }
.kitten .kpaw-soft .kpaw-bed { bottom:0; height:34%; }
.kitten .kpaw-soft .kpaw-landed { height:69%; top:12%; rotate:180deg; }
.kitten .kpaw-paint-again { position:absolute; width:clamp(88px,18vmin,178px); right:3%; bottom:1%; background:#fffbde; border-radius:50%; border:4px solid #834f35; }
`;
