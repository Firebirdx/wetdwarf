// Computer players. A bot may read public state plus its own hero's secrets (saw, knows, own watch, oath), nothing else.
(function (root) {
  const node = typeof module !== 'undefined';
  const D = node ? require('./data.js') : root.WK_DATA, { odds } = node ? require('./engine.js') : root.WK_ENGINE;
  const N = D.QUESTIONS.length, SIGNS = Object.keys(D.STATS);
  const SABOTAGE = 0.4; // how often the others expect a betrayer on watch to break it

  // Joint belief over (who is sworn, which Question is true), from one hero's point of view.
  function beliefs(G, me) {
    const S = G.S, sworn = me.i === S.sworn, T = Array(N).fill(0), W = Array(4).fill(0); let total = 0;
    const known = Object.entries(me.knows).find(([, v]) => v === 'sworn');
    for (let s = 0; s < 4; s++) {
      if (S.exposed !== null ? s !== S.exposed : sworn !== (s === me.i)) continue;
      if (me.knows[s] === 'loyal' || (known && +known[0] !== s) || S.accusations.some(a => a.passed && !a.guilty && a.of === s)) continue;
      let night = 1;
      for (const n of S.nights) {
        if (n.foreseen) continue; // tells nobody anything
        // How likely each watcher was to stay awake, or to nod off. A bot knows for certain only about itself. SABOTAGE is an average guess.
        const odds = n.watch.map(w => { const stood = w.i === s ? 1 - SABOTAGE : 1; return w.i === me.i ? { awake: +(w.state === 'awake'), slept: +(w.state === 'slept') } : { awake: stood * (1 - w.missing / 6), slept: stood * w.missing / 6 }; });
        const all = odds.map(o => o.awake); let hold = all.reduce((a, b) => a * b, 1);
        if (n.keeper !== null) n.watch.forEach((w, i) => { if (w.i !== n.keeper) hold += odds[i].slept * all.reduce((a, b, j) => j === i ? a : a * b, 1); }); // Dindrane's vigil covers one sleeper
        night *= n.ok ? hold : 1 - hold;
      }
      night = Math.max(night, 1e-6);
      for (let t = 0; t < N; t++) {
        if (S.struck.includes(t) || me.saw.includes(t) || (sworn && t !== S.truth)) continue;
        let p = night; const honest = new Set();
        const told = S.counted ? S.claims.filter((c, i) => i < S.counted.upto && c.by === s).length : 0; // claims the Siege has counted that this suspect made
        if (S.counted && S.counted.lies > told) continue;
        S.claims.forEach((c, i) => {
          let lie = null; // true or false once this world settles it
          if (c.by === me.i || ('c' + i) in me.knows) lie = c.q !== c.truth;
          else if (c.proof) lie = c.proof === 'false';
          else if (S.counted && i < S.counted.upto && c.by === s && S.counted.lies === told) lie = true;
          else if (c.by !== s) lie = false;
          else if (c.q === t || honest.has(c.q)) lie = true;
          if (lie && c.by !== s) p = 0;
          if (lie === false) { if (c.q === t || honest.has(c.q)) p = 0; honest.add(c.q); }
          if (c.by === s && s !== me.i) p *= c.q === t ? 0.6 : lie ? 0.05 : 0.35;
        });
        T[t] += p; W[s] += p; total += p;
      }
    }
    if (!total) { for (let t = 0; t < N; t++) if (!S.struck.includes(t) && !me.saw.includes(t)) { T[t] = 1; total++; } return { T: T.map(v => v / total), W }; }
    return { T: T.map(v => v / total), W: W.map(v => v / total) };
  }
  const best = a => a.reduce((b, v, i) => v > a[b] ? i : b, 0);

  // Can these heroes, between them, lay down one of each sign from three different hands?
  function covers(sets) {
    const go = (k, used) => k === 3 || sets.some((s, i) => !used.includes(i) && s.includes(SIGNS[k]) && go(k + 1, [...used, i]));
    return go(0, []);
  }
  const signsOf = h => h.items.map(r => r.s);

  function makeBot(rand) {
    const chance = p => rand() < p, any = a => a[Math.floor(rand() * a.length)];
    const pTrial = (G, h, t) => Math.max(...t.def.opts.map(o => { if (o.s === 'riddle') return 0.55; const d = G.strength(h, o.s); return odds(d.n, o.n - d.auto); }));

    function questValue(G, h, t) {
      const k = t.def.kind;
      if (k === 'wild') return !G.canSearch(h, t) ? 0 : h.items.length >= 3 ? 1 : h.items.length ? 3 : 4;
      if ((k !== 'holy' && k !== 'trial') || t.done) return 0;
      const v = k === 'holy' ? (G.S.visions.length ? 8 : 4) : 5;
      return v * pTrial(G, h, t) - (h.vigor <= 1 ? 2 : 0);
    }

    function action(req, G, h) {
      const S = G.S, ids = new Set(req.options.filter(o => !o.disabled).map(o => o.id)), sworn = h.i === S.sworn, cor = S.map.find(t => t.id === 'corbenic');
      const toward = (x, y) => {
        if (h.x === x && h.y === y) return null;
        const d = G.dist(x, y); let b = null, bd = Infinity;
        for (const t of S.map) { const k = d.get(t.x + ',' + t.y), id = `ride:${t.x},${t.y}`; if (k !== undefined && k < bd && ids.has(id)) { b = id; bd = k; } }
        return b;
      };
      const strikes = [...ids].filter(i => i.startsWith('strike'));
      if (G.isFoe(h)) {
        const gate = cor && (covers(G.company().map(signsOf)) || G.company().some(o => o.x === cor.x && o.y === cor.y)); // worth barring?
        if (gate && !G.held()) { const go = toward(cor.x, cor.y), far = G.dist(h.x, h.y).get(cor.x + ',' + cor.y); if (go && far <= 2 * h.actions + 6 && !(strikes.length && h.actions > Math.ceil(far / 2))) return go; }
        if (ids.has('blight') && (h.actions === 2 || !strikes.length)) return 'blight';
        const juicy = strikes.map(i => S.heroes[+i.split(':')[1]]).sort((a, b) => b.items.length - a.items.length || a.vigor - b.vigor)[0];
        if (juicy) return 'strike:' + juicy.i;
        if (gate && G.held()) return 'end';
        const d = G.dist(h.x, h.y); let goal = null, bv = -99;
        for (const t of S.map) { const k = d.get(t.x + ',' + t.y); if (k === undefined) continue;
          const prey = S.heroes.filter(o => o !== h && o.x === t.x && o.y === t.y).reduce((n, o) => n + 1.5 + o.items.length * 0.7, 0);
          const v = -k / 2 + prey + (G.canWither(t) && k <= 1 && !h.once.blight ? 3.5 : 0) + (t.id === 'corbenic' ? 1 : 0); if (v > bv) { bv = v; goal = t; } }
        return (goal && toward(goal.x, goal.y)) || (ids.has('blight') ? 'blight' : 'end');
      }
      const B = beliefs(G, h), left = D.CFG.wasteMax - S.waste, conf = Math.max(...B.T), al = G.allies(h);
      if (ids.has('unmask') && (left <= 3 ? chance(0.5) : S.round >= 6 && chance(0.08))) return 'unmask';
      if (!sworn && ids.has('accuse') && Math.max(...B.W) >= 0.8) return 'accuse';
      const use = u => { const i = h.items.findIndex(r => r.use === u); return i >= 0 && ids.has('use:' + i) ? 'use:' + i : null; };
      const spare = u => h.items.filter(r => r.s === h.items.find(r => r.use === u).s).length > 1;
      if (use('truth') && !sworn && spare('truth')) return use('truth');
      if (use('balm') && (h.vigor <= 1 || spare('balm'))) return use('balm');
      if (use('feast') && spare('feast')) return use('feast');
      if (use('bout') && h.actions > 0) return use('bout');
      if (ids.has('deed')) {
        const L = h.def.deed.id;
        if (L === 'strike') return 'deed';
        if (L === 'foreseen' && !sworn && S.omen.bad.some(x => /waste|woundAll/.test(x)) && G.company().some(o => o.vigor < o.max - 1)) return 'deed';
        if (L === 'licence' && G.here(h).some(o => (sworn || B.W[o.i] > 0.4) && o.items.length)) return 'deed';
        if (L === 'healall' && G.company().reduce((n, o) => n + o.max - o.vigor, 0) >= 5) return 'deed';
        if (L === 'sacrifice' && S.waste >= 5 && !sworn) return 'deed';
        if (L === 'surge' && h.actions === 0 && !sworn) return 'deed';
        if (L === 'corbenic' && !cor) return 'deed';
        if (L === 'sure' && !h.sure && ids.has('quest') && G.tileOf(h).def.kind === 'holy') return 'deed';
      }
      // share items so that three hands can cover the three signs
      if (ids.has('give') && !sworn) for (const a of al) {
        if (a.items.length >= D.CFG.carry || (B.W[a.i] > 0.6)) continue;
        for (const r of h.items) if (!r.cursed) {
          const mine = signsOf(h).filter((_, i) => h.items[i] !== r), helps = !signsOf(a).includes(r.s) && (h.items.length - a.items.length >= 2 || (a.items.length === 0 && h.items.length > 1));
          if (helps && mine.length) return 'give';
          if (al.length >= 2) { const now = [h, ...al].map(signsOf), then = [mine, ...al.map(o => o === a ? [...signsOf(o), r.s] : signsOf(o))]; if (!covers(now) && covers(then)) return 'give'; }
        }
      }
      const co = G.company(), able = covers(co.map(signsOf));
      const bar = left > 8 ? 0.6 : left > 6 ? 0.45 : left > 4 ? 0.3 : 0;
      const ready = cor && able && conf >= bar && (S.visions.length === 0 || conf >= 0.75 || left <= 7);
      if (ids.has('question') && !sworn && (conf >= bar)) return 'question';
      if (strikes.length && (h.vigor > 2 || (G.held() && G.doorReady(h)) || S.claims.some(c => c.by === S.exposed && !c.proof) || G.fight(h).auto > 1)) return strikes[0];
      if (ready) {
        const go = toward(cor.x, cor.y);
        if (go) return (G.dist(h.x, h.y).get(cor.x + ',' + cor.y) > 6 && use('teleport')) || go;
        if (G.tileOf(h) === cor) {
          if (use('summon') && al.length < 2) return use('summon');
          return 'end';
        }
      }
      if (ids.has('bloodgift') && h.vigor > 3 && al.some(a => a.max - a.vigor >= 2)) return 'bloodgift';
      if (ids.has('tend') && (h.vigor <= 1 || al.some(a => a.vigor <= 1))) return 'tend';
      const d = G.dist(h.x, h.y); let goal = null, bv = 0.2;
      for (const t of S.map) {
        const k = d.get(t.x + ',' + t.y); if (k === undefined) continue;
        const pals = al.length && k === 0 ? 0 : S.heroes.filter(o => o !== h && !G.isFoe(o) && o.x === t.x && o.y === t.y).length;
        const v = questValue(G, h, t) - Math.ceil(k / D.CFG.ride) * 1.1 + pals * 0.5;
        if (v > bv && questValue(G, h, t) > 0) { bv = v; goal = { t, quest: true }; }
        if (S.stack.length) for (const [x, y] of G.adjacent(t.x, t.y)) if (!G.at(x, y)) { const w = (cor ? 2 : 3.6) - (Math.ceil(k / D.CFG.ride) + 1) * 0.9 + rand() * 0.4; if (w > bv) { bv = w; goal = { t, x, y }; } }
      }
      if (!goal) return 'end';
      if (h.x === goal.t.x && h.y === goal.t.y) { const id = goal.quest ? 'quest' : `ride:${goal.x},${goal.y}`; return ids.has(id) ? id : ids.has('quest') ? 'quest' : 'end'; }
      return toward(goal.t.x, goal.t.y) || (ids.has('quest') && questValue(G, h, G.tileOf(h)) > 1.5 ? 'quest' : 'end');
    }

    return function bot(req, G) {
      const S = G.S, h = S.heroes[req.player], sworn = h.i === S.sworn, open = req.options.filter(o => !o.disabled), ids = open.map(o => o.id);
      const item = o => { const r = D.ITEMS.find(i => i.name === o.label) || D.ITEMS.find(i => i.id === o.id); return (r.n || 1) + (r.use || r.flag ? 0.5 : 0) - (r.cursed ? 0.8 : 0) + (signsOf(h).includes(r.s) ? 0 : 1); };
      switch (req.kind) {
        case 'action': return action(req, G, h);
        case 'secret': return 'ok';
        case 'rest': {
          if (sworn) return 'h' + any(S.heroes.filter(o => o.vigor < o.max || o === h)).i;
          const W = beliefs(G, h).W; // rest the weary, or the one you would rather not have on watch
          return 'h' + S.heroes.map(o => ({ i: o.i, v: (o.max - o.vigor) * 0.28 + (o === h ? 0 : Math.max(0, W[o.i] - 0.33) * 2) + rand() * 0.05 })).sort((a, b) => b.v - a.v)[0].i;
        }
        case 'watch': {
          if (!sworn) return 'stand';
          // Break the watch only when somebody else on it could be blamed, and not when the finger already points here.
          const others = S.heroes.filter(o => o !== h && o.i !== S.resting), cover = others.reduce((n, o) => n + o.max - o.vigor, 0) + (h.max - h.vigor) * 0.7;
          const heat = S.nights.filter(n => !n.ok && n.watch.some(w => w.i === h.i)).length - S.nights.filter(n => !n.ok).length * 0.6;
          return chance(Math.min(0.75, 0.08 + cover * 0.16 - heat * 0.12)) ? 'dark' : 'stand';
        }
        case 'claim': {
          const honest = 'q' + req.truth; if (!sworn) return honest;
          const t = 'q' + S.truth; return !S.claims.some(c => c.q === S.truth) && ids.includes(t) && chance(0.85) ? t : honest;
        }
        case 'trial': return open.filter(o => o.id !== 'no').sort((a, b) => (b.riddle ? 0.55 : b.p) - (a.riddle ? 0.55 : a.p))[0].id;
        case 'riddle': return chance(0.35 + 0.08 * h.candle) ? 'a1' : any(ids);
        case 'pay': return h.vigor > 2 || sworn || chance(0.5) ? 'yes' : 'no';
        case 'level': return any(ids);
        case 'keep': return open.slice().sort((a, b) => item(b) - item(a))[0].id;
        case 'drop': return open.slice().sort((a, b) => item(a) - item(b))[0].id;
        case 'track': case 'scry': {
          const c = ids.includes('corbenic'), holy = ids.find(i => D.TILES.find(t => t.id === i).kind === 'holy');
          if (sworn) return ids.find(i => i !== 'corbenic' && i !== holy) || ids[0]; return c ? 'corbenic' : holy || any(ids);
        }
        case 'summon': return 'yes';
        case 'spoils': return G.isFoe(h) ? (S.heroes[req.victim].vigor <= 2 && chance(0.5) ? 'hurt' : ids[1] || 'hurt') : (G.held() && 'away') || (D.CFG.wasteMax - S.waste > 3 && ids.find(i => i[0] === 'c')) || ids[0];
        case 'bleed': { const o = G.company().slice().sort((a, b) => b.vigor - a.vigor)[0]; return o.vigor > 1 ? 'h' + o.i : 'no'; }
        case 'yield': return beliefs(G, h).W[req.asker] > 0.5 || (sworn && chance(0.5)) || (!sworn && h.items.length === 1 && chance(0.6)) ? 'no' : 'yes';
        case 'vote': {
          if (sworn) return chance(0.6) ? 'yes' : 'no';
          const W = beliefs(G, h).W, w = W[req.accused] || 0, by = W[req.accuser] || 0;
          return w >= 0.5 || (w >= 0.34 && w > by && chance(0.5)) ? 'yes' : 'no';
        }
        case 'question': { if (sworn) return 'no'; const q = 'q' + best(beliefs(G, h).T); return ids.includes(q) ? q : 'no'; }
        case 'door': {
          const ok = sworn ? req.q !== S.truth : beliefs(G, h).T[req.q] >= 0.08; if (!ok) return 'no';
          const cost = o => { const r = h.items[+o.id.slice(1)]; return (r.n || 1) + (r.use ? 0.5 : 0) + (r.flag && !r.cursed ? 0.3 : 0); };
          return open.filter(o => o.id !== 'no').sort((a, c) => cost(a) - cost(c))[0].id;
        }
        case 'target': {
          const W = () => beliefs(G, h).W;
          if (req.why === 'heal') return ids.slice().sort((a, b) => S.heroes[+a[1]].vigor - S.heroes[+b[1]].vigor)[0];
          if (req.why === 'accuse') { const id = 'h' + best(W()); return ids.includes(id) ? id : 'no'; }
          if (req.why === 'licence') { const w = W(); return ids.slice().sort((a, b) => w[+b.split(',')[1]] - w[+a.split(',')[1]])[0]; }
          if (req.why === 'gift') { const w = W(); return sworn ? 'h' + h.i : ids.slice().sort((a, b) => S.heroes[+a[1]].items.length + w[+a[1]] * 3 - S.heroes[+b[1]].items.length - w[+b[1]] * 3)[0]; }
          if (req.why === 'teleport') { const c = S.map.find(t => t.id === 'corbenic'), id = c && `t${c.x},${c.y}`; return ids.includes(id) ? id : any(ids); }
          if (req.why === 'give') {
            const al = G.allies(h), now = [h, ...al].map(signsOf);
            const score = id => { const [i, a] = id.slice(1).split(',').map(Number), r = h.items[i], o = S.heroes[a], mine = h.items.filter(x => x !== r).map(x => x.s);
              const then = [mine, ...al.map(x => x === o ? [...signsOf(x), r.s] : signsOf(x))];
              return (covers(then) && !covers(now) ? 5 : 0) + (signsOf(o).includes(r.s) ? 0 : 2) + (mine.includes(r.s) ? 1 : 0) - o.items.length - beliefs(G, h).W[a]; };
            return ids.filter(i => i !== 'no').sort((a, b) => score(b) - score(a))[0] || 'no';
          }
          return any(ids);
        }
        default: return any(ids);
      }
    };
  }
  const B = { makeBot, beliefs };
  if (node) module.exports = B; else root.WK_BOTS = B;
})(typeof self !== 'undefined' ? self : this);
