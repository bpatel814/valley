// Scoped to the Grown-ups card, including its optional paper check.
export function style() {
  if (document.getElementById('gr-style')) return;
  const s = document.createElement('style');
  s.id = 'gr-style';
  s.textContent = `
.gr-card {overflow-wrap:anywhere}
.gr-card .gr-kicker {color:#166761;font-weight:650;font-size:16px;margin:12px 0 4px}
.gr-card .rv-note+.gr-two {margin-top:10px}
.gr-card .gr-sum {margin:4px 0}
.gr-card .gr-sum::first-letter {text-transform:uppercase}
.gr-card .gr-road {display:grid;gap:6px;grid-template-columns:repeat(auto-fit,minmax(78px,1fr))}
.gr-card .gr-road .gr-sheet {height:88px;padding:3px;background:#fffcf0}
.gr-card .gr-road figcaption {font-size:15px}
.gr-card .gr-sheet {grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
.gr-card .gr-ink {min-width:0}
.gr-card .gr-fold {border-top:1px solid #dbcdbf;margin-top:16px}
.gr-card summary {font-size:18px;min-height:46px;padding:12px 0 6px;font-weight:650;cursor:pointer;touch-action:manipulation}
.gr-fold .rv-note {margin-top:4px}
.gr-card fieldset {padding:0;margin:16px 0 8px;border:0;min-width:0}
.gr-card legend {margin-bottom:4px;padding:0;font-weight:600}
.gr-card small {font-weight:400}
.gr-choices {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
.gr-choices button {font:inherit;font-size:16px;padding:4px;min-height:50px;line-height:1.15;color:inherit;background:#fffef9;border:1px solid #ae9886;border-radius:14px;cursor:pointer;touch-action:manipulation}
.gr-choices button[aria-pressed=true] {background:#176760;color:white;border-color:#176760;font-weight:600}
.gr-card dl {margin:0;font-size:16px}
.gr-card dl div {display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;padding:5px 0}
.gr-card dl div+div {border-top:1px solid #eee3d7}
.gr-card dd {margin:0;font-weight:600}
.gr-card .gr-try {background:#e3f4e9;padding:12px 16px;margin-top:10px;border-radius:14px}
.gr-card .gr-try .rv-h3 {margin:0 0 4px;color:#176760}
.gr-card .gr-try p {margin:0}
`;
  document.head.append(s);
}
