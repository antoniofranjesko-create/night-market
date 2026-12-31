'use strict';
// Plays whole games between computer players through the real rules. node tools/sim.js [games] [players...]
const { Game } = require('../game/engine'), bots = require('../game/bots'), { size, FOODS, MISSIONS } = require('../game/foods');
function playOut(n, opts = {}, hook) {
  const g = new Game(Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, bot: true })), opts); g.chooser = bots.choose; let guard = 0; const half = {};
  while (g.phase !== 'final' && guard++ < 30000) {
    let moved = false;
    for (const p of g.players) { p.patience = false; const m = bots.next(g, p); if (!m || m.t === 'wait') continue; if (m.t === 'offer' && (opts.noTrade || (opts.loner && p.color === 0))) { g.act(p.id, { t: 'skip' }); moved = true; break; } if (opts.loner && p.color === 0 && m.t === 'answer') { g.act(p.id, { t: 'answer', pass: true }); moved = true; continue; } const e = g.act(p.id, m); if (e) throw new Error(`${g.phase} ${JSON.stringify(m)}: ${e}`); moved = true; if (hook) hook(g); }
    if (!moved) { if (g.phase === 'board' && g.day === Math.floor(g.cfg.days / 2)) for (const p of g.players) half[p.id] = p.points; g.timeout(); if (hook) hook(g); }
  }
  if (g.phase !== 'final') throw new Error('did not finish'); g.half = half; return g;
}
const pc = x => Math.round(100 * x) + '%';
function stats(N, n, opts = {}) {
  const s = { foods: 0, none: 0, empty: 0, tr: 0, all: 0, win: 0, last: 0, gap: 0, lead: 0, hz: 0, miss: 0, shared: 0, tri: 0, left: 0, food: {}, on: {}, mdone: {}, mheld: {}, topShare: 0, p0: 0, wfood: {} };
  for (let k = 0; k < N; k++) {
    const g = playOut(n, opts), r = g.final.rows, D = g.cfg.days, w = g.by(r[0].id), h = Object.values(g.half); s.p0 += g.final.winners.includes('p0') / g.final.winners.length;
    for (const p of g.players) { s.foods += p.served.length / D / n; s.none += p.noFood / D / n; s.empty += p.empty / (D - 1) / n; s.tr += p.trades / D / n; s.all += p.points / n; s.shared += p.shared.done / n; s.left += size(p.hand) / n; for (const q of p.missions) { s.mheld[q.id] = (s.mheld[q.id] || 0) + 1; if (q.done) { s.mdone[q.id] = (s.mdone[q.id] || 0) + 1; s.miss += 1 / n; } } const c = {}; for (const i of p.served) { s.food[i] = (s.food[i] || 0) + 1; c[i] = (c[i] || 0) + 1; if (p === w) s.wfood[i] = (s.wfood[i] || 0) + 1; } s.topShare += Math.max(0, ...Object.values(c)) / Math.max(1, p.served.length) / n; }
    s.win += r[0].total; s.last += r[n - 1].total; s.gap += r[0].total - r[1].total; s.lead += g.half[w.id] === Math.max(...h); s.hz += g.half[w.id] === Math.min(...h); s.tri += g.log.filter(x => /throws away/.test(x.text)).length;
  }
  for (const k of ['foods', 'none', 'empty', 'tr', 'all', 'win', 'last', 'gap', 'lead', 'hz', 'miss', 'shared', 'tri', 'left', 'topShare', 'p0']) s[k] /= N; return s;
}
const line = (l, s) => `${l.padEnd(26)} foods/day ${s.foods.toFixed(2)} no-food ${pc(s.none)} nothing at night ${pc(s.empty)} swaps/day ${s.tr.toFixed(2)} | points avg ${s.all.toFixed(0)}, win ${s.win.toFixed(0)}, last ${s.last.toFixed(0)}, gap ${s.gap.toFixed(1)} | missions ${s.miss.toFixed(1)}/3 | half-way leader ${pc(s.lead)} last ${pc(s.hz)} | triples ${s.tri.toFixed(1)}/game, left over ${s.left.toFixed(1)}, same food ${pc(s.topShare)}`;
module.exports = { playOut, stats, line, pc };
if (require.main === module) { const N = +process.argv[2] || 200, ns = process.argv.slice(3).map(Number); for (const n of ns.length ? ns : [3, 4, 5, 6, 7, 8]) { const s = stats(N, n), z = stats(N, n, { noTrade: 1 }), l = stats(N, n, { loner: 1 }); console.log(line(`${n} players`, s) + ` | trading adds ${pc(s.all / z.all - 1)}, a player who never trades wins ${(l.p0 * n).toFixed(2)} of a fair share`); } }
