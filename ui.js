// DOM user interface: menus, HUD, dialogue, POS, office PC, CCTV, reader, safe, journal, pause, endings.
import { $, show, fmtClock24 } from './util.js';
import { Sound } from './audio.js';
import { CONV, NAMES, DOCS, PC_FILES, PASSWORD, ENDINGS, ENDING_ORDER, ENDING_HINTS, TASKS, CLUES } from './story.js';

const click = (n) => Sound.play(n || 'ui_click');
const bindBtn = (id, fn) => { const el = $(id); if (!el) return; el.addEventListener('click', (e) => { e.preventDefault(); click(); fn(e); }); };
let toastT = 0, subT = 0, typeTimer = 0;

export const UI = {
  open: 0, // count of blocking overlays
  init(h) {
    this.h = h;
    bindBtn('btnNew', () => h.newGame()); bindBtn('btnContinue', () => h.continueGame());
    bindBtn('btnSettings', () => this.showSettings(true, 'menu')); bindBtn('btnHow', () => { show($('how'), true); }); bindBtn('btnHowBack', () => show($('how'), false));
    bindBtn('btnEndings', () => { this.renderEndings(); show($('endings'), true); }); bindBtn('btnEndBack', () => show($('endings'), false));
    bindBtn('btnSettingsBack', () => { this.showSettings(false); h.saveSettings(); });
    bindBtn('btnResetSave', () => this.confirm('Erase save data?', 'This deletes your saved night and the endings you unlocked.', () => { h.eraseAll(); this.refreshMenu(); }));
    bindBtn('pResume', () => h.resume()); bindBtn('pJournal', () => { show($('pause'), false); this.openJournal(h, true); }); bindBtn('pSave', () => { const ok = h.save(true); $('pauseMsg').textContent = ok ? 'Game saved.' : 'Saving is unavailable in this browser (private mode?).'; });
    bindBtn('pSettings', () => { show($('pause'), false); this.showSettings(true, 'pause'); }); bindBtn('pMenu', () => this.confirm('Quit to menu?', 'Progress since the last save is lost. The game also autosaves as you play.', () => h.quitToMenu()));
    bindBtn('journalClose', () => { show($('journal'), false); h.journalClosed(); }); bindBtn('readerClose', () => this.closeReader());
    bindBtn('posClose', () => this.closePOS()); bindBtn('pcClose', () => this.closePC()); bindBtn('safeClose', () => this.closeSafe()); bindBtn('cctvClose', () => this.closeCCTV());
    bindBtn('endMenu', () => h.quitToMenu()); bindBtn('endRetry', () => h.continueGame()); bindBtn('rotateOk', () => { show($('rotate'), false); this.rotateDismissed = true; });
    document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { click(); this.journalTab = b.dataset.tab; this.renderJournal(); }));
    const S = h.settings;
    const bindRange = (id, key, f) => { const el = $(id); el.value = f.to(S[key]); el.addEventListener('input', () => { S[key] = f.from(+el.value); h.applySettings(); }); };
    bindRange('setVol', 'volume', { to: (v) => v * 100, from: (v) => v / 100 }); bindRange('setSens', 'sens', { to: (v) => v * 100, from: (v) => v / 100 }); bindRange('setBright', 'bright', { to: (v) => v * 100, from: (v) => v / 100 });
    const q = $('setQual'); q.value = S.quality; q.addEventListener('change', () => { S.quality = q.value; h.applySettings(); });
    [['setInvert', 'invert'], ['setBob', 'bob'], ['setLeft', 'left'], ['setShake', 'shake']].forEach(([id, k]) => { const el = $(id); el.checked = !!S[k]; el.addEventListener('change', () => { S[k] = el.checked; h.applySettings(); }); });
    $('dialogue').addEventListener('click', (e) => { if (e.target.closest('#dlgChoices button')) return; this._advance(); });
    $('confirmNo').addEventListener('click', () => { click('ui_back'); show($('confirm'), false); }); $('confirmYes').addEventListener('click', () => { click(); show($('confirm'), false); if (this._confirmCb) this._confirmCb(); });
    window.addEventListener('keydown', (e) => { if ((e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') && this.conv && !$('dialogue').classList.contains('hidden') && !(this.conv.choicesShown)) { e.preventDefault(); this._advance(); } if (e.code === 'Escape') this.closeTop(); });
  },
  anyOpen() { return ['pos', 'pc', 'cctv', 'reader', 'safe', 'journal', 'pause', 'settings', 'confirm', 'ending', 'menu'].some((id) => !$(id).classList.contains('hidden')) || !$('dialogue').classList.contains('hidden'); },
  closeTop() { for (const id of ['reader', 'safe', 'pos', 'pc', 'cctv']) if (!$(id).classList.contains('hidden')) { ({ reader: () => this.closeReader(), safe: () => this.closeSafe(), pos: () => this.closePOS(), pc: () => this.closePC(), cctv: () => this.closeCCTV() })[id](); return true; } return false; },

  // ----- loading / menu -----
  setLoading(p, txt) { $('loadbar').style.width = Math.round(p * 100) + '%'; if (txt) $('loadtxt').textContent = txt; },
  hideLoading() { show($('loading'), false); },
  loadError(msg) { $('loadtxt').innerHTML = msg; $('loadtxt').style.color = '#e88'; },
  showMenu(on) { show($('menu'), on); if (on) this.refreshMenu(); },
  refreshMenu() { const h = this.h; const has = h.hasSave(); $('btnContinue').disabled = !has; const n = h.endingsUnlocked().length; $('endCount').textContent = '(' + n + '/' + ENDING_ORDER.length + ')'; $('menuFoot').textContent = h.storageOk() ? 'Best played in landscape with headphones.' : 'Saving is unavailable in this browser mode.'; },
  showSettings(on, from) { this._settingsFrom = from || this._settingsFrom; show($('settings'), on); if (!on && this._settingsFrom === 'pause') show($('pause'), true); },
  renderEndings() {
    const got = this.h.endingsUnlocked(); $('endList').innerHTML = ENDING_ORDER.map((k) => { const e = ENDINGS[k], g = got.indexOf(k) >= 0; return '<div class="endrow ' + (g ? 'got' : '') + '"><b>' + (g ? e.n + '. ' + e.title : e.n + '. ???') + '</b><span>' + (g ? e.sub : ENDING_HINTS[k]) + '</span></div>'; }).join('');
  },
  confirm(title, text, cb) { $('confirmTitle').textContent = title; $('confirmText').textContent = text; this._confirmCb = cb; show($('confirm'), true); },

  // ----- HUD -----
  showHud(on) { show($('hud'), on); show($('touch'), on); },
  setClock(txt) { if (this._clock !== txt) { this._clock = txt; $('clock').textContent = txt; } },
  setObjective(txt) { if (this._obj !== txt) { this._obj = txt; $('objective').innerHTML = txt ? '<b>OBJECTIVE</b>' + txt : ''; } },
  setBattery(p, on) { const f = $('batFill'); f.style.width = Math.max(2, p * 100) + '%'; f.className = p < 0.15 ? 'crit' : p < 0.35 ? 'low' : ''; },
  setHolding(txt) { const el = $('holding'); if (txt) { el.textContent = 'Carrying: ' + txt; show(el, true); } else show(el, false); },
  setPrompt(txt, ready) { const el = $('prompt'); if (txt !== this._prompt) { this._prompt = txt; if (txt) { el.textContent = txt; show(el, true); } else show(el, false); } $('cross').classList.toggle('act', !!txt); $('btnUse').classList.toggle('ready', !!txt); },
  holdRing(p) { const el = $('holdring'); if (p === null || p === undefined) { show(el, false); return; } show(el, true); el.firstElementChild.style.setProperty('--p', Math.round(p * 100)); },
  toast(txt, secs) { const el = $('toast'); el.textContent = txt; show(el, true); clearTimeout(toastT); toastT = setTimeout(() => show(el, false), (secs || 3) * 1000); },
  subtitle(txt, secs) { const el = $('subtitle'); if (!txt) { show(el, false); return; } el.textContent = txt; show(el, true); clearTimeout(subT); subT = setTimeout(() => show(el, false), (secs || 3) * 1000); },
  flash(a, ms) { const el = $('fx-flash'); el.style.transition = 'none'; el.style.opacity = a; requestAnimationFrame(() => { el.style.transition = 'opacity ' + (ms || 300) + 'ms'; el.style.opacity = 0; }); },
  fade(a, ms) { const el = $('fx-fade'); el.style.transition = 'opacity ' + (ms || 600) + 'ms'; el.style.opacity = a; },
  vignette(a) { $('fx-vignette').style.opacity = a; },
  scare(ms) { const el = $('fx-scare'); el.classList.add('on'); setTimeout(() => el.classList.remove('on'), ms || 700); },
  rotateCheck() { const portrait = window.innerHeight > window.innerWidth; show($('rotate'), portrait && this.h.isTouch() && !this.rotateDismissed && this.h.inGame()); },

  // ----- dialogue -----
  playConv(key, game, onEnd) {
    const c = CONV[key]; if (!c) { onEnd && onEnd(); return; }
    this.conv = { c, node: null, onEnd, game, typing: false, full: '', choicesShown: false }; this.open++; this._go(c.start);
  },
  _go(id) {
    const cv = this.conv; if (!cv) return; const n = cv.c.nodes[id]; cv.node = n; cv.choicesShown = false; const g = cv.game;
    show($('dialogue'), true); $('dlgChoices').innerHTML = ''; show($('dlgHint'), true);
    if (n.set) Object.assign(g.flags, n.set);
    if (n.fx && !n.end && !n.choices) g.fx(n.fx);
    if (n.t) { $('dlgName').textContent = NAMES[n.who] || ''; cv.full = n.t; $('dlgText').textContent = ''; let i = 0; cv.typing = true; clearInterval(typeTimer);
      const dur = Sound.voice(n.who, n.t); const per = Math.max(14, Math.min(45, (dur * 1000) / n.t.length)); typeTimer = setInterval(() => { i += 1; $('dlgText').textContent = cv.full.slice(0, i); if (i >= cv.full.length) { clearInterval(typeTimer); cv.typing = false; this._afterText(); } }, per); }
    else { $('dlgName').textContent = NAMES[n.who] || ''; $('dlgText').textContent = ''; cv.typing = false; this._afterText(); }
  },
  _afterText() {
    const cv = this.conv; if (!cv) return; const n = cv.node, g = cv.game;
    if (n.choices) {
      const list = n.choices.filter((c) => (!c.need || g.cond(c.need)) && (!c.not || !g.cond(c.not))); cv.choicesShown = true; show($('dlgHint'), false); const box = $('dlgChoices'); box.innerHTML = '';
      list.forEach((c) => { const b = document.createElement('button'); b.textContent = c.t; b.addEventListener('click', (e) => { e.stopPropagation(); click(); if (c.set) Object.assign(g.flags, c.set); if (c.fx) g.fx(c.fx); if (c.next) this._go(c.next); else this._end(); }); box.appendChild(b); });
    }
  },
  _advance() {
    const cv = this.conv; if (!cv) return; if (cv.typing) { clearInterval(typeTimer); $('dlgText').textContent = cv.full; cv.typing = false; this._afterText(); return; }
    const n = cv.node; if (n.choices) return;
    if (n.end) { if (n.fx) cv.game.fx(n.fx); this._end(); return; } if (n.next) this._go(n.next); else this._end();
  },
  _end() { const cv = this.conv; clearInterval(typeTimer); this.conv = null; show($('dialogue'), false); this.open = Math.max(0, this.open - 1); if (cv && cv.onEnd) cv.onEnd(); },
  convActive() { return !!this.conv; },
  say(who, text, secs) { Sound.voice(who, text); this.subtitle((NAMES[who] ? NAMES[who] + ': ' : '') + text, secs || 4); },

  // ----- POS -----
  openPOS(m) {
    this.pos = m; m.sel = []; show($('pos'), true); this.renderPOS();
    $('posKey').onclick = () => { click(); m.onKey && m.onKey(); this.renderPOS(); }; $('posClear').onclick = () => { click('ui_back'); m.sel = []; this.renderPOS(); }; $('posPay').onclick = () => { m.onPay(m.sel.slice()); };
  },
  renderPOS() {
    const m = this.pos; if (!m) return; const P = m.pumps();
    $('posPumps').innerHTML = P.map((p) => '<div class="pumprow"><span>PUMP ' + p.n + '</span><span class="st">' + (p.state === 'idle' ? 'IDLE' : p.state === 'auth' ? 'AUTHORIZED' : p.state === 'waiting' ? 'WAITING' : 'FUELING') + '</span><button class="pbtn ' + (p.state === 'auth' ? 'on' : '') + '" data-n="' + p.n + '"' + (p.state === 'idle' ? ' disabled' : '') + '>' + (p.state === 'waiting' ? 'Authorize $20' : p.state === 'auth' ? 'Authorized' : '---') + '</button></div>').join('');
    $('posPumps').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { click(); m.onAuth(+b.dataset.n); this.renderPOS(); }));
    $('posKey').disabled = !m.keyAvailable(); const cu = m.customer();
    $('posCustomerH').textContent = cu ? 'Customer: ' + cu.name : 'Customer'; $('posOrder').innerHTML = cu ? '<b>Order slip</b><br>' + cu.order.map((id) => '&bull; ' + m.items[id].name).join('<br>') : 'No customer at the counter.';
    $('posItems').innerHTML = Object.keys(m.items).filter((id) => !m.items[id].hidden || m.items[id].hidden() === false).map((id) => '<button class="pbtn" data-id="' + id + '">' + m.items[id].name + '<br>$' + m.items[id].price.toFixed(2) + '</button>').join('');
    $('posItems').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { Sound.play('register_beep'); m.sel.push(b.dataset.id); this.renderPOS(); }));
    const tot = m.sel.reduce((s, id) => s + m.items[id].price, 0); $('posTotal').textContent = 'TOTAL $' + tot.toFixed(2) + (m.sel.length ? '  (' + m.sel.length + ' items)' : '');
    $('posPay').disabled = !cu;
  },
  closePOS() { if ($('pos').classList.contains('hidden')) return; show($('pos'), false); const m = this.pos; this.pos = null; m && m.onClose && m.onClose(); },

  // ----- office PC -----
  openPC(m) {
    this.pcm = m; show($('pc'), true); const body = $('pcBody'); $('pcTitle').textContent = 'SHIFTWORKS TERMINAL v2.1'; Sound.play('pc_boot');
    if (m.loggedIn()) { this._pcDesk(); return; }
    body.innerHTML = '<pre>BOOTING...\nMEMORY CHECK ... OK\nLOADING SHIFTWORKS ...</pre>'; setTimeout(() => { if (!this.pcm) return; this._pcLogin(); }, 1100);
  },
  _pcLogin(err) {
    const m = this.pcm, body = $('pcBody'); body.innerHTML = '<pre>MILE 41 GAS &amp; GO\nEMPLOYEE LOGIN\n</pre><div>PASSWORD: <input id="pcPass" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"> <button id="pcGo">ENTER</button></div><div id="pcErr" class="pc-err">' + (err ? 'ACCESS DENIED' : '') + '</div><div><button id="pcHint">Hint</button></div><pre id="pcHintTxt"></pre>';
    const go = () => { const v = $('pcPass').value.trim().toLowerCase(); if (v === PASSWORD) { Sound.play('pc_ok'); m.onLogin(); this._pcDesk(); } else { Sound.play('pc_error'); this._pcLogin(true); } };
    $('pcGo').onclick = go; $('pcPass').addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); Sound.play('pc_key'); }); $('pcHint').onclick = () => { Sound.play('pc_key'); $('pcHintTxt').textContent = m.noteSeen() ? 'Password: ' + PASSWORD + ' (from the sticky note)' : 'Gary said: "on a sticky note under the keyboard".'; };
  },
  _pcDesk() {
    const m = this.pcm, body = $('pcBody'); body.innerHTML = '<pre>WELCOME, NIGHT CLERK.  ' + fmtClock24(m.minutes(), 0) + '</pre><div id="pcMenu"></div><pre id="pcFile"></pre>';
    const menu = $('pcMenu'); const add = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { Sound.play('pc_key'); fn(); }; menu.appendChild(b); };
    add(m.clockedIn() ? 'TIME CLOCK (done)' : 'TIME CLOCK: CLOCK IN', () => { if (!m.clockedIn()) { m.onClockIn(); $('pcFile').textContent = 'CLOCKED IN. HAVE A GOOD SHIFT.'; this._pcDesk(); } else $('pcFile').textContent = 'Already clocked in.'; });
    Object.keys(PC_FILES).forEach((k) => { const f = PC_FILES[k]; add(f.name, () => { $('pcFile').textContent = f.body; if (f.clue) m.onClue(f.clue); if (f.action === 'cam6') { const b = document.createElement('button'); b.textContent = m.cam6() ? 'CAM 6 CONNECTED' : 'RECONNECT CAM 6'; b.onclick = () => { m.onCam6(); Sound.play('pc_ok'); b.textContent = 'CAM 6 CONNECTED'; }; $('pcFile').appendChild(document.createElement('br')); $('pcFile').appendChild(b); } }); });
  },
  closePC() { if ($('pc').classList.contains('hidden')) return; show($('pc'), false); const m = this.pcm; this.pcm = null; m && m.onClose && m.onClose(); },

  // ----- CCTV -----
  openCCTV(m) {
    this.cctv = m; show($('cctv'), true); document.body.classList.add('cctv-on'); const box = $('cctvBtns'); box.innerHTML = '';
    m.cams.forEach((c, i) => { if (c.hidden && !m.cam6()) return; const b = document.createElement('button'); b.textContent = 'CAM ' + (i + 1); b.dataset.i = i; b.addEventListener('click', () => { Sound.play('static_burst', { vol: 0.5 }); m.select(i); this.cctvSel(i); }); box.appendChild(b); });
    this.cctvSel(m.index);
  },
  cctvSel(i) { $('camName').textContent = this.cctv.cams[i].name; $('cctvBtns').querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.i === i)); },
  cctvTime(txt) { $('camTime').textContent = txt; },
  closeCCTV() { if ($('cctv').classList.contains('hidden')) return; show($('cctv'), false); document.body.classList.remove('cctv-on'); const m = this.cctv; this.cctv = null; m && m.onClose && m.onClose(); },

  // ----- reader / safe -----
  openReader(doc, cb) { $('readerTitle').textContent = doc.title; $('readerBody').textContent = doc.body; $('readerPaper').classList.toggle('hand', !!doc.hand); this._readerCb = cb; show($('reader'), true); Sound.play('paper'); },
  closeReader() { if ($('reader').classList.contains('hidden')) return; show($('reader'), false); const cb = this._readerCb; this._readerCb = null; cb && cb(); },
  openSafe(onSubmit, onClose) {
    let code = ''; const disp = $('safeDisp'), pad = $('safePad'); disp.textContent = '----'; disp.style.color = '#7cf29a'; this._safeClose = onClose; show($('safe'), true);
    const upd = () => { disp.textContent = (code + '----').slice(0, 4).split('').join(''); }; pad.innerHTML = '';
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].forEach((k) => { const b = document.createElement('button'); b.textContent = k; b.addEventListener('click', () => {
      if (k === 'C') { code = ''; Sound.play('ui_back'); upd(); return; }
      if (k === 'OK') { Sound.play('safe_dial'); const ok = onSubmit(code); if (!ok) { disp.textContent = 'ERR '; disp.style.color = '#f27c7c'; Sound.play('pc_error'); setTimeout(() => { code = ''; disp.style.color = '#7cf29a'; upd(); }, 700); } else this.closeSafe(true); return; }
      if (code.length < 4) { code += k; Sound.play('keypad'); upd(); } }); pad.appendChild(b); });
  },
  closeSafe(done) { if ($('safe').classList.contains('hidden')) return; show($('safe'), false); const cb = this._safeClose; this._safeClose = null; cb && cb(done); },

  // ----- journal -----
  openJournal(h, fromPause) { this.jh = h; this.journalTab = this.journalTab || 'tasks'; this._jFromPause = !!fromPause; show($('journal'), true); this.renderJournal(); h.journalOpened(); },
  renderJournal() {
    const h = this.jh, tab = this.journalTab; document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab)); const box = $('journalBody'); let html = '';
    if (tab === 'tasks') html = TASKS.map((t) => '<div class="jitem ' + (h.state.tasks[t.id] ? 'done' : '') + '">' + t.t + '</div>').join('') + '<div class="jitem"><b>NIGHT</b>' + h.objectiveText() + '</div>';
    else if (tab === 'clues') { const ks = Object.keys(h.state.clues); html = ks.length ? ks.map((k) => '<div class="jitem"><b>CLUE</b>' + CLUES[k] + '</div>').join('') : '<div class="jitem">Nothing yet. Read notes, use the computer, look around.</div>'; }
    else { const ds = Object.keys(h.state.docs); html = ds.length ? ds.map((k) => '<div class="jitem"><b>' + DOCS[k].title + '</b><button class="btn small" data-doc="' + k + '">Read</button></div>').join('') : '<div class="jitem">No notes collected.</div>'; }
    box.innerHTML = html; box.querySelectorAll('[data-doc]').forEach((b) => b.addEventListener('click', () => { click(); this.openReader(DOCS[b.dataset.doc], null); }));
  },

  // ----- pause -----
  showPause(on) { show($('pause'), on); if (on) $('pauseMsg').textContent = ''; },

  // ----- endings -----
  playEnding(key, alt, h) {
    const E = ENDINGS[key], pages = alt && E.alt ? E.alt : E.pages; const el = $('ending'), tx = $('endText'); show(el, true); show($('endTitle'), false); show($('endSub'), false); show($('endBtns'), false); tx.style.opacity = 0; tx.textContent = ''; let i = 0; this.open++;
    Sound.play('ending_sting_' + E.sting);
    const next = () => { if (i < pages.length) { tx.style.opacity = 0; setTimeout(() => { tx.textContent = pages[i++]; tx.style.opacity = 1; Sound.voice('radio', ''); this._endT = setTimeout(next, 5200 + tx.textContent.length * 32); }, 900); }
      else { tx.style.opacity = 0; setTimeout(() => { tx.textContent = ''; $('endTitle').textContent = E.title; $('endSub').textContent = 'ENDING ' + E.n + ' OF ' + ENDING_ORDER.length + '  -  ' + E.sub; show($('endTitle'), true); show($('endSub'), true); show($('endBtns'), true); $('endRetry').disabled = !h.hasSave(); this.open = Math.max(0, this.open - 1); }, 900); } };
    el.onclick = () => { if (i < pages.length) { clearTimeout(this._endT); next(); } }; next();
  },
  hideEnding() { clearTimeout(this._endT); show($('ending'), false); },
};
