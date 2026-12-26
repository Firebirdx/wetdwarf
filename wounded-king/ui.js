// The browser table. The engine asks questions through io.choose and announces things through io.show;
// this file only draws the state and returns the chosen option's id.
{
  const D = WK_DATA, { Game } = WK_ENGINE, { fxText } = WK_TEXT, { scene, shield, icon, flower } = WK_ART, CFG = D.CFG;
  const app = document.getElementById('app'), dlg = document.getElementById('modal'), KEY = 'wounded-king.save', PREFS = 'wounded-king.prefs';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch { /* private mode: play on without saving */ } } };
  const sleep = ms => new Promise(r => setTimeout(r, ms)), hero = id => D.HEROES.find(h => h.id === id);
  let G = null, req = null, answer = null, sel = null, eyes = null, saved = null, seat = 0, bot = null;
  const open = new Set(), prefs = Object.assign({ quick: false }, store.get(PREFS));
  let seats = [0, 1, 2, 3].map(i => ({ hero: ['percival', 'morgan', 'gawain', 'dagonet'][i], name: '', bot: i > 0 }));

  // ---- dialogs: draw, wait for a button with data-id, return its id
  let queue = Promise.resolve();
  function modal(html, { cls = '', top = '' } = {}) {
    const p = queue.then(() => new Promise(done => {
      dlg.className = cls; dlg.innerHTML = top + `<div class="in">${html}</div>`;
      dlg.onclick = e => { const b = e.target.closest('button[data-id]'); if (!b || b.disabled) return; dlg.close(); dlg.innerHTML = ''; done(b.dataset.id); };
      if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; (dlg.querySelector('.go') || dlg.querySelector('button') || dlg).focus({ preventScroll: true });
    }));
    queue = p.catch(() => {}); return p;
  }
  dlg.addEventListener('cancel', e => e.preventDefault());
  const H = t => `<h2 id="modal-title">${esc(t)}</h2>`, P = (t, c = '') => t ? `<p class="${c}">${esc(t)}</p>` : '';
  const next = (label = 'Continue') => `<div><button class="go" data-id="ok">${label}</button></div>`;
  const humans = () => G.S.heroes.filter(h => !h.bot).length;
  const label = h => h.bot || !h.player ? h.name : `${h.player}, as ${h.name}`;
  const said = h => `<div class="said">${shield(h.id)}<span>${esc(label(h))}</span></div>`;
  const signs = (s, n) => icon(s, D.STATS[s].name).repeat(n);
  const worth = r => signs(r.s, r.n || 1);
  const diceRow = d => `<div class="dice">${d.map((v, i) => `<span class="${v > 3 ? 'hit' : ''}" style="animation-delay:${i * 60}ms">${v}</span>`).join('')}</div>`;
  const pct = p => p >= 1 ? 'Sure' : p <= 0 ? 'No chance' : Math.round(p * 100) + '%';

  async function curtain(h) { // hand the screen over before anything secret
    if (humans() > 1 && eyes !== h.i) {
      await modal(`${said(h)}${H(`Pass to ${h.player || h.name}`)}${P('Everyone else, look away until they are done.')}<div><button class="go" data-id="ok">I am ${esc(h.player || h.name)}</button></div>`, { cls: 'dark' });
      eyes = h.i;
    }
  }

  // ---- decisions
  async function choose(r, game) {
    const h = game.S.heroes[r.player];
    if (h.bot) { render(); await sleep(r.kind === 'action' ? (prefs.quick ? 60 : 420) : prefs.quick ? 0 : 160); return bot(r, game); }
    if (r.kind === 'action') { eyes = null; req = r; sel = { x: h.x, y: h.y }; render(); return new Promise(done => { answer = id => { req = null; answer = null; done(id); }; }); }
    render();
    if (r.private) await curtain(h); else eyes = null;
    const opts = (cls = '') => `<div class="opts ${cls}">${r.options.map(o => `<button data-id="${esc(o.id)}" ${o.disabled ? 'disabled' : ''}>${o.sign ? icon(o.sign) + ' ' : ''}${esc(o.label)}${o.disabled && r.kind !== 'trial' ? '<small>Already struck out</small>' : o.hint ? `<small>${esc(o.hint)}</small>` : ''}</button>`).join('')}</div>`;
    if (r.kind === 'secret') return modal(`${said(h)}${H(r.title)}${P(r.text, r.vision !== undefined ? 'big' : '')}${r.bargain ? P(r.bargain, 'bargain') : ''}${r.vision !== undefined ? P('Nobody else can see this. Next you will tell the company what you saw, truthfully or not.', 'muted small') : ''}${next(r.night ? 'Hide this' : 'I have seen it')}`, { cls: 'dark' });
    if (r.kind === 'trial') {
      const t = D.TILES.find(t => t.id === r.card), pic = scene(t ? t.art : 'forest', game.tileOf(h).withered);
      return modal(`${said(h)}${H(r.title)}${P(r.text)}<div class="opts two">${r.options.map(o => o.id === 'no' ? `<button data-id="no" class="wide">${esc(o.label)}<small>${esc(o.hint)}</small></button>` : `<button data-id="${o.id}">${o.riddle ? `<span class="odds">${icon('riddle')}</span>${esc(o.label)}<small>${esc(o.hint)}</small>`
        : `<span class="odds">${pct(o.p)}</span>${esc(o.label)}<small>Needs ${signs(o.asked, o.need)}${o.sign !== o.asked ? ` (using your ${D.STATS[o.sign].name})` : ''}</small><small>${o.auto ? `${o.auto} sure from ${esc(o.from.join(', '))}. ` : ''}${o.dice} ${o.dice === 1 ? 'die' : 'dice'}: ${esc(o.parts.join(' + '))}</small>`}</button>`).join('')}</div>
        <div class="stake"><p><b>Win</b>${fxText(r.reward)}. Everyone here gains 1 Renown.</p><p><b>Lose</b>${fxText(r.penalty)}</p></div>`, { cls: 'wide', top: `<div class="pic">${pic}</div>` });
    }
    if (r.kind === 'watch') return modal(`${said(h)}${H(r.title)}${P(r.text)}${opts('two')}${humans() > 1 ? P('These two swap places at random, so nobody can guess your choice from where you tap.', 'muted small') : ''}`, { cls: 'dark' });
    const cls = ['rest', 'vote', 'pay', 'door', 'yield', 'summon', 'riddle', 'bleed', 'level', 'keep'].includes(r.kind) ? 'two' : '';
    const extra = r.kind === 'pay' ? diceRow(r.dice) : r.kind === 'rest' || r.kind === 'bleed' ? `<div class="stake"><p><b>If the night is held</b>${fxText(game.S.omen.good)}</p><p><b>If not</b>${fxText(game.S.omen.bad)}</p></div>` : '';
    const lead = r.kind === 'rest' ? `<p class="muted">Day ${game.S.round}. The omen</p>${H(game.S.omen.name)}${P(game.S.omen.text)}` : '';
    return modal(`${lead}${said(h)}${lead ? `<h3>${esc(r.title)}</h3>` : H(r.title)}${P(r.text, r.kind === 'riddle' ? 'big' : '')}${extra}${opts(cls)}`, { cls: r.kind === 'question' ? 'wide' : '' });
  }

  // ---- announcements
  function announce(h) { // whose turn it is, without another button to press
    const wide = innerWidth > 980, at = wide ? 0 : app.querySelector('.board-wrap').getBoundingClientRect().top + scrollY - 8;
    if (!wide || scrollY > 200) scrollTo({ top: at, behavior: 'auto' });
    if (humans() < 2) return;
    document.querySelector('.turn')?.remove(); const b = document.createElement('div'); b.className = 'turn'; b.setAttribute('role', 'status'); b.innerHTML = `${shield(h.id)}<b>${esc(h.player || h.name)}, your turn</b>`; document.body.append(b); setTimeout(() => b.remove(), 2200);
  }
  const LOUD = ['omen', 'claimed', 'expose', 'night', 'strike', 'proof', 'wrong', 'over'];
  async function show(n, game) {
    render(); const h = n.hero !== undefined ? game.S.heroes[n.hero] : null;
    if (n.kind === 'turn') { if (h.bot) await sleep(prefs.quick ? 80 : 500); else announce(h); return; }
    if (n.kind === 'over') return finale();
    const mine = h && !h.bot || (n.names && game.S.heroes.some(o => !o.bot && n.names.includes(o.name)));
    if (!LOUD.includes(n.kind) && !mine && (h || n.kind !== 'note')) return sleep(prefs.quick ? 120 : 900);
    const who = h && n.kind !== 'claimed' ? said(h) : '';
    if (n.kind === 'omen') { if (humans() && game.S.leader !== null && !game.S.heroes[game.S.leader].bot && game.S.exposed === null) return; return modal(`<p class="muted">Day ${game.S.round}</p>${H(n.title)}${P(n.text)}<div class="stake"><p><b>If the night is held</b>${fxText(game.S.omen.good)}</p><p><b>If not</b>${fxText(game.S.omen.bad)}</p></div>${next()}`); }
    if (n.kind === 'tile') { const t = D.TILES.find(t => t.id === n.tile); return modal(`${who}${H(n.title)}${P(n.text)}${n.find && n.find.length ? P(fxText(n.find) + '.', 'small') : ''}${ways(t)}${next()}`, { top: `<div class="pic">${scene(t.art)}</div>` }); }
    if (n.kind === 'item') { const r = D.ITEMS.find(r => r.id === n.item); return modal(`${who}${H(r.name)}${P(r.flavour)}<p>Worth ${worth(r)}${r.text ? ' ' + esc(r.text) : ''}</p>${next('Take it')}`, { top: `<div class="item-art">${worth(r)}</div>` }); }
    if (n.kind === 'roll') return modal(`${who}${H(n.title)}${n.dice.length ? diceRow(n.dice) : ''}${P(n.text)}${next()}`);
    if (n.kind === 'bout') return modal(`${H(n.title)}<div class="stake">${[0, 1].map(i => `<div><b>${esc(n.names[i])}</b>${n.signs[i] ? `<span>${icon(n.signs[i])} ${D.STATS[n.signs[i]].name}${n.sure[i] ? `, ${n.sure[i]} sure` : ''}</span>` : ''}${diceRow(i ? n.dice2 : n.dice)}</div>`).join('')}</div>${P(n.text)}${next()}`);
    if (n.kind === 'claimed') return modal(`${said(h)}${H(n.title)}${P(n.text, 'big')}${next('Think it over')}`);
    if (n.kind === 'night') return modal(`${H(n.title)}${P(n.text, 'big')}${n.watchers ? `<div class="said">${n.watchers.map(i => shield(game.S.heroes[i].id)).join('')}<span>${esc(list(n.watchers.map(i => game.S.heroes[i].name)))} stood watch</span></div>` : ''}<p>${fxText(n.effects)}. Night passes, and the Waste rises by ${CFG.nightWaste}.</p>${next()}`, { cls: n.ok ? '' : 'dark' });
    if (n.kind === 'expose') return modal(`${said(h)}${H(n.title)}${P(n.text)}${P(n.bargain, 'bargain')}${P(n.strength)}${P(n.after, 'big')}${next()}`, { cls: 'dark' });
    return modal(`${who}${H(n.title)}${P(n.text, ['strike', 'proof', 'wrong'].includes(n.kind) ? 'big' : '')}${next()}`);
  }
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);

  const CAUSES = { nights: 'nights passing', omens: 'omens and lost trials', asked: 'wrong Questions', condemned: 'condemning the loyal', falls: 'heroes falling', blights: 'the betrayer’s blights' };
  async function finale() {
    const S = G.S, by = Object.entries(S.tally).filter(([k, n]) => n && CAUSES[k]).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} from ${CAUSES[k]}`), won = S.over.winner === 'company', b = S.heroes[S.sworn], state = { dark: 'let the dark in', slept: 'nodded off' };
    store.set(KEY, saved = null); render();
    const id = await modal(`${H(won ? 'The King is healed' : 'The land is dead')}${P(S.over.text, 'big')}
      <div class="reveal"><p><b>${esc(b.name)}</b> was sworn to Klingsor. The true Question was “${esc(D.QUESTIONS[S.truth].text)}”</p>
      <p>The Waste ended at ${S.waste}: ${esc(list(by))}${S.tally.healed ? `, less the ${S.tally.healed} you healed` : ''}.</p>
      ${S.claims.filter(c => c.q !== c.truth).map(c => `<p>Day ${c.round}: ${esc(S.heroes[c.by].name)} lied. The vision really ruled out “${esc(D.QUESTIONS[c.truth].text)}”</p>`).join('')}
      ${S.nights.filter(n => n.watch.some(w => w.state !== 'awake')).map(n => `<p>Night ${n.round}: ${esc(list(n.watch.filter(w => w.state !== 'awake').map(w => `${S.heroes[w.i].name} ${state[w.state]}`)))}.</p>`).join('')}</div>
      <div class="row"><button class="go" data-id="new">Play again</button><button class="plain" data-id="look">Look at the map</button></div>`, { cls: 'wide' + (won ? '' : ' dark'), top: `<div class="pic">${scene('grail', !won)}</div>` });
    if (id === 'new') setup();
  }

  // ---- drawing the table
  const ways = t => t.opts ? `<div class="ways">${t.opts.map(o => `<p>${o.s === 'riddle' ? icon('riddle') : signs(o.s, o.n)} ${esc(o.t)}</p>`).join('')}<p class="muted">Win: ${t.win ? fxText(t.win) : G.S.visions.length ? fxText(['vision']) : 'An item (there are no visions left)'}. Lose: ${fxText(t.lose || ['wound:1'])}.</p></div>` : '';
  function status(t) {
    const k = t.def.kind;
    if (k === 'home') return 'Safe ground.';
    if (k === 'grail') return G.held() ? 'The betrayer bars the Door. Beat them in a bout to drive them off.' : G.S.doorShut ? 'The Door is shut until tomorrow.' : 'Three heroes here must lay down a Sword, a Candle and a Cup, one each.';
    if (k === 'wild') return t.withered && !(req && G.canSearch(G.S.heroes[req.player], t)) ? 'Withered. There is nothing left to find.' : t.searched === G.S.round ? 'Searched today.' : 'Search for items and encounters, once a day.';
    return t.done ? 'The trial here is won.' : '';
  }
  function marks(t) {
    const k = t.def.kind;
    if (k === 'wild') return !t.withered && t.searched !== G.S.round ? icon('search', 'Can be searched') : '';
    if ((k === 'holy' || k === 'trial') && !t.done) return (k === 'holy' && G.S.visions.length ? icon('vision', 'Grants a vision') : '') + t.def.opts.map(o => icon(o.s === 'riddle' ? 'riddle' : o.s)).join('');
    return '';
  }
  function board() {
    const S = G.S, rides = new Map((req ? req.options : []).filter(o => o.id.startsWith('ride')).map(o => [o.id.slice(5), o]));
    const fog = S.stack.length > 0, xs = [], ys = [];
    for (const t of S.map) { xs.push(t.x); ys.push(t.y); if (fog) for (const [x, y] of G.adjacent(t.x, t.y)) { xs.push(x); ys.push(y); } }
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; let html = '';
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const t = G.at(x, y), k = `${x},${y}`, can = rides.has(k);
      if (!t) { html += fog && G.adjacent(x, y).some(([a, b]) => G.at(a, b)) ? `<button class="cell fog ${can ? 'can' : ''}" data-ride="${k}" ${can ? '' : 'disabled'} aria-label="Unexplored">${can ? 'Explore' : ''}</button>` : '<div class="cell void"></div>'; continue; }
      const here = S.heroes.filter(h => h.x === x && h.y === y);
      html += `<button class="cell ${can ? 'can' : ''} ${sel && sel.x === x && sel.y === y ? 'sel' : ''}" data-tile="${k}" aria-label="${esc(t.def.name + (t.withered ? ', withered' : '') + (here.length ? '. Here: ' + list(here.map(h => h.name)) : ''))}">${scene(t.def.art, t.withered)}<span class="marks">${marks(t)}</span><span class="tokens" style="--n:${here.length}">${here.map(h => shield(h.id, (S.active === h.i ? 'act ' : '') + (G.isFoe(h) ? 'foe' : ''))).join('')}</span><span class="name">${esc(t.def.name)}</span></button>`;
    }
    return `<div class="board" style="--c:${x1 - x0 + 1};--r:${y1 - y0 + 1}">${html}</div>`;
  }
  function omen() {
    const S = G.S, e = S.omen; if (!e) return '';
    const held = S.exposed === null ? 'If every watcher stays awake' : 'If one hero loses 1 Vigor for it';
    return `<section class="omen"><div><h2>${esc(e.name)}</h2><p>${esc(e.text)}</p></div><div class="ends"><p><b>${held}:</b> ${fxText(e.good).toLowerCase().replaceAll('renown', 'Renown').replaceAll('vigor', 'Vigor').replaceAll('waste', 'Waste').replaceAll('question', 'Question')}</p><p><b>If not:</b> ${fxText(e.bad).toLowerCase().replaceAll('vigor', 'Vigor').replaceAll('waste', 'Waste')}</p></div>
      ${S.exposed !== null ? `<p class="who">${esc(S.heroes[S.leader].name)} leads today.</p>` : S.resting !== null ? `<p class="who">${esc(S.heroes[S.leader].name)} leads today. ${esc(S.heroes[S.resting].name)} rests; ${esc(list(S.heroes.filter(h => h.i !== S.resting).map(h => h.name)))} stand watch tonight.</p>` : ''}</section>`;
  }
  function act() {
    const S = G.S; if (S.over) return `<section class="panel"><h2>${S.over.winner === 'company' ? 'The King is healed' : 'The land is dead'}</h2><div class="row"><button class="go" data-do="again">Play again</button><button data-do="finale">What happened</button></div></section>`;
    if (S.active === null) return '';
    const h = S.heroes[S.active], mine = !!req, t = (sel && G.at(sel.x, sel.y)) || G.tileOf(h), here = t === G.tileOf(h);
    const ride = mine && req.options.find(o => o.id === `ride:${t.x},${t.y}`), btn = o => `<button data-act="${esc(o.id)}" class="${o.id === 'quest' || o.id === 'question' ? 'go' : ''}" ${o.disabled ? 'disabled' : ''}>${esc(o.label)}${o.hint ? `<small>${esc(o.hint)}${o.cost > 1 ? '' : o.cost === 0 ? ' (free)' : ''}</small>` : ''}</button>`;
    const others = mine ? req.options.filter(o => !['ride', 'end', 'secret'].includes(o.group)) : [];
    return `<section class="panel act">${shield(h.id)}<div><h2>${esc(label(h))}</h2><p class="muted">${mine ? (req.options.some(o => o.group === 'ride') ? `Choose a gold tile to ride${others.length ? ', or choose below' : ''}.` : h.once.found && h.actions ? 'You found a new place, so your riding is done for today.' : others.length ? 'Choose below.' : 'No actions left.') : G.isFoe(h) ? 'The betrayer is hunting.' : 'is taking a turn.'}</p></div>
      <div class="left">${mine ? `<div class="dots">${Array.from({ length: Math.max(CFG.actions, h.actions) }, (_, i) => `<i class="${i < h.actions ? 'on' : ''}"></i>`).join('')}</div>${h.actions} action${h.actions === 1 ? '' : 's'}` : ''}</div>
      <div class="wide place"><div><h3>${esc(t.def.name)}</h3><p>${esc(t.def.text)}</p>${!t.done ? ways(t.def) : ''}<p class="muted">${status(t)}</p></div>${ride ? `<button class="go" data-act="${ride.id}">Ride here${ride.cost ? '' : ' (free)'}</button>` : ''}</div>
      ${mine ? `<div class="wide deeds">${others.map(btn).join('')}</div><div class="wide row"><button data-act="end" class="${h.actions ? '' : 'go'}">End turn${S.exposed === null && S.resting !== h.i ? ' and stand watch' : ''}</button><button class="plain" data-do="secrets">My secrets</button></div>` : ''}</section>`;
  }
  function questions() {
    const S = G.S;
    return `<section class="panel"><h2>The five Questions</h2><ul class="qs">${D.QUESTIONS.map((q, i) => {
      const c = S.claims.filter(c => c.q === i), out = S.struck.includes(i);
      return `<li class="${out ? 'out' : c.length ? 'claimed' : ''}"><span>${esc(q.text)}</span>${out ? '<small>Certainly false</small>' : ''}${c.map(c => `<small class="${c.proof === 'false' || c.by === S.exposed ? 'bad' : ''}">${esc(S.heroes[c.by].name)} says a vision ruled this out${c.proof ? (c.proof === 'honest' ? '. Proved honest' : '. Proved a lie') : c.by === S.exposed ? ', and is the betrayer' : ''}</small>`).join('')}</li>`;
    }).join('')}</ul><p class="muted small" style="margin-top:8px">One is true. Visions left to find: ${S.visions.length}.${S.counted ? ` On day ${S.counted.round} the Siege Perilous had heard ${S.counted.lies || 'no'} ${S.counted.lies === 1 ? 'lie' : 'lies'} in ${S.counted.upto} ${S.counted.upto === 1 ? 'vision' : 'visions'}.` : ''}</p></section>`;
  }
  function company() {
    const S = G.S;
    return `<section class="panel"><h2>The company</h2>${S.heroes.map(h => { const d = h.def, foe = G.isFoe(h);
      return `<details class="who-row" data-key="h${h.i}" ${open.has('h' + h.i) ? 'open' : ''}><summary>${shield(h.id)}<div><div class="line"><b>${esc(h.name)}</b><span class="hearts" aria-label="${foe ? 'Cannot be killed' : `${h.vigor} of ${h.max} Vigor`}">${foe ? '' : Array.from({ length: h.max }, (_, i) => icon('vigor').replace('i-vigor', i < h.vigor ? 'i-vigor' : 'i-vigor lost')).join('')}</span></div><div class="line small"><span class="muted">${foe ? `The betrayer. ${CFG.betrayerDice} dice in a bout` : `Level ${h.level}, ${h.renown} Renown`}${h.player && !h.bot ? ' · ' + esc(h.player) : ''}</span><span class="stats small">${Object.keys(D.STATS).map(s => { const kit = h.items.filter(r => r.s === s).reduce((n, r) => n + G.worth(h, r, s), 0); return `<span title="${D.STATS[s].name}: ${h[s]} dice${kit ? `, and ${kit} sure from items` : ''}">${icon(s, D.STATS[s].name)} ${h[s]}${kit ? `<b class="kit">+${kit}</b>` : ''}</span>`; }).join('')}</span></div></div>
        <div class="chips">${h.items.map(r => `<span class="${r.cursed ? 'curse' : ''}">${worth(r)} ${esc(r.name)}</span>`).join('') || '<em class="muted">Carries nothing</em>'}</div></summary>
        <dl><dt>${esc(d.trait.name)}</dt><dd>${esc(d.trait.text)}</dd>${['power', 'deed'].map(k => `<dt>${esc(d[k].name)} <span class="muted">(${h.gained.includes(k) ? (k === 'deed' ? (h.deedUsed ? 'used' : 'ready, once') : 'gained') : 'not yet gained'})</span></dt><dd>${esc(d[k].text)}</dd>`).join('')}${h.items.filter(r => r.text).map(r => `<dt>${esc(r.name)}</dt><dd>${esc(r.text)}</dd>`).join('')}</dl></details>`; }).join('')}</section>`;
  }
  function nights() {
    const S = G.S; if (!S.nights.length) return '';
    return `<section class="panel"><h2>Who stood watch</h2><div class="nights">${S.nights.map(n => `<span class="${n.ok ? '' : 'broke'}">${n.round}${n.watch.map(w => shield(S.heroes[w.i].id)).join('')}${n.foreseen ? 'foreseen' : n.ok ? 'held' : 'broken'}</span>`).join('')}</div></section>`;
  }
  function render() {
    if (!G) return;
    const S = G.S, keep = app.querySelector('.log')?.scrollTop || 0, panned = app.querySelector('.pan')?.scrollLeft || 0; document.documentElement.style.setProperty('--waste', S.waste);
    const focus = document.activeElement?.dataset?.act;
    app.innerHTML = `<div class="table"><header class="top"><h1>The Wounded King</h1><div class="track" role="img" aria-label="Waste ${S.waste} of ${CFG.wasteMax}"><b>Waste ${S.waste} of ${CFG.wasteMax}</b><span class="pips">${Array.from({ length: CFG.wasteMax }, (_, i) => flower(i < S.waste)).join('')}</span></div><b>Day ${S.round || 1}</b><nav class="menu"><button class="plain" data-do="rules">Rules</button><button class="plain" data-do="menu">Menu</button></nav></header>
      <div class="field">${omen()}<div class="board-wrap"><div class="ticker" aria-live="polite">${S.log.slice(-2).map(l => `<p>${esc(l.text)}</p>`).join('')}</div><div class="pan">${board()}</div></div></div>
      <aside class="side">${act()}${questions()}${company()}${nights()}<section class="panel"><h2>The tale so far</h2><div class="log" tabindex="0">${S.log.slice().reverse().map(l => `<p class="${l.tone || ''}">${esc(l.text)}</p>`).join('')}</div></section></aside></div>`;
    app.querySelector('.log').scrollTop = keep; pan(panned); if (focus) app.querySelector(`[data-act="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  }

  let panTo = '';
  function pan(was) { // a phone shows part of a wide map: follow whoever is moving, but leave it where the player dragged it
    const el = app.querySelector('.pan'), h = G.S.active !== null && G.S.heroes[G.S.active], key = h ? `${h.i}:${h.x},${h.y}` : panTo; if (el.scrollWidth <= el.clientWidth) return;
    el.scrollLeft = was; if (key === panTo) return; panTo = key;
    const c = el.querySelector(`[data-tile="${h.x},${h.y}"]`); if (c) el.scrollLeft = c.offsetLeft - (el.clientWidth - c.offsetWidth) / 2;
  }
  async function secrets() {
    const h = G.S.heroes[req.player], S = G.S, sworn = h.i === S.sworn, seen = [...new Set(h.saw)], dozed = S.nights.filter(n => n.watch.some(w => w.i === h.i && w.state === 'slept')).map(n => String(n.round)); await curtain(h);
    const id = await modal(`${said(h)}${H(sworn ? 'You are sworn to Klingsor' : 'You are loyal')}${sworn ? `<p class="big">The true Question is “${esc(D.QUESTIONS[S.truth].text)}”</p>${P(D.BARGAINS[h.id], 'bargain')}` : P('Find the true Question, and ask it at Corbenic.')}
      ${seen.length ? `<p>You have been shown that it is not: ${esc(list(seen.map(q => `“${D.QUESTIONS[q].text}”`)))}</p>` : P('You have seen no visions yet.')}
      ${dozed.length ? `<p>You nodded off on night ${list(dozed)}.</p>` : ''}
      <div class="row"><button class="go" data-id="ok">Hide this</button>${req.options.some(o => o.id === 'unmask') ? '<button data-id="unmask">Throw off the mask</button>' : ''}</div>${req.options.some(o => o.id === 'unmask') ? P('Unmasked, you drop your items and fight in the open: strike heroes, steal what they carry, blight the land, and bar the Door of Corbenic.', 'muted small') : ''}`, { cls: 'dark' });
    if (id === 'unmask' && await modal(`${said(h)}${H('Throw off the mask?')}${P('Everyone will know, and you cannot take it back.')}<div class="row"><button class="go" data-id="no">Stay hidden</button><button data-id="yes">Reveal myself</button></div>`, { cls: 'dark' }) === 'yes' && answer) { eyes = null; return answer('unmask'); }
    eyes = null;
  }
  const rules = () => modal(`${H('How to play')}<div class="rules">
    <p>The Fisher King is wounded, and his land is dying with him. Find his castle, <b>Corbenic</b>, and ask the one Question that heals him before the Waste reaches ${CFG.wasteMax}. One of you is secretly sworn to the sorcerer Klingsor, knows the true Question, and wins if the land dies.</p>
    <h3>Each day</h3><ol><li><b>An omen</b> says what the night will bring, for good or ill.</li><li><b>The leader</b>, a different hero each day, sends one hero to rest and recover ${CFG.rest} Vigor.</li><li><b>Four turns</b>, one each.</li><li><b>Night.</b> The three who did not rest stand watch, the omen comes good or bad, and the Waste rises by ${CFG.nightWaste}.</li></ol>
    <h3>Your turn: ${CFG.actions} actions</h3><ul><li><b>Ride</b> up to ${CFG.ride} tiles over known land, or one tile off the edge to find a new place, which ends your riding for the turn. Corbenic is out there, usually three or four days away.</li><li><b>Attempt a trial</b>, or <b>search</b> wild land for items.</li><li>On a shared tile, giving and asking for items is free. Carry up to ${CFG.carry}. Cursed items cannot be given away.</li><li>A hero with no Vigor left <b>falls</b>: back to Camelot, and the Waste rises by 1.</li></ul>
    <h3>${icon('sword')} Sword, ${icon('candle')} Candle, ${icon('cup')} Cup</h3><p>A trial needs a number of one sign. Each matching item you carry is a sure success, and they stack: that is the <b class="kit">+2</b> beside a hero’s number. Then roll dice equal to your own Sword, Candle or Cup, plus one for each companion here. Every 4, 5 or 6 is a success.</p>
    <h3>${icon('vision')} Visions</h3><p>Holy places show the winner, and nobody else, one false Question. They tell the company what they saw. They may lie. There are four false Questions but only ${CFG.visions} visions.</p>
    <h3>The Waste</h3><p>As it rises, random places wither and cannot be searched. When it falls they bloom again.</p>
    <h3>The watch</h3><p>As your turn ends you decide in secret: stand watch, or let the dark in. If one of the three lets it in, the night goes badly. The wounded may simply nod off: roll a die, and you sleep if it is no higher than the Vigor you are missing. Only you will know.</p>
    <h3>The Door of Corbenic</h3><p>To ask, three heroes there lay down a Sword, a Candle and a Cup, one each. Any of them can refuse, and the Door opens once a day. A wrong Question costs ${CFG.wrongQuestion} Waste, but <b>it exposes the betrayer</b>, who then hunts you in the open.</p>
    <h3>Accusing</h3><p>One other voice must agree. If you are right, the betrayer is exposed and driven back to Camelot. If you are wrong, the Waste rises by ${CFG.falseAccusation}.</p>
    <h3>Once the betrayer is exposed</h3><p>They act at once, and can strike heroes, steal items, or spend 2 actions to blight any living place but Camelot and Corbenic, for 1 Waste. While they stand at Corbenic, <b>nobody can ask</b>. Each of you can start one bout a turn. You fight with your strongest sign, items and companions included. The betrayer always rolls ${CFG.betrayerDice} dice. A tie changes nothing. Beat them and you can drive them back to Camelot, take an item, or make them confess whether a vision was a lie, which costs ${CFG.confession} Waste. Nights are no longer watched. The leader must name one hero to lose 1 Vigor, or the night goes badly.</p>
    <h3>Renown</h3><p>Winning a trial gives 1 Renown to everyone there. At ${CFG.levels[0]} and ${CFG.levels[1]} Renown a hero gains a lasting power or a great deed that works once. You choose which comes first.</p></div>${next('Close')}`, { cls: 'wide' });
  async function menu() {
    const id = await modal(`${H('Menu')}<div class="opts"><button data-id="ok" class="go">Back to the game</button><button data-id="quick">${prefs.quick ? 'Slow the computer’s heroes down' : 'Speed the computer’s heroes up'}</button><button data-id="rules">How to play</button><button data-id="leave">${G.S.over ? 'Back to the first screen' : 'Leave this game<small>It is saved in this browser, and you can continue it from the first screen.</small>'}</button></div>`);
    if (id === 'quick') { prefs.quick = !prefs.quick; store.set(PREFS, prefs); } if (id === 'rules') rules();
    if (id === 'leave') { G.dead = true; if (answer) answer('end'); setup(); }
  }

  // ---- setting up
  function setup() {
    G = null; req = null; answer = null; saved = store.get(KEY); if (saved && saved.v !== CFG.version) saved = null;
    document.documentElement.style.setProperty('--waste', 0);
    const taken = id => seats.findIndex(s => s.hero === id);
    app.innerHTML = `<div class="setup"><div class="poster"><div><h1>The Wounded King</h1><p class="lead">The land is dying because its King is. Somewhere ahead is a castle, and one Question that will heal him. Four of you ride out to ask it. One of you hopes nobody does.</p>
      <div class="row"><button class="go" data-do="start">Ride out</button>${saved ? '<button data-do="resume">Continue the saved game</button>' : ''}<button class="plain" data-do="rules">How to play</button></div><p class="muted" style="margin-top:14px">Four heroes, about 45 minutes, one screen passed around. The computer plays any seat without a person.</p></div>
      <div class="mosaic">${['castle', 'chapel', 'lake', 'apple', 'tower', 'grail', 'ship', 'mound', 'forest', 'bridge', 'stones', 'hut'].map((a, i) => scene(a, i === 4 || i === 11)).join('')}</div></div>
      <h2>Who rides?</h2><p>Choose a seat, then choose its hero below.</p>
      <div class="seats">${seats.map((s, i) => `<div class="seat ${seat === i ? 'on' : ''}"><button class="pick" data-seat="${i}" aria-pressed="${seat === i}">${shield(s.hero)}<span><b>${esc(hero(s.hero).name)}</b><span class="muted small">${esc(hero(s.hero).epithet)}</span></span></button><div class="seg"><button data-kind="${i},0" aria-pressed="${!s.bot}">Person</button><button data-kind="${i},1" aria-pressed="${s.bot}">Computer</button></div>${s.bot ? '' : `<input id="name${i}" data-name="${i}" maxlength="16" placeholder="Player’s name" aria-label="Name of the player in seat ${i + 1}" value="${esc(s.name)}">`}</div>`).join('')}</div>
      <h2>The heroes</h2><div class="heroes">${D.HEROES.map(h => { const t = taken(h.id); return `<button class="hero-card ${t >= 0 ? 'taken' : ''}" data-hero="${h.id}">${shield(h.id)}<h3>${esc(h.name)}</h3><span class="stats">${Object.keys(D.STATS).map(s => `<span>${icon(s, D.STATS[s].name)} ${h[s]}</span>`).join('')}</span><p>${esc(h.bio)}</p><p><b>${esc(h.trait.name)}.</b> ${esc(h.trait.text)}</p>${t >= 0 ? `<p class="muted">In seat ${t + 1}</p>` : ''}</button>`; }).join('')}</div></div>`;
  }
  function start(from) {
    const cfg = from || { seats: seats.map(s => ({ ...s })), seed: (Math.random() * 2 ** 31) | 0, choices: [] };
    seats = cfg.seats.map(s => ({ ...s })); req = answer = sel = eyes = null; bot = WK_BOTS.makeBot(Math.random);
    const game = G = new Game({ ...cfg, io: { choose: (r, g) => g === G ? choose(r, g) : new Promise(() => {}), show: (n, g) => g === G ? show(n, g) : null, save: g => { if (g === G) store.set(KEY, saved = g.save()); } } });
    window.scrollTo(0, 0);
    // Never delete the save here: this also runs when the page is torn down mid-dialog by a refresh.
    game.run().catch(e => { if (game !== G || !document.defaultView) return; console.error(e); modal(`${H('Something broke')}${P('Sorry, the game hit an error. Your last choice is saved, so you can try to continue from the first screen. The message was: ' + e.message)}${next('Go to the first screen')}`).then(setup).catch(() => {}); });
  }

  app.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.act && answer) return answer(d.act);
    if (d.ride && answer) return answer('ride:' + d.ride);
    if (d.tile) { const [x, y] = d.tile.split(',').map(Number), again = sel && sel.x === x && sel.y === y; if (again && answer && req.options.some(o => o.id === 'ride:' + d.tile)) return answer('ride:' + d.tile); sel = { x, y }; return render(); }
    if (d.do === 'start') return start(); if (d.do === 'again') return setup(); if (d.do === 'finale') return finale(); if (d.do === 'resume') return start(saved); if (d.do === 'rules') return rules(); if (d.do === 'menu') return menu(); if (d.do === 'secrets' && req) return secrets();
    if (d.seat) { seat = +d.seat; return setup(); }
    if (d.kind) { const [i, k] = d.kind.split(','); seats[i].bot = k === '1'; seat = +i; setup(); if (k === '0') document.getElementById('name' + i)?.focus(); return; }
    if (d.hero) { const o = seats.findIndex(s => s.hero === d.hero); if (o >= 0) seats[o].hero = seats[seat].hero; seats[seat].hero = d.hero; if (o < 0 || o !== seat) seat = (seat + 1) % 4; const y = scrollY; setup(); scrollTo(0, y); }
  });
  app.addEventListener('input', e => { if (e.target.dataset.name) seats[e.target.dataset.name].name = e.target.value; });
  app.addEventListener('toggle', e => { const k = e.target.dataset?.key; if (k) e.target.open ? open.add(k) : open.delete(k); }, true);

  // A new published version reloads the page: put the same game, or the same seats, back.
  const hot = window.claude?.hot, boot = d => { if (d?.seats) seats = d.seats; if (d?.game && d.game.v === CFG.version) start(d.game); else setup(); };
  hot?.snapshot?.(() => ({ seats, game: G && !G.S.over ? saved : null }));
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
