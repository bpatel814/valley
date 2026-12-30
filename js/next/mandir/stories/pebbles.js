// A miniature stone cannot take the big one's place. Only her small
// additions change the fill, and only her own three paths become stripes.
export function freshSquirrel(turn=0) {
  const need=[5,8,10,5,8][Math.min(turn,4)];
  return {step:'heavy', need, turn, pebbles:turn>=4 ? 4:0, stripes:[]};
}
const validMark = mark => Array.isArray(mark) && mark.length>=2 && mark.length<=256 &&
  mark.every(p => Array.isArray(p) && p.length===2 && p.every(v => Number.isFinite(v) && v>=0 && v<=100));

export function goodSquirrel(s) {
  return s && ['heavy','sand','run','gap','stroke','end'].includes(s.step) &&
    (s.sand===undefined || s.step==='sand' && Number.isFinite(s.sand) && s.sand>=0 && s.sand<1) &&
    [5,8,10].includes(s.need) && Number.isSafeInteger(s.turn) && s.turn>=0 &&
    Number.isSafeInteger(s.pebbles) && s.pebbles>=0 && s.pebbles<=s.need &&
    Array.isArray(s.stripes) && s.stripes.length<=3 && s.stripes.every(validMark) &&
    (s.step==='end' ? s.stripes.length===3 : s.stripes.length<3) &&
    (s.step==='stroke' || s.step==='end'
      ? s.pebbles===s.need
      : s.pebbles<s.need && s.stripes.length===0);
}

// A few short swipes coat the fur, in either direction.
// Store a fraction so a turn of the screen keeps the same coat of sand.
export function sandAfter(s,travel,side) {
  const prior=s.sand || 0;
  if (s.step!=='sand' || !Number.isFinite(travel) || travel<3 || !(side>0)) return prior;
  return Math.min(1,prior+travel/(side*.3));
}

export function addPebbles(s,k=1) {
  if (s.step!=='gap' || ![1,2].includes(k) || k+s.pebbles>s.need) return false;
  s.pebbles+=k;
  if (s.pebbles===s.need) s.step='stroke';
  return true;
}

export function strokeBack(s,line,ms) {
  if (s.step!=='stroke' || !validMark(line) || ms<60) return false;
  const [x,y]=line[0], [end,bottom]=line.at(-1);
  if (bottom-y<19 || Math.abs(end-x)>(bottom-y)*.8 ||
    (end+x)/2<42 || y>78 || bottom<46) return false;
  const index=s.stripes.length;
  // Centre each on its own strip of fur. Keep the curve of her hand.
  const mark=line.map(([a,b])=>[
    70+(index-1)*8+Math.max(-2,Math.min(2,(a-x)*.45)),
    44+Math.max(0,Math.min(1,(b-y)/(bottom-y)))*37,
  ]);
  s.stripes.push(mark);
  if (s.stripes.length===3) s.step='end';
  return true;
}

export function keepSquirrel(story,day) {
  if (story.now?.step!=='end' || story.now.day) return false;
  story.now.day=day;
  story.days ||= [];
  if (!story.days.includes(day)) story.days.push(day);
  story.first ||= story.now;
  story.last=[...story.last,story.now].slice(-3);
  story.told++;
  return true;
}
