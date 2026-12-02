const paint = 'marks/growing/';
function fillDrawing(layer,points,color) {
  const ns='http://www.w3.org/2000/svg';
  const sheet=document.createElementNS(ns,'svg');
  sheet.setAttribute('class','mark-magic__lines');
  sheet.setAttribute('aria-hidden','true');
  const fill=document.createElementNS(ns,'polygon');
  fill.setAttribute('points',points.map(p=>p.x+','+p.y).join(' '));
  fill.setAttribute('fill',color);
  sheet.append(fill);
  layer.append(sheet);
  return sheet;
}
function shellOutline(points,center) {
  const rim = new Map();
  for (const p of points) {
    const dx=p.x-center.x,dy=p.y-center.y;
    const sector=Math.floor((Math.atan2(dy,dx)+Math.PI)*24/Math.PI);
    const distance=dx*dx+dy*dy;
    if (!rim.has(sector) || distance>rim.get(sector).distance) rim.set(sector,{p,distance});
  }
  return [...rim.entries()].sort(([a],[b])=>a-b).map(([,item])=>item.p);
}
export function growMark(subject, scene) {
  const { layer, route, strokes, start,end,center,bounds,w,h, reduced, sprite,travel,paintLines,pulse,later,motion,sfx }=scene;
  const prop=(key,cls,size,where)=>sprite(layer,key,cls,h*size,where);
  const childPath=(colors,width,spacing=0)=>paintLines(layer,strokes,colors,h*width,h*spacing);
  const above=(points,offset)=>points.map(p=>({x:p.x,y:p.y-h*offset}));
  const animateRide=(key,cls,size,offset,time) => {
    const path=above(route,offset), first=reduced ? path.at(-1) : path[0];
    const ride=prop(key,cls,size,first);
    travel(ride,path,time,{rotate:(a,b)=>Math.max(-24,Math.min(24,(b.y-a.y)/(Math.abs(b.x-a.x)||1)*40))});
    return ride;
  };
  if (subject==='slide') {
    childPath(['#83b8ab','#ffdc83'],.026,.038);
    const dada=prop(paint+'dada-catch','dada-catch',.34,{x:end.x+h*.07,y:end.y-h*.13});
    pulse(dada,.9,220);
    animateRide('hide/plush_bear_idle','bear-slide',.20,.095,1220);
    later(1150,()=>sfx.play('giggle'));
  } else if (subject==='waves') {
    const bottom=bounds.bottom+h*.14;
    fillDrawing(layer,[...route,{x:end.x,y:bottom},{x:start.x,y:bottom}],'#bce9e0');
    childPath(['#80bcd7','#e7f9f5','#6dcacb'],.032,.028);
    animateRide(paint+'boat','boat',.28,.095,1630);
    sfx.play('splash');
  } else if (subject==='mountains') {
    const peaks=route.filter((p,i)=>i && i<route.length-1 && p.y<=route[i-1].y && p.y<route[i+1].y);
    const foot=bounds.bottom+h*.08;
    fillDrawing(layer,[...route,{x:end.x,y:foot},{x:start.x,y:foot}],'#a8c4a0');
    childPath(['#819f91','#bdd0ab'],.052,.055);
    for (const [i,point] of peaks.filter((p,i,all)=>!i || Math.abs(all[i-1].x-p.x)>h*.07).entries()) {
      const cap=prop('marks/cloud','peak',.13,point);
      pulse(cap,.2,220,i*150);
    }
    const kite=prop('marks/kite','kite',.22,start); travel(kite,above(route,.085),1300);
    sfx.play('whoosh');
  } else if (subject==='loops') {
    childPath(['#966e65','#ead6a5'],.028,.04);
    animateRide(paint+'coaster','coaster',.21,.065,1850);
    sfx.play('boing');
  } else if (subject==='spiral') {
    const span=Math.max(bounds.right-bounds.left,bounds.bottom-bounds.top);
    const width=Math.min(w*.88,span*1.32);
    const snail=prop(paint+'snail-body','snail',width/h,{
      x:Math.max(width/2,Math.min(w-width/2,center.x+span*.13)),y:bounds.bottom-width*.14
    });
    pulse(snail,.5,420);
    fillDrawing(layer,shellOutline(route,center),'#bdcf79');
    const shell=childPath(['#8caa5b','#638d59'],.021,.014);
    motion(shell,[{opacity:0},{opacity:1}],{duration:440});
    sfx.play('nibble');
  } else if (subject==='window') {
    const person=prop('people/hiralba/wave','window-person',.46,{x:center.x-h*.05,y:center.y});
    pulse(person,.50,400);
    const frame=prop(paint+'window','window',.74,center);
    pulse(frame,.70,400);
    childPath(['#e7ac70'],.017);
    sfx.play('door');
  } else if (subject==='tent') {
    const tent=prop(paint+'tent','tent',.72,center);
    pulse(tent,.25,510);
    const bear=prop('hide/plush_bear_idle','camper',.19,{x:center.x+h*.045,y:bounds.bottom-h*.06});
    pulse(bear,.2,350,460);
    childPath(['#eea65e'],.021);
    sfx.play('chime');
  } else if (subject==='balloon') {
    const rounded=strokes.reduce((wide,line)=>{
      const xs=line.map(p=>p.x); const w=Math.max(...xs)-Math.min(...xs);
      return w>wide.w ? {w,line} : wide;
    },{w:-1,line:strokes[0]}).line;
    const balloon=fillDrawing(layer,rounded,'#eea9bb');
    motion(balloon,[{opacity:0},{opacity:1}],{duration:420});
    childPath(['#cf85a1'],.017);
    sfx.play('pop');
  } else if (subject==='beartrail') {
    childPath(['#ebc486','#dab478'],.04,.045);
    const house=prop(paint+'bear-home','bear-home',.30,{x:end.x,y:end.y-h*.07});
    const bear=animateRide('hide/plush_bear_idle','bear-homeward',.20,.075,1880);
    later(1600,()=>{ pulse(house,.93,290); sfx.play('door'); });
    motion(bear,[{opacity:1},{opacity:.15}],{duration:260,delay:1840});
  }
}
