'use strict';
const ING = [
  { id: 'flour', name: 'Flour' }, { id: 'rice', name: 'Rice' }, { id: 'veg', name: 'Veg' }, { id: 'egg', name: 'Egg' }, { id: 'meat', name: 'Meat' },
  { id: 'cheese', name: 'Cheese' }, { id: 'fish', name: 'Fish' }, { id: 'mystery', name: 'Mystery meat' }
];
const MEAT = 4, FISH = 6, MYSTERY = 7;
const size = a => a.reduce((x, y) => x + y, 0);
const f = (name, need, pts, bonus = null) => ({ name, need: need.concat(Array(8 - need.length).fill(0)), pts, bonus });
// flour rice veg egg meat cheese fish. The bonus is printed on the card: 17 of the 33 have one.
// Points: 1 for each flour, rice or veg, 2 for each egg or meat, 3 for each cheese or fish, +1 for a large food, -1 for a bonus.
// Closed sign costs nothing, because it gives you nothing (Kebab, Fish tacos). Spring rolls get 1 more and Mixed grill 1 less: tests showed they were off.
const FOODS = [
  f('Flatbread', [2], 1, 'draw'), f('Veg skewers', [0, 0, 2], 1, 'scout'), f('Pancakes', [1, 0, 0, 1], 3), f('Dumplings', [1, 0, 0, 0, 1], 2, 'take'),
  f('Egg rice', [0, 1, 0, 1], 3), f('Veg maki', [0, 1, 1], 1, 'queue'), f('Grilled fish', [0, 0, 1, 0, 0, 0, 1], 3, 'guess'), f('Cheese sticks', [1, 0, 0, 0, 0, 1], 4), f('Meat skewers', [0, 0, 0, 0, 2], 4),
  f('Sushi', [0, 2, 0, 0, 0, 0, 1], 5), f('Fish cakes', [1, 0, 0, 1, 0, 0, 1], 5, 'queue'), f('Fish curry', [0, 1, 1, 0, 0, 0, 1], 5), f('Meatballs', [0, 0, 0, 1, 2], 6), f('Calzone', [1, 0, 0, 0, 1, 1], 6),
  f('Cheese toastie', [2, 0, 0, 0, 0, 1], 4, 'draw'), f('Spring rolls', [1, 0, 2], 3, 'take'), f('Omelette', [0, 0, 1, 2], 4, 'scout'), f('Kebab', [1, 0, 1, 0, 1], 4, 'stop'), f('Rice bowl', [0, 1, 1, 0, 1], 4), f('Greek salad', [0, 0, 2, 0, 0, 1], 4, 'guess'), f('Fried rice', [0, 2, 0, 1], 3, 'draw'),
  f('Paella', [0, 2, 0, 0, 1, 0, 1], 8), f('Mixed grill', [0, 0, 1, 0, 2, 0, 1], 8), f('Burger', [2, 0, 0, 0, 1, 1], 8), f('Arancini', [0, 2, 0, 1, 0, 1], 8), f('Ramen', [2, 0, 0, 1, 1], 6, 'queue'), f('Fish tacos', [2, 0, 1, 0, 0, 0, 1], 7, 'stop'),
  f('Katsu', [1, 1, 0, 1, 1], 7), f('Quiche', [1, 0, 0, 2, 0, 1], 9), f('Bibimbap', [0, 1, 1, 1, 1], 6, 'scout'), f('Lasagne', [1, 0, 1, 0, 1, 1], 8), f('Pizza', [2, 0, 1, 0, 0, 1], 6, 'take'), f('Meat curry', [0, 2, 1, 0, 1], 5, 'draw')
].map((x, id) => ({ id, ...x, size: size(x.need) }));
const BONUS = {
  draw: { name: 'Delivery', text: 'Draw 1 ingredient.' },
  take: { name: 'Sticky fingers', text: 'Choose a player. Take 1 ingredient from their hand without looking.' },
  scout: { name: 'First pick', text: 'Look at the top 3 ingredients. Keep 1.' },
  queue: { name: 'Priority pass', text: 'If others pick your stall tonight, only you get it. Two passes cancel out. Last day: draw 1 instead.' },
  stop: { name: 'Closed sign', text: 'Choose a player. From now on, they cannot serve any more food today.', turns: 'Choose a player. They miss their next turn to serve.' },
  guess: { name: 'Good guess', text: 'Name a player, an ingredient and how many they have. If exact, take up to 2.' }
};
// Missions are proved by the foods lying in front of you. count(food) says which foods help.
const has = g => x => x.need[g] > 0, veggie = x => !x.need[MEAT] && !x.need[FISH], double = x => x.need.some(n => n > 1);
const kinds = l => { const s = new Set(); for (const x of l) x.need.forEach((n, g) => n && s.add(g)); return s.size; };
// [foods needed in a game of 5, 6 and 7 days]. # in the text is that number
const m = (name, text, by, pts, count) => ({ name, text, by, pts, count });
const SETS = [[2, 1, 1], [2, 2, 1], [2, 2, 2]]; // Full set: how many small, medium and large in 5, 6 and 7 days
const DEFS = [
  m('Fishmonger', 'Serve # foods with fish.', [2, 2, 2], 5, has(6)), m('Cheese counter', 'Serve # foods with cheese.', [2, 2, 2], 5, has(5)), m('Butcher', 'Serve # foods with meat.', [3, 3, 4], 5, has(4)), m('Egg run', 'Serve # foods with egg.', [2, 3, 3], 5, has(3)),
  m('Baker', 'Serve # foods with flour.', [3, 4, 5], 5, has(0)), m('Paddy field', 'Serve # foods with rice.', [2, 3, 3], 5, has(1)), m('Greengrocer', 'Serve # foods with veg.', [3, 4, 4], 5, has(2)), m('No meat, no fish', 'Serve # foods without meat or fish.', [3, 4, 5], 5, veggie),
  m('Big plates', 'Serve # foods that need 4 ingredients.', [2, 2, 2], 6, x => x.size === 4), m('Snack bar', 'Serve # foods that need 2 ingredients.', [3, 4, 4], 5, x => x.size === 2), m('Middle of the menu', 'Serve # foods that need 3 ingredients.', [3, 3, 4], 5, x => x.size === 3),
  m('Show-off', 'Serve # foods with a bonus.', [4, 5, 5], 5, x => !!x.bonus), m('Plain cooking', 'Serve # foods without a bonus.', [3, 4, 5], 5, x => !x.bonus), m('Double helping', 'Serve # foods that need 2 of the same.', [3, 4, 5], 5, double),
  { name: 'Full set', by: SETS.map(q => q[0] + q[1] + q[2]), pts: 6, text: d => { const q = SETS[d]; return `Serve ${q[0]} foods that need 2 ingredients, ${q[1]} that need${q[1] === 1 ? 's' : ''} 3 and ${q[2]} that need${q[2] === 1 ? 's' : ''} 4.`; }, progress: d => l => [2, 3, 4].reduce((a, z, i) => a + Math.min(SETS[d][i], l.filter(x => x.size === z).length), 0) },
  { name: 'Whole pantry', by: [7, 7, 7], pts: 3, text: d => { const n = DEFS[15].by[d]; return `Serve foods that use ${n === 7 ? 'all 7' : n + ' different'} ingredients between them.`; }, progress: () => kinds }
];
const missionsFor = days => { const d = Math.max(0, Math.min(2, days - 5)); return DEFS.map((q, id) => ({ id, name: q.name, n: q.by[d], pts: q.pts, count: q.count, text: typeof q.text === 'function' ? q.text(d) : q.text.replace('#', q.by[d]), ...(q.progress ? { progress: q.progress(d) } : {}) })); };
const MISSIONS = missionsFor(6);
const g = (name, text, n, count) => ({ name, text, n, pts: 4, count });
const SHARED = [
  g('Fish supper', 'Between you, serve 4 foods with fish.', 4, has(6)), g('Cheese board', 'Between you, serve 4 foods with cheese.', 4, has(5)), g('Barbecue', 'Between you, serve 7 foods with meat.', 7, has(4)), g('Breakfast club', 'Between you, serve 6 foods with egg.', 6, has(3)),
  g('Bakery', 'Between you, serve 8 foods with flour.', 8, has(0)), g('Rice cooker', 'Between you, serve 7 foods with rice.', 7, has(1)), g('Veg box', 'Between you, serve 8 foods with veg.', 8, has(2)), g('Banquet', 'Between you, serve 5 large foods.', 5, x => x.size === 4),
  g('Finger food', 'Between you, serve 7 small foods.', 7, x => x.size === 2), g('Party tricks', 'Between you, serve 8 foods with a bonus.', 8, x => !!x.bonus)
].map((x, id) => ({ id, ...x }));
// Specialities: one each, face up. 'act' is the special action, 'taste' says which foods earn extra.
const t = (label, pts, count, tag) => ({ label, pts, count, tag }); // tag: an ingredient number or a word, for the big screen
const uses = i => x => x.need[i] > 0, ofSize = z => x => x.size === z;
const SPECIALS = [
  { name: 'Recipe dealer', act: 'trader', short: 'Can add a recipe to a trade', text: 'You may add 1 recipe to your offer. If it is taken, draw a new one.', taste: t('foods with fish', 2, uses(6), 6) },
  { name: 'Head chef', act: 'changer', short: 'Changes 1 recipe a day', text: 'Once a day, put back 1 recipe and draw another of the same size.', taste: t('large foods', 2, ofSize(4), 'large') },
  { name: 'Night owl', act: 'owl', short: 'Blocked at night: still takes 1', text: 'If your stall is blocked at night, still take 1 of its cards.', taste: t('foods with rice', 1, uses(1), 1) },
  { name: 'Improviser', act: 'sub', short: '1 stand-in ingredient a day', text: 'Once a day, 1 ingredient can stand in for any other.', taste: t('foods with egg', 1, uses(3), 3) },
  { name: 'Guard dog', act: 'safe', short: 'Safe from other players’ bonuses', text: 'Nobody can take from you, guess your cards or give you a closed sign.', taste: t('foods with meat', 1, uses(4), 4) },
  { name: 'Recycler', act: 'thrift', short: 'Throws 2, draws 2 once a day', text: 'Once a day, throw away any 2 ingredients and draw 2.', taste: t('foods with flour', 1, uses(0), 0) },
  { name: 'Early bird', act: 'shop', short: 'Picks 1 morning card from 3', text: 'Each morning, choose one of your cards from the top 3.', taste: t('small foods', 1, ofSize(2), 'small') },
  { name: 'Networker', act: 'net', short: '1 point a swap, 2 a day at most', text: 'Get 1 point for each swap you are part of, 2 a day at most.', taste: null },
  { name: 'Regular', act: 'regular', short: '1 point for each stall won', text: 'Get 1 point each night you get your stall.', taste: t('foods with veg', 1, uses(2), 2) }
].map((x, id) => ({ id, taste: null, ...x }));
const progress = (mi, list) => Math.min(mi.n, mi.progress ? mi.progress(list) : list.filter(mi.count).length);
module.exports = { ING, FOODS, BONUS, MISSIONS, missionsFor, DEFS, SETS, SHARED, SPECIALS, MEAT, FISH, MYSTERY, size, progress };
