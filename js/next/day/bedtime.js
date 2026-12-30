import { paintKit } from '../../world/river-paint.js';
import { recoverChase, validRoad } from '../road/book.js';
import { clearing, pieces, poseOf, placed, rotate, hem } from '../road/house-model.js';
import { meadow, sleepy, nightPictures } from '../road/house-paint.js';

// The clearing frames the book, like the quilt. Read the current house
// without opening a Road visit or putting another copy of her ink in a save.
export function bedtimeHouse(row) {
  const road = recoverChase(row);
  if (!validRoad(road)) return {house:{flags:0},built:[],roof:null};
  const { house, sticks } = road, { places, front } = house;
  const built = [];
  for (const item of pieces(sticks,places)) {
    const pose = poseOf(item,places);
    if (placed(pose)) built.push({item,pose,shape:rotate(item,pose)});
  }
  built.sort((a,b)=>front.indexOf(a.item.id)-front.indexOf(b.item.id));
  return {house,built,roof:hem(built)};
}

const entries = Object.entries(nightPictures);
export const nightFiles = Object.fromEntries(entries.map(([key,path])=>['den-'+key,path]));

// The cloth draws in physical pixels. Give it a canvas of its own so
// turning a page cannot put a strip of roof outside the book.
export function nightScene(images, state, w, h, ratio) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w*ratio);
  canvas.height = Math.round(h*ratio);
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio,ratio);
  const art = Object.fromEntries(entries.map(([key])=>[key,images['den-'+key]]));
  const L = clearing(w,h);
  meadow(ctx,art,L,state.built,null,state,true,null,state.roof);
  sleepy(paintKit(ctx,art),L,null,true,1600,false);
  return canvas;
}
