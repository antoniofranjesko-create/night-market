'use strict';
const path = require('path'), http = require('http'), crypto = require('crypto'), express = require('express'), QR = require('qrcode');
const { Server } = require('socket.io');
const CFG = require('./game/config'), { Game } = require('./game/engine'), { ING, FOODS, BONUS, MISSIONS, missionsFor, SHARED, SPECIALS } = require('./game/foods'), bots = require('./game/bots');
const app = express(), server = http.createServer(app), io = new Server(server);
app.set('trust proxy', 1);
const pub = path.join(__dirname, 'public'), page = f => (q, r) => r.sendFile(path.join(pub, f));
app.get('/tv', page('tv.html'));
app.get('/version', (q, r) => r.json({ version: CFG.version, playing: [...rooms.values()].filter(m => m.game && m.game.phase !== 'final' && m.seats.some(s => !s.bot && s.socket)).length }));
app.get('/qr/:code.svg', async (q, r) => { const c = String(q.params.code).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); r.type('svg').send(await QR.toString(`${q.protocol}://${q.get('host')}/?t=${c}`, { type: 'svg', margin: 1 })); });
app.get('/notes/:code.txt', (q, r) => { const m = rooms.get(String(q.params.code).toUpperCase()); if (!m || !m.game || m.game.phase !== 'final') return r.status(404).type('text').send('No finished game at this table.'); r.attachment(`night-market-${m.code}.txt`).type('text').send(notes(m)); });
app.use(express.static(pub));

const rooms = new Map(), NAMES = ['Mina', 'Otto', 'Suki', 'Paco', 'Lena', 'Yanni', 'Bo', 'Rosa'];
const clean = s => String(s || '').replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const code = () => { for (;;) { let c = ''; for (let i = 0; i < 4; i++) c += 'BCDFGHJKLMNPQRSTVWXZ'[crypto.randomInt(20)]; if (!rooms.has(c)) return c; } };
function makeRoom() { const m = { code: code(), seats: [], tvs: new Set(), host: null, days: CFG.days, way: CFG.way, recipes: CFG.keep[0], morning: CFG.morningCards, start: CFG.startCards, turn: CFG.time.turn, market: CFG.time.market / 60, game: null, paused: false, deadline: 0, left: 0, due: {}, quiet: Date.now() }; rooms.set(m.code, m); return m; }
const seatOf = (m, token) => m.seats.find(s => s.token && s.token === token);
function view(m, id) {
  const base = { code: m.code, host: m.host, paused: m.paused, options: { days: m.days, way: m.way, recipes: m.recipes, morning: m.morning, start: m.start, turn: m.turn, market: m.market }, seats: m.seats.map((s, i) => ({ id: s.id, name: s.name, bot: s.bot, online: s.online, color: i })), limits: CFG.seats, you: id || null };
  if (m.game) { base.game = m.game.view(id); base.left = m.paused ? m.left : m.game.phase === 'final' ? 0 : Math.max(0, m.deadline - Date.now()); }
  return base;
}
function send(m) { for (const s of m.seats) if (s.socket) s.socket.emit('state', view(m, s.id)); const v = view(m, null); for (const t of m.tvs) t.emit('state', v); m.sent = Date.now(); }
function clock(m) { // start the countdown for whatever has just begun
  const g = m.game; if (!g || g.since !== null) return; g.since = Date.now(); m.deadline = g.since + g.secs * 1000;
  for (const p of g.players) { p.patience = false; m.due[p.id] = Date.now() + (g.phase === 'orders' ? 300 : g.phase === 'market' && !g.tradeTurns ? 2500 : 1200) + Math.random() * (g.phase === 'market' && !g.tradeTurns ? 6000 : 1800); }
}
const gone = m => { m.seats = m.seats.filter(s => s.bot || s.socket); if (!m.seats.some(s => s.id === m.host)) { const h = m.seats.find(s => !s.bot); m.host = h ? h.id : null; } }; // people who left do not play the next game
function begin(m) {
  m.game = new Game(m.seats.map(s => ({ id: s.id, name: s.name, bot: s.bot })), { days: m.days, way: m.way, morningCards: m.morning, startCards: m.start, look: { 0: m.recipes + 2 }, keep: { 0: m.recipes }, time: { market: m.market * 60, turn: m.turn } }); m.game.live = true;
  m.game.chooser = bots.choose; for (const s of m.seats) m.game.by(s.id).online = s.bot || s.online; m.paused = false; m.due = {}; clock(m); send(m);
}
function step(m) {
  const g = m.game, now = Date.now(); if (!g || m.paused || g.phase === 'final') return; let dirty = false;
  if (now >= m.deadline) { g.timeout(); clock(m); return send(m); }
  if (g.phase === 'night' && g.players.every(p => p.pick !== null) && m.deadline - now > 3000) { m.deadline = now + 3000; dirty = true; }
  const people = g.players.filter(p => !p.bot && p.online), hurry = people.every(p => p.ready); // nobody left to trade with: computer players finish quickly
  for (const p of g.players) {
    if (!p.bot && (p.online || now - (p.lostAt || 0) < 8000)) continue; if (now < (m.due[p.id] || 0)) continue;
    const open = !g.tradeTurns && ['market', 'orders'].includes(g.phase), trading = open && g.phase === 'market'; m.due[p.id] = now + (g.phase === 'orders' || (trading && hurry) ? 400 + Math.random() * 700 : trading ? 3000 + Math.random() * 4000 : 900 + Math.random() * 1700);
    if (p.post && now - p.post.at > (g.tradeTurns ? 15000 : hurry ? 1500 : 25000)) p.patience = true; // in turns: do not wait for ever for a person to answer
    let a = null; try { a = bots.next(g, p); } catch (e) { console.error('bot', e); }
    if (!a && open && !p.ready) a = { t: 'ready' }; if (!a || a.t === 'wait') continue;
    if (!g.act(p.id, a)) dirty = true; if (g.since === null) { clock(m); break; }
  }
  if (dirty) send(m);
}
setInterval(() => { for (const m of rooms.values()) { try { step(m); } catch (e) { console.error(m.code, e); } if (!m.seats.some(s => s.socket) && !m.tvs.size) { if (Date.now() - m.quiet > 30 * 60e3) rooms.delete(m.code); } else m.quiet = Date.now(); } }, 200).unref();
const WAYS = { rounds: 'everyone trades in turn, then everyone serves in turn', together: 'everyone trades at the same time, then everyone serves in turn', own: 'trade, then serve, on your own turn', open: 'everyone trades and serves at the same time' };
function notes(m) {
  const g = m.game, n = i => g.by(i).name, food = i => FOODS[i].name;
  return [`Night Market v${CFG.version}, table ${m.code}, ${g.players.length} players, ${g.cfg.days} days, ${WAYS[g.cfg.way]}, ${g.cfg.keep[0]} recipes, ${g.cfg.startCards} ingredients to start, ${g.cfg.morningCards} each morning`, '', 'RESULT', ...g.final.rows.map((r, i) => `${i + 1}. ${n(r.id)}${g.by(r.id).bot ? ' (computer)' : ''}: ${r.total} (${r.before} + ${r.total - r.before} for missions), ${r.foods} foods, missions done ${r.missions.filter(x => x.done).map(x => MISSIONS[x.id].name).join(', ') || 'none'}; not done ${r.missions.filter(x => !x.done).map(x => MISSIONS[x.id].name).join(', ') || 'none'}`), '',
    'POINTS AFTER EACH DAY', ...g.notes.map(d => `Day ${d.day}: ` + Object.entries(d.points).map(([k, v]) => `${k} ${v}`).join(', ')), '',
    'EACH PLAYER', ...g.players.map(p => `${p.name}${g.special(p) ? ', ' + g.special(p).name : ''}: ${p.served.length} foods, ${p.trades} swaps, ${p.empty} nights with nothing, ${p.noFood} days without food. Served: ${p.served.map(food).join(', ')}`), '', 'WHAT HAPPENED', ...g.log.map(l => `Day ${l.day}: ${l.text}`)].join('\n');
}

io.on('connection', sock => {
  let m = null, seat = null, tv = false; const no = t => sock.emit('oops', t);
  sock.emit('rules', { ing: ING, bonus: BONUS, foods: FOODS, missions: MISSIONS.map(({ id, name, text, n, pts }) => ({ id, name, text, n, pts })), missionSets: Object.fromEntries([5, 6, 7].map(d => [d, missionsFor(d).map(({ id, name, text, n, pts }) => ({ id, name, text, n, pts }))])), shared: SHARED.map(({ id, name, text, n, pts }) => ({ id, name, text, n, pts })), specials: SPECIALS.map(({ id, name, act, short, text, taste }) => ({ id, name, act, short, text, taste: taste && { label: taste.label, pts: taste.pts, tag: taste.tag } })) });
  const drop = () => { if (m && tv) m.tvs.delete(sock); if (m && seat && seat.socket === sock) { seat.socket = null; seat.online = false; const p = m.game && m.game.by(seat.id); if (p) { p.online = false; p.lostAt = Date.now(); } if (m.host === seat.id) { const h = m.seats.find(s => s.online && !s.bot); if (h) m.host = h.id; } send(m); } };
  const sit = (room, s) => { drop(); m = room; seat = s; tv = false; if (s.socket && s.socket !== sock) s.socket.emit('elsewhere'); s.socket = sock; s.online = true; const p = m.game && m.game.by(s.id); if (p) p.online = true; if (!m.host || !m.seats.some(x => x.id === m.host && x.online)) m.host = s.id; sock.emit('seated', { code: m.code, id: s.id }); send(m); };
  sock.on('tv', c => { const r = c && rooms.get(String(c).toUpperCase()); if (c && !r) return no('No table with that code.'); drop(); m = r || makeRoom(); tv = true; seat = null; m.tvs.add(sock); sock.emit('watching', m.code); sock.emit('state', view(m, null)); });
  sock.on('join', d => {
    d = d || {}; const token = String(d.token || '').slice(0, 60); if (token.length < 8) return no('Please reload the page.');
    const room = d.fresh ? makeRoom() : rooms.get(String(d.code || '').toUpperCase().trim()); if (!room) return no('No table with that code. Check the TV.');
    const mine = seatOf(room, token); if (mine) { if (!room.game && clean(d.name)) mine.name = clean(d.name); return sit(room, mine); }
    if (room.game && room.game.phase !== 'final') return no('That game has already started.'); if (room.seats.length >= CFG.seats.max) { const b = room.seats.findIndex(s => s.bot); if (b < 0) return no('That table is full.'); room.seats.splice(b, 1); }
    let name = clean(d.name); if (!name) return no('Type your name first.'); const base = name.slice(0, 10); for (let k = 2; room.seats.some(s => s.name.toLowerCase() === name.toLowerCase()); k++) name = `${base} ${k}`;
    room.game = null; const s = { id: crypto.randomBytes(5).toString('hex'), token, name, bot: false, online: true, socket: null }; room.seats.push(s); sit(room, s);
  });
  sock.on('back', d => { const r = d && rooms.get(String(d.code || '').toUpperCase()), s = r && seatOf(r, String(d.token || '')); if (s) sit(r, s); else sock.emit('gone'); });
  const host = () => m && seat && m.host === seat.id;
  sock.on('lobby', d => {
    if (!host() || !d) return; const idle = !m.game || m.game.phase === 'final';
    if (d.op === 'bot' && idle && m.seats.length < CFG.seats.max) { m.game = null; const name = NAMES.find(x => !m.seats.some(s => s.name === x)) || 'Guest'; m.seats.push({ id: crypto.randomBytes(5).toString('hex'), token: null, name, bot: true, online: true, socket: null }); }
    if (d.op === 'remove' && idle) { const s = m.seats.find(x => x.id === d.id); if (s && s !== seat) { m.game = null; m.seats = m.seats.filter(x => x !== s); if (s.socket) s.socket.emit('gone'); } }
    if (d.op === 'days' && [5, 6, 7].includes(d.v)) m.days = d.v; if (d.op === 'market' && [2, 3, 4].includes(d.v)) m.market = d.v; if (d.op === 'way' && ['rounds', 'together', 'own'].includes(d.v) && d.v !== m.way) { if (d.v === 'own') m.recipes = 3; else if (m.way === 'own') m.recipes = CFG.keep[0]; m.way = d.v; } if (d.op === 'morning' && [2, 3, 4].includes(d.v)) m.morning = d.v; if (d.op === 'hand' && [4, 6, 8].includes(d.v)) m.start = d.v; if (d.op === 'recipes' && [2, 3].includes(d.v)) m.recipes = d.v; if (d.op === 'turn' && [20, 30, 45].includes(d.v)) m.turn = d.v;
    if (d.op === 'lobby' && m.game && m.game.phase === 'final') { m.game = null; gone(m); }
    if (d.op === 'start' && idle) { gone(m); if (m.seats.length < CFG.seats.min) { m.game = null; send(m); }  if (m.seats.length < CFG.seats.min) return no(`You need at least ${CFG.seats.min} players. Add computer players to fill up.`); return begin(m); }
    if (d.op === 'skip' && m.game && m.game.phase === 'missions') { m.game.skipShow(); clock(m); }
    if (d.op === 'pause' && m.game && m.game.phase !== 'final') { if (m.paused) { m.deadline = Date.now() + m.left; m.paused = false; } else { m.left = Math.max(1500, m.deadline - Date.now()); m.paused = true; } }
    send(m);
  });
  sock.on('again', op => { // the big screen, once a game is over
    if (!tv || !m || !m.game || m.game.phase !== 'final') return;
    if (op === 'empty') { for (const s of m.seats) if (s.socket) s.socket.emit('gone', 'The table was cleared for new players. Scan the code to join again.'); m.seats = []; m.host = null; } else gone(m);
    if (op === 'start' && m.seats.length >= CFG.seats.min) return begin(m); m.game = null; send(m);
  });
  sock.on('act', a => { if (!m || !seat || !m.game) return; if (m.paused) return no('The game is paused.'); let e; try { e = m.game.act(seat.id, a); } catch (x) { console.error('act', x); e = 'That did not work.'; } if (e) return no(e); clock(m); send(m); });
  sock.on('leave', () => { if (!m || !seat) return; if (!m.game || m.game.phase === 'final') { m.seats = m.seats.filter(s => s !== seat); if (m.host === seat.id) { const h = m.seats.find(s => !s.bot && s.online); m.host = h ? h.id : null; } } const r = m; seat.socket = null; seat.online = false; const p = r.game && r.game.by(seat.id); if (p) { p.online = false; p.lostAt = 0; } if (r.host === seat.id) { const h = r.seats.find(s => !s.bot && s.online); if (h) r.host = h.id; } m = null; seat = null; sock.emit('gone'); send(r); });
  sock.on('disconnect', drop);
});
const port = process.env.PORT || 3000; server.listen(port, () => console.log('Night Market on ' + port));
