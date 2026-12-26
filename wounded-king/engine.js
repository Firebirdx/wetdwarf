// Rules engine. No DOM. Every decision goes through io.choose(request, game) and every
// decision is recorded, so a saved game is just { seed, seats, choices } replayed.
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : root.WK_DATA;
  const { CFG } = D;
  const byId = (list, id) => list.find(x => x.id === id);
  const Qtext = i => D.QUESTIONS[i].text;
  class Over extends Error {}
  class Abandoned extends Error {}
  const HOME = { x: 3, y: 2 };

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  // Chance of at least `need` successes on `dice` dice (4+ succeeds).
  function odds(dice, need) {
    if (need <= 0) return 1;
    let p = 0, c = 1;
    for (let k = 0; k <= dice; k++) { if (k >= need) p += c; c = c * (dice - k) / (k + 1); }
    return p / 2 ** dice;
  }
  const hits = dice => dice.filter(v => v > 3).length;

  class Game {
    // seats: [{ hero, name, bot }] x4.  io: { choose(req, game), show(note, game), save(game) }
    constructor({ seats, seed, choices = [], io }) {
      this.io = io; this.seed = seed; this.seats = seats; this.replay = choices.slice(); this.choices = []; this.dead = false;
      this.rand = rng(seed);
      const S = this.S = {
        round: 0, waste: 0, log: [], claims: [], nights: [], struck: [], accusations: [],
        over: null, exposed: null, active: null, omen: null, leader: null, resting: null,
        tally: {}, stats: { trials: 0, won: 0, falls: 0, asks: 0, refused: 0, bouts: 0, steals: 0, items: 0, given: 0, barred: 0, driven: 0 },
      };
      S.heroes = seats.map((s, i) => {
        const h = byId(D.HEROES, s.hero);
        return { i, id: h.id, def: h, name: h.name, player: s.name, bot: !!s.bot, sword: h.sword, candle: h.candle, cup: h.cup,
          max: CFG.vigor, vigor: CFG.vigor, renown: 0, level: 1, gained: [], deedUsed: false, items: [], x: HOME.x, y: HOME.y, actions: 0, saw: [], knows: {}, once: {} };
      });
      S.sworn = this.int(4);
      S.truth = this.int(D.QUESTIONS.length);
      S.visions = this.shuffle(D.QUESTIONS.map((_, i) => i).filter(i => i !== S.truth)).slice(0, CFG.visions);
      S.map = [];
      this.place(this.newTile('camelot'), HOME.x, HOME.y);
      S.stack = this.stackTiles();
      S.fortune = this.shuffle([...D.ITEMS.map(r => 'i:' + r.id), ...D.ENCOUNTERS.map(e => 'e:' + e.id)]);
      S.events = [1, 2, 3].flatMap(act => this.shuffle(D.EVENTS.filter(e => e.act === act).map(e => e.id)).slice(0, CFG.perAct[act - 1]));
      S.riddles = this.shuffle(D.RIDDLES.map((_, i) => i));
    }

    // ---- helpers
    int(n) { return Math.floor(this.rand() * n); }
    pick(a) { return a[this.int(a.length)]; }
    shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    // Like the omens, the tiles are dealt in bands so that visions arrive over days and Corbenic is never first.
    stackTiles() {
      const holy = this.shuffle(D.TILES.filter(t => t.kind === 'holy').map(t => t.id)), other = this.shuffle(D.TILES.filter(t => t.kind === 'trial' || t.kind === 'wild').map(t => t.id));
      return CFG.tileBands.flatMap(b => this.shuffle([...holy.splice(0, b.holy), ...other.splice(0, b.other), ...(b.corbenic ? ['corbenic'] : [])]));
    }
    newTile(id) { return { id, def: byId(D.TILES, id), done: false, withered: false }; }
    place(t, x, y) { t.x = x; t.y = y; this.S.map.push(t); return t; }
    at(x, y) { return this.S.map.find(t => t.x === x && t.y === y); }
    tileOf(h) { return this.at(h.x, h.y); }
    isFoe(h) { return this.S.exposed === h.i; }
    here(h) { return this.S.heroes.filter(o => o !== h && o.x === h.x && o.y === h.y); }
    allies(h) { return this.here(h).filter(o => !this.isFoe(o)); }
    company() { return this.S.heroes.filter(h => !this.isFoe(h)); }
    has(h, flag) { return h.def.trait.flag === flag || (h.gained.includes('power') && h.def.power.flag === flag) || h.items.some(r => r.flag === flag); }
    adjacent(x, y) { return [[x, y - 1], [x + 1, y], [x, y + 1], [x - 1, y]].filter(([a, b]) => a >= 0 && b >= 0 && a < CFG.cols && b < CFG.rows); }
    dist(ax, ay) { // steps over explored tiles from a point
      const d = new Map([[ax + ',' + ay, 0]]), q = [[ax, ay]];
      while (q.length) { const [x, y] = q.shift(); for (const [a, b] of this.adjacent(x, y)) if (this.at(a, b) && !d.has(a + ',' + b)) { d.set(a + ',' + b, d.get(x + ',' + y) + 1); q.push([a, b]); } }
      return d;
    }
    log(text, tone) { this.S.log.push({ round: this.S.round, text, tone }); }
    act() { const [a, b] = CFG.perAct, r = this.S.round; return r <= a ? 1 : r <= a + b ? 2 : 3; }
    worth(h, item, sign) { return item.s !== sign ? 0 : (item.n || 1) + (sign === 'candle' && this.has(h, 'double') ? 1 : 0); }

    // What a hero brings to a sign: sure successes from their own items, and dice.
    strength(h, sign, { bout = false } = {}) {
      if (bout && this.isFoe(h)) return { sign, n: CFG.betrayerDice, parts: [`Klingsor’s strength ${CFG.betrayerDice}`], auto: h.items.reduce((t, r) => t + this.worth(h, r, sign), 0), from: h.items.filter(r => r.s === sign) };
      const one = s => {
        const parts = [`${D.STATS[s].name} ${h[s]}`]; let n = h[s];
        if (this.has(h, 'noon') && !h.once.noon && this.S.active === h.i) { n++; parts.push('morning sun 1'); }
        for (const o of this.allies(h)) if (!this.isFoe(h)) { const k = this.has(o, 'lend') ? 2 : 1; n += k; parts.push(`${o.name} ${k}`); }
        const from = h.items.filter(r => r.s === s);
        return { sign: s, n, parts, auto: from.reduce((t, r) => t + this.worth(h, r, s), 0), from };
      };
      const a = one(sign);
      if (!bout && sign !== 'candle' && this.has(h, 'witfor') && !h.once.witfor) { const b = one('candle'); if (b.auto + b.n / 2 > a.auto + a.n / 2) return b; }
      return a;
    }
    roll(n) { return Array.from({ length: n }, () => 1 + this.int(6)); }

    // ---- talking to players
    async ask(h, req) {
      if (this.dead) throw new Abandoned();
      req.player = h.i;
      let id;
      if (this.replay.length) id = this.replay.shift();
      else { id = await this.io.choose(req, this); if (this.dead) throw new Abandoned(); }
      if (!req.options.some(o => o.id === id && !o.disabled)) throw new Error(`Bad choice ${id} for ${req.kind}`);
      this.choices.push(id);
      if (!this.replay.length && this.io.save) this.io.save(this);
      return id;
    }
    async show(note) { if (this.dead) throw new Abandoned(); if (!this.replay.length && this.io.show) await this.io.show(note, this); }
    secret(h, title, text, extra = {}) { return this.ask(h, { kind: 'secret', private: true, title, text, options: [{ id: 'ok', label: 'I have seen it' }], ...extra }); }

    // ---- effects
    tally(k, n) { const t = this.S.tally; t[k] = (t[k] || 0) + n; } // what moved the Waste, for the ending
    async waste(n, why) {
      const S = this.S;
      if (n < 0) { const k = Math.min(S.waste, -n); S.waste -= k; this.tally('healed', k); const land = this.turnLand(k, false); if (k) this.log(`${why}: the Waste falls by ${k}.${land}`, 'good'); return; }
      this.tally(why === 'Night passes' ? 'nights' : why === 'The wrong Question' ? 'asked' : why === 'A loyal hero condemned' ? 'condemned' : why.endsWith(' fell') ? 'falls' : 'omens', Math.min(n, CFG.wasteMax - S.waste));
      S.waste = Math.min(CFG.wasteMax, S.waste + n);
      this.log(`${why}: the Waste rises by ${n}.${this.turnLand(n, true)}`, 'bad');
      if (S.waste >= CFG.wasteMax) this.lose();
    }
    lose() { const b = this.S.heroes[this.S.sworn]; this.end('betrayer', D.ENDINGS[this.S.exposed === null ? 'lostHidden' : 'lostExposed'].replaceAll('{b}', b.name)); }
    canSearch(h, t) { return t.def.kind === 'wild' && t.searched !== this.S.round && (!t.withered || this.has(h, 'research')); }
    canWither(t) { return !t.withered && t.def.kind !== 'home' && t.def.kind !== 'grail'; }
    turnLand(n, dead) { // random land withers or blooms; returns words for the log
      const names = [];
      for (let k = 0; k < n; k++) { const pool = this.S.map.filter(t => dead ? this.canWither(t) : t.withered); if (pool.length) { const t = this.pick(pool); t.withered = dead; names.push(t.def.name); } }
      return names.length ? ` ${names.join(', ')} ${dead ? 'wither' : 'bloom'}${names.length > 1 ? '' : 's'}${dead ? '' : ' again'}.` : '';
    }
    heal(h, n) { const v = Math.min(h.max, h.vigor + n) - h.vigor; h.vigor += v; if (v) this.log(`${h.name} recovers ${v} Vigor.`, 'good'); }
    async wound(h, n, why, shared) {
      if (n > 0 && this.has(h, 'armour') && !h.once.armour) { h.once.armour = true; n--; this.log(`${h.name} shrugs off a wound.`); }
      if (n > 1 && this.has(h, 'scabbard')) n = 1;
      if (n <= 0) return;
      const drinkers = shared || this.isFoe(h) ? [] : this.allies(h).filter(o => o.items.some(r => r.flag === 'tristan'));
      h.vigor -= n; this.log(`${h.name} loses ${n} Vigor${why ? ' (' + why + ')' : ''}.`, 'bad');
      if (h.vigor <= 0) await this.fall(h);
      for (const o of drinkers) await this.wound(o, 1, 'Tristan’s cup', true);
    }
    async fall(h) {
      if (this.has(h, 'undying') && !h.usedGirdle) { h.usedGirdle = true; h.vigor = 2; this.log(`The green girdle holds: ${h.name} stands back up.`, 'good'); return; }
      const S = this.S; S.stats.falls++; h.vigor = h.max; h.actions = 0; h.once.fell = true;
      h.x = HOME.x; h.y = HOME.y;
      this.log(`${h.name} falls, and is carried back to Camelot.`, 'bad');
      await this.show({ kind: 'fall', title: `${h.name} falls`, text: 'Carried home to Camelot, to rise again with full Vigor. The land feels it: the Waste rises by 1.', hero: h.i });
      await this.waste(1, `${h.name} fell`);
    }
    async renown(h, n) {
      if (this.isFoe(h)) return;
      h.renown += n;
      while (h.level < 3 && h.renown >= CFG.levels[h.level - 1]) {
        h.level++; const P = h.def.power, L = h.def.deed; let got;
        if (h.level === 2) got = await this.ask(h, { kind: 'level', title: `${h.name} reaches level 2`, text: 'The tale grows. Choose one now. The other comes at level 3.', options: [{ id: 'power', label: P.name, hint: 'Lasting power. ' + P.text }, { id: 'deed', label: L.name, hint: 'Once only, on your turn. ' + L.text }] });
        else got = h.gained[0] === 'power' ? 'deed' : 'power';
        h.gained.push(got); this.log(`${h.name} is level ${h.level}: ${h.def[got].name}.`, 'good');
        if (h.level === 3) await this.show({ kind: 'note', title: `${h.name} reaches level 3`, text: `${h.def[got].name}. ${h.def[got].text}`, hero: h.i });
      }
    }
    drawItem() { const i = this.S.fortune.findIndex(c => c[0] === 'i'); return i < 0 ? null : byId(D.ITEMS, this.S.fortune.splice(i, 1)[0].slice(2)); }
    async gainItem(h) {
      let r = this.drawItem(); if (!r) { this.log('There is nothing left to find.'); return this.renown(h, 1); }
      if (this.has(h, 'bargain')) {
        const other = this.drawItem();
        if (other) {
          const id = await this.ask(h, { kind: 'keep', title: 'Hard bargain', text: 'Two things are on offer. Take one.', items: [r.id, other.id], options: [r, other].map(x => ({ id: x.id, label: x.name, hint: this.itemText(x), sign: x.s })) });
          const back = id === r.id ? other : r; r = id === r.id ? r : other; this.S.fortune.push('i:' + back.id);
        }
      }
      this.S.stats.items++; h.items.push(r); this.log(`${h.name} finds ${r.name}.`, 'item');
      await this.show({ kind: 'item', title: r.name, text: r.flavour, item: r.id, hero: h.i });
      if (h.items.length > CFG.carry) {
        const id = await this.ask(h, { kind: 'drop', title: `${h.name} can carry only ${CFG.carry}`, text: 'Leave one behind. It goes to the bottom of the deck.', options: h.items.map((x, i) => ({ id: 'd' + i, label: x.name, hint: this.itemText(x), sign: x.s })) });
        const gone = h.items.splice(+id.slice(1), 1)[0]; this.S.fortune.push('i:' + gone.id); this.log(`${h.name} leaves ${gone.name} behind.`);
      }
    }
    itemText(r) { const n = r.n || 1; return `${n > 1 ? n + ' ' : ''}${D.STATS[r.s].name}${n > 1 ? 's' : ''}. ${r.text || ''}`.trim(); }

    strikeOut(q) { const S = this.S; if (S.struck.includes(q)) return; S.struck.push(q); if (!S.claims.some(c => c.q === q)) S.visions = S.visions.filter(v => v !== q); /* a claimed one stays, or the falling count would prove a lie */ this.log(`It is certain: “${Qtext(q)}” is not the Question.`, 'good'); }
    async strike() { // one false Question is struck out for everyone, preferring news to the table
      const S = this.S, pool = [...D.QUESTIONS.keys()].filter(i => i !== S.truth && !S.struck.includes(i));
      if (!pool.length) return this.waste(-1, 'A grace unlooked for');
      const fresh = pool.filter(i => !S.claims.some(c => c.q === i)), q = this.pick(fresh.length ? fresh : pool);
      this.strikeOut(q);
      await this.show({ kind: 'strike', title: 'A Question is struck out', text: `“${Qtext(q)}” is not the Question. This is certain.`, q });
    }

    async fx(list, h, why) {
      for (const e of list) {
        const [k, raw] = e.split(':'), n = +raw || 0, co = this.company();
        if (k === 'renown') { this.log(`${h.name} gains ${n} Renown.`, 'good'); await this.renown(h, n); }
        else if (k === 'renownAll') { this.log(`The company gains ${n} Renown each.`, 'good'); for (const o of co) await this.renown(o, n); }
        else if (k === 'heal') this.heal(h, n);
        else if (k === 'healAll') co.forEach(o => this.heal(o, n));
        else if (k === 'wound') await this.wound(h, n, why);
        else if (k === 'woundAll') { for (const o of co) await this.wound(o, n, why, true); }
        else if (k === 'waste') await this.waste(n, why);
        else if (k === 'item') await this.gainItem(h);
        else if (k === 'itemTo') {
          const L = this.S.heroes[this.S.leader];
          const id = await this.ask(L, { kind: 'target', why: 'gift', title: 'Something is found in the night', text: `${L.name} leads today, and decides who carries it.`, options: co.map(o => ({ id: 'h' + o.i, label: o.name, hint: `Carries ${o.items.length} of ${CFG.carry}` })) });
          await this.gainItem(this.S.heroes[+id[1]]);
        }
        else if (k === 'loseItem') { const o = co.filter(o => o.items.length); if (o.length) { const v = this.pick(o), r = v.items.splice(this.int(v.items.length), 1)[0]; this.S.fortune.push('i:' + r.id); this.log(`${v.name} loses ${r.name}.`, 'bad'); } else this.log('There was nothing to steal.'); }
        else if (k === 'scatter') { for (const o of co) { const a = this.adjacent(o.x, o.y).filter(([x, y]) => this.at(x, y)); if (a.length) [o.x, o.y] = this.pick(a); } this.log('The company is scattered.', 'bad'); }
        else if (k === 'scout') await this.scout();
        else if (k === 'vision') await this.vision(h);
        else if (k === 'strike') await this.strike();
        else if (k === 'proof') await this.proof();
        else throw new Error('Unknown effect ' + e);
      }
    }
    async scout() { // a free tile is revealed beside the map
      const spots = []; for (const t of this.S.map) for (const [x, y] of this.adjacent(t.x, t.y)) if (!this.at(x, y)) spots.push([x, y]);
      if (!spots.length || !this.S.stack.length) return;
      const [x, y] = this.pick(spots), t = this.place(this.newTile(this.S.stack.shift()), x, y);
      this.log(`A new place is sighted: ${t.def.name}.`, 'good');
      await this.show({ kind: 'tile', title: t.def.name, text: t.def.text, tile: t.id });
    }
    async proof() {
      const S = this.S, n = S.claims.length, lies = S.claims.filter(c => c.q !== c.truth).length;
      if (!n) { this.log('The Siege Perilous has been told nothing yet.'); return this.waste(-1, 'The Siege Perilous rests'); }
      S.counted = { upto: n, lies, round: S.round };
      if (!lies || lies === n) for (const c of S.claims) c.proof = lies ? 'false' : 'honest';
      const said = lies ? `${lies === 1 ? 'one lie' : lies + ' lies'} in ${n === 1 ? 'one vision' : n + ' visions'}` : 'no lies yet';
      this.log(`The Siege Perilous has heard ${said}.`, 'claim');
      await this.show({ kind: 'proof', title: `It has heard ${said}`, text: lies ? 'It does not say whose.' : 'Every vision reported so far was reported truly.' });
    }

    // ---- the heart of the game: a private vision and a public claim
    async vision(h) {
      const S = this.S;
      if (!S.visions.length) { await this.show({ kind: 'note', title: 'No visions remain', text: 'But something has been left on the altar.' }); return this.gainItem(h); }
      const q = S.visions.pop(); h.saw.push(q);
      await this.secret(h, 'You alone are shown', `The Question is not “${Qtext(q)}”`, { vision: q });
      const said = await this.ask(h, { kind: 'claim', title: `${h.name}, tell the company`, text: 'Which Question did the vision rule out? You may say whatever you like.', truth: q,
        options: D.QUESTIONS.map((Q, i) => ({ id: 'q' + i, label: `It is not “${Q.text}”`, disabled: S.struck.includes(i) })) });
      const c = { by: h.i, q: +said[1], truth: q, round: S.round };
      const clash = S.claims.filter(o => o.q === c.q && o.by !== h.i); S.claims.push(c);
      this.log(`${h.name} says the Question is not “${Qtext(c.q)}”.`, 'claim');
      await this.show({ kind: 'claimed', title: `${h.name} speaks`, text: `“It is not ‘${Qtext(c.q)}’”` + (clash.length ? ` But ${this.S.heroes[clash[0].by].name} already claimed that vision, and there is only one of each. One of them is lying.` : ''), hero: h.i });
    }

    // ---- trials
    async trial(h, card, tile) {
      const S = this.S, helpers = this.allies(h), reward = card.win || [S.visions.length ? 'vision' : 'item'], penalty = card.lose || ['wound:1'];
      const opts = card.opts.map((o, i) => {
        if (o.s === 'riddle') return { id: 'o' + i, label: o.t, hint: 'A riddle. Everyone may help.', riddle: true };
        const d = this.strength(h, o.s), left = Math.max(0, o.n - d.auto);
        return { id: 'o' + i, label: o.t, sign: d.sign, asked: o.s, need: o.n, auto: d.auto, dice: d.n, from: d.from.map(r => r.name), parts: d.parts, p: h.sure ? 1 : odds(d.n, left) };
      });
      if (tile && tile.def === card) opts.push({ id: 'no', label: 'Not now', hint: 'Keep your action' }); // an encounter must be faced
      const id = await this.ask(h, { kind: 'trial', title: card.name, text: card.text, card: card.id, reward, penalty, options: opts });
      if (id === 'no') return 'no';
      const o = card.opts[+id[1]]; let win; S.stats.trials++;
      if (h.sure) { h.sure = false; win = true; await this.show({ kind: 'note', title: 'The Grail Knight', text: `${h.name} does not even slow down. The trial is won.` }); }
      else if (o.s === 'riddle') {
        if (!S.riddles.length) S.riddles = this.shuffle([...D.RIDDLES.keys()]);
        const r = D.RIDDLES[S.riddles.pop()];
        const a = await this.ask(h, { kind: 'riddle', title: 'A riddle', text: r[0], options: this.shuffle([1, 2, 3, 4]).map(k => ({ id: 'a' + k, label: r[k] })) });
        win = a === 'a1';
        await this.show({ kind: 'note', title: win ? 'Rightly answered' : 'Wrong', text: `The answer: ${r[1].toLowerCase()}.` });
      } else {
        const d = this.strength(h, o.s), left = Math.max(0, o.n - d.auto);
        if (d.sign !== o.s) h.once.witfor = true;
        let dice = left ? this.roll(d.n) : [], note = d.from.length ? `${d.from.map(r => r.name).join(', ')}: ${d.auto}. ` : '';
        if (hits(dice) < left && d.sign === 'cup' && this.has(h, 'rerollCup') && !h.once.rerollCup) { h.once.rerollCup = true; dice = this.roll(d.n); note += 'Guileless: rolled again. '; }
        win = hits(dice) >= left;
        if (!win && hits(dice) === left - 1 && this.has(h, 'bloodprice') && h.vigor > 1) {
          if (await this.ask(h, { kind: 'pay', title: 'One success short', text: `${card.name}: ${hits(dice) + d.auto} of ${o.n}. Pay the blood price?`, dice, options: [{ id: 'yes', label: 'Lose 1 Vigor and win' }, { id: 'no', label: 'Accept the failure' }] }) === 'yes') { win = true; h.vigor--; note += 'The blood price is paid. '; this.log(`${h.name} pays the blood price.`); }
        }
        await this.show({ kind: 'roll', title: win ? 'The trial is won' : 'The trial is lost', text: `${card.name}: needed ${o.n}. ${note}${dice.length ? `The dice gave ${hits(dice)}.` : 'No need to roll.'}`, dice, win, hero: h.i });
      }
      h.once.noon = true;
      this.log(`${h.name} ${win ? 'wins' : 'fails'}: ${card.name}.`, win ? 'good' : 'bad');
      if (win) {
        S.stats.won++; if (tile && tile.def === card) tile.done = true;
        for (const a of [h, ...helpers]) await this.renown(a, 1);
        await this.fx(reward, h, card.name);
      } else {
        if (this.has(h, 'balin')) for (const a of helpers) await this.wound(a, 1, 'Balin’s sword');
        await this.fx(penalty, h, card.name);
      }
      return win;
    }
    async quest(h) {
      const t = this.tileOf(h), S = this.S;
      if (t.def.kind !== 'wild') return this.trial(h, t.def, t);
      t.searched = S.round;
      const c = S.fortune.shift(); if (!c) { this.log('Nothing is left to find.'); return; }
      if (c[0] === 'i') { S.fortune.unshift(c); return this.gainItem(h); }
      S.fortune.push(c); // encounters go to the bottom
      return this.trial(h, byId(D.ENCOUNTERS, c.slice(2)), t);
    }

    // ---- moving
    async ride(h, x, y) {
      if (this.at(x, y)) { h.x = x; h.y = y; return; }
      const S = this.S; let id = S.stack.shift(); h.once.found = true;
      if (this.has(h, 'seer') && S.stack.length) {
        const two = [id, S.stack.shift()];
        id = await this.ask(h, { kind: 'track', title: 'Tracker', text: 'Two trails. Which one do you follow?', options: two.map(i => ({ id: i, label: byId(D.TILES, i).name, hint: byId(D.TILES, i).text })) });
        S.stack.splice(1 + this.int(3), 0, two.find(i => i !== id));
      }
      const t = this.place(this.newTile(id), x, y); h.x = x; h.y = y;
      this.log(`${h.name} discovers ${t.def.name}.`);
      await this.show({ kind: 'tile', title: t.def.name, text: t.def.text, tile: t.id, hero: h.i, find: t.def.find });
      if (t.def.find) await this.fx(t.def.find, h, t.def.name);
    }

    // ---- betrayal
    async expose(h, how) {
      const S = this.S; if (S.exposed !== null) return;
      S.exposed = h.i; S.exposedOn = S.round; S.exposedHow = how;
      const lost = h.items.splice(0); for (const r of lost) S.fortune.push('i:' + r.id);
      if (S.resting === h.i) S.resting = null;
      if (S.leader === h.i) S.leader = (h.i + 1) % 4; // seating order for the rest of the day is kept in play()
      this.log(`${h.name} is the betrayer, sworn to Klingsor!`, 'bad');
      if (lost.length) this.log(`Scattered, to be found again by searching: ${lost.map(r => r.name).join(', ')}.`, 'item');
      if (how === 'accused') { h.x = HOME.x; h.y = HOME.y; h.actions = 0; }
      S.pounce = how !== 'choice'; // caught, they strike back as soon as this turn ends
      const text = { accused: 'Named before the whole company, and it is true. The betrayer is driven back to Camelot’s gate.', choice: 'The cloak comes off, and there was never a friend beneath it.', question: 'The wrong Question rings through the hall, and one of you is smiling.' }[how];
      const lies = S.claims.filter(c => c.by === h.i).length;
      await this.show({ kind: 'expose', title: `${h.name} is the betrayer`, text, bargain: D.BARGAINS[h.id], strength: `Their items are scattered, to be found again by searching. But Klingsor’s strength is theirs: they cannot be killed, and they roll ${CFG.betrayerDice} dice in every bout.${S.pounce ? ' They act as soon as this turn ends, and after that in their usual place.' : ''}`, after: lies ? `Now think again about ${lies > 1 ? 'everything' : 'what'} ${h.name} claimed to see.` : '', hero: h.i });
    }
    async accuse(h, o) {
      const S = this.S, voters = this.company().filter(v => v !== h && v !== o), votes = [h.i];
      for (const v of voters) if (await this.ask(v, { kind: 'vote', title: `${h.name} accuses ${o.name}`, text: `${v.name}, do you believe it? ${CFG.verdict === 3 ? 'All of you must agree to condemn.' : 'One more voice condemns.'} If ${o.name} is loyal, the Waste rises by ${CFG.falseAccusation}.`, accused: o.i, accuser: h.i, options: [{ id: 'yes', label: `${o.name} is the betrayer` }, { id: 'no', label: `I trust ${o.name}` }] }) === 'yes') votes.push(v.i);
      const passed = votes.length >= CFG.verdict; S.accusations.push({ by: h.i, of: o.i, votes, passed, guilty: passed ? o.i === S.sworn : null });
      if (!passed) { this.log(`${h.name} accuses ${o.name}, and nobody agrees.`, 'claim'); return this.show({ kind: 'note', title: 'The accusation fails', text: `Nobody stands with ${h.name}. The company rides on, a little further apart.` }); }
      this.log(`The company condemns ${o.name}.`, 'claim');
      if (o.i === S.sworn) return this.expose(o, 'accused');
      await this.show({ kind: 'note', title: `${o.name} was loyal`, text: `The company has turned on a true friend. The Waste rises by ${CFG.falseAccusation}.`, hero: o.i });
      await this.waste(CFG.falseAccusation, 'A loyal hero condemned');
    }
    fight(h) { // the betrayer has Klingsor's dice; anyone else fights with their strongest sign, companions helping
      if (this.isFoe(h)) return this.strength(h, 'sword', { bout: true });
      return Object.keys(D.STATS).map(s => this.strength(h, s, { bout: true })).sort((a, b) => b.auto + b.n / 2 - a.auto - a.n / 2)[0];
    }
    boutOdds(h, o) { // the chance that h beats o, in words
      const a = this.fight(h), b = this.fight(o), at = (f, k) => odds(f.n, k - f.auto) - odds(f.n, k + 1 - f.auto); let win = 0, tie = 0;
      if (h.sureBout) return 'You cannot lose';
      for (let k = 0; k <= b.n + b.auto; k++) { win += at(b, k) * odds(a.n, k + 1 - a.auto); tie += at(b, k) * at(a, k); }
      return `${Math.round(win * 100)}% to win, ${Math.round((1 - win - tie) * 100)}% to lose`;
    }
    async bout(h, o) {
      const S = this.S; S.stats.bouts++; h.once.bout = true;
      const a = this.fight(h), b = this.fight(o);
      const ra = this.roll(a.n), rb = this.roll(b.n), ha = h.sureBout ? 99 : hits(ra) + a.auto, hb = hits(rb) + b.auto;
      h.once.noon = true;
      const win = ha > hb ? h : hb > ha ? o : null, lose = win === h ? o : h;
      await this.show({ kind: 'bout', title: win ? `${win.name} wins the bout` : 'Neither gives ground', text: h.sureBout ? 'The bleeding lance does not miss.' : `${h.name} ${ha}, ${o.name} ${hb}.`, dice: ra, dice2: rb, names: [h.name, o.name], signs: [h, o].map((v, i) => this.isFoe(v) ? null : [a, b][i].sign), sure: [a.auto, b.auto], win: win ? win.i : null });
      h.sureBout = false;
      this.log(win ? `${win.name} beats ${lose.name} in a bout.` : `${h.name} and ${o.name} fight to a standstill.`, win ? (this.isFoe(win) ? 'bad' : 'good') : '');
      if (!win) return;
      const takes = win.items.length < CFG.carry ? lose.items.map((r, i) => ({ id: 't' + i, label: `Take ${r.name}`, hint: this.itemText(r), sign: r.s })) : [];
      const lies = this.isFoe(lose) ? S.claims.map((c, i) => ({ c, i })).filter(({ c }) => c.by === lose.i && !c.proof && !S.struck.includes(c.q)) : [];
      const confess = lies.map(({ c, i }) => ({ id: 'c' + i, label: 'Make them confess', hint: `Was it true that the Question is not “${Qtext(c.q)}”? Everyone learns the answer, and the Waste rises by ${CFG.confession}.` }));
      const drive = this.isFoe(lose) && this.tileOf(lose).id !== 'camelot' ? [{ id: 'away', label: 'Drive them back to Camelot', hint: this.held() ? 'The Door will be free' : 'They must ride all the way back' }] : [];
      const hurt = this.isFoe(lose) ? [] : [{ id: 'hurt', label: 'Deal 2 wounds', hint: `${lose.name} has ${lose.vigor} Vigor` }];
      if (!hurt.length && !drive.length && !confess.length && !takes.length) return;
      const id = drive.length + confess.length + takes.length ? await this.ask(win, { kind: 'spoils', title: `${win.name} has the upper hand`, text: `What will you do to ${lose.name}?`, victim: lose.i, options: [...hurt, ...drive, ...confess, ...takes] }) : 'hurt';
      if (id === 'hurt') await this.wound(lose, 2, 'the bout');
      else if (id === 'away') { S.stats.driven++; lose.x = HOME.x; lose.y = HOME.y; this.log(`${win.name} drives ${lose.name} back to Camelot.`, 'good'); }
      else if (id[0] === 'c') {
        const c = S.claims[+id.slice(1)], ok = c.q === c.truth; c.proof = ok ? 'honest' : 'false';
        this.log(`${lose.name} confesses: the claim about “${Qtext(c.q)}” was ${ok ? 'true' : 'a lie'}.`, 'good');
        await this.show({ kind: 'proof', title: ok ? 'For once, the truth' : 'It was a lie', text: `${lose.name} said the Question is not “${Qtext(c.q)}”. ${ok ? 'That much was honest.' : 'That was a lie.'}` });
        await this.waste(CFG.confession, 'Time spent on a confession');
      }
      else { const r = lose.items.splice(+id.slice(1), 1)[0]; win.items.push(r); S.stats.steals++; this.log(`${win.name} takes ${r.name} from ${lose.name}.`, this.isFoe(win) ? 'bad' : 'good'); }
    }

    // ---- the ending
    canFinish(have, others) { // can these heroes, one item each, supply the signs still missing?
      const want = Object.keys(D.STATS).filter(s => !have.includes(s)); if (!want.length) return true;
      return others.some((o, i) => want.some(s => o.items.some(r => r.s === s) && this.canFinish([...have, s], others.filter((_, j) => j !== i))));
    }
    held() { const b = this.S.exposed === null ? null : this.S.heroes[this.S.exposed]; return !!b && this.tileOf(b).id === 'corbenic'; } // the betrayer bars the way
    doorReady(h) { return h.items.some(r => this.canFinish([r.s], this.allies(h))); }
    async askQuestion(h) {
      const S = this.S;
      const id = await this.ask(h, { kind: 'question', title: 'The King lies on his couch, and waits', text: 'Which Question will you ask?', options: [...D.QUESTIONS.map((Q, i) => ({ id: 'q' + i, label: Q.text, disabled: S.struck.includes(i) })), { id: 'no', label: 'Not yet' }] });
      if (id === 'no') return false;
      const q = +id[1], refused = [], laid = [], order = [h, ...this.allies(h)];
      // Each hero in turn lays down one item of a sign still wanted, as long as the others could finish the set.
      for (const o of order) {
        if (laid.length === 3) break;
        const left = order.slice(order.indexOf(o) + 1), open = o.items.map((r, i) => ({ r, i })).filter(({ r }) => !laid.some(l => l.r.s === r.s) && this.canFinish([...laid.map(l => l.r.s), r.s], left));
        if (!open.length) continue;
        const a = await this.ask(o, { kind: 'door', title: o === h ? 'What will you leave at the Door?' : `${o.name}, will you open the Door?`, text: o === h ? `“${Qtext(q)}” Two others must lay down the other signs.` : `${h.name} would ask: “${Qtext(q)}” ${laid.map(l => `${l.o.name} lays down ${l.r.name}.`).join(' ')}`, q, options: [...open.map(({ r, i }) => ({ id: 'd' + i, label: r.name, hint: this.itemText(r), sign: r.s })), { id: 'no', label: o === h ? 'Not yet' : 'Refuse' }] });
        if (a !== 'no') laid.push({ o, r: o.items[+a.slice(1)] });
        else if (o === h) return false;
        else { refused.push(o.i); S.stats.refused++; this.log(`${o.name} refuses to open the Door for “${Qtext(q)}”.`, 'claim'); }
      }
      if (laid.length < 3) { await this.show({ kind: 'note', title: 'The Door stays shut', text: refused.length ? `${refused.map(i => S.heroes[i].name).join(' and ')} would not open it for that Question.` : 'The three signs were not laid down.' }); return true; }
      for (const { o, r } of laid) { o.items.splice(o.items.indexOf(r), 1); S.fortune.push('i:' + r.id); this.log(`${o.name} leaves ${r.name} at the Door.`, 'item'); }
      S.doorShut = true;
      S.stats.asks++;
      const b = S.heroes[S.sworn], fill = t => t.replaceAll('{q}', Qtext(q)).replaceAll('{a}', h === b ? 'Someone' : h.name).replaceAll('{b}', b.name);
      if (q === S.truth) {
        this.log(`${h.name} asks: “${Qtext(q)}”`, 'good');
        this.end('company', fill(D.ENDINGS[S.waste <= 7 ? 'early' : S.waste >= CFG.wasteMax - 2 ? 'brink' : 'middle'] + ' ' + D.ENDINGS[S.exposed === null ? 'wonHidden' : 'wonExposed']));
      }
      await this.show({ kind: 'wrong', title: 'Silence', text: `“${Qtext(q)}” The King turns his face to the wall, and the Door closes until tomorrow. The Waste rises by ${CFG.wrongQuestion}.` });
      this.strikeOut(q);
      await this.waste(CFG.wrongQuestion, 'The wrong Question');
      await this.expose(b, 'question');
      return true;
    }
    end(winner, text) { this.S.over = { winner, text }; throw new Over(); }

    // ---- special powers
    testable(h) { return this.S.claims.some(c => c.by !== h.i); }
    async learnClaim(h) {
      const list = this.S.claims.map((c, i) => ({ c, i })).filter(({ c }) => c.by !== h.i);
      const id = await this.ask(h, { kind: 'target', why: 'truth', title: 'Whose claim will you test?', text: 'Only you will see the answer.', options: list.map(({ c, i }) => ({ id: 'c' + i, label: `${this.S.heroes[c.by].name}: it is not “${Qtext(c.q)}”` })) });
      const c = this.S.claims[+id.slice(1)]; h.saw.push(c.truth); h.knows[id] = c.truth;
      this.log(`${h.name} secretly tests ${this.S.heroes[c.by].name}’s claim.`, 'claim');
      await this.secret(h, c.truth === c.q ? 'The claim was honest' : 'The claim was a lie', `The vision said the Question is not “${Qtext(c.truth)}”`);
    }
    async healTarget(h, n, self) {
      const c = [...(self ? [h] : []), ...this.allies(h)].filter(o => o.vigor < o.max);
      const id = c.length === 1 ? 'h' + c[0].i : await this.ask(h, { kind: 'target', why: 'heal', title: 'Who will you tend?', text: `They recover ${n} Vigor.`, options: c.map(o => ({ id: 'h' + o.i, label: o.name, hint: `${o.vigor} of ${o.max} Vigor` })) });
      this.heal(this.S.heroes[+id[1]], n);
    }
    async deed(h) {
      h.deedUsed = true; const L = h.def.deed, S = this.S; this.log(`${h.name}: ${L.name}!`, 'good');
      if (L.id === 'sure') h.sure = true;
      if (L.id === 'surge') { h.actions += 3; h.once.bout = false; }
      if (L.id === 'healall') this.company().forEach(o => this.heal(o, 9));
      if (L.id === 'foreseen') S.foreseen = true;
      if (L.id === 'sacrifice') { h.vigor = 1; await this.waste(-2, 'The dish of blood'); }
      if (L.id === 'licence') {
        const id = await this.ask(h, { kind: 'target', why: 'licence', title: L.name, text: 'Whose pocket?', options: this.takeable(h) });
        const [i, a] = id.slice(1).split(',').map(Number), o = S.heroes[a], r = o.items.splice(i, 1)[0]; h.items.push(r); this.log(`${h.name} makes off with ${r.name}, to laughter. ${o.name} is not laughing.`, 'item');
      }
      if (L.id === 'strike') await this.strike();
      if (L.id === 'corbenic') {
        const t = S.map.find(t => t.id === 'corbenic');
        if (t) { h.x = t.x; h.y = t.y; } else S.stack = ['corbenic', ...S.stack.filter(i => i !== 'corbenic')];
      }
    }
    takeable(h) { return h.items.length >= CFG.carry ? [] : this.here(h).flatMap(a => a.items.map((r, i) => ({ id: `g${i},${a.i}`, label: `${r.name} from ${a.name}`, hint: this.itemText(r), sign: r.s }))); }
    canUse(h, r) {
      if (!r.use) return false;
      if (r.use === 'truth') return this.testable(h);
      if (r.use === 'balm' || r.use === 'feast') return [h, ...this.allies(h)].some(a => a.vigor < a.max);
      if (r.use === 'bout') return this.here(h).some(o => this.isFoe(o)) && !h.sureBout && !h.once.bout && h.actions > 0;
      if (r.use === 'scry') return this.S.stack.length > 1;
      if (r.use === 'teleport') return this.S.map.length > 1;
      return true;
    }
    async useItem(h, r) {
      const S = this.S; h.items.splice(h.items.indexOf(r), 1); S.fortune.push('i:' + r.id); this.log(`${h.name} uses ${r.name}.`, 'item');
      if (r.use === 'teleport') {
        const id = await this.ask(h, { kind: 'target', why: 'teleport', title: r.name, text: 'Ride to any tile on the map.', options: S.map.filter(t => t !== this.tileOf(h)).map(t => ({ id: `t${t.x},${t.y}`, label: t.def.name })) });
        [h.x, h.y] = id.slice(1).split(',').map(Number); this.log(`${h.name} rides unseen to ${this.tileOf(h).def.name}.`);
      }
      if (r.use === 'balm') await this.healTarget(h, 3, true);
      if (r.use === 'feast') [h, ...this.allies(h)].forEach(o => this.heal(o, 2));
      if (r.use === 'truth') await this.learnClaim(h);
      if (r.use === 'bout') h.sureBout = true;
      if (r.use === 'scry') {
        const three = S.stack.splice(0, 3);
        const id = await this.ask(h, { kind: 'scry', private: true, title: r.name, text: 'Three places lie ahead. Which will be found next? The others follow in secret order.', options: three.map(i => ({ id: i, label: byId(D.TILES, i).name, hint: byId(D.TILES, i).text })) });
        S.stack.unshift(id, ...this.shuffle(three.filter(i => i !== id)));
      }
      if (r.use === 'summon') for (const o of this.company()) if (o !== h && (o.x !== h.x || o.y !== h.y))
        if (await this.ask(o, { kind: 'summon', title: `${o.name}, the horn is calling`, text: `Ride at once to ${h.name} at ${this.tileOf(h).def.name}?`, options: [{ id: 'yes', label: 'Answer the horn' }, { id: 'no', label: 'Stay here' }] }) === 'yes') { o.x = h.x; o.y = h.y; this.log(`${o.name} answers the horn.`, 'good'); }
    }

    // ---- a turn
    options(h) {
      const S = this.S, t = this.tileOf(h), o = [], foe = this.isFoe(h), al = this.allies(h), k = t.def.kind;
      const free = this.has(h, 'freeRide') && !h.once.freeRide, halted = h.once.found && !this.has(h, 'outrider');
      const add = (id, group, label, hint, cost = 1) => o.push({ id, group, label, hint, cost });
      if ((h.actions > 0 || free) && !halted) {
        const d = this.dist(h.x, h.y);
        for (const n of S.map) { const k = d.get(n.x + ',' + n.y); if (k && k <= CFG.ride) add(`ride:${n.x},${n.y}`, 'ride', `Ride to ${n.def.name}`, '', free ? 0 : 1); }
        for (const [x, y] of this.adjacent(h.x, h.y)) if (!this.at(x, y) && S.stack.length && !foe) add(`ride:${x},${y}`, 'ride', 'Explore', 'Draw a new tile', free ? 0 : 1);
      }
      if (h.actions > 0 && foe) {
        if (!h.once.bout) for (const v of al) add('strike:' + v.i, 'deed', `Strike ${v.name}`, `${this.boutOdds(h, v)}. Win, and deal 2 wounds or take an item.`);
        if (!h.once.blight && h.actions >= CFG.blightCost && this.canWither(t)) add('blight', 'deed', 'Blight this land', `Takes ${CFG.blightCost} actions. The land withers and the Waste rises by 1.`, CFG.blightCost);
      }
      if (h.actions > 0 && !foe) {
        if (k === 'grail') { if (this.doorReady(h) && !S.doorShut && !this.held()) add('question', 'deed', 'Ask the Question', 'Three heroes here lay down a Sword, a Candle and a Cup'); }
        else if ((k === 'holy' || k === 'trial') && !t.done) add('quest', 'deed', 'Attempt the trial', '');
        else if (this.canSearch(h, t)) add('quest', 'deed', 'Search here', 'Draw a Fortune card');
        if (!h.once.bout) for (const v of this.here(h)) if (this.isFoe(v)) add('strike:' + v.i, 'deed', `Fight ${v.name}`, `${this.boutOdds(h, v)}. Win, and drive them off, make them confess or take an item.`);
        const hurt = al.some(a => a.vigor < a.max);
        if (this.has(h, 'bloodgift') && hurt && h.vigor > 1) add('bloodgift', 'power', h.def.trait.name, 'Lose 1 Vigor; a hero here recovers 3');
        if (this.has(h, 'tend') && (hurt || h.vigor < h.max)) add('tend', 'power', h.def.power.name, 'You or a hero here recovers 2 Vigor');
        if (S.exposed === null && !h.once.accuse) add('accuse', 'talk', 'Accuse a hero', 'One more voice condemns. A wrong verdict costs the land dearly.');
      }
      if (!foe) {
        const L = h.def.deed;
        if (h.gained.includes('deed') && !h.deedUsed && !(L.id === 'sacrifice' && h.vigor < 3) && !(L.id === 'licence' && !this.takeable(h).length)) add('deed', 'power', L.name, L.text, 0);
        h.items.forEach((r, i) => { if (this.canUse(h, r)) add('use:' + i, 'power', `Use ${r.name}`, r.text, 0); });
        if (h.items.some(r => !r.cursed) && al.some(a => a.items.length < CFG.carry)) add('give', 'talk', 'Give an item', 'To a hero here', 0);
        if (h.items.length < CFG.carry && !h.once.beg && al.some(a => a.items.some(r => !r.cursed))) add('beg', 'talk', 'Ask for an item', 'A hero here may agree or refuse', 0);
        if (h.i === S.sworn && S.exposed === null && h.actions) o.push({ id: 'unmask', group: 'secret', label: 'Throw off the mask', cost: 0 }); // the UI shows this only behind the oath
      }
      o.push({ id: 'end', group: 'end', label: 'End turn', cost: 0 });
      return o;
    }

    async turn(h) {
      const S = this.S; S.active = h.i;
      h.actions = CFG.actions; h.once.fell = false; if (this.isFoe(h)) h.once.bout = h.once.blight = false;
      if (this.tileOf(h).id === 'camelot' && !this.isFoe(h)) this.heal(h, 1);
      await this.show({ kind: 'turn', hero: h.i });
      for (;;) {
        const opts = this.options(h);
        if (h.once.fell || !h.actions && opts.length === 1) break; // fallen, or nothing left but ending the turn
        const id = await this.ask(h, { kind: 'action', title: `${h.name}’s turn`, options: opts });
        if (id === 'end') break;
        const o = opts.find(o => o.id === id), [k, arg] = id.split(':');
        h.actions -= o.cost;
        if (k === 'ride') { if (this.has(h, 'freeRide')) h.once.freeRide = true; const [x, y] = arg.split(',').map(Number); await this.ride(h, x, y); }
        else if (k === 'quest') { if (await this.quest(h) === 'no') h.actions += o.cost; }
        else if (k === 'question') { if (!await this.askQuestion(h)) h.actions += o.cost; }
        else if (k === 'strike') await this.bout(h, S.heroes[+arg]);
        else if (k === 'blight') { h.once.blight = true; const t = this.tileOf(h); t.withered = true; S.waste++; this.tally('blights', 1); this.log(`${h.name} blights ${t.def.name}: the Waste rises by 1.`, 'bad'); if (S.waste >= CFG.wasteMax) this.lose(); }
        else if (k === 'bloodgift') { h.vigor--; await this.healTarget(h, 3, false); }
        else if (k === 'tend') await this.healTarget(h, 2, true);
        else if (k === 'accuse') {
          h.once.accuse = true;
          const who = await this.ask(h, { kind: 'target', why: 'accuse', title: 'Who is sworn to Klingsor?', text: 'The others will answer you.', options: [...S.heroes.filter(v => v !== h).map(v => ({ id: 'h' + v.i, label: v.name })), { id: 'no', label: 'Say nothing' }] });
          if (who === 'no') { h.actions += o.cost; h.once.accuse = false; } else await this.accuse(h, S.heroes[+who[1]]);
        }
        else if (k === 'deed') await this.deed(h);
        else if (k === 'use') await this.useItem(h, h.items[+arg]);
        else if (k === 'give' || k === 'beg') {
          const give = k === 'give', list = give ? h.items.flatMap((r, i) => r.cursed ? [] : this.allies(h).filter(a => a.items.length < CFG.carry).map(a => ({ id: `g${i},${a.i}`, label: `${r.name} to ${a.name}`, hint: this.itemText(r), sign: r.s })))
            : this.allies(h).flatMap(a => a.items.flatMap((r, i) => r.cursed ? [] : [{ id: `g${i},${a.i}`, label: `${r.name} from ${a.name}`, hint: this.itemText(r), sign: r.s }]));
          const g = await this.ask(h, { kind: 'target', why: k, title: give ? 'Give an item' : 'Ask for an item', text: give ? 'It is theirs until they choose otherwise.' : 'They may refuse.', options: [...list, { id: 'no', label: 'Never mind' }] });
          if (g !== 'no') {
            const [i, a] = g.slice(1).split(',').map(Number), from = give ? h : S.heroes[a], to = give ? S.heroes[a] : h, r = from.items[i];
            let ok = true;
            if (!give) { h.once.beg = true; ok = await this.ask(from, { kind: 'yield', title: `${h.name} asks for ${r.name}`, text: `${from.name}, will you hand it over?`, asker: h.i, item: r.id, options: [{ id: 'yes', label: 'Hand it over' }, { id: 'no', label: 'Refuse' }] }) === 'yes'; }
            if (ok) { from.items.splice(i, 1); to.items.push(r); S.stats.given++; this.log(`${from.name} gives ${r.name} to ${to.name}.`, 'item'); }
            else this.log(`${from.name} will not give up ${r.name}.`, 'claim');
          }
        }
        else if (k === 'unmask') await this.expose(h, 'choice');
      }
      h.sure = h.sureBout = false; if (this.isFoe(h) && this.held()) S.stats.barred++;
    }

    // ---- the night
    async watch(h) {
      const missing = h.max - h.vigor + (this.has(h, 'mirror') ? 1 : 0);
      const c = await this.ask(h, { kind: 'watch', private: true, title: `${h.name}, the night is yours to keep`, text: `Tonight: ${this.S.omen.name}. If all who stand watch stay awake, it ends well.`, missing,
        options: this.shuffle([{ id: 'stand', label: 'Stand watch', hint: missing ? `You are weary: ${missing} in 6 that you nod off` : 'You are fresh, and will not nod off' }, { id: 'dark', label: 'Let the dark in', hint: 'The watch is broken' }]) });
      const slept = c === 'stand' && 1 + this.int(6) <= missing;
      await this.secret(h, c === 'dark' ? 'You let the dark in' : slept ? 'You nodded off' : 'You kept your eyes open', c === 'dark' ? 'Nobody saw.' : slept ? 'If the watch breaks tonight, you know why. Will you tell them?' : 'Whatever happens tonight, it was not you.', { night: true });
      return { i: h.i, missing, state: c === 'dark' ? 'dark' : slept ? 'slept' : 'awake' };
    }
    async night(watch) {
      const S = this.S, e = S.omen; let ok;
      if (S.exposed === null) {
        const gone = watch.filter(w => w.state !== 'awake'), keeper = watch.find(w => this.has(S.heroes[w.i], 'vigil'));
        ok = S.foreseen || gone.length === 0 || (gone.length === 1 && gone[0].state === 'slept' && !!keeper && gone[0] !== keeper);
        S.nights.push({ round: S.round, ok, watch, keeper: keeper ? keeper.i : null, foreseen: S.foreseen });
        this.log(`Night ${S.round}, ${e.name}: ${S.foreseen ? 'foreseen, so all is well whoever slept.' : ok ? 'the watch held.' : 'the watch was broken.'}`, ok ? 'good' : 'bad');
      } else if (S.foreseen) ok = true;
      else { // no more secrets: someone must bleed
        const L = S.heroes[S.leader];
        const id = await this.ask(L, { kind: 'bleed', title: e.name, text: 'There is no watch to trust or doubt now. The leader may name one hero to lose 1 Vigor and hold the night, or it ends badly.', good: e.good, bad: e.bad, options: [...this.company().map(o => ({ id: 'h' + o.i, label: `${o.name} holds the night`, hint: `${o.vigor} of ${o.max} Vigor` })), { id: 'no', label: 'Let it come' }] });
        ok = id !== 'no';
        if (ok) { const o = S.heroes[+id[1]]; o.vigor--; this.log(`${o.name} loses 1 Vigor (holding the night).`, 'bad'); if (o.vigor <= 0) await this.fall(o); } // given freely, so not a wound
      }
      await this.show({ kind: 'night', title: ok ? 'The night is held' : 'The night goes badly', text: ok ? e.held : e.broken, ok, omen: e.id, watchers: S.exposed === null ? watch.map(w => w.i) : null, effects: ok ? e.good : e.bad });
      await this.fx(ok ? e.good : e.bad, null, e.name);
      await this.waste(CFG.nightWaste, 'Night passes');
    }

    async run() {
      try { await this.play(); } catch (e) { if (!(e instanceof Over)) { if (e instanceof Abandoned) return null; throw e; } }
      await this.show({ kind: 'over' });
      return this.S.over;
    }
    async play() {
      const S = this.S;
      for (const h of S.heroes) {
        const bad = h.i === S.sworn;
        await this.secret(h, bad ? 'You are sworn to Klingsor' : 'You are loyal', bad
          ? `The true Question is “${Qtext(S.truth)}” Never let them ask it. You win if the Waste reaches ${CFG.wasteMax}.`
          : `Find Corbenic, learn the true Question and ask it before the Waste reaches ${CFG.wasteMax}. One of the others is sworn to Klingsor.`, { oath: bad ? 'sworn' : 'loyal', bargain: bad ? D.BARGAINS[h.id] : '' });
      }
      for (;;) {
        if (!S.events.length) S.events = this.shuffle(D.EVENTS.filter(e => e.act === 3).map(e => e.id));
        S.round++; S.omen = byId(D.EVENTS, S.events.shift()); S.resting = null; S.foreseen = S.doorShut = false;
        for (const h of S.heroes) h.once = {};
        S.leader = (S.round - 1) % 4; if (S.leader === S.exposed) S.leader = (S.leader + 1) % 4;
        this.log(`Day ${S.round}. The omen: ${S.omen.name}.`, 'day');
        await this.show({ kind: 'omen', title: S.omen.name, text: S.omen.text, omen: S.omen.id });
        if (S.exposed === null) {
          const L = S.heroes[S.leader];
          const id = await this.ask(L, { kind: 'rest', title: `${L.name} leads today`, text: `Who will rest tonight? They recover ${CFG.rest} Vigor now. The other three stand watch.`, options: S.heroes.map(o => ({ id: 'h' + o.i, label: o.name, hint: `${o.vigor} of ${o.max} Vigor` })) });
          const o = S.heroes[+id[1]]; S.resting = o.i; this.log(o === L ? `${L.name} leads, and rests.` : `${L.name} sends ${o.name} to rest.`, 'claim'); this.heal(o, CFG.rest);
        }
        const watch = [], first = S.leader;
        for (let i = 0; i < 4; i++) {
          const h = S.heroes[(first + i) % 4];
          await this.turn(h);
          if (S.exposed === null && S.resting !== h.i) watch.push(await this.watch(h));
          if (S.pounce) { S.pounce = false; if (S.exposed !== h.i) await this.turn(S.heroes[S.exposed]); }
        }
        S.active = null;
        await this.night(watch);
      }
    }
    save() { return { v: CFG.version, seed: this.seed, seats: this.seats, choices: this.choices.concat(this.replay) }; }
  }

  const E = { Game, odds, rng };
  if (typeof module !== 'undefined') module.exports = E; else root.WK_ENGINE = E;
})(typeof self !== 'undefined' ? self : this);
