// Every save the new Valley writes. Grown-ups > backup carries these with the rest, so a
// new iPad gets her shop, her bags and her drawings too, and Start over clears them.
// A new `next:` key belongs here (tests/next-home.test.js finds any that is missing).
// Backups written before savedKeys may replace only the rows known in R48.
// Keep this historical list fixed. Append new rows to NEXT_SAVE_KEYS below.
export const RELEASE_48_KEYS = Object.freeze([
  'next:home',
  'next:shop',
  'next:writing:v1',
  'next:draw:v1',
  'next:words-room:v1',
  'next:studio-swept:v1',
  'next:cat-mystery:v1',
  'next:onward:v1',
  'next:draw-along:v1',
  'next:caterpillar:v1',
  'next:ba:v1',
  'next:kite:v1',
  'next:clinic:v1',
  'next:music:v1',
  'next:boat:v1',
  'next:shop-numbers:v1',
  'next:till:v1',
  'next:fire:v1',
  'next:stories:v1',
  'next:daybooks:v1',
  'next:wind-kite:v1',
  'next:icecream:v1',
  'next:icecream:errand:v1',
  'next:party:v1',
  'next:rangoli:v1',
  'next:paint-stars:v1',
  'next:word-places:v1',
  'next:calls:v1',
]);
export const NEXT_SAVE_KEYS = Object.freeze([
  ...RELEASE_48_KEYS,
  'next:party-kept:v1',
  'next:party-spare:v1',
  'next:kites:v1',
  'next:mandir:v1',
  'next:own-hand:v1',
  'next:kitten:v1',
  'next:road:v1',
  'next:paper:v1',
  'next:her-words:v1',
  'next:shop-day:v1',
]);
