'use strict';
const CFG = require('./config');
const { ING, FOODS, BONUS, missionsFor, SHARED, SPECIALS, MEAT, FISH, MYSTERY, size, progress } = require('./foods');
const zero = () => [0, 0, 0, 0, 0, 0, 0, 0];
const isHand = a => Array.isArray(a) && a.length === 8 && a.every(x => Number.isInteger(x) && x >= 0 && x <= 60);
const covers = (h, a) => a.every((x, i) => h[i] >= x);
const words = a => a.map((x, i) => x ? `${x} ${ING[i].name.toLowerCase()}` : '').filter(Boolean).join(' + ');

class Game {
  constructor(players, opts = {}) {
    this.cfg = { ...CFG, ...opts, time: { ...CFG.time, ...(opts.time || {}) } }; const c = this.cfg; this.missions = missionsFor(c.days);
    this.rnd = opts.rnd || Math.random; this.day = 0; this.log = []; this.notes = []; this.seq = 0;
    // real decks: when one runs out, its used cards are shuffled back in
    this.deck = this.shuffle(c.deck.flatMap((n, g) => Array(n).fill(g))); this.used = [];
    this.piles = c.oneDeck ? [0] : [2, 3, 4]; this.decks = {}; this.usedRecipes = {}; for (const z of this.piles) { this.decks[z] = this.shuffle(FOODS.filter(x => c.oneDeck || x.size === z).flatMap(x => Array(c.copies[x.size]).fill(x.id))); this.usedRecipes[z] = []; }
    const specs = this.shuffle((opts.specials || SPECIALS).map(x => x.id)), shared = this.shuffle(SHARED.map(x => x.id)), L = c.missionLook; let deal;
    do deal = this.shuffle(Array(c.missionCopies).fill(this.missions.map(x => x.id)).flat()); while (players.some((_, i) => new Set(deal.slice(i * L, i * L + L)).size < L)); // nobody is dealt two the same
    this.players = players.map((p, i) => ({ id: p.id, name: p.name, color: i, bot: !!p.bot, online: true, hand: zero(), points: 0, today: 0, recipes: [], served: [], missions: [], look: null, partner: null, chosenBy: null, shared: null, spec: c.specialities ? specs[i % specs.length] : null, used: false, net: 0, queue: false, closed: false, pick: null, ready: false, drew: zero(), got: null, scout: null, post: null, answers: {}, passed: [], deal: null, trades: 0, empty: 0, noFood: 0, todayFoods: 0 }));
    for (const p of this.players) {
      const r = {}; for (const z of this.piles) { r[z] = []; for (let k = 0; k < c.look[z]; k++) { let i = this.decks[z].findIndex(f => !r[z].includes(f)); if (i < 0) i = 0; r[z].push(this.decks[z].splice(i, 1)[0]); } }
      p.look = { recipes: r, missions: deal.slice(p.color * L, p.color * L + L) }; p.shared = { id: shared[p.color % shared.length], done: !c.shared }; this.draw(p, c.startCards);
    }
    this.cravings = this.shuffle([0, 1, 2, 3, 4, 5, 6]); this.craving = c.daily ? this.cravings.pop() : null; this.nextCraving = null; this.specials = opts.specials || SPECIALS;
    this.turn = null; this.steps = []; this.stalls = []; this.final = null; this.setPhase('setup', c.time.setup);
  }
  int(n) { return Math.floor(this.rnd() * n); }
  shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; }
  say(text, kind = 'info', who = null) { this.log.push({ n: ++this.seq, text, kind, who, day: this.day }); if (this.log.length > 4000) this.log.shift(); }
  setPhase(ph, secs) { this.phase = ph; this.secs = secs; this.since = null; for (const p of this.players) p.ready = false; }
  by(id) { return this.players.find(p => p.id === id); }
  top() { if (!this.deck.length) { this.deck = this.shuffle(this.used); this.used = []; } return this.deck.length ? this.deck.pop() : -1; }
  draw(p, n) { const got = zero(); for (let i = 0; i < n; i++) { const g = this.top(); if (g < 0) break; p.hand[g]++; got[g]++; } return got; }
  spend(p, a) { a.forEach((n, g) => { p.hand[g] -= n; for (let i = 0; i < n; i++) this.used.push(g); }); }
  takeRandom(p) { const t = size(p.hand); if (!t) return -1; let u = this.int(t); for (let g = 0; g < 8; g++) { u -= p.hand[g]; if (u < 0) { p.hand[g]--; return g; } } return -1; }
  pileOf(food) { return this.cfg.oneDeck ? 0 : FOODS[food].size; }
  newRecipe(p, z, at = p.recipes.length) { // one card, into this place: from this pile, or the nearest size if it has run out
    if (!this.decks[z].length) { this.decks[z] = this.shuffle(this.usedRecipes[z]); this.usedRecipes[z] = []; } if (!this.decks[z].length) z = this.piles.find(k => this.decks[k].length); if (z === undefined) return false;
    const i = this.decks[z].findIndex(f => !p.recipes.includes(f)); p.recipes.splice(at, 0, this.decks[z].splice(Math.max(0, i), 1)[0]); return true;
  }

  // Which cards a food would use from this hand (mystery meat fills in for meat or fish), or null.
  static uses(hand, need) {
    const u = zero(); let my = hand[MYSTERY];
    for (let g = 0; g < 7; g++) { const have = Math.min(hand[g], need[g]), miss = need[g] - have; u[g] = have; if (miss) { if (g !== MEAT && g !== FISH) return null; if (my < miss) return null; my -= miss; u[MYSTERY] += miss; } }
    return u;
  }
  special(p) { return p.spec === null ? null : this.specials[p.spec]; }
  can(p, act) { const s = this.special(p); return !!s && s.act === act; }
  extra(p, food, craving = this.craving) { const s = this.special(p), x = FOODS[food]; return (craving !== null && x.need[craving] ? this.cfg.craving[craving] : 0) + (s && s.taste && s.taste.count(x) ? s.taste.pts : 0); }
  static swapOne(hand, need, sub) { // one card short, and 'sub' stands in for it
    for (let g = 0; g < 7; g++) if (need[g] && g !== sub) { const n = need.slice(); n[g]--; const h = hand.slice(); if (!h[sub]) return null; h[sub]--; const u = Game.uses(h, n); if (u) { u[sub]++; return u; } } return null;
  }
  foods(p) { return p.served.map(i => FOODS[i]); }

  // ---------- set-up ----------
  do_partner(p, m) {
    if (this.phase !== 'setup') return 'Not now.'; const q = this.by(m.with); if (!q || q === p) return 'Choose another player.';
    const free = this.players.some(x => x !== p && (!x.chosenBy || x.chosenBy === p.id)); if (free && q.chosenBy && q.chosenBy !== p.id) return `${q.name} has already been chosen.`;
    for (const x of this.players) if (x.chosenBy === p.id) x.chosenBy = null; p.partner = q.id; if (!q.chosenBy) q.chosenBy = p.id;
  }
  do_setup(p, m) {
    if (this.phase !== 'setup' || p.ready) return 'Not now.'; const c = this.cfg, ok = (a, from, n) => Array.isArray(a) && a.length === n && new Set(a).size === n && a.every(i => Number.isInteger(i) && i >= 0 && i < from.length);
    if (!m.recipes || this.piles.some(z => !ok(m.recipes[z], p.look.recipes[z], c.keep[z]))) return 'Choose your recipes.';
    if (!ok(m.missions, p.look.missions, c.missionKeep)) return `Choose ${c.missionKeep} missions.`; if (c.shared && !p.partner) return 'Choose a partner.';
    p.recipes = this.piles.flatMap(z => m.recipes[z].map(i => p.look.recipes[z][i])); p.missions = m.missions.map(i => ({ id: p.look.missions[i], done: false }));
    for (const z of this.piles) this.decks[z].unshift(...p.look.recipes[z].filter((_, i) => !m.recipes[z].includes(i))); p.look = null; p.ready = true;
    if (this.players.every(x => x.ready)) this.nextDay();
  }
  autoSetup(p, choose) { // for computer players, and when the clock runs out
    if (this.cfg.shared && !p.partner) { const o = this.shuffle(this.players.filter(x => x !== p)), q = o.find(x => !x.chosenBy) || o[0]; this.do_partner(p, { with: q.id }); }
    const c = this.cfg, first = n => Array.from({ length: n }, (_, i) => i); return this.do_setup(p, choose ? choose(this, p) : { recipes: Object.fromEntries(this.piles.map(z => [z, first(c.keep[z])])), missions: first(c.missionKeep) });
  }

  // ---------- phases ----------
  nextDay() {
    this.day++; if (this.nextCraving !== null) { this.craving = this.nextCraving; this.nextCraving = null; }
    const pts = this.players.map(p => p.points), lo = Math.min(...pts), hi = Math.max(...pts);
    for (const p of this.players) this.endScout(p); for (const s of this.stalls) for (const g of s.cards) if (!s.win) this.used.push(g); this.stalls = [];
    for (const p of this.players) { p.today = 0; p.todayFoods = 0; p.queue = false; if (!this.cookTurns) p.closed = false; p.pick = null; p.got = null; const extra = lo < hi && p.points === lo ? this.cfg.lastPlaceExtra : 0; p.used = false; p.net = 0; const shop = this.can(p, 'shop'); p.drew = this.draw(p, this.cfg.morningCards + extra - (shop ? 1 : 0)); p.extra = extra; if (shop) this.look3(p); const z = this.cfg.growth[this.day - 1]; p.newRecipe = z && this.newRecipe(p, this.cfg.oneDeck ? 0 : z) ? p.recipes[p.recipes.length - 1] : null; }
    if (this.craving === null) this.say(`Day ${this.day}.`, 'day'); else this.say(`Day ${this.day}. Everyone wants ${ING[this.craving].name.toLowerCase()}: +${this.cfg.craving[this.craving]} for each food that uses it.`, 'day'); this.setPhase('morning', this.cfg.time.morning);
  }
  look3(p) { const cards = []; for (let i = 0; i < this.cfg.peek; i++) { const g = this.top(); if (g >= 0) cards.push(g); } p.scout = cards.length ? { cards, stalls: null } : null; }
  get tradeTurns() { return ['rounds', 'own'].includes(this.cfg.way); }
  get cookTurns() { return this.cfg.way !== 'open'; }
  startMarket() { // everyone trades at the same time, or the turns begin
    for (const p of this.players) { p.post = null; p.answers = {}; p.deal = null; p.tries = 0; p.seen = new Set(); p.patience = false; }
    if (!this.cookTurns) return this.setPhase('market', this.cfg.time.market);
    // the starting player moves one place every day; whoever is last starts the last day
    const n = this.players.length, lo = Math.min(...this.players.map(p => p.points)), low = this.players.filter(p => p.points === lo), first = this.day >= this.cfg.days && n > low.length ? low[this.int(low.length)].color : (this.day - 1) % n;
    const order = this.players.map((_, i) => this.players[(i + first) % n].id), all = (phase, r = 1) => Array(r).fill(order).flat().map(who => ({ phase, who }));
    this.order = order; this.turn = null; this.steps = this.cfg.way === 'own' ? order.flatMap(who => [{ phase: 'market', who }, { phase: 'serve', who }]) : this.cfg.way === 'rounds' ? all('market', this.cfg.tradeRounds).concat(all('serve')) : all('serve');
    if (this.tradeTurns) this.nextTurn(); else this.setPhase('market', this.cfg.time.market);
  }
  nextTurn() { // finish this turn and go to the next one that has something to do
    if (this.turn && this.turn.phase === 'serve') { const p = this.by(this.turn.who); this.endScout(p); p.closed = false; }
    this.closeMarket();
    while (this.steps.length) {
      const s = this.steps.shift(), p = this.by(s.who), three = p.hand.some(x => x >= 3);
      if (s.phase === 'market' ? !size(p.hand) : !three && !p.scout && (p.closed || !p.recipes.some(i => Game.uses(p.hand, FOODS[i].need))) && !(this.special(p) && !p.used)) { // nothing to do: pass
        if (s.phase === 'serve') { this.say(p.closed ? `${p.name} is closed and misses a turn to serve.` : `${p.name} has nothing to serve.`, 'pass', p.id); p.closed = false; } continue;
      }
      this.turn = { ...s, n: ++this.seq, deal: null }; p.tries = 0; return this.setPhase(s.phase, this.cfg.time[s.phase === 'market' ? 'turn' : 'serve']);
    }
    this.turn = null; this.endDay();
  }
  closeMarket() { for (const p of this.players) { p.post = null; p.answers = {}; p.passed = []; } }
  endDay() {
    this.closeMarket();
    for (const p of this.players) { if (!p.todayFoods) p.noFood++; this.endScout(p); }
    this.notes.push({ day: this.day, craving: this.craving === null ? '' : ING[this.craving].name, points: Object.fromEntries(this.players.map(p => [p.name, p.points])) });
    if (this.cfg.daily && !this.cravings.length) this.cravings = this.shuffle([0, 1, 2, 3, 4, 5, 6].filter(g => g !== this.craving)); this.nextCraving = this.cfg.daily && this.day < this.cfg.days ? this.cravings.pop() : null; this.setPhase('board', this.cfg.time.board);
  }
  startNight() {
    const c = this.cfg; this.stalls = []; for (let i = 0; i < this.players.length + c.extraStalls; i++) { const cards = []; for (let k = 0; k < c.stallSizes[i % c.stallSizes.length]; k++) { const g = this.top(); if (g >= 0) cards.push(g); } this.stalls.push({ cards, who: [], win: null }); }
    this.setPhase('night', c.time.night);
  }
  reveal() {
    for (const s of this.stalls) s.who = []; for (const p of this.players) if (p.pick !== null) this.stalls[p.pick].who.push(p.id);
    for (const s of this.stalls) { const q = s.who.filter(id => this.by(id).queue); s.win = s.who.length === 1 ? s.who[0] : q.length === 1 ? q[0] : null; }
    for (const p of this.players) { const s = p.pick === null ? null : this.stalls[p.pick]; if (s && s.win === p.id) { for (const g of s.cards) p.hand[g]++; p.got = s.cards; if (this.can(p, 'regular')) this.gain(p, 1); } else { p.got = null; p.empty++; } }
    for (const p of this.players) { // the night owl chooses a card from a blocked stall
      const s = p.pick === null ? null : this.stalls[p.pick], from = this.can(p, 'owl') && s && !s.win ? [s] : [];
      if (from.length) p.scout = { cards: from.flatMap(x => x.cards), stalls: from.map(x => this.stalls.indexOf(x)) };
    }
    this.setPhase('reveal', this.cfg.time.reveal);
  }
  // the end: nobody has scored their missions yet. From last place up to the leader, each player turns theirs over and the points go on
  finish() {
    for (const p of this.players) p.before = p.points; this.show = { order: this.players.slice().sort((a, b) => a.points - b.points || a.served.length - b.served.length).map(p => p.id), i: -1, stage: 'intro' }; this.setPhase('missions', this.cfg.time.show.intro);
  }
  nextShow() {
    const s = this.show, T = this.cfg.time.show, n = s.order.length, lag = .1; // the server looks at the clock 5 times a second, so each step runs a little over
    if (s.stage === 'call' && s.i === n - 1) s.stage = 'cards'; else if (s.stage === 'call' || s.stage === 'cards') { const p = this.by(s.order[s.i]), got = this.missionPoints(p); s.stage = 'jump'; p.points += got; this.say(`${p.name} gets ${got} for missions.`, 'mission', p.id); } else { if (++s.i >= n) return this.result(); s.stage = 'call'; }
    const k = ['call', 'cards', 'jump'].indexOf(s.stage), each = Math.min(T.most, (T.total - T.intro - T.last[0] - T.last[1] - T.last[2]) / (n - 1));
    this.setPhase('missions', (s.i === n - 1 ? T.last[k] : each * (k ? .6 : .4)) - lag);
  }
  skipShow() { while (this.phase === 'missions') this.nextShow(); }
  missionPoints(p) { return p.missions.reduce((a, x) => a + (x.done ? this.missions[x.id].pts : 0), 0); }
  showView() { // nobody's missions are sent before it is their turn
    const s = this.show; if (!s) return null; const open = s.stage !== 'call', seen = s.order.slice(0, Math.max(0, s.i + (open ? 1 : 0))), p = this.by(s.order[s.i]), v = { stage: s.stage, i: s.i, of: s.order.length, seen: seen.slice(), id: p ? p.id : null };
    if (p) { const top = this.players.filter(q => q !== p).sort((a, b) => b.points - a.points || b.served.length - a.served.length)[0]; v.need = Math.max(0, top.points - p.points + (p.served.length > top.served.length ? 0 : 1)); v.pts = open ? this.missionPoints(p) : null; v.missions = open ? p.missions.map(x => ({ ...x, count: progress(this.missions[x.id], this.foods(p)) })) : null; }
    return v;
  }
  result() {
    const rows = this.players.map(p => ({ id: p.id, total: p.points, before: p.before, foods: p.served.length, missions: p.missions.map(x => ({ ...x })), shared: p.shared.done })).sort((a, b) => b.total - a.total || b.foods - a.foods);
    this.final = { rows, winners: rows.filter(r => r.total === rows[0].total && r.foods === rows[0].foods).map(r => r.id) }; this.setPhase('final', 0);
  }
  timeout() { // the clock ran out, or everyone was ready
    switch (this.phase) {
      case 'setup': for (const p of this.players) if (!p.ready) this.autoSetup(p, this.chooser); return;
      case 'morning': return this.startMarket();
      case 'serve': return this.nextTurn();
      case 'market': if (this.cookTurns) return this.nextTurn(); this.closeMarket(); return this.setPhase('orders', this.cfg.time.orders); // the clock ran out: one last chance to serve
      case 'orders': return this.endDay();
      case 'board': return this.day >= this.cfg.days ? this.finish() : this.startNight();
      case 'night': return this.reveal();
      case 'reveal': return this.nextDay();
      case 'missions': return this.nextShow();
    }
  }
  tidy() { // drop offers that a player can no longer cover
    for (const p of this.players) { if (p.post && (!covers(p.hand, p.post.give) || (p.post.recipe !== null && !p.recipes.includes(p.post.recipe)))) { p.post = null; p.answers = {}; } }
    for (const p of this.players) for (const id of Object.keys(p.answers)) if (!covers(this.by(id).hand, p.answers[id].give)) delete p.answers[id];
  }

  // ---------- player actions: return null, or why not ----------
  act(id, m) {
    const p = this.by(id); if (!p || !m || typeof m !== 'object') return 'You are not at this table.';
    for (const k of ['food', 'g', 'n', 'stall', 'recipe', 'sub', 'drop']) if (m[k] !== undefined && m[k] !== null && (!Number.isInteger(m[k]) || m[k] < 0)) return 'That did not work.';
    if (typeof m.t !== 'string') return 'Unknown action.'; const fn = this['do_' + m.t]; if (typeof fn !== 'function') return 'Unknown action.';
    const err = fn.call(this, p, m); if (!err) this.tidy(); return err || null;
  }
  do_ready(p, m) {
    if (this.turn) { if (this.turn.who !== p.id) return 'Wait for your turn.'; if (this.turn.deal) return null; return this.nextTurn() || null; } // this player is done
    if (!['market', 'orders', 'board', 'reveal', 'morning'].includes(this.phase)) return 'Not now.'; p.ready = !m.off; if (p.ready) this.allReady();
  }
  allReady() { // while people can serve or trade, computer players say for themselves when they are done
    const open = ['market', 'orders'].includes(this.phase); if (!this.players.every(x => x.ready || (!open && (x.bot || !x.online)))) return; if (this.phase === 'market' && !this.cookTurns) this.endDay(); else this.timeout();
  }

  // ---------- trading: one open offer each, and anyone may answer any offer ----------
  do_offer(p, m) {
    if (this.phase !== 'market') return 'The day market is closed.'; if (this.turn && (this.turn.who !== p.id || this.turn.deal)) return 'Wait for your turn to trade.'; const rec = Number.isInteger(m.recipe) ? m.recipe : null, max = this.cfg.maxOffer; if (rec !== null && (!this.can(p, 'trader') || !p.recipes.includes(rec))) return 'You cannot offer that recipe.';
    if (!isHand(m.give) || (!size(m.give) && rec === null) || size(m.give) > max) return `Offer 1 to ${max} ingredients.`; if (!covers(p.hand, m.give)) return 'You do not have those.'; if (isHand(m.want) && size(m.want) > max) return `Ask for ${max} at most.`; if (isHand(m.want) && m.want.some((x, i) => x && m.give[i])) return 'Ask for something you are not giving.';
    p.post = { n: ++this.seq, at: Date.now(), recipe: rec, give: m.give.slice(), want: isHand(m.want) && size(m.want) ? m.want.slice() : null }; p.answers = {}; p.passed = []; p.ready = false;
    this.say(`${p.name} offers ${this.goods(p.post)}${p.post.want ? ` for ${words(p.post.want)}` : ''}.`, 'offer', p.id);
  }
  goods(o) { return [words(o.give), o.recipe === null ? '' : 'the recipe for ' + FOODS[o.recipe].name].filter(Boolean).join(' + '); }
  do_withdraw(p) { if (!p.post) return 'You have no offer.'; p.post = null; p.answers = {}; }
  posted(p, m) { const q = this.by(m.to); return this.phase === 'market' && q && q !== p && q.post && q.post.n === m.n ? q : null; }
  do_answer(p, m) { // offer something else for what is on show; give: null takes it back
    const q = this.posted(p, m); if (!q) return 'That offer has gone.'; if (m.give === null) { delete q.answers[p.id]; return null; }
    if (!isHand(m.give) || !size(m.give) || size(m.give) > this.cfg.maxOffer) return `Give 1 to ${this.cfg.maxOffer} ingredients.`; if (!covers(p.hand, m.give)) return 'You do not have those.'; if (m.give.some((x, i) => x && q.post.give[i])) return 'Give something different from what they offer.'; q.passed = q.passed.filter(i => i !== p.id); q.answers[p.id] = { n: ++this.seq, give: m.give.slice() };
  }
  do_pass(p, m) { const q = this.posted(p, m); if (!q) return 'That offer has gone.'; delete q.answers[p.id]; if (!q.passed.includes(p.id)) q.passed.push(p.id); } // no thanks
  do_take(p, m) { // give exactly what was asked for: the swap happens at once. In turns mode it is an answer like any other
    const q = this.posted(p, m); if (!q) return 'That offer has gone.'; if (!q.post.want) return 'Say what you would give.'; if (!covers(p.hand, q.post.want)) return 'You do not have those.'; if (this.turn) return this.do_answer(p, { ...m, give: q.post.want }); this.swap(q, p, q.post.want);
  }
  do_accept(p, m) {
    if (this.phase !== 'market') return 'The day market is closed.'; const q = this.by(m.from), a = q && p.post && p.answers[q.id]; if (!a || a.n !== m.n) return 'That offer has gone.'; this.swap(p, q, a.give);
  }
  swap(p, q, got) { // p put up the offer, q gives 'got' for it
    const { give, recipe } = p.post; for (let g = 0; g < 8; g++) { p.hand[g] += got[g] - give[g]; q.hand[g] += give[g] - got[g]; }
    if (recipe !== null) { const at = p.recipes.indexOf(recipe); p.recipes.splice(at, 1); q.recipes.push(recipe); this.newRecipe(p, this.pileOf(recipe), at); }
    for (const x of [p, q]) if (this.can(x, 'net') && x.net < 2) { x.net++; this.gain(x, 1); }
    if (this.turn) { this.turn.deal = { who: p.id, with: q.id, gave: give, recipe, got }; this.secs = this.cfg.time.deal; this.since = null; }
    this.say(`${p.name} swaps ${this.goods(p.post)} for ${words(got)} with ${q.name}.`, 'deal', p.id); p.post = null; p.answers = {}; p.trades++; q.trades++; p.deal = { n: this.seq, who: q.id, got, recipe: null }; q.deal = { n: this.seq, who: p.id, got: give, recipe };
  }
  do_change(p, m) { // Head chef
    if (!this.canServe(p)) return 'You cannot do this now.'; if (!this.can(p, 'changer') || p.used) return 'You cannot change a recipe now.'; const i = p.recipes.indexOf(m.food); if (i < 0) return 'You do not have that recipe.';
    const z = this.pileOf(m.food); p.recipes.splice(i, 1); if (!this.newRecipe(p, z, i)) { p.recipes.splice(i, 0, m.food); return 'There are no recipe cards left.'; } this.usedRecipes[z].push(m.food); p.used = true; this.say(`${p.name} changes a recipe.`, 'bonus', p.id);
  }
  do_recycle(p, m) { // Recycler
    if (!this.canServe(p)) return 'You cannot do this now.'; if (!this.can(p, 'thrift') || p.used) return 'You cannot do that now.'; if (!isHand(m.give) || size(m.give) !== 2 || !covers(p.hand, m.give)) return 'Choose 2 ingredients to throw away.';
    this.spend(p, m.give); p.drew = this.draw(p, 2); p.used = true; this.say(`${p.name} throws away 2 and draws 2.`, 'bonus', p.id);
  }
  canServe(p) { return this.cookTurns ? this.phase === 'serve' && this.turn.who === p.id : this.phase === 'market' || this.phase === 'orders'; }
  target(p, m) { const q = this.by(m.target); return q && q !== p && !this.can(q, 'safe') ? q : null; }
  anyTarget(p, bonus) { return this.players.some(q => q !== p && !this.can(q, 'safe') && (bonus !== 'stop' || this.closable(p).includes(q.id))); }
  closable(p) { // who a closed sign can still stop. On the last day of a game in turns: only people who have not had their turn to serve
    const last = this.cookTurns && this.day >= this.cfg.days; return this.players.filter(q => q !== p && !q.closed && !this.can(q, 'safe') && (!last || this.steps.some(s => s.phase === 'serve' && s.who === q.id))).map(q => q.id);
  }
  gain(p, n) { p.points += n; p.today += n; }
  checkMissions(p) {
    for (const x of p.missions) if (!x.done && progress(this.missions[x.id], this.foods(p)) >= this.missions[x.id].n) x.done = true; // a secret until the end, and so are the points
    for (const a of this.players) if (!a.shared.done && a.partner && (a === p || a.partner === p.id)) { const b = this.by(a.partner), s = SHARED[a.shared.id]; if (this.sharedCount(a) >= s.n) { a.shared.done = true; this.gain(a, s.pts); this.gain(b, s.pts); this.say(`${a.name} and ${b.name} finish ${s.name} together: +${s.pts} each.`, 'mission', p.id); } }
  }
  sharedCount(a) { return a.partner ? progress(SHARED[a.shared.id], this.foods(a).concat(this.foods(this.by(a.partner)))) : 0; }
  endScout(p) { if (p.scout) this.do_keep(p, { g: p.scout.cards[0] }); }
  do_serve(p, m) {
    if (!this.canServe(p)) return this.cookTurns ? 'Wait for your turn to serve.' : 'You can serve during the day.'; if (p.closed) return 'You have a closed sign.'; if (p.scout) return 'First choose an ingredient to keep.';
    if (!p.recipes.includes(m.food)) return 'You do not have that recipe.'; const x = FOODS[m.food]; let u = Game.uses(p.hand, x.need), subbed = false; if (!u && ING[m.sub] && this.can(p, 'sub') && !p.used) { u = Game.swapOne(p.hand, x.need, m.sub); subbed = !!u; } if (!u) return 'You are missing an ingredient.';
    let q = null; if (['take', 'guess', 'stop'].includes(x.bonus) && this.anyTarget(p, x.bonus)) { q = this.target(p, m); if (!q) return 'Choose a player.'; if (x.bonus === 'stop' && !this.closable(p).includes(q.id)) return q.closed ? `${q.name} is closed already.` : `${q.name} has already had their last turn to serve.`; } if (q && x.bonus === 'guess' && !(ING[m.g] && Number.isInteger(m.n) && m.n >= 1)) return 'Choose an ingredient and a number.';
    if (subbed) p.used = true; this.spend(p, u); const ex = this.extra(p, x.id); this.gain(p, x.pts + ex); p.todayFoods++; p.served.push(x.id); this.say(`${p.name} serves ${x.name}${subbed ? `, using ${ING[m.sub].name.toLowerCase()} instead` : ''}: +${x.pts + ex}.`, 'serve', p.id);
    if (this.cfg.recipes === 'replace') { const at = p.recipes.indexOf(x.id); p.recipes.splice(at, 1); if (this.newRecipe(p, this.pileOf(x.id), at)) p.newRecipe = p.recipes[at]; else p.recipes.splice(at, 0, x.id); } // no recipe cards left at all: keep this one
    if (x.bonus === 'draw') { p.drew = this.draw(p, 1); this.say(`${p.name} draws 1.`, 'bonus', p.id); }
    if (q && x.bonus === 'take') { const g = this.takeRandom(q); if (g >= 0) p.hand[g]++; this.say(g >= 0 ? `${p.name} takes 1 from ${q.name}.` : `${q.name} has nothing to take.`, 'bonus', p.id); }
    if (x.bonus === 'scout') this.look3(p);
    if (x.bonus === 'queue') { if (this.day >= this.cfg.days) { p.drew = this.draw(p, 1); this.say(`${p.name} draws 1: there is no night market today.`, 'bonus', p.id); } else { p.queue = true; this.say(`${p.name} has a priority pass tonight.`, 'bonus', p.id); } }
    if (x.bonus === 'stop') { if (q) { q.closed = true; this.say(`${p.name} puts a closed sign on ${q.name}: ${this.cookTurns ? 'they miss their next turn to serve' : 'no more serving today'}.`, 'bonus', p.id); } else { p.drew = this.draw(p, 1); this.say(`${p.name} draws 1: there is nobody left to close.`, 'bonus', p.id); } }
    if (q && x.bonus === 'guess') { const right = q.hand[m.g] === m.n, k = right ? Math.min(this.cfg.guessMax, m.n) : 0; q.hand[m.g] -= k; p.hand[m.g] += k; this.say(`${p.name} guesses ${q.name} has ${m.n} ${ING[m.g].name.toLowerCase()}. ${right ? `Right! Takes ${k}.` : 'Wrong.'}`, 'bonus', p.id); }
    this.checkMissions(p);
  }
  do_keep(p, m) {
    if (!p.scout) return 'Nothing to choose.'; const { cards, stalls } = p.scout, i = cards.indexOf(m.g); if (i < 0) return 'Choose one of these.'; p.hand[m.g]++; p.scout = null;
    if (stalls) { const s = stalls.map(k => this.stalls[k]).find(x => x.cards.includes(m.g)); s.cards.splice(s.cards.indexOf(m.g), 1); this.say(`${p.name} takes 1 ${ING[m.g].name.toLowerCase()} from the stalls.`, 'bonus', p.id); }
    else { this.used.push(...cards.filter((_, k) => k !== i)); this.say(`${p.name} looks at ${cards.length} and keeps 1.`, 'bonus', p.id); }
  }
  canTriple(p) { return this.canServe(p) || (this.phase === 'market' && !(this.turn && this.turn.deal)); } // at any time while people trade, and on your own turn to serve
  do_triple(p, m) {
    if (!this.canTriple(p)) return 'You can do this while people trade, or on your turn to serve.'; if (!ING[m.g] || p.hand[m.g] < 3) return 'You need 3 of the same ingredient.';
    const a = zero(); a[m.g] = 3; this.spend(p, a); p.drew = this.draw(p, this.cfg.tripleDraw); this.say(`${p.name} throws away 3 ${ING[m.g].name.toLowerCase()} and draws ${this.cfg.tripleDraw}.`, 'bonus', p.id);
  }
  do_pick(p, m) { if (this.phase !== 'night') return 'The night market is closed.'; if (!this.stalls[m.stall]) return 'No such stall.'; p.pick = m.stall; }

  // ---------- what each screen may see ----------
  view(id) {
    const show = this.phase === 'reveal' || this.phase === 'final';
    const v = {
      phase: this.phase, order: this.order || [], turn: this.turn && { n: this.turn.n, who: this.turn.who, phase: this.turn.phase, deal: this.turn.deal, next: this.steps.filter(s => s.phase === this.phase).map(s => s.who) }, day: this.day, days: this.cfg.days, craving: this.craving, nextCraving: this.nextCraving, deckLeft: this.deck.length, stalls: this.stalls.map(s => show ? s : { cards: s.cards }),
      players: this.players.map(p => ({ id: p.id, name: p.name, color: p.color, bot: p.bot, online: p.online, points: p.points, today: p.today, cards: size(p.hand), served: p.served, queue: p.queue, closed: p.closed, picked: p.pick !== null, ready: p.ready, post: p.post && { n: p.post.n, give: p.post.give, want: p.post.want, recipe: p.post.recipe }, offers: Object.keys(p.answers).length, ...(this.turn && this.turn.who === p.id ? { answers: p.answers } : {}), passed: p.passed, extra: p.extra || 0, partner: p.partner, chosenBy: p.chosenBy, spec: p.spec, used: p.used, recipes: p.recipes.length, done: this.phase === 'final' ? p.missions.filter(x => x.done).map(x => x.id) : [], shared: { ...p.shared, count: this.sharedCount(p) } })),
      log: this.log.filter(l => l.kind !== 'offer').slice(-14), final: this.final, show: this.phase === 'missions' ? this.showView() : null, cfg: { craving: this.cfg.craving, maxOffer: this.cfg.maxOffer, extra: this.cfg.lastPlaceExtra, keep: this.cfg.keep, missionKeep: this.cfg.missionKeep, recipes: this.cfg.recipes, tripleDraw: this.cfg.tripleDraw, growth: this.cfg.growth, shared: this.cfg.shared, daily: this.cfg.daily, specialities: this.cfg.specialities, way: this.cfg.way, tradeTurns: this.tradeTurns, cookTurns: this.cookTurns, morning: this.cfg.morningCards }
    };
    const p = id && this.by(id);
    if (p) v.me = { id: p.id, hand: p.hand, recipes: p.recipes, look: p.look, missions: p.missions.map(x => ({ ...x, count: progress(this.missions[x.id], this.foods(p)) })), pick: p.pick, drew: p.drew, got: p.got, ready: p.ready, answers: p.answers, canServe: this.canServe(p), canTriple: this.canTriple(p), canClose: this.closable(p), sent: Object.fromEntries(this.players.filter(q => q.answers[p.id]).map(q => [q.id, q.answers[p.id]])), deal: p.deal, scout: p.scout, newRecipe: p.newRecipe === undefined ? null : p.newRecipe, extra: FOODS.map(x => this.extra(p, x.id, this.phase === 'night' || this.phase === 'board' ? this.nextCraving : this.craving)) };
    return v;
  }
}
module.exports = { Game, words };
