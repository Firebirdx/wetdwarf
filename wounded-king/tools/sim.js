// node tools/sim.js [games] [key=value ...]   Plays computer-only games and reports balance and pacing.
// e.g. node tools/sim.js 3000 wasteMax=13 'levels=[2,5]'
const D = require('../data.js'), { Game, rng } = require('../engine.js'), { makeBot } = require('../bots.js');
const n = +process.argv[2] || 2000;
for (const a of process.argv.slice(3)) { const [k, v] = a.split('='); if (!(k in D.CFG)) throw Error('no setting ' + k); D.CFG[k] = JSON.parse(v); }
const add = (o, k, v = 1) => { o[k] = (o[k] || 0) + v; };
async function main() {
  const T = { win: 0, rounds: [], end: {}, asks: {}, found: [], level: {}, how: {}, day: {}, acts: {}, winAt: {}, acc: [0, 0], stat: {}, steps: 0, nights: [0, 0], claims: 0, lies: 0, why: {}, hero: {}, talk: 0, order: {}, act3: 0, falls: 0, able: [] };
  for (let g = 0; g < n; g++) {
    const r = rng(g * 7 + 1), pick = D.HEROES.map(h => h.id).sort(() => r() - 0.5).slice(0, 4), bot = makeBot(r); let found = 0;
    const io = { choose: (q, G) => { const c = bot(q, G); add(T.acts, q.kind === 'action' ? c.split(':')[0] : '(' + q.kind + ')'); return c; }, show: (m, G) => { if (!found && G.S.map.some(t => t.id === 'corbenic')) found = G.S.round; } };
    const G = new Game({ seats: pick.map(hero => ({ hero, name: hero, bot: true })), seed: g + 1, io }), over = await G.run(), S = G.S, w = over.winner === 'company';
    T.win += w; T.rounds.push(S.round); if (w) add(T.winAt, S.round); add(T.asks, S.stats.asks); T.found.push(found); T.steps += G.choices.length; T.act3 += G.act() === 3;
    add(T.end, (w ? 'company' : 'betrayer') + (S.exposed === null ? ' (hidden)' : ' (exposed)')); if (S.exposed !== null) { add(T.how, S.exposedHow); add(T.day, S.exposedOn); }
    S.accusations.forEach(a => { if (a.passed && a.guilty) { const m = Object.values(S.heroes).some(h => h.i !== S.sworn && h.knows[S.sworn] === 'sworn'); add(T.why, m ? 'oath read' : S.claims.some((c, i) => c.by === S.sworn && S.claims.some((d, j) => j !== i && d.q === c.q)) ? 'clashing claims' : S.claims.some(c => c.proof === 'false') ? 'siege' : Object.keys(Object.assign({}, ...S.heroes.map(h => h.knows))).some(k => k[0] === 'c') ? 'claim tested' : 'watch and claims'); } });
    S.accusations.forEach(a => a.passed && T.acc[a.guilty ? 0 : 1]++); T.claims += S.claims.length; T.lies += S.claims.filter(c => c.q !== c.truth).length;
    T.nights[0] += S.nights.filter(x => x.ok).length; T.nights[1] += S.nights.length; for (const k in S.stats) add(T.stat, k, S.stats[k] / n);
    S.heroes.forEach(h => { add(T.level, h.level); const k = T.hero[h.id] ||= { g: 0, w: 0, sg: 0, sw: 0, lv: 0 }; k.lv += h.level; if (h.i === S.sworn) { k.sg++; k.sw += !w; } else { k.g++; k.w += w; } });
  }
  const avg = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1), pc = x => (100 * x).toFixed(0) + '%', per = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +(v / n).toFixed(2)]));
  console.log(`games ${n}   COMPANY WINS ${pc(T.win / n)}   days ${avg(T.rounds)}   decisions/game ${(T.steps / n).toFixed(0)}   reached act 3 ${pc(T.act3 / n)}`);
  console.log('ends', per(T.end)); console.log('company win day', per(T.winAt));
  console.log(`corbenic found day ${avg(T.found)}   askings`, per(T.asks), `  claims ${(T.claims / n).toFixed(1)} lies ${(T.lies / n).toFixed(2)}`);
  console.log('exposed how', per(T.how), ' on day', per(T.day), ' right verdicts because', per(T.why), ' verdicts right/wrong', T.acc.map(x => +(x / n).toFixed(2)));
  console.log(`watch held ${pc(T.nights[0] / T.nights[1])}   levels`, Object.values(T.level).map(x => pc(x / n / 4)).join(' '), '  per game', Object.fromEntries(Object.entries(T.stat).map(([k, v]) => [k, +v.toFixed(1)])));
  console.log('choices/game', JSON.stringify(per(T.acts)));
  console.log(Object.entries(T.hero).map(([k, v]) => `${k.padEnd(10)} loyal wins ${pc(v.w / v.g)}  sworn wins ${pc(v.sw / v.sg)}  level ${(v.lv / (v.g + v.sg)).toFixed(1)}`).join('\n'));
}
main();
