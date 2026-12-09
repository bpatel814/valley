// Each third choice leaves its own ending on the child's saved story page.
export const EVERYDAY_TALES = [
  { id:'chellars-box',label:'Chellar in a box',cast:['chellar','box'],cover:['chellar','box','ribbon'],
    intro:'That box has ears. Chellar!',
    beats:[
      ['What tickles those ears?', [['ribbon','Swish! One ear pops up.'],['ball','Bonk! Two ears pop up.']]],
      ['Who opens a flap?', [['mama','Mama lifts the flap. Peekaboo!'],['bear','Bear leans in. Nose to nose!']]],
      ['Where does Chellar land?', [['bed','A soft little flop.'],['basket','Right in the basket!']]],
    ],second:['The ribbon wiggled. Who will peek?','The ball rolled away. Who will peek?'],
    endings:[['Chellar takes the ribbon to bed.','A ribbon nest for Chellar.'],['The little ball is a pillow.','Ball and cat fit in the basket.']] },
  { id:'daddys-glasses',label:'Where are Daddy’s glasses?',cast:['daddy','glasses'],cover:['daddy','glasses','sunhat'],
    intro:'Daddy squints. Where are my glasses?',
    beats:[
      ['Where shall we look?', [['sunhat','Under the hat? Nothing!'],['blanket','Under the blanket? Nothing!']]],
      ['Who spots something red?', [['hiral-wave','Hiral Ba points up. On your head!'],['rayna','Rayna reaches up. Found them!']]],
      ['What can Daddy see?', [['book','Tiny pictures in the book.'],['butterfly','A butterfly on his nose!']]],
    ],second:['The hat is empty. Who can help?','Just a blanket. Who can help?'],
    endings:[['Glasses on. Daddy reads under his hat.','Daddy laughs. The butterfly likes his hat.'],['Glasses on. Daddy reads beside the blanket.','Daddy laughs. Two wings tickle his nose.']] },
  { id:'bears-birthday',label:'Bear’s birthday',cast:['bear','cake'],cover:['bear','cake','balloon'],
    intro:'One little candle for Bear.',
    beats:[
      ['A birthday surprise?', [['balloon','Up goes a pink balloon.'],['ribbon','A long ribbon for Bear.']]],
      ['Who helps him blow?', [['veer','Veer takes a big breath. Fffff!'],['ba','Ba and Bear blow together.']]],
      ['Who gets the first taste?', [['chellar','A dab of cream for Chellar.'],['unicorn-kitty','A strawberry for Unicorn Kitty.']]],
    ],second:['Hold that balloon. Who helps Bear blow?','Hold that ribbon. Who helps Bear blow?'],
    endings:[['A balloon bobs above two creamy whiskers.','A strawberry nose under a pink balloon.'],['Chellar curls up in the birthday ribbon.','Unicorn Kitty wears the ribbon home.']] },
  { id:'rain-at-bas',label:'Rain at Ba’s house',cast:['ba','raindrop'],cover:['ba','boots-rain','boat'],
    intro:'Pit, pat. Rain at Ba’s!',
    beats:[
      ['What keeps us dry?', [['umbrella','The rain drums on the umbrella.'],['boots-rain','Two yellow boots. Splish, splash!']]],
      ['Who comes out to play?', [['dada','Dada splashes in the puddle.'],['hiral-wave','Hiral Ba holds out her hand.']]],
      ['What floats?', [['boat','A boat sails down the little stream.'],['flower','A flower spins on the water.']]],
    ],second:['Under the umbrella, who is coming?','Here come the boots. Who is coming?'],
    endings:[['Ba watches the boat from her dry spot.','A flower twirls under the umbrella.'],['Boots and boat race to the gate.','Two boots jump over the floating flower.']] },
];
