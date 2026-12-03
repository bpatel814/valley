import db from '../state/db.js';
import { drawingById } from '../data/drawings.js';

// Index the small keys first. Only a picture actually displayed needs its PNG.
export async function drawingPictureIndex() {
  const bySubject = new Map();
  for (const key of await db.keys('gallery')) {
    const parts = /^(\d{4}-\d{2}-\d{2})_([a-z0-9-]+)_/.exec(String(key));
    if (!parts || !drawingById(parts[2])) continue;
    const list = bySubject.get(parts[2]) || [];
    list.push({key,day:parts[1]}); bySubject.set(parts[2],list);
  }
  return bySubject;
}

export async function visibleDrawingPictures(index, firstId) {
  const groups = [...index].map(([id, keys]) => {
    const ordered = [...keys].sort((a,b) => a.day.localeCompare(b.day));
    const day = firstId ? ordered[0].day : ordered.at(-1).day;
    return {id,day,keys:ordered.filter(entry => entry.day === day)};
  }).filter(group => !firstId || group.id === firstId)
    .sort((a,b) => b.day.localeCompare(a.day));
  const result=[];
  // Multiple same-day attempts have nonchronological UUID keys. Read the day
  // peers together and use their saved timestamp to recover the actual order.
  for (const [i,group] of groups.entries()) {
    const rows = (await Promise.all(group.keys.map(async ({key}) => ({key, row:await db.get('gallery',key)}))))
      .filter(({row}) => row?.id===group.id && row.png?.startsWith('data:image/png;base64,'))
      .sort((a,b) => a.row.at-b.row.at);
    if (rows.length) result.push(firstId ? rows[0] : rows.at(-1));
    if (result.length>=6 && groups[i+1]?.day !== group.day) break;
  }
  return result.sort((a,b)=>b.row.at-a.row.at).slice(0,6);
}

export function drawingPhoto(row,className) {
  return Object.assign(document.createElement('img'),{src:row.png,alt:'',draggable:false,className});
}
