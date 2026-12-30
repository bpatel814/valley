export const styles = `
.kitten {
  position:absolute; inset:0; overflow:hidden; isolation:isolate; touch-action:none;
  background:#d5f2e9; --cream:#fff5dc; --edge:#744536;
}
.kitten * { box-sizing:border-box; touch-action:none; }
.kitten button { appearance:none; display:grid; position:relative; place-items:center; padding:0; margin:0; border:0; background:none; cursor:pointer; }
.kitten :is(svg,img) { width:100%; height:100%; object-fit:contain; pointer-events:none; user-select:none; }
.kitten .is-held { z-index:12; scale:1.09; }
.kitten .is-hot { filter:drop-shadow(0 0 11px white); }
.kitten .kpaw-table {
  width:min(69vw, 98vh * var(--ratio)); position:absolute; bottom:0; left:50%; translate:-50% 0;
}
.kitten .kpaw-towel {
  position:absolute; bottom:-3%; width:84%; left:8%; height:12%; border-radius:26px;
  border:4px solid #754432; background:repeating-linear-gradient(90deg,#f59abb 0 7%,#ffebdf 7% 11%);
  box-shadow: inset 0 8px #fff7, 0 -3px 12px #67282122; pointer-events:none;
}
.kitten .kpaw-paw { position:relative; display:block; width:100%; transform-origin:center 87%; }
.kitten .kpaw-paw > :is(svg,img,canvas,.kpaw-rough), .kitten .kpaw-rough svg {
  position:absolute; width:100%; height:100%; inset:0;
}
.kitten .kpaw-rough { pointer-events:none; }
.kitten .kpaw-ink { -webkit-mask-size:100% 100%; mask-size:100% 100%; cursor:crosshair; opacity:.95; }
.kitten .kpaw-worn { opacity:.47; pointer-events:none; }
.kitten .kpaw-small { pointer-events:none; -webkit-mask-image:linear-gradient(#000 50%,#0000 84%); mask-image:linear-gradient(#000 50%,#0000 84%); }
.kitten .kpaw-pad {
  position:absolute; bottom:19%; left:50%; translate:-50% 0; width:31%; aspect-ratio:1;
  border-radius:50%; border:5px solid #714042; outline:4px dashed #ffdfeb; outline-offset:-12px;
  background:radial-gradient(circle at 54% 24%,#ffddda,#f799ad 72%); box-shadow:0 7px #a65066,inset 0 6px #fff9,0 11px 11px #65403d55;
}
.kitten .kpaw-pad img { position:absolute; width:59%; height:69%; transform:rotate(-13deg); }
.kitten .kpaw-held { box-shadow:inset 0 6px 10px #97505699,0 0 18px 7px #fffbd3; background:#ffc986; }
.kitten :is(.kpaw-held,.kpaw-warm)::after { content:''; position:absolute; width:39%; height:39%; right:-28%; top:-16%; background:center / contain no-repeat url(assets/art/final/ui/heart.webp); }
.kitten .kpaw-held img { scale:.91; }
.kitten .kpaw-water { display:none; position:absolute; inset:23% -4% -2%; background:linear-gradient(#aff5ffd6,#52b8dce8); border-radius:50% 50% 14% 14% / 34% 34% 14% 14%; border:5px solid #84cde5; }
.kitten .kpaw-wet { display:block; }
.kitten .kpaw-bubble { position:absolute; translate:-50% -50%; width:18%; aspect-ratio:1; border-radius:50%; border:3px solid white;
  background:radial-gradient(circle at 30% 26%,#fff 0 10%,#fff7 17%,#d9f6ff22 59%,#fff9 83%); }
.kitten .kpaw-tray,.kitten .kpaw-colors,.kitten .kpaw-tools { display:flex; flex-direction:column; align-items:center; justify-content:space-evenly; }
.kitten .kpaw-tray,.kitten .kpaw-colors { position:absolute; top:max(104px,14vh); bottom:2%; width:14vw; }
.kitten .kpaw-tray { left:1.25vw; }
.kitten .kpaw-tools { width:100%; gap:3vh; }
.kitten .kpaw-tool { width:100%; height:max(88px,14vh); }
.kitten .kpaw-tool svg { position:absolute; width:97%; max-height:98%; }
.kitten .kpaw-show { width:min(100%,23vh); height:clamp(88px,24vh,208px); }
.kitten .kpaw-show img { position:absolute; }
.kitten .kpaw-show .kpaw-heart { right:-2%; top:8%; width:38%; height:32%; opacity:0; }
.kitten .kpaw-show.kpaw-ready .kpaw-heart { opacity:1; }
.kitten .kpaw-colors { right:1.25vw; }
.kitten .kpaw-color { width:min(100%, max(88px,14vh)); height:19%; max-height:140px; }
.kitten .kpaw-color svg { position:absolute; height:87%; }
.kitten .kpaw-color[aria-pressed=true] { background:#fff9dc; border:3px solid #edbc63; border-radius:50%; }
.kitten .kpaw-card { width:108%; padding:9% 4%; display:flex; justify-content:space-evenly; background:#fffcf0; border:3px solid #dba879; border-radius:14px; rotate:-4deg; box-shadow:0 5px #79462820; }
.kitten .kpaw-dot { width:21%; aspect-ratio:1; border-radius:50%; border:2px solid #835a52; }
.kitten .kpaw-cue { position:absolute; width:clamp(64px,10vmin,108px); height:auto; translate:-35% -20%; pointer-events:none; }
html.hand-left .kitten .kpaw-tray { left:auto; right:1.25vw; }
html.hand-left .kitten .kpaw-colors { left:1.25vw; right:auto; }
@media (orientation:portrait) {
  .kitten .kpaw-table { width:min(95vw,61vh * var(--ratio)); bottom:18%; }
  .kitten .kpaw-tray,.kitten .kpaw-tools,.kitten .kpaw-colors { flex-direction:row; }
  html .kitten .kpaw-tray,html.hand-left .kitten .kpaw-tray { left:50%; right:auto; translate:-50% 0; top:10vh; bottom:auto; width:70vw; height:13vh; }
  html.hand-left .kitten .kpaw-tray { left:44%; }
  .kitten .kpaw-tools { width:52%; height:100%; gap:2vw; }
  .kitten .kpaw-tool,.kitten .kpaw-show { width:46%; min-width:88px; height:100%; }
  .kitten .kpaw-show { width:22%; }
  .kitten .kpaw-card { position:absolute; top:-65%; width:41%; padding:1% 2%; }
  .kitten .kpaw-dot { width:17%; }
  html .kitten .kpaw-colors,html.hand-left .kitten .kpaw-colors { left:6%; right:6%; bottom:1%; width:auto; height:14%; top:auto; }
  .kitten .kpaw-color { height:100%; width:18%; }
}
@media (orientation:landscape) and (max-height:600px) {
  .kitten .kpaw-table { width:min(52vw,94vh * var(--ratio)); }
  html .kitten .kpaw-tray,html.hand-left .kitten .kpaw-tray { top:max(84px,22vh); width:18vw; }
  .kitten .kpaw-tools { height:64%; gap:0; }
  .kitten .kpaw-tool { height:50%; }
  .kitten .kpaw-show { height:33%; min-height:0; min-width:88px; }
  .kitten .kpaw-card { position:absolute; top:-26%; left:220%; width:min(90%,34vh); padding:3%; }
  html.hand-left .kitten .kpaw-card { left:auto; right:220%; }
  html .kitten .kpaw-colors,html.hand-left .kitten .kpaw-colors { top:max(86px,20vh); display:grid; width:23vw; grid-template-columns:repeat(2,1fr); grid-template-rows:repeat(3,1fr); }
  .kitten .kpaw-color { height:97%; width:96%; }
}
@media (orientation:portrait) and (max-width:600px) {
  html .kitten .kpaw-tray,html.hand-left .kitten .kpaw-tray { top:90px; height:12vh; width:92vw; }
  .kitten .kpaw-table { width:min(94vw,59vh * var(--ratio)); }
}
.kitten:not([data-phase="paint"]) { background:center bottom / cover no-repeat url(assets/art/final/next/square/green-wide.webp); }
@media (orientation:portrait) {
  .kitten:not([data-phase="paint"]) { background-image:url(assets/art/final/next/square/green-tall.webp); }
}
.kitten .kpaw-friend { position:absolute; height:min(64vh,85vw); aspect-ratio:424/540; bottom:29%; left:50%; translate:-47% 0; transform-origin:center bottom; }
.kitten .kpaw-cushion { position:absolute; left:50%; bottom:23%; translate:-50% 0; width:min(87vw,67vh); height:21%; }
.kitten .kpaw-float { position:absolute; width:34%; height:26%; left:-5%; top:43%; transform-origin:100% 65%; rotate:-94deg; }
.kitten .kpaw-raised { rotate:-20deg; }
.kitten .kpaw-offer { clip-path:polygon(0 0,100% 0,100% 100%,0 100%,0 74%,25% 70%,27.7% 66%,27.7% 54%,30% 52.2%,24% 50.1%,20% 49%,14% 45%,0 41%); }
/* Move the painted paw and its original sleeve as one, from the shoulder. */
.kitten .kpaw-float::before { content:''; position:absolute; pointer-events:none; width:294.118%; height:384.615%; left:14.706%; top:-165.385%;
  background:url(assets/art/final/next/kitten/offer.webp) center / 100% 100% no-repeat;
  clip-path:polygon(13% 48%,25% 51%,28% 52%,30% 54%,32% 57%,32% 60%,31% 62%,29% 64%,26% 65%,11% 60%); }
.kitten .kpaw-friend::after { content:''; position:absolute; inset:0; pointer-events:none;
  background:url(assets/art/final/next/kitten/offer.webp) center / 100% 100% no-repeat;
  clip-path:polygon(31% 53%,42% 49%,55% 54%,52% 64%,35% 68%,31% 63%,29% 59%); }
.kitten .kpaw-float .kpaw-small { rotate:-57deg; transform-origin:center; -webkit-mask-image:none; mask-image:none; clip-path:ellipse(56% 43% at 50% 29%); }
.kitten .kpaw-box { position:absolute; display:flex; gap:2vw; left:50%; translate:-50% 0; bottom:2%; padding:1vmin 2vmin; border:4px solid #88503c; background:#fff1ce; border-radius:34px; box-shadow:0 7px #ba7251,inset 0 5px #fff8; }
.kitten .kpaw-toy { width:min(26vw, max(88px,17vh)); aspect-ratio:1; }
.kitten .kpaw-toy img { position:absolute; width:94%; height:94%; }
.kitten .kpaw-prize { position:absolute; width:43%; height:37%; left:1%; top:42%; }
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
