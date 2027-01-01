'use strict';
// Every number in the game lives here. Change one, then run: npm run sim
module.exports = {
  version: '0.10.1',
  seats: { min: 3, max: 8 },
  days: 6,                 // host can pick 5, 6 or 7
  startCards: 6,
  morningCards: 2,
  lastPlaceExtra: 2,       // extra cards each morning for whoever is last
  extraStalls: 2,          // night market stalls = players + this
  stallSizes: [2],         // how many cards each stall holds, dealt round in this order
  // the ingredient deck: flour rice veg egg meat cheese fish mystery (120 cards, used ones are reshuffled)
  deck: [24, 19, 24, 14, 16, 10, 9, 4],
  copies: { 2: 8, 3: 5, 4: 3 },                 // copies of each recipe card, by number of ingredients: 72 + 60 + 36 = 168
  oneDeck: true,           // all recipes in one shuffled deck. false: a deck for each size, and a served recipe is replaced by the same size
  look: { 0: 4 }, keep: { 0: 2 }, // recipes at the start: look at 4, keep 2. With a deck for each size, use { 2: 2, 3: 2, 4: 0 } and { 2: 1, 3: 1, 4: 0 }
  growth: [],              // no more recipes later. [0, 0, 1] gives a third on day 3. With a deck for each size, the number is the size
  recipes: 'replace',      // 'replace': a served recipe goes to your pile and you draw a new one. 'keep': the same 5 all game
  recipeSwap: false,       // true: on your turn you may change one recipe instead of trading (not in the app's buttons yet)
  missionLook: 4, missionKeep: 3, missionCopies: 2, // 32 mission cards, enough for 8 players
  daily: false,            // true: one popular ingredient a day (version 0.2)
  craving: [1, 1, 1, 1, 1, 2, 2],               // extra points for the popular ingredient
  shared: false,           // true: shared missions with a partner (version 0.2)
  specialities: false,     // true: everyone gets one (version 0.3), saved for later
  tripleDraw: 2, guessMax: 2, peek: 3, maxOffer: 3,
  // the way to play each day:
  // 'rounds'   everyone has a turn to trade, then everyone has a turn to cook
  // 'together' everyone trades at the same time, then everyone has a turn to cook
  // 'own'      on your turn you trade, then cook
  // 'open'     everyone trades and cooks at the same time (versions 0.6 to 0.8, not on the start screen any more)
  way: 'rounds',
  tradeRounds: 1,          // 'rounds': how many times round the table to trade
  // seconds. turn: one trade. market: trading together. serve: one turn to cook. orders: only for 'open'
  time: { setup: 120, morning: 6, turn: 30, deal: 3, serve: 25, market: 180, orders: 15, board: 10, night: 30, reveal: 11, show: { total: 20, intro: 2, last: [2.2, 1.8, 2.5], most: 3.5 } } // show: the mission points at the end. total: never longer than this, with any number of players. last: the leader goes last and slowest. most: for any other player
};
