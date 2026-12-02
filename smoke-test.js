const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = '/home/claude/the-last-shift';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, s) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); } else { s.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' }); s.end(d); } }); }).listen(8124);
(async () => {
  const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }); const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push('PAGEERR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n'))); page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await page.route('**/vendor/three.module.min.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync('/tmp/tls_test/three-stub.js', 'utf8') }));
  await page.goto('http://localhost:8124/index.html?debug'); await page.waitForFunction(() => window.TLS, null, { timeout: 20000 }).catch(() => {});
  console.log('loaded TLS:', await page.evaluate(() => !!window.TLS), 'errbar:', await page.evaluate(() => document.getElementById('errbar').textContent));
  if (!(await page.evaluate(() => !!window.TLS))) { console.log(errs.join('\n')); await br.close(); srv.close(); return; }
  await page.click('#btnNew'); await page.waitForTimeout(600);
  const out = await page.evaluate(async () => {
    const g = TLS.game, UI = TLS.UI, log = [], $ = (i) => document.getElementById(i);
    const T = (name, fn) => { try { fn(); } catch (e) { log.push('FAIL ' + name + ': ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')); } };
    const step = (n, dt) => { for (let i = 0; i < n; i++) g.updatePlay(dt || 0.05); };
    const skip = () => { for (let i = 0; i < 80 && UI.conv; i++) { const b = document.querySelector('#dlgChoices button'); if (b && !$('dlgChoices').classList.contains('hidden') && UI.conv.choicesShown) b.click(); else $('dialogue').click(); } };
    const closeAll = () => { for (let i = 0; i < 6; i++) { UI.closeTop(); } };
    T('boot step', () => step(120)); log.push('mode=' + g.mode + ' conv=' + !!UI.conv + ' gary=' + !!g.gary);
    T('gary conv', () => { step(60); skip(); step(200); });
    T('clock', () => { g.state.t = 5; step(5); });
    // every interactable
    g.spots.forEach((s) => T('spot ' + s.id, () => { const q = typeof s.p === 'function' ? s.p() : s.p; if (!q) return; g.player.teleport(q[0], q[2] + 1, 0); s.label(); g.flags.holding = s.id === 'spill' ? 'mop' : g.flags.holding; s.act(); step(3); if (g.hold) { step(100); } skip(); closeAll(); g.input.useHeld = false; step(2); }));
    T('focus', () => { g.focus(); g.onTap(100, 100); });
    // director events
    const d = g.dir;
    ['spawnWalt', 'spawnMarissa', 'spawnRaincoat'].forEach((n) => T(n, () => { d[n](); step(900); const c = d.customer; log.push(n + ' -> ' + (c && c.state)); if (c && c.state === 'wait') { d.talk(); skip(); step(5); d.openPos(); } if (UI.pos) { const m = UI.pos; m.onAuth(2); m.sel = (d.customer ? d.customer.order.slice() : []); m.onPay(m.sel); } closeAll(); step(900); }));
    ['noiseStock', 'radioVoices', 'silhouetteFlash', 'camGhostOn', 'pumpGhost', 'powerOut', 'powerBack', 'spawnWoman'].forEach((n) => T(n, () => { d[n](); step(200); }));
    T('woman talk', () => { step(300); skip(); d.womanLeaves(); step(200); });
    ['phone_gary1', 'phone_marissa', 'phone_danny', 'phone_gary2', 'phone_earl'].forEach((k) => T('ring ' + k, () => { d.ring(k); step(10); d.answerPhone(); skip(); step(20); }));
    T('hunt', () => { g.player.teleport(0.7, 0, 0); d.startHunt(); step(800); log.push('hunt e=' + d.hunt && d.hunt.e.pos.x); d.stopHunt(); g.flags.hunt_wanted = false; step(40); });
    T('caught', () => { d.startHunt(); step(400); g.caught(); step(100); });
    ['dannyCall', 'dannyFreed', 'realHelp', 'marissaCall'].forEach((n) => T('fx ' + n, () => { g.fx(n); step(30); }));
    T('window/scare ticks', () => { g.state.t = 270; g.player.teleport(0, 3, 0); step(20); g.state.t = 100; for (let i = 0; i < 40; i++) { d.ambT = 0; step(2); } });
    T('cellar', () => { g.world.setDoor('cellar', true, true); g.player.teleport(-0.5, -8.5, 0); step(5); log.push('zone ' + g.zone()); g.leaveCellar(); step(3); });
    T('pc', () => { g.openPC(); step(2); UI.closePC(); g.openCCTV(); step(30); UI.closeCCTV(); });
    T('journal/pause', () => { g.toggleJournal(); UI.renderJournal(); g.toggleJournal(); g.setPaused(true); g.setPaused(false); g.onPauseKey(); g.onPauseKey(); });
    T('save/load', () => { log.push('save=' + g.save(true)); g.continueGame(); step(60); skip(); log.push('after load mode=' + g.mode + ' t=' + g.state.t.toFixed(1)); });
    T('flee', () => { g.state.t = 200; g.player.teleport(0, 29, 0); step(3); });
    T('endings', () => { ['closing_time'].forEach((k) => g.endGame(k)); });
    await new Promise((r) => setTimeout(r, 2200)); log.push('ending visible=' + !$('ending').classList.contains('hidden') + ' errbar=' + $('errbar').textContent);
    T('menu', () => { g.quitToMenu(); log.push('menu visible=' + !$('menu').classList.contains('hidden')); });
    await new Promise((r) => setTimeout(r, 300));
    return log.join('\n');
  });
  console.log(out); console.log('---- page errors ----'); console.log(errs.slice(0, 12).join('\n') || 'none'); await br.close(); srv.close();
})().catch((e) => { console.log('RUNNER', e.message); process.exit(1); });
