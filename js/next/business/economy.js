// A coin can be in the morning tray, the drawer or the jar. A sale is worth
// two. Goods in a bag are reserved, never also counted in the crate.
export const projects = [{id:'table', price:15},{id:'barrow',price:40}];
export const capacity = s => s.big.some(b=>b.id==='barrow') ? 20 : 10;
export const available = s => s.tray+s.till;
export const quantity = (s,g) => s.shelf[g] || 0;
export const capital = s => available(s)+Object.values(s.shelf).reduce((a,b)=>a+b,0)+(s.bag||0);
export const project = s => projects[s.big.length];

export function returnOne(s,g) {
  if (!quantity(s,g)) return false;
  s.shelf[g]--;
  if (s.tray<capacity(s)) s.tray++;
  else s.till++;
  return true;
}
function exchange(s, needed, protectedGoods) {
  const taken = [];
  for (const g of Object.keys(s.shelf)) {
    if (protectedGoods.includes(g)) continue;
    while (available(s)<needed && returnOne(s,g)) taken.push(g);
  }
  return taken;
}
export function buy(s,g,n,waiting=[]) {
  const before = quantity(s,g);
  const want = Math.max(0,Math.min(capacity(s)-before,n));
  const taken = exchange(s,want,[g,...waiting]);
  const got = Math.min(want,available(s));
  const fromTray = Math.min(s.tray,got);
  s.tray-=fromTray;
  s.till-=got-fromTray;
  s.shelf[g]=before+got;
  return {good:g,before,got,taken,held:n-got};
}
export function closeTray(s) {
  const cap = capacity(s);
  s.returns = exchange(s,cap,[]);
  const due = cap-s.tray;
  if (due>s.till) throw new Error('Unsettled stock at closing');
  if (s.day<4) sweep(s,due);
  else if (s.trayPractice>=2 && due>10) sweep(s,10);
  return cap-s.tray;
}
export function sweep(s,n) {
  const k = Math.min(n,s.till);
  const first = Math.min(k,capacity(s)-s.tray);
  s.till-=k;
  s.tray+=first;
  s.jar+=k-first;
}
export function spend(s,id) {
  if (!id || s.choices.at(-1)?.day===s.day || s.things.includes(id)) return false;
  const big = project(s), building = big?.id===id;
  const price = building ? big.price : 5;
  if (s.jar<price || !building && (s.offer!==id || s.smallToday)) return false;
  const entry = {day:s.day,id,price,at:Date.now()};
  if (building) {
    s.big.push(entry);
    if (id==='barrow') s.tray+=10;
  } else {
    s.things.push(id);
    s.smallToday = true;
  }
  s.jar-=price;
  s.choices.push(entry);
  return true;
}
