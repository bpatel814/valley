// Each introductory outline already reads as a whole object. Extra marks
// give the second guide a purpose without changing the shape she first drew.
const circle = (x,y,r) => {
  const a = Math.round(r * .5523);
  return `M${x} ${y-r} C${x+a} ${y-r} ${x+r} ${y-a} ${x+r} ${y} C${x+r} ${y+a} ${x+a} ${y+r} ${x} ${y+r} C${x-a} ${y+r} ${x-r} ${y+a} ${x-r} ${y} C${x-r} ${y-a} ${x-a} ${y-r} ${x} ${y-r} Z`;
};

export const WINTER_DRAWINGS = [
  ['candycane','candy cane','candy-cane',1,'A long hook curves over, then follows the same road home.','twirl','#f6a4a4',[
    'M30 84 L30 33 C30 5 73 4 73 34 C73 43 60 44 59 35 C59 19 44 20 44 33 L44 84 C44 93 30 93 30 84 Z','M30 60 L44 51','M30 77 L44 68']],
  ['ornament','ornament','ornament-red',1,'A round bauble, a hanging loop, and a stripe across its middle.','swing','#e97173',[
    circle(50,57,29),'M44 29 C36 8 63 8 56 29','M22 57 C37 64 63 64 78 57']],
  ['present','present','gift-closed',1,'Draw a box, cross it with ribbon, and curve a bow on top.','open','#e8877f',[
    'M22 38 L78 38 L78 85 L22 85 Z','M50 39 L50 84','M22 60 L78 60','M50 37 C16 34 30 5 50 37 C69 5 84 33 50 37']],
  ['bell','bell','bell',1,'Draw a bell with a wide skirt, then its clapper and ringing edge.','ring','#eec563',[
    'M17 73 C28 59 26 50 29 38 C35 15 63 15 70 38 C74 51 71 60 83 73 C65 82 35 82 17 73 Z','M41 80 C42 92 58 92 59 80','M24 68 C40 73 61 73 76 68']],
  ['stocking','stocking','stocking',1,'Trace the tall sock, curve around the toe, and add a soft cuff.','swing','#ef877e',[
    'M44 18 L76 18 L76 66 C76 77 66 85 54 86 L28 86 C10 86 12 65 28 64 L44 62 Z','M44 32 L75 32','M64 68 C68 68 73 71 73 76']],
  ['evergreen','Christmas tree','tree',1,'A pointy top, zigzag branches, then a little trunk and a string of lights.','lights','#79ae7d',[
    'M50 12 L68 38 L60 38 L78 59 L68 59 L87 77 L13 77 L32 59 L22 59 L40 38 L32 38 Z','M43 77 L43 90 L57 90 L57 77','M30 60 C42 65 56 62 69 53']],
  ['snowman','snowman','snowman',2,'Roll a big snowball and a smaller one, then give him two stick arms.','wave','#c2e6f2',[
    circle(50,66,22),circle(50,30,15),'M30 61 L13 46','M70 61 L87 45']],
  ['gingerbread','gingerbread friend','gingerbread',2,'Draw a round head, soft cookie arms and feet, then add a wavy line of icing.','dance','#dba06a',[
    circle(50,23,14),'M43 37 L24 42 C12 44 15 58 26 55 L38 51 L28 77 C23 91 37 94 43 84 L50 71 L58 85 C65 95 78 89 72 78 L62 51 L75 56 C88 61 90 45 78 42 L57 37','M36 59 C42 53 48 65 54 59 L62 56']],
  ['reindeer','reindeer','reindeer',2,'A soft face and two branching antlers, then a large round nose.','nod','#c9946c',[
    'M50 33 C74 33 82 48 72 69 C64 88 36 88 28 69 C16 47 27 33 50 33 Z','M34 36 L25 24 L25 9','M67 36 L76 24 L76 9','M25 23 L14 15','M76 23 L87 14',circle(50,66,8)]],
].map(([id,label,key,intro,guideDescription,motion,color,strokes]) => ({
  id,label,art:'christmas/'+key,intro,guideDescription,motion,color,strokes,
  model:`<path d="${strokes[0]}" fill="${color}" stroke="#62483b" stroke-width="3"/>`,
}));
