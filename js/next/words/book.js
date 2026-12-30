import { FAMILY } from './hand.js';

export const WORDS = ['RAYNA','CAT','HAT','MAMA','BA','DADA','BAT','RAT','MAT'];
export const PRACTICE = WORDS.filter(w => w !== 'RAYNA');
export const NAMES = ['RAYNA','MAMA','BA','DADA'];
export const PORTRAITS = {
  RAYNA:'people/rayna/kite-cheer', MAMA:'people/mama/clapping-barefoot',
  BA:'people/ba/namaste', DADA:'people/dada/laughing-barefoot'
};
export const PICTURES = {
  RAYNA:['characters/family_child1_idle',PORTRAITS.RAYNA],
  MAMA:['characters/family_adult1_idle',PORTRAITS.MAMA],
  BA:['characters/family_grandma_idle',PORTRAITS.BA],
  DADA:['characters/family_grandpa_idle',PORTRAITS.DADA],
  CAT:['stories/black-cat','stickers/draw_cat'],
  HAT:['next/words/hat','stories/hat'],
  BAT:['next/words/bat','gags/more/wind/bat1'],
  RAT:['next/words/rat','next/words/daddy-rat'],
  MAT:['next/words/mat','next/words/daddy-mat']
};
export const wordKey = word => FAMILY.includes(word) || word === 'SAT' ? 'hw_'+word.toLowerCase() : 'word_'+word;
export const poseKey = word => FAMILY.includes(word) ? 'next/words/daddy-'+word.toLowerCase() : PORTRAITS[word];
