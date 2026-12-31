import sfx from '../../audio/sfx.js';
import { answer, newStep } from '../voice.js';
import { talk } from './talk.js';
import { shopArt, GUESTS } from '../shop/plan.js';
import { node, image, move, calm, painted } from './stage.js';

const run = 'assets/art/final/next/till/dada-run.webp';

export function stock(stage, good, n, balance) {
  stage.goods.slots.forEach((slot,i) => {
    slot.replaceChildren();
    if (i<n) image(slot, shopArt(good));
  });
  stage.coins.slots.forEach((slot,i) => {
    slot.replaceChildren();
    if (i<balance) image(slot, shopArt('coin1'));
  });
}

const middle = el => {
  const r = el.getBoundingClientRect();
  return [r.x+r.width/2,r.y+r.height/2];
};

function fly(el, to, duration, spin) {
  const [x,y] = middle(el), [a,b] = middle(to);
  const dx = a-x, dy = b-y;
  move(el, [
    { transform:'none' },
    { transform:`translate(${dx*.49}px,${Math.min(0,dy)-60}px) rotate(${spin}deg)` },
    { transform:`translate(${dx}px,${dy}px) rotate(0deg)` },
  ],duration);
}

// The order is saved *before* this show. A rotation, a second touch or
// closing the game simply reveals the same tray, never a second delivery.
export function deliver(root, stage, good, n, balance, finish, stocked = 0) {
  const timers = new Set();
  for (const { bubble } of stage.guests) bubble.hidden = true;
  const later = (ms, fn) => timers.add(setTimeout(fn,ms));
  newStep();
  const cover = node(root,'inset:0;touch-action:none');
  const stop = () => {
    for (const t of timers) clearTimeout(t);
    cover.remove();
    for (const { bubble } of stage.guests) bubble.hidden = false;
    stage.dada.hidden = false;
    stage.pose.style.filter = '';
    stage.pose.src = GUESTS.dada.art(n?'laughing':'namaste');
    stock(stage,good,n+stocked,balance);
  };
  const end = () => { stop(); finish(); };
  cover.addEventListener('pointerdown',end,{once:true});
  const still=calm();
  if (still && n>1) { later(200,end); return stop; }

  const edge = stage.dada.offsetTop + stage.dada.offsetHeight*.95;
  const cart = node(cover,`left:42%;top:${edge*.05}px;width:min(50%,75vh);height:${edge*.95}px;pointer-events:none`);
  const one=n===1, tower=n>=8;
  const driver = image(cart, painted(one?'dada-cushion':'dada-push'), 'object-position:bottom');
  const box = node(cart,'filter:drop-shadow(0 5px 2px #97432045)');
  const cols = tower ? Math.ceil(n/5) : n>4 ? 3 : Math.max(1,n);
  // A square piece of fruit sits on the one below it. Size the stack
  // from the painted board, including when the order grows to twenty.
  const size = Math.min(edge*.153,edge*.54/cols,root.clientWidth*.47/cols);
  if (one) {
    cart.style.width=edge*.53+'px';
    cart.style.left='47%';
    cart.style.height=edge*.80+'px';
    cart.style.top=edge*.2+'px';
    box.style.cssText+=';left:3%;width:47%;height:33%;top:24%';
  } else if (tower) {
    // His eyes peek out as the tower empties. Keep the same board and
    // feet throughout so the goods still fly from their real positions.
    const porter=image(cart,painted('dada-accept'),'top:5%;height:95%;left:-4%;clip-path:inset(0 0 28% 0)');
    cart.insertBefore(porter,driver);
    driver.src=painted('dada-legs');
    Object.assign(driver.style,{top:'67%',height:'33%'});
    box.style.cssText+=';left:0;width:100%;height:'+size+'px;top:calc(70% - '+size+'px)';
  } else {
    const w=Math.min(root.clientWidth*.5,edge*1.36);
    cart.style.width=w+'px';
    box.style.cssText+=';left:6%;width:42%;height:'+w*.22+'px;bottom:'+w*.15+'px';
  }
  const fruits = Array.from({ length:n },(_,i) => {
    if(tower) {
      const row=Math.floor(i/cols);
      const across=Math.min(cols,n-row*cols);
      const x=((i%cols-(across-1)/2)*.96-.5)*size;
      return image(box,shopArt(good),`left:calc(50% + ${x}px);top:${-79*row}%;width:${size}px;transform:rotate(${i%2?5:-5}deg)`);
    }
    const w = one ? 85 : Math.min(40,100/cols);
    const x = (100-w*cols)/2 + i%cols*w;
    return image(box,shopArt(good),`left:${x}%;top:${4-43*Math.floor(i/cols)}%;width:${w}%;height:45%;transform:rotate(${i%2?8:-8}deg)`);
  });
  // With motion turned down the joke is a still picture, also skippable.
  const hold = one ? 1200 : 2000;
  if (still) {
    stage.dada.hidden = true;
    if (!n) driver.src=painted('dada-bow');
    later(hold,end);
    return stop;
  }
  cart.hidden = true;
  stage.pose.src = run;
  stage.pose.style.filter = '';
  move(stage.dada,[{transform:'none'},{transform:'translateX(160%)'}],400);
  later(400,() => {
    stage.dada.hidden = true;
    cart.hidden = false;
    move(cart,[{transform:'translateX(160%)'},{transform:'translateX(-5%) rotate(-3deg)'},{transform:'none'}],620);
    sfx.play('shop_roll');
  });
  later(1020,() => {
    if (n===0) {
      answer(...talk('order_zero'));
      driver.src=painted('dada-bow');
    } else if (good==='banana' && !one && !tower) {
      const top = fruits.at(-1);
      const phone=image(cart,shopArt('dada-bananaphone'),'left:44%;width:55%;object-position:bottom');
      driver.style.clipPath='inset(0 52% 0 0)';
      top.hidden = true;
      sfx.play('shop_bell');
      later(700,() => {
        phone.remove();
        driver.style.clipPath='';
        top.hidden = false;
      });
    }
  });
  // The cart settles at 1020 ms. Let her see the single fruit on its
  // cushion for a full beat, or the empty-handed bow for two seconds.
  const first = one ? 1020+hold : good==='banana' ? 1750 : 1180;
  for (let i=0; i<n; i++) {
    const at = first+i*190;
    const slot = stage.goods.slots[stocked+i], coin = stage.coins.slots[balance+n-1-i]?.firstChild;
    const fruit = fruits[n-1-i];
    later(at,() => {
      fly(fruit,slot,340,-70);
      if (coin) fly(coin,driver,340,135);
    });
    later(at+340,() => {
      fruit.hidden = true;
      coin?.remove();
      image(slot,shopArt(good));
      sfx.play('shop_plop');
      // The slip already read the number. Let Dada respond when the
      // goods settle, without a last count talking over the next question.
    });
  }
  later(n ? first+420+n*190 : 1020+hold,end);
  return stop;
}
