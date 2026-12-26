// A text table for playtests by separate players, each seeing only their own secrets.
//   node tools/table.js new  <file> <seed> hero,hero,hero,hero
//   node tools/table.js wait <file> <seat>                 wait for your next decision, then show it
//   node tools/table.js do   <file> <seat> <n> ["words"]   choose option n, optionally saying something to the table
//   node tools/table.js over <file>                        full record, only once the game is over
const fs = require('fs'), D = require('../data.js'), { Game } = require('../engine.js');
const [, , cmd, file, a, b, ...rest] = process.argv;
const load = () => JSON.parse(fs.readFileSync(file)), save = t => { fs.writeFileSync(file + '.tmp', JSON.stringify(t)); fs.renameSync(file + '.tmp', file); };
const { fxText: fx } = require('../text.js');

// Replays the game and stops at the first undecided request.
async function replay(t) {
  const secrets = [[], [], [], []]; let stop; const paused = new Promise(r => stop = r);
  const G = new Game({ seats: t.seats, seed: t.seed, io: { choose: (q, G) => {
    if (q.kind === 'secret') { secrets[q.player].push(`${G.S.round ? `Day ${G.S.round}: ` : ''}${q.title}. ${q.text}${q.bargain ? ' ' + q.bargain : ''}`); return 'ok'; }
    if (t.i < t.choices.length) return t.choices[t.i++];
    stop(q); return new Promise(() => {});
  } } });
  t.i = 0; const q = await Promise.race([paused, G.run().then(() => null)]); delete t.i;
  return { G, q, secrets };
}
function view(G, q, secrets, seat, t) {
  const S = G.S, h = S.heroes[seat], out = [], seen = t.seen[seat];
  out.push(...S.log.slice(seen.log).map(l => '  ' + l.text)); const chat = t.chat.slice(seen.chat).filter(c => c.seat !== seat);
  if (chat.length) out.push('TABLE TALK', ...chat.map(c => `  ${S.heroes[c.seat].name}: "${c.text}"`));
  out.push(`\nDay ${S.round}, Waste ${S.waste} of ${D.CFG.wasteMax}. Omen: ${S.omen ? `${S.omen.name} (if the watch holds: ${fx(S.omen.good)}; if broken: ${fx(S.omen.bad)})` : ''}${S.resting !== null ? ` Resting: ${S.heroes[S.resting].name}.` : ''}`);
  for (const o of S.heroes) { const at = G.tileOf(o); out.push(`${o.i === seat ? '> YOU ' : '  '}${o.name}${G.isFoe(o) ? ' (THE BETRAYER)' : ''}: ${G.isFoe(o) ? `rolls ${D.CFG.betrayerDice} dice in a bout, cannot be killed,` : `Vigor ${o.vigor}/${o.max},`} Sword ${o.sword} Candle ${o.candle} Cup ${o.cup}, level ${o.level} (${o.renown} Renown), at ${at.def.name} (${o.x},${o.y}), carries ${o.items.map(r => `${r.name} [${G.itemText(r)}]`).join('; ') || 'nothing'}. ${o.def.trait.name}: ${o.def.trait.text}${o.gained.map(g => ` ${o.def[g].name}: ${o.def[g].text}${g === 'deed' && o.deedUsed ? ' (used)' : ''}`).join('')}`); }
  out.push('Map (x,y): ' + S.map.map(m => `${m.def.name} (${m.x},${m.y}) ${m.def.kind === 'wild' ? (m.withered ? 'withered, cannot be searched' : m.searched === S.round ? 'searched today' : 'can be searched') : m.def.kind === 'home' || m.def.kind === 'grail' ? '' : m.done ? 'done' : `trial [${m.def.opts.map(o => o.s === 'riddle' ? 'riddle' : `${D.STATS[o.s].name} ${o.n}`).join(' or ')}] for ${fx(m.def.win || ['vision'])}`}`).join(' | '));
  out.push('Questions: ' + D.QUESTIONS.map((Q, i) => `"${Q.text}"${S.struck.includes(i) ? ' CERTAINLY FALSE' : ''}${S.claims.filter(c => c.q === i).map(c => ` ruled out by ${S.heroes[c.by].name}${c.by === S.exposed ? ', the betrayer' : ''}${c.proof ? ` (judged ${c.proof})` : ''}`).join(',')}`).join(' | '));
  if (S.counted) out.push(`Day ${S.counted.round}: the Siege Perilous had heard ${S.counted.lies} lies in the ${S.counted.upto} visions reported by then.`);
  if (S.nights.length) out.push('Nights: ' + S.nights.map(n => `${n.round}: watch by ${n.watch.map(w => `${S.heroes[w.i].name}${w.missing ? ` (weary ${w.missing})` : ''}`).join(', ')} ${n.ok ? 'HELD' : 'BROKEN'}`).join(' | '));
  out.push('YOUR SECRETS: ' + secrets[seat].join(' || '));
  if (q) { out.push(`\nDECISION${q.private ? ' (private)' : ''}: ${q.title}${q.text ? ' - ' + q.text : ''}${q.reward ? ` Win: ${fx(q.reward)}. Lose: ${fx(q.penalty)}.` : ''}`);
    q.options.forEach((o, i) => out.push(`  ${i + 1}. ${o.label}${o.disabled ? ' [not possible]' : ''}${o.need ? ` [${D.STATS[o.sign].name} ${o.need}: ${o.auto} sure from items, ${o.dice} dice, ${Math.round(o.p * 100)}%]` : ''}${o.hint ? ` (${o.hint})` : ''}${o.id.startsWith('ride') ? ` [${o.id.slice(5)}]` : ''}`)); if (q.kind === 'action') out.push(`  Actions left: ${h.actions}`); }
  return out.join('\n');
}
(async () => {
  if (cmd === 'new') return save({ seed: +a, seats: b.split(',').map(hero => ({ hero, name: hero })), choices: [], chat: [], seen: [0, 1, 2, 3].map(() => ({ log: 0, chat: 0 })) });
  if (cmd === 'over') { const t = load(), { G, q } = await replay(t); console.log(q ? `Not over. Waiting on seat ${q.player}.` : G.S.log.map(l => l.text).join('\n') + '\n\n' + JSON.stringify(G.S.over) + '\nTruth: ' + D.QUESTIONS[G.S.truth].text + ' Sworn: ' + G.S.heroes[G.S.sworn].name + '\n\n' + t.chat.map(c => `[day ${c.day}] ${G.S.heroes[c.seat].name}: ${c.text}`).join('\n')); process.exit(); }
  const seat = +a;
  if (cmd === 'do') {
    const t = load(), { G, q } = await replay(t);
    if (!q || q.player !== seat) { console.log('It is not your decision. Use wait.'); process.exit(); }
    const o = q.options[+b - 1]; if (!o || o.disabled) { console.log('No such option.'); process.exit(); }
    t.choices.push(o.id); const words = rest.join(' ').trim(); if (words) t.chat.push({ seat, text: words, day: G.S.round }); save(t);
  }
  for (const end = Date.now() + 100e3; Date.now() < end;) { // after acting, wait for the next decision
    const t = load(), r = await replay(t);
    if (!r.q || r.q.player === seat) { console.log(view(r.G, r.q, r.secrets, seat, t)); if (!r.q) console.log('\nGAME OVER: ' + r.G.S.over.winner + ' wins. ' + r.G.S.over.text); t.seen[seat] = { log: r.G.S.log.length, chat: t.chat.length }; save(t); process.exit(); }
    await new Promise(r => setTimeout(r, 1500));
  }
  console.log('Still waiting for others. Run wait again.'); process.exit();
})();
