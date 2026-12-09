// ============================================================================
// THE FAMILY'S FAVOURITE ICE CREAMS at Rayna's shop.
//
// These are PLACEHOLDERS until Balk says what each person really loves.
// To change one, edit only its line below. Nothing else needs to change:
// her progress on each person (how many times she has made it, whether she
// knows it by heart) is kept by person, not by dish.
//
// Each favourite is one of these:
//   { base: 'cone' or 'cup', scoops: [1 to 3 flavours, bottom first], topping: '' or a topping }
//   { base: 'cone' or 'cup', swirl: { flavor: <a swirl>, coils: 1 to 3 }, topping: '' or a topping }
//   { base: 'kulfi', topping: '' or a topping }
// Flavours: vanilla, strawberry, chocolate, mint, blueberry, honey,
//           and the ones she buys with her coins: mango, kesar (kesar pista), rose
// Swirls (soft serve, once she has the machine): vanilla, chocolate, mango
// Toppings: cherry, star (a star cookie), sprinkles
//
// A favourite that needs something the shop does not have yet (the machine, a
// tub, the kulfi) waits: that person simply orders like everyone else until
// the shop has it. A line with a mistake in it is skipped the same way, and
// `npm test` names the line.
// ============================================================================
export const FAMILY_FAVORITES = {
  mama: { base: 'cup', scoops: ['strawberry'], topping: 'cherry' },
  daddy: { base: 'cone', scoops: ['chocolate', 'vanilla'], topping: '' },
  dada: { base: 'cone', scoops: ['vanilla'], topping: 'sprinkles' },
  hiralba: { base: 'cup', scoops: ['vanilla', 'strawberry'], topping: '' },
  ba: { base: 'cup', scoops: ['vanilla'], topping: '' },
  veer: { base: 'cone', scoops: ['chocolate'], topping: 'star' },
  ishan: { base: 'cone', scoops: ['chocolate'], topping: 'sprinkles' },
  bear: { base: 'cup', scoops: ['vanilla'], topping: 'star' },
  'unicorn-kitty': { base: 'cone', scoops: ['strawberry', 'strawberry'], topping: 'sprinkles' },
};
