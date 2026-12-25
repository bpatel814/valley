// One small, versioned document in this world's existing database. No ladder,
// reward, review mark or gallery row is written by a voyage.
import db from './db.js';
export const VOYAGE_KEY = 'stowaway:v1';
export const flavors = ['mango','strawberry','blueberry','vanilla','chocolate','mint','kesar','rose','salmon','honey'];
const oneOf = (list,x,other='') => list.includes(x) ? x : other;
const inRange = x => Number.isFinite(x) && x >= 0 && x <= 1;
const number = (n,limit) => Number.isSafeInteger(n) && n > 0 ? Math.min(limit,n) : 0;
const inkString = x => typeof x === 'string' && x.length < 350000 && /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(x) ? x : '';
const marks = rows => !Array.isArray(rows) ? [] : rows.slice(0,48).flatMap(row => {
  if (!Array.isArray(row?.points) || typeof row.color!=='string' || !/^#[a-f0-9]{6}$/i.test(row.color)) return [];
  const points = row.points.slice(0,180).filter(p=>Array.isArray(p)&&inRange(p[0])&&inRange(p[1])).map(([x,y])=>[x,y]);
  return points.length>1 ? [{color:row.color,points,part:number(row.part,5)}] : [];
});
export function cleanTrip(t={}) {
  return {strokes:marks(t?.strokes), invite:marks(t?.invite), ink:inkString(t?.ink),
    letter:oneOf(['R','own'],t?.letter), turn:number(t?.turn,1e6), parent:oneOf(['mama','daddy','ba','dada'],t?.parent),
    gag:oneOf(['hat','taste'],t?.gag), spot:oneOf(['sail','basket'],t?.spot),
    flavor:oneOf(flavors,t?.flavor,'mango'), at:number(t?.at,Number.MAX_SAFE_INTEGER),
    bearing:inRange(t?.bearing)?t.bearing:.24, depth:inRange(t?.depth)?t.depth:.76,
    bear:!!t?.bear, stage:oneOf(['draw','lake','invite','hide','guess','serve'],t?.stage,'draw'),
    old:!!t?.old, helped:!!t?.helped};
}
export function cleanNight(n){
  if(!n || !number(n.at,Number.MAX_SAFE_INTEGER))return null;
  const runs=(Array.isArray(n.runs)?n.runs:[]).slice(0,36).map(line=>
    (Array.isArray(line)?line:[]).slice(0,240)
      .filter(p=>Array.isArray(p)&&inRange(p[0])&&inRange(p[1])).map(([x,y])=>[x,y])
  ).filter(r=>r.length>1);
  return {at:n.at,runs,arrived:!!n.arrived&&runs.length>0,quilt:inRange(n.quilt)?n.quilt:0};
}
export function cleanVoyage(input) {
  const counts={};
  for(const k of ['arc','R','M','D','B']) counts[k]=number(input?.counts?.[k],99);
  return { counts, night:cleanNight(input?.night), snack:oneOf(['berry','biscuit','melon'],input?.snack),
    flavor:oneOf(flavors,input?.flavor), draft:input?.draft ? cleanTrip(input.draft) : null,
    book:(Array.isArray(input?.book)?input.book:[]).slice(0,3).map(cleanTrip)
      .filter(t=>t.strokes.length && t.invite.length && t.parent && t.gag && t.spot && t.at) };
}
let tail=Promise.resolve(), local;
async function load() {
  if(local) return cleanVoyage(local);
  return cleanVoyage(await db.get('kv',VOYAGE_KEY));
}
export async function readVoyage() { await tail; return load(); }
export function patchVoyage(change) {
  const copy=structuredClone(change);
  const write=tail.then(async()=>{
    const value=cleanVoyage({...await load(),...copy});
    try { await db.put('kv',VOYAGE_KEY,value); local=undefined; return true; }
    catch { local=value; return false; }
  });
  tail=write.catch(()=>false);
  return tail;
}
export function completeTrip(state,draft,at) {
  const t=cleanTrip({...draft,at});
  if(!t.strokes.length || !t.invite.length || !t.parent || !t.spot || !t.gag) return state;
  const counts={...state.counts};
  const key=t.letter||'arc', who={mama:'M',ba:'B'}[t.parent]||'D';
  if(!t.old && !t.helped && key in counts) counts[key]++;
  if(!t.helped) counts[who]++;
  return cleanVoyage({...state,draft:null,counts,book:[t,...state.book.filter(b=>b.at!==at)]});
}

