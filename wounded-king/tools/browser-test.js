// Plays whole games through the real page. node tools/browser-test.js [games] [people] [width]
// Clicks at random; with SENSIBLE=1 it clicks what a computer player would choose, which reaches the Door, bouts and wins.
const path = require('path'), fs = require('fs'), http = require('http'), { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, root = path.join(__dirname, '..');
const server = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url)); if (!TYPES[path.extname(f)] || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(f)]); r.end(fs.readFileSync(f)); });
const games = +process.argv[2] || 1, people = +process.argv[3] || 4, width = +process.argv[4] || 1280, shots = process.argv[5];
(async () => {
  await new Promise(r => server.listen(0, r)); const url = process.env.FILE ? 'file://' + path.join(root, 'index.html') : `http://localhost:${server.address().port}/`;
  const b = await chromium.launch(); let failed = 0; const kinds = [];
  await Promise.all(Array.from({ length: games }, async (_, g) => {
    const p = await b.newPage({ viewport: { width, height: width < 600 ? 800 : 860 } }), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && errs.push(m.text()));
    await p.goto(url, { waitUntil: 'load' });
    // Set once, after loading: writing during load on a file:// page races with the browser restoring its storage.
    await p.evaluate(() => localStorage.setItem('wounded-king.prefs', '{"quick":true}')); await p.reload({ waitUntil: 'load' });
    for (let i = 0; i < 4; i++) await p.click(`[data-kind="${i},${i < people ? 0 : 1}"]`);
    if (shots) await p.screenshot({ path: `${shots}/setup-${width}.png`, fullPage: true });
    if (process.env.SENSIBLE) await p.evaluate(() => {
      const bot = WK_BOTS.makeBot(Math.random), ask = WK_ENGINE.Game.prototype.ask; window.kinds = {};
      WK_ENGINE.Game.prototype.ask = function (h, q) { const r = { ...q, player: h.i }; window.kinds[q.kind + (h.i === this.S.sworn ? '*' : '')] = 1; window.want = h.bot ? null : bot(r, this); return ask.call(this, h, q); };
    });
    await p.click('[data-do=start]'); const marks = [2, 45, 100]; const last = []; let steps = 0, idle = 0, reloaded = false, over = false, wide = 0; const seen = {};
    for (const end = Date.now() + 75e3; Date.now() < end && !errs.length;) {
      const r = await p.evaluate(() => {
        const d = document.getElementById('modal'), pick = a => a[Math.floor(Math.random() * a.length)], out = { w: document.documentElement.scrollWidth - innerWidth };
        if (d.open) { const t = d.querySelector('h2').textContent, o = [...d.querySelectorAll('button[data-id]:not(:disabled)')]; out.title = t; out.over = /^The King is healed|^The land is dead/.test(t); const w = window.want && o.find(x => x.dataset.id === window.want); if (!out.over) (w || (window.want === 'unmask' && o.find(x => x.dataset.id === 'yes')) || (window.kinds ? o[0] : pick(o))).setAttribute('data-hit', '1'); out.kind = 'modal'; }
        else if (window.want && document.querySelector('[data-act=end]')) { const [k, v] = window.want.split(/:(.*)/), x = window.want === 'unmask' ? document.querySelector('[data-do=secrets]') : document.querySelector(`[data-act="${CSS.escape(window.want)}"]`) || document.querySelector(`[data-ride="${v}"], [data-tile="${v}"]`); if (x) x.setAttribute('data-hit', '1'), out.kind = 'act'; else out.kind = null; }
        else { const o = [...document.querySelectorAll('[data-act]:not(:disabled), .cell.fog.can')]; const q = o.filter(x => /quest|strike|deed|use|give|beg|question/.test(x.dataset.act || '')); const c = q.length && Math.random() < .7 ? pick(q) : pick(o); if (c) { c.setAttribute('data-hit', '1'); out.kind = 'act'; } }
        return out;
      });
      wide = Math.max(wide, r.w); if (r.over) { over = true; if (shots) await p.screenshot({ path: `${shots}/end-${width}.png` }); break; }
      if (shots && r.title && !seen[r.title] && Object.keys(seen).length < 70) { seen[r.title] = 1; await p.waitForTimeout(500); await p.screenshot({ path: `${shots}/m${width}-${Object.keys(seen).length}.png` }); }
      if (shots && r.kind === 'act' && steps >= (marks[0] ?? 1e9)) await p.screenshot({ path: `${shots}/t${width}-${marks.shift()}.png`, fullPage: true });
      if (r.kind) idle = 0; else if (++idle > 150) { errs.push('stuck: ' + await p.evaluate(() => `wanted ${window.want}; dialog ${document.getElementById('modal').open ? document.getElementById('modal').innerText.slice(0, 120) : 'closed'}; buttons ${[...document.querySelectorAll('[data-act]')].map(x => x.dataset.act).join(' ')}; ${document.querySelector('section.act')?.innerText.slice(0, 80)}`)); break; }
      if (r.kind) { steps++; const hit = await p.evaluate(() => { const x = document.querySelector('[data-hit]'), t = x && `${window.want || ''} -> ${x.dataset.id || x.dataset.act || x.dataset.ride || x.dataset.tile || x.dataset.do} (${x.innerText.slice(0, 30)})`; x?.removeAttribute('data-hit'); x?.click(); return t; }); last.push(hit); if (steps > 1500) { errs.push('looping: ' + last.slice(-6).join(' | ')); break; } } else await p.waitForTimeout(30);
      if (steps >= 25 && !reloaded && !process.env.SENSIBLE) { reloaded = true; const day = () => p.evaluate(() => document.querySelector('.top > b')?.textContent); const was = await day(); await p.reload({ waitUntil: 'domcontentloaded' }); const had = await p.evaluate(() => localStorage.getItem('wounded-king.save')); if (!await p.$('[data-do=resume]')) { errs.push('no saved game to resume; storage holds ' + String(had).slice(0, 200) + ' page shows ' + await p.evaluate(() => document.body.innerText.slice(0, 80))); break; } await p.click('[data-do=resume]'); await p.waitForTimeout(200); const now = await day(); const [x, y] = [was, now].map(t => +(t || '').slice(4)); if (!(y === x || y === x - 1)) errs.push(`resumed on ${now}, was ${was}`); /* a night's announcement may be shown again */ } // the save must survive a reload
    }
    if (over && !errs.length) { // the way back to the ending, and to a new game
      await p.click('[data-id=look]'); await p.click('[data-do=finale]'); const t = await p.textContent('.reveal'); if (!/The Waste ended at/.test(t)) errs.push('no account of the ending'); await p.click('[data-id=look]'); await p.click('[data-do=again]'); if (!await p.$('[data-do=start]')) errs.push('cannot play again');
    }
    if (!over || errs.length || wide > 0) failed++;
    console.log(`game ${g + 1}: ${over ? 'finished' : 'NOT finished'}, ${steps} clicks, sideways overflow ${wide}px, errors: ${errs.slice(0, 2).join(' | ') || 'none'}`); kinds.push(await p.evaluate(() => Object.keys(window.kinds || {})).catch(() => [])); await p.close();
  }));
  if (process.env.SENSIBLE) console.log('decisions reached (* by the betrayer):', [...new Set(kinds.flat())].sort().join(' '));
  await b.close(); server.close(); process.exit(failed ? 1 : 0);
})();
