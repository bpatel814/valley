// What the customer does with what she sold them. One clear gag each: a beat to see it,
// a beat she causes with a touch, a quiet moment, then off home with HER bag.
import { shopArt, GUESTS, goodArt } from './plan.js';

const own = name => shopArt(name);
const of = (who, pose) => GUESTS[who].art(pose);

/** beats: art, hold (ms), move, sound, say, prop. `wait`: she can touch to go on (it goes on by itself too). */
export const JOKES = Object.freeze({
  'ba:mango': [
    { art: () => own('ba-mangoeyes'), move: 'pop', sound: 'market_joke', hold: 700 },
    { art: () => own('ba-mangoeyes'), move: 'search', wait: 4200 },
    { art: () => of('ba', 'clapping'), move: 'hop', sound: 'giggle', hold: 900 },
    { art: () => own('ba-mangohat'), move: 'strut', sound: 'boing', hold: 1300, leave: true }],
  'dada:banana': [
    { art: () => own('dada-bananasmile'), move: 'pop', sound: 'market_joke', hold: 1300 },
    { art: () => own('dada-bananaphone'), move: 'ring', sound: 'chime', wait: 4200 },
    { art: () => own('dada-bananaphone'), move: 'nod', hold: 1300 },
    { art: () => of('dada', 'laughing'), move: 'shake', sound: 'giggle', hold: 1200, leave: true }],
  'dada:ladoo': [
    { art: () => own('dada-ladoocheeks'), alt: () => of('dada', 'puff'), move: 'pop', sound: 'market_joke', hold: 900 },
    { art: () => own('dada-ladoocheeks'), alt: () => of('dada', 'puff'), move: 'hold', wait: 4200 },
    { art: () => of('dada', 'sneeze'), move: 'burst', sound: 'pop', hold: 900, spray: 'ladoo' },
    { art: () => of('dada', 'laughing'), move: 'shake', sound: 'giggle', hold: 1200, leave: true }],
  'daddy:cookie': [
    { art: () => of('daddy', 'sneaking-cookie'), move: 'tiptoe', sound: 'crunch', hold: 1100 },
    { art: () => own('daddy-cookiecheeks'), move: 'freeze', wait: 4200 },
    { art: () => own('daddy-cookieback'), move: 'offer', sound: 'squeak', hold: 1800, leave: true }],
  'mama:broccoli': [
    { art: () => own('mama-bouquet'), alt: () => of('mama', 'clapping'), move: 'sway', sound: 'market_joke', hold: 1300 },
    { art: () => own('mama-bouquet'), alt: () => of('mama', 'clapping'), move: 'sway', wait: 4200 },
    { art: () => of('mama', 'sneeze'), move: 'burst', sound: 'pop', hold: 1000, spray: 'broccoli' },
    { art: () => of('mama', 'crosseyed'), move: 'shake', sound: 'giggle', hold: 1200, leave: true }],
  'mama:carrot': [
    { art: () => own('mama-singcarrot'), alt: () => of('mama', 'sing'), move: 'sway', sound: 'market_joke', hold: 1300 },
    { art: () => own('mama-singcarrot'), alt: () => of('mama', 'sing'), move: 'sway', wait: 4200 },
    { art: () => of('mama', 'tasting'), move: 'hop', sound: 'crunch', hold: 1300 },
    { art: () => of('mama', 'clapping'), move: 'hop', sound: 'giggle', hold: 1000, leave: true }],
  'veer:bread': [
    { art: () => own('veer-breadrocket'), alt: () => of('veer', 'chasing'), move: 'rumble', sound: 'market_joke', wait: 4200 },
    { art: () => own('veer-breadrocket'), alt: () => of('veer', 'chasing'), move: 'launch', sound: 'whoosh', hold: 1500 },
    { art: () => of('veer', 'kite-cheer'), move: 'land', sound: 'thud', hold: 1200, leave: true }],
  'veer:apple': [
    { art: () => own('veer-applecheeks'), alt: () => of('veer', 'tasting'), move: 'pop', sound: 'market_joke', hold: 900 },
    { art: () => own('veer-applecheeks'), alt: () => of('veer', 'tasting'), move: 'hold', wait: 4200 },
    { art: () => of('veer', 'juggle'), move: 'hop', sound: 'pop', hold: 1700, juggle: 'apple' },
    { art: () => of('veer', 'kite-cheer'), move: 'hop', sound: 'giggle', hold: 900, leave: true }],
  'hiralba:roti': [
    { art: () => own('hiralba-rotimask'), alt: () => of('hiralba', 'fishface'), move: 'pop', sound: 'market_joke', hold: 1100 },
    { art: () => own('hiralba-rotimask'), alt: () => of('hiralba', 'fishface'), move: 'search', wait: 4200 },
    { art: () => own('hiralba-rotibite'), alt: () => of('hiralba', 'tada'), move: 'hop', sound: 'giggle', hold: 1700, leave: true }],
  'ishan:cookie': [
    { art: () => own('ishan-bigcookie'), alt: () => of('ishan', 'reach'), move: 'pop', sound: 'market_joke', hold: 1200 },
    { art: () => own('ishan-bigcookie'), alt: () => of('ishan', 'reach'), move: 'sway', wait: 4200 },
    { art: () => own('ishan-bitecookie'), alt: () => of('ishan', 'tasting'), move: 'hop', sound: 'crunch', hold: 1700, leave: true }],
  'bear:honey': [
    { art: () => own('bear-jarhead'), alt: () => of('bear', 'tasting'), move: 'stumble', sound: 'market_joke', hold: 1200 },
    { art: () => own('bear-jarhead'), alt: () => of('bear', 'tasting'), move: 'stumble', wait: 4200 },
    { art: () => own('bear-honeynose'), alt: () => of('bear', 'tasting'), move: 'pop', sound: 'pop', hold: 1700, leave: true }],
  'chellar:fish': [
    { art: () => own('chellar-guilty'), move: 'freeze', sound: 'market_joke', wait: 4200 },
    { art: () => own('chellar-coin'), move: 'pop', sound: 'shop_coin', hold: 1400 },
    { art: () => own('chellar-fish'), move: 'strut', sound: 'meow', hold: 1200, leave: true }],
});
export const jokeFor = order => JOKES[order.who + ':' + order.star] || JOKES['ba:mango'];
export const propArt = goodArt;
