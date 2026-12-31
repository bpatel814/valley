const guide = (text,note) => ({text, speaker:'guide', note});
const dada = (text,note) => ({text, speaker:'grandpa', note});
const more = ['One','Two','Three','Four','Five','Six','Seven','Eight','Nine'];

export const ROOF_PHRASES = {
  roof_draw:dada('તારો પતંગ દોર ને!','a fresh white patang'),
  roof_pull:guide('દોરી નીચે ખેંચ ને, ધીમેથી!','Daddy is waiting to launch'),
  roof_let_out:dada('ઢીલ મૂક!','when a yank is coming'),
  roof_try_again:dada('ફરીથી કર','Farithi kar = Try again'),
  roof_mama_win:{text:'I got your kite!',speaker:'mama',note:'Kai po che! Mama cut a kite'},
  roof_bear_win:guide('I got it! I got it!','Kai po che! Bear cut a kite'),
  roof_who:guide('હવે કોનો વારો છે?','choose the next rider'),
  roof_ba_win:{text:'કાઈ પો છે!',speaker:'grandma',note:'Kai po che! Ba cut a kite'},
  roof_hiralba_win:{text:'કાઈ પો છે!',speaker:'grandma',note:'Kai po che! Hiral Ba cut a kite'},
  roof_sun:guide('આજથી સૂરજ ઉત્તર તરફ વળે. હવે દિવસ લાંબો થતો જશે!','Uttarayan morning'),
  roof_how_many:guide('કેટલા પતંગ મળ્યા?','blank tag for today'),
  roof_chikki:{text:'ચીકી',speaker:'grandma',note:'Chikki'},
  roof_jalebi:{text:'જલેબી',speaker:'grandma',note:'Jalebi'},
  roof_undhiyu:{text:'ઊંધિયું',speaker:'grandma',note:'Undhiyu'},
  ...Object.fromEntries(more.map((word,i)=>['roof_more_'+(i+1),guide(word+' more!','empty pegs on the line')])),
};
