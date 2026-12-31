const guide = (text, note) => ({ text, speaker: 'guide', note });

export const MILK_PHRASES = {
  object_milk: guide('A glass of milk.', 'Drawing a glass of milk'),
  object_cookie: guide('A cookie!', 'Drawing a cookie'),
  milk_cousins: guide('Cookies for the cousins! And milk to go with them.', 'Sharing a snack at Ba’s house'),
  milk_sip: guide('A sip of milk. Yum!', 'Taking a sip at snack time'),
  milk_santa: guide('Milk and cookies for Santa!', 'Setting out Santa’s snack'),
  milk_picnic: guide('Who wants milk and a cookie?', 'Choosing a picnic friend'),
  milk_dunk: guide('Dip, dip, into the milk!', 'Dipping a cookie'),
  milk_santa_sip: guide('Santa loves a sip of milk with his cookies!', 'Santa tries the milk'),
  milk_santa_dunk: guide('Santa dips his cookie in the milk. Yum!', 'Santa enjoys a cookie'),
};
