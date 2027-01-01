'use strict';
// Computer players. They only use what a person could see: their own hand and recipes, offers and served foods.
const { Game } = require('./engine');
const { FOODS, SHARED, size, progress, MEAT, FISH, MYSTERY } = require('./foods');
const SURE = { draw: 1, take: 1, scout: 1.4, queue: 1.1, stop: .6, guess: .5, clear: .6 }, RARE = [1, 1, 1, 1.4, 1.5, 1.9, 2.1, 2.3], memo = new WeakMap();
function worth(game, p, id, craving) { // points now, plus a share of any mission it helps
  const x = FOODS[id], mine = game.foods(p); let v = x.pts + (x.bonus ? SURE[x.bonus] : 0) + game.extra(p, id, craving);
  const step = (mi, list, pts) => { const a = progress(mi, list); return a >= mi.n ? 0 : (progress(mi, list.concat(x)) - a) / mi.n * pts * (.5 + a / mi.n); };
  for (const q of p.missions) if (!q.done) v += step(game.missions[q.id], mine, game.missions[q.id].pts);
  for (const a of game.players) if (!a.shared.done && (a === p || a.partner === p.id) && a.partner) v += step(SHARED[a.shared.id], game.foods(a).concat(game.foods(game.by(a.partner))), 4);
  return v;
}
function value(game, p, hand, craving = game.craving) {
  const stamp = p.recipes.join() + '/' + craving + '/' + game.players.reduce((a, q) => a + q.served.length, 0); let M = memo.get(p);
  if (!M || M.stamp !== stamp) { M = new Map(); M.stamp = stamp; M.rec = p.recipes.map(id => ({ id, need: FOODS[id].need, size: size(FOODS[id].need), v: worth(game, p, id, craving) })); memo.set(p, M); }
  const keep = game.cfg.recipes === 'keep', rec = M.rec;
  const go = (h, mask) => {
    const key = h.join() + '|' + mask; let r = M.get(key); if (r) return r; let pot = 0, best = null;
    for (let i = 0; i < rec.length; i++) { if (mask >> i & 1) continue; const x = rec[i], u = Game.uses(h, x.need);
      if (u) { const n = go(h.map((c, k) => c - u[k]), keep ? mask : mask | 1 << i); if (!best || x.v + n.v > best.v) best = { v: x.v + n.v, food: x.id }; }
      else { let c = 0, my = h[MYSTERY]; for (let g = 0; g < 7; g++) { const a = Math.min(h[g], x.need[g]); c += a; if ((g === MEAT || g === FISH) && a < x.need[g] && my) { c++; my--; } } pot = Math.max(pot, x.v * (c / x.size) ** 2 * .7); } }
    r = { v: pot + .25 * size(h), food: null }; if (best && best.v > r.v) r = best; M.set(key, r); return r;
  };
  return go(hand, 0);
}
const bundles = (h, max) => { const o = []; for (let a = 0; a < 8; a++) if (h[a]) { const x = Array(8).fill(0); x[a] = 1; o.push(x); if (max > 1) for (let b = a; b < 8; b++) { const y = x.slice(); y[b]++; if (y[b] <= h[b]) o.push(y); } } return o; };
const plus = (h, a, b) => h.map((x, i) => x + a[i] - b[i]);
const rival = (game, p, ok = () => true) => { const all = game.players.filter(q => q !== p && !game.can(q, 'safe')), o = all.filter(ok), l = o.length ? o : all.length ? all : game.players.filter(q => q !== p); const s = new Map(l.map(q => [q, q.points + 5 * game.rnd()])); return l.sort((a, b) => s.get(b) - s.get(a))[0]; };
const price = x => x.reduce((q, n, g) => q + n * RARE[g], 0), one = g => { const x = Array(8).fill(0); x[g]++; return x; };
const WANTS = [0, 1, 2, 3, 4, 5, 6].flatMap(a => [one(a), ...[0, 1, 2, 3, 4, 5, 6].filter(b => b >= a).map(b => { const x = one(a); x[b]++; return x; })]);
const chance = y => y.reduce((q, n, g) => q * (n ? (1.15 - .28 * RARE[g]) * (n > 1 ? .75 : 1) : 1), 1); // how likely it is that someone has this
function choose(game, p) { // which recipes and missions to keep
  const c = game.cfg, L = p.look, cost = x => x.need.reduce((a, n, g) => a + n * RARE[g], 0), combos = (n, k) => { const o = []; const go = (s, a) => { if (a.length === k) return o.push(a); for (let i = s; i < n; i++) go(i + 1, a.concat(i)); }; go(0, []); return o; };
  let best = null, sets = [{ r: {}, l: [] }]; for (const z of game.piles) sets = sets.flatMap(q => combos(L.recipes[z].length, c.keep[z]).map(a => ({ r: { ...q.r, [z]: a }, l: q.l.concat(a.map(i => FOODS[L.recipes[z][i]])) }))); for (const { r, l } of sets) { const v = l.reduce((s, x) => s + (x.pts + game.extra(p, x.id) + (x.bonus ? SURE[x.bonus] : 0)) / cost(x), 0) - .06 * [0, 1, 2, 3, 4, 5, 6].filter(g => l.some(x => x.need[g])).length + .1 * game.rnd(); if (!best || v > best.v) best = { v, r, l }; }
  const fit = game.missions.map(q => q.progress ? .8 : best.l.filter(q.count).length / q.n), ms = L.missions.map((id, i) => ({ i, v: fit[id] * game.missions[id].pts + game.rnd() * .3 })).sort((a, b) => b.v - a.v).slice(0, c.missionKeep).map(x => x.i);
  return { t: 'setup', recipes: best.r, missions: ms };
}
function serveMove(game, p) {
  if (p.scout) { let b = null; for (const g of p.scout.cards) { const h = p.hand.slice(); h[g]++; const v = value(game, p, h).v + .1 * RARE[g]; if (!b || v > b.v) b = { v, g }; } return { t: 'keep', g: b.g }; }
  const r = value(game, p, p.hand), far = () => p.recipes.map(id => ({ id, c: FOODS[id].need.reduce((a, n, g) => a + Math.max(0, n - p.hand[g]) * RARE[g], 0) - worth(game, p, id, game.craving) * .25 })).sort((a, b) => b.c - a.c)[0];
  if (!p.used && game.can(p, 'changer') && r.food === null && p.recipes.length && game.piles.some(z => game.decks[z].length + game.usedRecipes[z].length)) { const f = far(); if (f.c > .5) return { t: 'change', food: f.id }; }
  if (!p.used && game.can(p, 'sub') && !p.closed && r.food === null) { let b = null; for (const id of p.recipes) for (let g = 0; g < 8; g++) if (p.hand[g]) { const u = Game.swapOne(p.hand, FOODS[id].need, g); if (!u) continue; const v = worth(game, p, id, game.craving) + value(game, p, p.hand.map((c, k) => c - u[k])).v - r.v; if (v > .5 && (!b || v > b.v)) b = { v, id, g }; } if (b) return targeted(game, p, { t: 'serve', food: b.id, sub: b.g }); }
  if (r.food !== null && !p.closed) return targeted(game, p, { t: 'serve', food: r.food });
  if (!p.used && game.can(p, 'thrift') && size(p.hand) >= 2) { let b = null; for (const x of bundles(p.hand, 2)) if (size(x) === 2) { const c = r.v - value(game, p, p.hand.map((n, g) => n - x[g])).v; if (!b || c < b.c) b = { c, x }; } if (b && b.c < 1.6) return { t: 'recycle', give: b.x }; }
  const g = p.hand.findIndex((x, i) => x >= 3 && r.v - value(game, p, p.hand.map((c, j) => j === i ? c - 3 : c)).v < 1.5); if (g >= 0) return { t: 'triple', g }; return null;
}
function targeted(game, p, m) { const b = FOODS[m.food].bonus; { if (b === 'take') m.target = rival(game, p, q => size(q.hand)).id; if (b === 'stop') { const ok = game.closable(p), a = rival(game, p, x => size(x.hand) > 2 && ok.includes(x.id)); m.target = (ok.includes(a.id) ? a : rival(game, p, x => ok.includes(x.id))).id; } if (b === 'guess') { const q = rival(game, p, x => size(x.hand) > 2); m.target = q.id; m.g = [0, 1, 2][game.int(3)]; m.n = 1; }
    if (b === 'clear' && p.recipes.length > 1) { const f = p.recipes.filter(id => id !== m.food).map(id => ({ id, c: FOODS[id].need.reduce((a, n, g) => a + Math.max(0, n - p.hand[g]) * RARE[g], 0) })).sort((x, y) => y.c - x.c)[0]; if (f && f.c >= 1.5) m.drop = f.id; } return m; } }
function offer(game, p) { // a rare ingredient is worth 2 common ones, so offers are often 1 for 2 or 2 for 1
  const base = value(game, p, p.hand).v, cost = bundles(p.hand, 2).map(b => ({ b, c: base - value(game, p, p.hand.map((x, i) => x - b[i])).v - .15 * size(b) })).sort((a, b) => a.c - b.c); let best = null;
  for (const { b } of cost.slice(0, 7)) for (const y of WANTS) { if (y.some((n, g) => n && b[g])) continue; const r = price(y) / price(b); if (r < .75 || r > 1.35) continue; const d = value(game, p, plus(p.hand, y, b)).v - base, s = d * chance(y) + .3 * game.rnd(); if (d > .3 && (!best || s > best.s)) best = { s, b, y }; }
  if (!best) return null; const o = { t: 'offer', give: best.b, want: best.y }; if (game.can(p, 'trader') && p.recipes.length > 1) o.recipe = p.recipes.map(id => ({ id, c: FOODS[id].need.reduce((a, n, g) => a + Math.max(0, n - p.hand[g]) * RARE[g], 0) })).sort((x, y) => y.c - x.c)[0].id; return o;
}
function reply(game, p, o) { // the best thing to give for this offer, or null
  const base = value(game, p, p.hand).v, w = o.want, fit = b => { if (!w) return 0; let c = 0; for (let g = 0; g < 8; g++) c += Math.min(w[g], b[g]); return 4 * c / size(w); }, all = bundles(p.hand, 2); let best = null;
  if (w && size(w) > 2 && w.every((n, g) => p.hand[g] >= n)) all.push(w.slice());
  for (const b of all) { if (b.some((x, i) => x && o.give[i])) continue; const d = value(game, p, plus(p.hand, o.give, b)).v - base; if (d <= (o.recipe !== null ? -.5 : .3)) continue; const s = d + fit(b) + 1.5 * Math.min(0, price(b) - .8 * price(o.give)); if (!best || s > best.s) best = { s, b }; }
  return best && best.b;
}
function tradeTurn(game, p) { // the printed game: one player offers, the others answer
  const t = game.turn, trade = !game.cfg.noTrade && !(game.cfg.loner && p.color === 0); if (t.deal) return null;
  if (t.who !== p.id) { const q = game.by(t.who), o = q.post; if (!o || q.answers[p.id] || q.passed.includes(p.id)) return null; const b = trade && reply(game, p, o); return b ? { t: 'answer', to: q.id, n: o.n, give: b } : { t: 'pass', to: q.id, n: o.n }; }
  if (!trade) return { t: 'ready' };
  if (!p.post) { const o = p.tries++ < 2 && offer(game, p); return o || { t: 'ready' }; }
  if (!p.patience && game.players.some(q => q !== p && !p.answers[q.id] && !p.passed.includes(q.id))) return { t: 'wait' };
  p.patience = false; const base = value(game, p, p.hand).v; let best = null; for (const [id, a] of Object.entries(p.answers)) { const d = value(game, p, plus(p.hand, a.give, p.post.give)).v - base; if (d > .3 && (!best || d > best.d)) best = { d, m: { t: 'accept', from: id, n: a.n } }; }
  return best ? best.m : p.tries < 2 ? { t: 'withdraw' } : { t: 'ready' };
}
function next(game, p) { // the next thing this player would do now, or null
  if (p.scout) return serveMove(game, p);
  if (game.phase === 'setup') { if (p.ready) return null; if (game.cfg.shared && !p.partner) { const o = game.shuffle(game.players.filter(q => q !== p)); return { t: 'partner', with: (o.find(q => !q.chosenBy) || o[0]).id }; } return choose(game, p); }
  if (game.phase === 'serve') return game.turn.who === p.id ? serveMove(game, p) || { t: 'ready' } : null;
  if (game.phase === 'market' && game.tradeTurns) return tradeTurn(game, p);
  if (game.phase === 'market') {
    const trade = !game.cfg.noTrade && !(game.cfg.loner && p.color === 0), now = Date.now(), serve = game.canServe(p) ? serveMove(game, p) : p.scout ? serveMove(game, p) : null; if (serve && serve.t !== 'triple' && serve.t !== 'recycle') return serve;
    if (trade) {
      const base = value(game, p, p.hand).v, gain = (get, lose) => value(game, p, plus(p.hand, get, lose)).v - base, has = a => a.every((n, g) => p.hand[g] >= n); let best = null;
      if (p.post) for (const [id, a] of Object.entries(p.answers)) { const d = gain(a.give, p.post.give); if (d > .3 && (!best || d > best.d)) best = { d, m: { t: 'accept', from: id, n: a.n } }; }
      const others = game.players.filter(q => q !== p && q.post && !(game.live && now - q.post.at < 5000)); // people get the first look at a new offer
      for (const q of others) if (q.post.want && has(q.post.want)) { const d = gain(q.post.give, q.post.want) + (q.post.recipe !== null ? .8 : 0); if (d > .3 && (!best || d > best.d)) best = { d, m: { t: 'take', to: q.id, n: q.post.n } }; }
      if (best) return best.m;
      for (const q of others) if (!p.seen.has(q.post.n)) {
        p.seen.add(q.post.n); const o = q.post, w = o.want, fit = b => { if (!w) return 0; let c = 0; for (let g = 0; g < 8; g++) c += Math.min(w[g], b[g]); return 4 * c / size(w); };
        for (const b of bundles(p.hand, 2)) { if (b.some((x, i) => x && o.give[i])) continue; const d = gain(o.give, b); if (d <= (o.recipe !== null ? -.5 : .3)) continue; const s = d + fit(b) + 1.5 * Math.min(0, price(b) - .8 * price(o.give)); if (!best || s > best.s) best = { s, b }; }
        if (best) return { t: 'answer', to: q.id, n: o.n, give: best.b };
      }
      if (p.post && p.patience) { p.patience = false; return { t: 'withdraw' }; }
      if (!p.post && p.tries < 4 && size(p.hand)) { p.tries++; const o = offer(game, p); if (o) return o; }
    }
    return serve || (p.post ? { t: 'wait' } : null);
  }
  if (game.phase === 'orders') return serveMove(game, p);
  if (game.phase === 'night' && p.pick === null) {
    const n = game.players.length, J = game.stalls.length, base = value(game, p, p.hand, game.nextCraving).v, bold = p.queue || game.rnd() < .5; let q = Array(J).fill(1 / J);
    const pull = s => s.cards.reduce((a, g) => a + RARE[g], 0); for (let k = 0; k < 40; k++) { const e = game.stalls.map((s, j) => Math.exp(.9 * pull(s) * (1 - q[j]) ** (n - 1))), z = size(e); q = q.map((x, j) => .8 * x + .2 * e[j] / z); }
    const e = game.stalls.map((s, j) => { const h = p.hand.slice(); for (const g of s.cards) h[g]++; let v = value(game, p, h, game.nextCraving).v - base; if (!bold) v *= 2 * (1 - q[j]) ** (n - 1); return Math.exp((p.queue ? 6 : 2) * v); });
    let u = game.rnd() * size(e); for (let j = 0; j < J; j++) { u -= e[j]; if (u < 0) return { t: 'pick', stall: j }; } return { t: 'pick', stall: J - 1 };
  }
  return null;
}
module.exports = { next, value, serveMove, choose };
