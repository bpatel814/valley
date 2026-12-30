const guide = (text,note) => ({text, speaker:'guide', note});
const dada = (text,note) => ({text, speaker:'grandpa', note});
const more = ['One','Two','Three','Four','Five','Six','Seven','Eight','Nine'];

export const ROOF_PHRASES = {
  roof_draw:dada('Draw your kite!','a fresh white patang'),
  roof_pull:guide('Pull the string, nice and long.','Daddy is waiting to launch'),
  roof_let_out:dada('Let it out!','when a yank is coming'),
  roof_try_again:dada('ફરીથી કર','Farithi kar = Try again'),
  roof_mama_win:{text:'કાઈ પો છે!',speaker:'mama',note:'Kai po che! Mama cut a kite'},
  roof_bear_win:guide('કાઈ પો છે!','Kai po che! Bear cut a kite'),
  roof_who:guide('Who flies today?','choose the next rider'),
  ...Object.fromEntries(more.map((word,i)=>['roof_more_'+(i+1),guide(word+' more!','empty pegs on the line')])),
};
