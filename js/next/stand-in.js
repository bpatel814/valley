// A sound asked for by its right name plays the nearest thing already in the box until its
// own take exists. The day `quack` lands in sfx.js, it is used, with nothing to change here.
import { NAMES } from '../audio/sfx.js';
export const STAND_INS = Object.freeze({ fire_jet: 'splash', steam: 'whoosh', quack: 'squeak', pour: 'splash', step: 'tap', hose_lump: 'shop_pop', hose_swell: 'stretch', blast: 'rocket' });
const have = new Set(NAMES);
export const soundFor = name => have.has(name) ? name : STAND_INS[name] || name;
