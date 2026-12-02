// Each picture has its own entrance and replay. Motions end exactly on the
// resting target so a finger can find the same friend after every trick.
const tricks = {
  BEAR: ['boing', 1400, ['translate(-45vw,0)', 'translate(-15vw,-12%) rotate(-8deg)', 'translateY(2%) scale(1.1,.9)', 'none']],
  UNICORNKITTY: ['twinkle', 1600, ['translate(-29vw,10vh) scale(.65)', 'translate(-7vw,-18vh) rotate(-8deg)', 'translate(5vw,-10vh) rotate(8deg)', 'none']],
  DOG: ['woof', 1500, ['translateX(-65vw)', 'translate(7vw,-4%)', 'translateX(28vw)', 'translateX(28vw) scaleX(-1)', 'translate(8vw,-5%) scaleX(-1)', 'scaleX(-1)', 'scale(1,.94)', 'none']],
  CAT: ['meow', 1400, ['translateX(-55vw)', 'translate(-24vw,-2%) rotate(-3deg)', 'translate(-10vw,0)', 'rotate(-3deg)', 'scaleX(.55) translateY(3%)', 'none']],
  PIG: ['oink', 1280, ['translateX(-55vw)', 'translate(-20vw,-4%)', 'rotate(0)', 'translateY(-5%) rotate(100deg)', 'rotate(260deg)', 'rotate(360deg)']],
  COW: ['moo', 2000, ['translateX(-65vw)', 'translate(-46vw,-2%) rotate(-2deg)', 'translate(-30vw,0)', 'translate(-14vw,-2%) rotate(2deg)', 'none']],
  BUS: ['beep', 1330, ['translateX(-65vw)', 'translate(-32vw,-5%) rotate(2deg)', 'translate(-12vw,0)', 'translate(3vw,-3%) rotate(-2deg)', 'none']],
  BEE: ['buzz', 1300, ['translate(-50vw,3vh)', 'translate(-10vw,-12vh) rotate(-12deg)', 'translate(8vw,-5vh) rotate(18deg)', 'translate(1vw,4vh) rotate(35deg)', 'translate(-9vw,-3vh) rotate(-10deg)', 'none']],
  BUG: ['nibble', 1400, ['translateX(-55vw) scaleX(.9)', 'translateX(-36vw) scaleX(1.1)', 'translateX(-19vw) scaleX(.85)', 'scaleX(1.05)', 'rotate(-5deg)', 'none']],
  SUN: ['twinkle', 1550, ['translateY(76vh) rotate(-18deg)', 'translateY(17vh) rotate(-8deg)', 'none']],
  HAT: ['boing', 900, ['translateY(-100vh) rotate(-20deg) scale(1.55)', 'translateY(-12vh) rotate(10deg) scale(1.2)', 'scale(1.06,.94)', 'none']],
  BOO: ['giggle', 1050, ['translate(-48vw,5vh) scale(.55)', 'translate(-13vw,-8vh)', 'translateY(1vh) scale(1.06)', 'none']],
  GHOST: ['whoosh', 1250, ['translate(58vw,-8vh)', 'translate(20vw,4vh) rotate(-8deg)', 'translate(4vw,-4vh) rotate(5deg)', 'none']],
  CANDY: ['pop', 950, ['translateY(-85vh) rotate(-120deg)', 'rotate(45deg)', 'translateY(-6vh) rotate(-20deg)', 'none']],
  PUMPKIN: ['boing', 1200, ['translateX(-55vw) rotate(-240deg)', 'translateX(-12vw) rotate(-65deg)', 'translateY(-4vh) rotate(14deg)', 'none']],
};

export function mountThing({scene, visitor, picture, word, sound, active, reduced}) {
  const [effect, duration, path] = tricks[word];
  if (word === 'BUG') picture.src = './assets/art/final/characters/caterpillar_nibble.webp';
  if (word === 'CAT') picture.src = './assets/art/final/stories/black-cat.webp';
  let animation, playCount = 0;
  function play() {
    animation?.cancel();
    const alternate = playCount++ % 2 === 1;
    const frames = path.map(transform => ({transform}));
    if (alternate) {
      frames.splice(-1, 0, {transform: word === 'HAT' ? 'rotate(14deg)' : 'translateY(-4%) rotate(4deg)'});
    }
    scene.dataset.phase = 'trick';
    scene.dataset.take = String(playCount);
    sound(effect);
    if (!reduced() && visitor.animate) {
      animation = visitor.animate(frames, { duration: duration * (alternate ? .88 : 1), easing: 'ease-in-out' });
      animation.onfinish = () => { if (active()) scene.dataset.phase = 'settled'; };
    } else scene.dataset.phase = 'settled';
  }
  function replay(event) {
    if (!active() || document.hidden || event.button > 0 || event.isPrimary === false) return;
    if (event.type !== 'click' || event.detail === 0) play();
  }
  visitor.addEventListener('pointerdown', replay); visitor.addEventListener('click', replay);
  return {element:scene, enter:play, destroy() {
    animation?.cancel();
    visitor.removeEventListener('pointerdown', replay); visitor.removeEventListener('click', replay);
    scene.remove();
  }};
}
