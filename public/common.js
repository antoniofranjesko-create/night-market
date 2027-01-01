'use strict';
/* Shared by the phone and the big screen */
const SHAPES = {
  flour: '<path d="M12 14c-4 8-5 17-3 26 .4 2 2 3 4 3h22c2 0 3.600-1 4-3 2-9 1-18-3-26z" fill="#ead9b8"/><path d="M29 14c5 9 5 20 3 29h3c2 0 3.600-1 4-3 2-9 1-18-3-26z" fill="#cdb68c"/><path d="M11 5h26l-4 9H15z" fill="#f6ead0"/><path d="M14 12h20v4H14z" fill="#b5482f"/><path d="M24 22v14m0-10c-4 0-5-2-5-4 3 0 5 1 5 4zm0 0c4 0 5-2 5-4-3 0-5 1-5 4zm0 6c-4 0-5-2-5-4 3 0 5 1 5 4zm0 0c4 0 5-2 5-4-3 0-5 1-5 4z" fill="#b98a35" stroke="#b98a35" stroke-width="1.200"/>',
  rice: '<path d="M8 24C9 13 16 8 24 8s15 5 16 16z" fill="#fff"/><path d="M28 8.400C36 10 39 16 40 24h-9c0-7-1-12-3-15.600z" fill="#dfe5ea"/><path d="M15 18l3-1m3-5l2 2m4 4l3-1m-11 3l2 1m9-7l2 2" stroke="#b9c4cc" stroke-width="1.800" stroke-linecap="round"/><path d="M5 23h38c0 10-6 17-12 19H17C11 40 5 33 5 23z" fill="#2f6db3"/><path d="M34 23h9c0 10-6 17-12 19h-6c6-4 9-10 9-19z" fill="#23528a"/><path d="M8 29h32" stroke="#fff" stroke-width="2"/>',
  veg: '<path d="M24 42c-9 0-12-6-10-13l6-14h8l6 14c2 7-1 13-10 13z" fill="#f2f6e6"/><path d="M28 15l6 14c2 7-1 13-10 13 6-5 6-17 4-27z" fill="#d3dfb9"/><path d="M21 22C10 24 5 17 7 9c6-3 12 0 14 6 0-6 3-10 7-11 4 3 5 8 2 13 3-4 8-5 12-2 0 7-6 12-15 9z" fill="#3f9a4a"/><path d="M27 24c9 3 15-2 15-9-4-3-9-2-12 2 3-5 2-10-2-13 0 8 0 14-1 20z" fill="#2c7638"/>',
  egg: '<path d="M30 10c6 0 12 11 12 19s-5 12-12 12-12-4-12-12 6-19 12-19z" fill="#e2b98c"/><path d="M34 11c5 4 8 12 8 18 0 8-5 12-12 12 7-6 8-19 4-30z" fill="#c4966a"/><path d="M17 7c7 0 13 12 13 20s-5 13-13 13S4 35 4 27 10 7 17 7z" fill="#fdf6ea"/><path d="M21 8c6 4 9 13 9 19 0 8-5 13-13 13 8-7 9-21 4-32z" fill="#e6d7bf"/>',
  meat: '<path d="M7 25C6 14 16 7 27 8c10 1 16 8 14 16-2 7-9 7-12 11-4 6-10 8-15 5-5-2-7-8-7-15z" fill="#c8392f"/><path d="M41 24c-2 7-9 7-12 11-4 6-10 8-15 5-2-1-4-3-5-5 6 3 11 1 15-4s13-4 17-11z" fill="#8f231d"/><path d="M13 24c0-7 7-11 14-10 6 0 9 4 8 7-2 4-7 4-10 8-3 3-6 4-8 3-3-2-4-4-4-8z" fill="#ef8e80"/><circle cx="20" cy="23" r="4.500" fill="#fff4ea"/><circle cx="20" cy="23" r="2" fill="#d9b9a4"/>',
  cheese: '<path d="M4 25L32 9c7 2 12 8 12 16z" fill="#ffd95e"/><path d="M4 25h40v14H4z" fill="#f4b92f"/><path d="M34 25h10v14H34z" fill="#d6961b"/><circle cx="13" cy="32" r="3.500" fill="#c98a14"/><circle cx="26" cy="35" r="2.500" fill="#c98a14"/><path d="M21 25a4 4 0 008 0z" fill="#c98a14"/><ellipse cx="30" cy="18" rx="4" ry="2.400" fill="#e9b431"/>',
  fish: '<path d="M4 25c6-10 15-13 24-10 4 1 7 4 9 7l7-7c1 7 1 13 0 20l-7-7c-3 5-8 8-14 8-8 0-15-4-19-11z" fill="#4aa3c7"/><path d="M4 25c8 5 22 7 33 3-3 5-8 8-14 8-8 0-15-4-19-11zM37 25l7 0v10l-7-7z" fill="#2b7597"/><path d="M20 14c2-4 6-6 10-6 0 3 0 6-2 7z" fill="#2b7597"/><circle cx="12" cy="22" r="2.600" fill="#fff"/><circle cx="12" cy="22" r="1.300" fill="#14213d"/><path d="M18 19c2 4 2 7 0 11" stroke="#d4eef7" stroke-width="1.800" fill="none"/>',
  mystery: '<path d="M8 11h32v28c0 3-7 5-16 5S8 42 8 39z" fill="#9aa5ae"/><path d="M31 11h9v28c0 2-4 4-9 4.600z" fill="#6f7b85"/><ellipse cx="24" cy="11" rx="16" ry="5" fill="#d4dade"/><ellipse cx="24" cy="11" rx="11" ry="3" fill="#aab4bb"/><path d="M8 18h32v17c-3 2-9 3-16 3S11 37 8 35z" fill="#7a3f8f"/><path d="M31 18h9v17c-2 1-5 2-9 2.500z" fill="#5a2c6b"/><path d="M19.500 25c0-3 2-4.500 4.700-4.500S29 22 29 24.500c0 3-4.300 3.200-4.300 6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="24.600" cy="34" r="1.900" fill="#fff"/>'
};
const KEYS = ['flour', 'rice', 'veg', 'egg', 'meat', 'cheese', 'fish', 'mystery'];
const PAINT = ['#d8352a', '#1d5fc2', '#2b8a4b', '#e6a100', '#7a48b8', '#0c8b95', '#d64c8c', '#a8551c'];
let ING = [], BONUS = {}, FOODS = [], MISSIONS = [], SHARED = [], SPECIALS = [], MSETS = {};
const forDays = s => { if (s && s.game && MSETS[s.game.days]) MISSIONS = MSETS[s.game.days]; }; // missions need more foods in a longer game
const learn = r => { ING = r.ing; BONUS = r.bonus; FOODS = r.foods; MISSIONS = r.missions; MSETS = r.missionSets || {}; SHARED = r.shared; SPECIALS = r.specials; };
const specText = s => `${s.text}${s.taste ? ` <b>+${s.taste.pts} for ${s.taste.label}.</b>` : ''}`;
const what = o => [say(o.give), o.recipe !== null && o.recipe !== undefined ? `the ${FOODS[o.recipe].name} recipe` : ''].filter(Boolean).join(' + ');
const pile = cards => { const a = Array(8).fill(0); for (const g of cards) a[g]++; return a; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = g => `<svg class="ic" viewBox="0 0 48 48" role="img" aria-label="${ING[g] ? ING[g].name : KEYS[g]}">${SHAPES[KEYS[g]]}</svg>`;
const many = (a, cls = '') => `<span class="many ${cls}">${a.map((n, g) => icon(g).repeat(n)).join('')}</span>`;
const total = a => a.reduce((x, y) => x + y, 0);
const say = a => a.map((n, g) => n ? `${n} ${ING[g].name.toLowerCase()}` : '').filter(Boolean).join(' + ');
const awning = (c, cls = '') => `<span class="awn ${cls}" style="--c:${PAINT[c]}"></span>`;
const $ = s => document.querySelector(s);
const put = (el, html) => { if (el._h === html) return; el._h = html; const a = el.querySelector('.in'), y = a ? a.scrollTop : 0; el.innerHTML = html; const b = y && el.querySelector('.in'); if (b) b.scrollTop = y; };
const inTurns = S => !!(S && S.game && S.game.cfg.tradeTurns), serveTurns = S => !!(S && S.game && S.game.cfg.cookTurns); // who acts: one player at a time, or everyone
const mins = s => s < 60 ? s : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
let endAt = 0, frozen = false;
setInterval(() => { const s = Math.max(0, Math.ceil((endAt - Date.now()) / 1000)); document.querySelectorAll('[data-clock]').forEach(e => { if (!frozen) e.textContent = mins(s); e.classList.toggle('late', s <= 5 && !frozen); }); }, 200);
const isNight = g => g && ['night', 'reveal', 'missions'].includes(g.phase);

// The end of the game: mission points come in one player at a time, from last place up, and the table moves as they land.
// The rows stay on the page between states, so that they can slide. 'you' is the player on this phone, or nothing on the TV.
const ORD = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
function finale(el, g, you, foot = '') {
  const s = g.show, P = id => g.players.find(p => p.id === id), cur = s.id && P(s.id), list = g.players.slice().sort((a, b) => b.points - a.points || b.served.length - a.served.length), lead = list[0], last = s.i === s.of - 1, me = cur && cur.id === you;
  if (el._h !== 'finale') {
    el._h = 'finale'; el.innerHTML = `<div class="fin2"><div class="fx" aria-live="polite"></div><div class="fr" style="--n:${g.players.length}"></div><div class="ff"></div></div>`;
    el.querySelector('.fr').innerHTML = g.players.map(p => `<div class="row" data-id="${p.id}"><b class="no"></b><span class="nm"><span class="dot" style="--c:${PAINT[p.color]}"></span>${esc(p.name)}${p.id === you ? ' (you)' : ''}</span><span class="add"></span><span class="p">${p.points}</span></div>`).join('');
  }
  const who = cur ? (me ? 'You' : esc(cur.name)) : '', verb = (a, b) => me ? a : b; let fx;
  if (!cur) fx = `<h2>Mission points</h2><p class="lead">The market is closed, but nobody has scored their missions yet. From last place to first, each player turns theirs over.</p><p class="need">${esc(lead.name)} leads with <b>${lead.points}</b>.</p>`;
  else if (s.stage === 'call') fx = `<p class="at">${last ? 'Last to go' : `Player ${s.i + 1} of ${s.of}`}</p><h2>${who}</h2><p class="lead">${verb('You have', 'Has')} ${plural(cur.points, 'point')}.</p><p class="need">${s.need ? `${verb('You need', 'Needs')} <b>${s.need}</b> more to ${last ? 'win' : 'take the lead'}.` : last ? `Already out of reach. How big will it be?` : `${verb('You are', 'Is')} in the lead.`}</p><div class="cards">${'<div class="mc down"><i>?</i></div>'.repeat(3)}</div>`;
  else {
    const land = s.stage === 'jump', same = (a, b) => a.points === b.points && a.served.length === b.served.length, top = list.filter(p => same(p, lead)), place = list.findIndex(p => same(p, cur)) + 1, level = place === 1 && top.length > 1; // level on points and foods: the place is shared
    fx = `<p class="at">${last ? 'Last to go' : `Player ${s.i + 1} of ${s.of}`}</p><h2>${who}</h2>${land ? `<p class="won">${s.pts ? `+${s.pts} points` : 'No points'}</p><p class="need">${place === 1 ? last ? level ? `${verb('You share', 'Shares')} the win!` : `${verb('You win', 'Wins')} the night market!` : level ? 'Level in the lead!' : `${verb('You take', 'Takes')} the lead!` : last ? `<b>${top.map(p => esc(p.name)).join(' and ')}</b> ${top.length > 1 ? 'share the win' : 'wins the night market'}!` : `Now ${ORD(place)}.`}</p>` : `<p class="lead">${verb('Your', 'The')} missions…</p>`}<div class="cards ${!land ? 'turn slow' : last ? '' : 'turn'}">${s.missions.map(x => { const q = MISSIONS[x.id]; return `<div class="mc ${x.done ? 'ok' : 'no'}"><b>${q.name}</b><span>${q.text}</span><i>${x.done ? '+' + q.pts : `${x.count} of ${q.n}`}</i></div>`; }).join('')}</div>`;
  }
  put(el.querySelector('.fx'), fx); put(el.querySelector('.ff'), foot);
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  list.forEach((p, i) => {
    const r = [...el.querySelectorAll('.row')].find(x => x.dataset.id === p.id), pt = r.querySelector('.p'), from = +pt.textContent, seen = s.seen.includes(p.id) && !(p.id === s.id && s.stage === 'cards');
    r.style.setProperty('--i', i); r.classList.toggle('cur', p.id === s.id); r.classList.toggle('seen', seen); r.querySelector('.no').textContent = i + 1; r.querySelector('.add').textContent = seen && p.id === s.id && s.pts ? '+' + s.pts : '';
    if (from === p.points || r._to === p.points) return; r._to = p.points; if (calm) { pt.textContent = p.points; return; }
    const t0 = performance.now(), run = t => { const k = Math.min(1, Math.max(0, (t - t0) / 350)); pt.textContent = Math.round(from + (r._to - from) * k); if (k < 1 && r.isConnected) requestAnimationFrame(run); }; requestAnimationFrame(run);
  });
}
