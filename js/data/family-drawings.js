// A whole silhouette on the first visit. Details add pen turns on the second.
const loop = (x,y,r) => `M${x-r} ${y} C${x-r} ${y-r*1.35} ${x+r} ${y-r*1.35} ${x+r} ${y} C${x+r} ${y+r*1.35} ${x-r} ${y+r*1.35} ${x-r} ${y} Z`;
export const FAMILY_DRAWINGS = [
  ['papercraftkite','Dada’s kite','marks/kite','fly','#f6ae70',1,'Four corners, a spine and a long curving tail.',[
    'M50 9 L82 40 L50 70 L17 40 Z','M50 10 L50 70','M17 40 C39 33.33 60.67 33.33 82 40','M50 70 C38 78 70 83 51 93']],
  ['bearfriend','Bear','hide/plush_bear_idle','nod','#d6a274',1,'Two little ears grow out of Bear’s round face.',[
    'M31 29 C11 24 17 6 30 11 C36.67 11.67 40 16 40 24 C46.67 22 53.33 22 60 24 C64 6 87 8 83 24 C81.67 30 77.67 32.33 71 31 C89 53 74 82 51 83 C24 84 13 54 31 29 Z',
    loop(38,43,3),loop(61,43,3),'M43 57 C47.67 53.67 52.33 53.67 57 57 C53 65 48.33 65 43 57 Z','M50 64 C46 70 42 71 38 67', 'M50 64 C54.67 70 59 71 63 67']],
  ['rocketship','rocket','marks/rocket','fly','#94bfe1',1,'A tall pointed rocket, a round window and a flame.',[
    'M49 8 C67 23.33 72.67 43.67 66 69 L35 69 C27 45.67 31.67 25.33 49 8 Z','M34 49 C24.67 53 19 62.67 17 78 L35 67','M67 49 C75.67 53.67 81 63.33 83 78 L66 67',loop(50,39,8),'M38 71 C39.33 80.33 43.33 87.67 50 93 C57.33 86.33 61.33 79 62 71']],
  ['chellarfriend','Chellar','stories/black-cat','hop','#777282',1,'Pointy ears, a curling tail, then long whiskers.',[
    'M26 45 L22 21 L39 32 C46.33 28.67 53.33 28.67 60 32 L77 21 L72 45 C82 61 70 79 50 79 C30 79 17 61 26 45 Z',
    'M68 74 C82 82 89 78 89 62 C89 56.67 87 54.67 83 56','M33 49 C36.33 47 39.33 47 42 49','M58 49 C62 47 65.33 47 68 49','M46 58 C48.67 61.33 51.33 61.33 54 58','M29 58 L12 53', 'M28 65 L12 69','M71 58 L88 53', 'M71 65 L87 69']],
  ['mamaportrait','Mama','characters/family_adult1_idle','wave','#e6ad8b',1,'A soft face, sweeping hair, eyes and a smile.',[
    'M22 45 C20 4 79 5 79 46 C80 93 21 93 22 45 Z','M22 45 C32.67 43 41.33 34.67 48 20 C52.67 33.33 63 42 79 46','M34 48 C37.33 45.33 40.67 45.33 44 48','M56 48 C59.33 45.33 62.67 45.33 66 48','M39 65 C46.33 73 54 72.67 62 64']],
  ['paperboat','paper boat','stories/boat','sail','#90c5c1',1,'Fold a wide boat, then two pointed sails.',[
    'M9 54 L90 54 L72 74 L30 74 Z','M26 54 L47 30 L57 54','M48 32 L61 18 L76 54','M23 83 C31.67 78.33 40 78.33 48 83 C56 87.67 65.67 87.67 77 83']],
  ['rainboots','rain boot','stories/everyday/boots','hop','#e9bd51',1,'Down the long boot, around the toe, and back up.',[
    'M37 18 L67 18 L66 65 C72 65 78 67.33 84 72 C88.67 78.67 87 82.67 79 84 L33 84 C28.33 83.33 26.33 79.67 27 73 L36 65 Z','M36 29 L66 29','M30 77 L83 77']],
  ['partycake','Bear’s cake','stories/everyday/cake','lights','#ea93a8',1,'Cake first, then frosting, a candle and its flame.',[
    'M18 47 C39.33 38.33 60.67 38.33 82 47 L82 77 C60.67 85 39.33 85 18 77 Z','M18 49 C23.33 60.33 29 61 35 51 C41.67 61.67 48 61.67 54 51 C62 60.33 71.33 59.67 82 49','M46 42 L46 27 L54 27 L54 42','M50 26 C42 23.33 42.33 18 51 10 C57.67 16.67 57.33 22 50 26 Z']],
  ['rainshade','Ba’s umbrella','props/rain_umbrella','swing','#df9ab8',1,'A broad arch, scallops below it and a curved handle.',[
    'M9 52 C36.33 18 63.67 18 91 52 C83 46.67 75.67 47.67 69 55 C61 48.33 54.67 48.67 50 56 C42.67 49.33 36 49 30 55 C22.67 48.33 15.67 47.33 9 52 Z',
    'M50 55 L50 76 C49.33 87.33 44.33 88.67 35 80','M50 25 C41.33 29 34.67 38.33 30 53','M50 25 C58.67 29 65 38.33 69 53']],
].map(([id,label,art,motion,color,intro,guideDescription,strokes]) => ({
  id,label,art,motion,color,intro,guideDescription,strokes,
  model:strokes.map((d,i) => `<path d="${d}" fill="${i ? 'none' : color}" stroke="#62483b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`).join(''),
}));
