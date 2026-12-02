// Game: ties the world, player, UI, audio, Director and save system together.
import { clamp, damp, store, isTouch, fmtClock, fmtClock24, $, show } from './util.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';
import { Input, Player } from './controls.js';
import { DOCS, CLUES, TASKS, NAMES, SAFE_CODE } from './story.js';
import { Director } from './director.js';
import { zoneAt, roomAt, underCanopy, CELLAR_X } from './outside.js';

const T = window.THREE;
const SEC_PER_MIN = 3.3, SAVE_KEY = 'tls_save_v1', SET_KEY = 'tls_settings_v1', END_KEY = 'tls_endings_v1';
const DEF_SET = { volume: 0.85, sens: 1, bright: 0.5, quality: 'high', invert: false, bob: true, left: false, shake: true };
const fresh = () => ({ t: 0, tasks: {}, clues: {}, docs: {}, done: {}, power: true, flashOn: false, battery: 1, batteries: 0, served: 0, pcLogged: false, stats: { scares: 0 }, picked: {}, helpT: null });
const DOORS = ['front', 'office', 'stock', 'restroom', 'back', 'cellar'];
const SERVING = ['wait', 'talk', 'serve'];

export class Game {
  constructor(world, renderer, quality) {
    const g = this; this.world = world; this.renderer = renderer; this.quality = quality; this.mode = 'boot'; this.paused = false; this.ending = false; this.time = 0; this.state = fresh(); this.flags = { radio: 'off' };
    this.settings = Object.assign({}, DEF_SET, { quality }, store.getJSON(SET_KEY) || {});
    this.input = new Input(); this.player = new Player(world); this.dir = new Director(this);
    this.spots = []; this.props = {}; this.hold = null; this.focusSpot = null; this.caughtT = 0; this.gary = null; this.inJournal = false; this.pr = renderer.getPixelRatio(); this.prMax = this.pr; this.fpsT = 0; this.fpsN = 0; this.clockSec = -1; this._inpOn = null; this.camIndex = 0; this.saveT = 0; this.hatchA = 0; this.last = performance.now(); this.cctvOpen = false; this.monT = 0;
    this.h = { settings: this.settings, get state() { return g.state; }, newGame: () => g.newGame(), continueGame: () => g.continueGame(), saveSettings: () => g.saveSettings(), applySettings: () => g.applySettings(), eraseAll: () => g.eraseAll(), hasSave: () => g.hasSave(), endingsUnlocked: () => g.endingsUnlocked(), storageOk: () => store.ok, resume: () => g.setPaused(false), save: (m) => g.save(m), quitToMenu: () => g.quitToMenu(), journalOpened: () => { g.inJournal = true; }, journalClosed: () => { g.inJournal = false; if (g.paused) UI.showPause(true); }, isTouch, inGame: () => g.mode === 'play', objectiveText: () => g.objectiveText() };
    UI.init(this.h);
    this.player.stepCb = () => { const p = this.player, r = roomAt(p.x, p.z); Sound.play(r === 'outside' ? (p.z < -8.5 ? 'step_gravel' : 'step_wet') : r === 'back' || r === 'cellar' ? 'step_concrete' : 'step_tile', { vol: this.input.isRunning() ? 0.9 : 0.55 }); };
    this.input.on('use', () => this.onUse()).on('flash', () => this.toggleFlash()).on('journal', () => this.toggleJournal()).on('pause', () => this.onPauseKey()).on('tap', (x, y) => this.onTap(x, y));
    this.makeProps(); this.buildSpots(); this.applySettings(); this.resize();
    window.addEventListener('resize', () => this.resize()); window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'play' && !this.paused && !this.ending) this.setPaused(true); });
    window.addEventListener('pagehide', () => { if (this.mode === 'play') this.autosave(); });
    this._frame = (n) => this.frame(n); requestAnimationFrame(this._frame);
  }

  // ---------- small helpers ----------
  busy() { return !!(UI.conv || UI.pos || UI.pcm || !$('reader').classList.contains('hidden') || !$('safe').classList.contains('hidden') || this.ending || this.caughtT > 0); }
  zone() { return zoneAt(this.player.x, this.player.z); }
  toast(t, s) { UI.toast(t, s); Sound.play('ui_notify', { vol: 0.5 }); }
  say(who, t, s) { UI.say(who, t, s); }
  vis(name, v) { const o = this.world.obj[name]; if (o) o.visible = !!v; }
  addClue(k) { if (!CLUES[k] || this.state.clues[k]) return; this.state.clues[k] = 1; this.toast('New clue added to your journal.'); }
  doTask(id) { const s = this.state; if (s.tasks[id]) return; s.tasks[id] = 1; const t = TASKS.find((x) => x.id === id); this.toast('Done: ' + (t ? t.t : id)); Sound.play('objective', { vol: 0.6 }); this.checkpoint(); }
  readDoc(key, cb) { const d = DOCS[key]; if (!d) { if (cb) cb(); return; } this.state.docs[key] = 1; if (d.clue) this.addClue(d.clue); Sound.play('paper'); UI.openReader(d, cb); }
  startConv(key, onEnd) { UI.playConv(key, this, () => { const c = this.dir.customer; if (c && c.state === 'talk') c.state = 'wait'; if (onEnd) onEnd(); }); }
  cond(n) { const F = this.flags; if (n === 'has_burn') return !!(F.has_gascan && F.has_lighter); if (n === 'served_two') return this.state.served >= 2; if (n === 'ledger_read') return !!this.state.clues.ledger_read; return !!F[n]; }
  objectiveText() {
    const s = this.state, F = this.flags; if (this.ending) return '';
    if (F.hunt) return 'Something is hunting you. Keep moving. Light slows it down.'; if (F.sheriff_called) return 'Survive until help arrives.';
    if (F.danny_freed) return 'Call the sheriff from the front counter phone.'; if (F.hatch_open) return 'Speak to Danny.'; if (F.has_cellar_key) return 'Go down into the cellar (stock room, back wall).';
    if (!s.power) return 'The power is out. Take the flashlight from the office, then pull the breaker lever in the stock room.';
    const t = TASKS.find((x) => !s.tasks[x.id]); if (t && s.t < 200) return t.t + '.'; return 'Find out what is wrong with this place. Notes, cameras, the office computer.';
  }

  // ---------- props & interactables ----------
  makeProps() {
    const w = this.world, S = w.spots, add = (key, geo, hex, p, rz) => { const m = new T.Mesh(geo, w.solid(hex, 0.4, 0.6)); m.position.set(p[0], p[1] - 0.04, p[2]); if (rz) m.rotation.z = rz; m.castShadow = false; w.scene.add(m); this.props[key] = m; };
    add('flashlight', new T.CylinderGeometry(0.03, 0.04, 0.2, 10), 0x2a3038, S.flashlight, Math.PI / 2); add('locket', new T.CylinderGeometry(0.035, 0.035, 0.012, 14), 0xd8d8e0, S.locket, 0);
    S.batteries.forEach((p, i) => add('bat' + i, new T.CylinderGeometry(0.025, 0.025, 0.1, 8), 0xd8b020, p, Math.PI / 2));
    ['windowHelp', 'windowHand', 'mirrorText'].forEach((n) => this.vis(n, false));
  }
  buildSpots() {
    const g = this, w = this.world, S = w.spots, O = w.obj, F = () => g.flags, st = () => g.state, d = this.dir;
    const add = (id, p, label, act, o) => g.spots.push(Object.assign({ id, p, r: 1.9, label, act, cone: 0.8 }, o));
    const noPower = () => { if (!st().power) { g.toast('No power.'); Sound.play('ui_error', { vol: 0.5 }); return true; } return false; };
    const hasCust = () => { const c = d.customer; return c && c.npc && SERVING.indexOf(c.state) >= 0 ? c : null; };
    add('register', S.register, () => (hasCust() && hasCust().order.length ? 'Ring up customer' : 'Register and pumps'), () => { if (noPower()) return; const c = hasCust(); if (c && !c.order.length && d.talkTarget()) d.talk(); else if (c) d.openPos(); else g.openPOS(); });
    add('customer', () => { const c = d.customer; return c && c.npc ? [c.npc.pos.x, 1.4, c.npc.pos.z] : null; }, () => (d.talkTarget() ? 'Talk' : null), () => d.talk(), { r: 3.4, cone: 0.7 });
    add('phone', S.phone, () => (d.phone && d.phone.ringing ? 'Answer phone' : 'Phone'), () => { if (d.phone && d.phone.ringing) d.answerPhone(); else g.callOut(); });
    add('cctv', S.cctv, () => 'Security monitor', () => { if (!noPower()) g.openCCTV(); });
    add('radio', S.radio, () => (F().radio === 'on' ? 'Turn radio off' : 'Turn radio on'), () => { if (noPower()) return; F().radio = F().radio === 'on' ? 'off' : 'on'; Sound.play('radio_tune'); Sound.setRadio(F().radio === 'on' ? 'music' : 'off'); });
    add('coffee', S.coffee, () => (st().tasks.coffee ? null : 'Brew coffee'), () => { if (noPower()) return; Sound.play('coffee_brew'); g.startHold('coffee', 3.2, 'Brewing...', () => { Sound.play('coffee_pour'); g.doTask('coffee'); if (O.coffeeLed) O.coffeeLed.material.color.setHex(0x33ff66); }); });
    add('mop', S.mop, () => (F().holding || st().tasks.mop ? null : 'Pick up the mop'), () => { F().holding = 'mop'; g.vis('mop', false); Sound.play('pickup'); g.refreshHold(); }, { cone: 0.55, r: 2.4 });
    add('spill', [0.7, 0.3, -0.4], () => (st().tasks.mop ? null : F().holding === 'mop' ? 'Mop the spill' : 'Wet floor (you need the mop)'), () => { if (F().holding !== 'mop') { g.toast('You need the mop from the stock room.'); return; } g.startHold('spill', 3.5, 'Mopping...', () => { Sound.play('mop_slosh'); g.vis('spill', false); g.vis('mop', true); F().holding = null; g.refreshHold(); g.doTask('mop'); }); }, { cone: 0.5, r: 2.4 });
    add('box', S.box, () => (F().holding || st().tasks.restock ? null : 'Pick up the box of chips'), () => { F().holding = 'box'; g.vis('boxChips', false); Sound.play('box_pickup'); g.refreshHold(); }, { cone: 0.55, r: 2.4 });
    const rk = new T.Box3().setFromObject(O.rackStock || new T.Object3D()), rc = rk.isEmpty() ? new T.Vector3(5.5, 1.1, -0.6) : rk.getCenter(new T.Vector3());
    add('rack', [rc.x, 1.1, rc.z], () => (F().holding === 'box' && !st().tasks.restock ? 'Restock the chip rack' : null), () => g.startHold('rack', 3, 'Restocking...', () => { Sound.play('box_drop'); g.vis('rackStock', true); F().holding = null; g.refreshHold(); g.doTask('restock'); }), { r: 2.6, cone: 0.6 });
    add('trash', S.trash, () => (F().holding || st().tasks.trash ? null : 'Take the trash bag'), () => { F().holding = 'trash'; g.vis('trashBag', false); Sound.play('trash_lift'); g.refreshHold(); }, { cone: 0.55, r: 2.4 });
    add('dumpster', S.dumpster, () => (F().holding === 'trash' ? 'Throw trash in the dumpster' : null), () => { Sound.play('trash_drop'); F().holding = null; g.refreshHold(); g.doTask('trash'); }, { r: 2.8, cone: 0.5 });
    add('pc', S.pc, () => 'Office computer', () => { if (!noPower()) g.openPC(); });
    const note = (id, key, label) => add(id, S[id], () => label, () => g.readDoc(key), { cone: 0.6, r: 2.2 });
    note('pcNote', 'note_gary', 'Read the shift list'); note('sticky', 'note_sticky', 'Read the sticky note'); note('missing', 'missing', 'Read the poster'); note('calendar', 'calendar', 'Look at the calendar');
    add('tape', S.tape, () => 'Play the cassette', () => { Sound.play('tape_play'); g.readDoc('tape'); }, { cone: 0.6 });
    add('news', S.news, () => 'Read the newspaper', () => g.readDoc('news_1989', () => g.readDoc('news_1993')), { cone: 0.55 });
    add('fuse', S.fuse, () => (st().power ? 'Breaker box' : 'Pull the breaker lever'), () => { if (st().power) { g.readDoc('fusenote'); return; } if (O.fuseLever) O.fuseLever.rotation.z = 0; d.powerBack(); });
    add('safe', S.safe, () => (F().safe_open ? null : 'Wall safe'), () => { UI.openSafe((c) => { if (c !== SAFE_CODE) return false; F().safe_open = true; F().has_cellar_key = true; if (O.safeDoor) O.safeDoor.rotation.y = -1.7; Sound.play('safe_open'); g.toast('Inside: a cellar key and a silver locket.', 5); return true; }, () => {}); }, { cone: 0.5 });
    add('locket', S.locket, () => (F().safe_open && !F().has_locket ? 'Take the silver locket' : null), () => { F().has_locket = true; g.props.locket.visible = false; Sound.play('pickup'); g.toast('You took the silver locket.'); g.addClue('locket'); }, { cone: 0.5, r: 2.2 });
    add('flashlight', S.flashlight, () => (F().has_flashlight ? null : 'Take the flashlight'), () => { F().has_flashlight = true; g.props.flashlight.visible = false; Sound.play('pickup'); g.toast('Flashlight. Tap the torch button (or press F) to switch it on.', 5); }, { cone: 0.5, r: 2.2 });
    S.batteries.forEach((p, i) => add('bat' + i, p, () => (st().picked['bat' + i] ? null : 'Take the batteries'), () => { st().picked['bat' + i] = 1; g.props['bat' + i].visible = false; st().batteries++; Sound.play('pickup'); g.toast('Spare batteries (' + st().batteries + ').'); }, { cone: 0.5, r: 2.2 }));
    DOORS.forEach((id) => add('door_' + id, () => w.doorPos(id), () => { const dr = w.doors[id]; if (dr.locked) return id === 'cellar' && F().has_cellar_key ? 'Unlock the cellar door' : 'Locked'; return w.isOpen(id) ? 'Close door' : 'Open door'; }, () => {
      const dr = w.doors[id]; if (dr.locked) { if (id === 'cellar' && F().has_cellar_key) { dr.locked = false; F().cellar_unlocked = true; Sound.play('door_unlock'); w.setDoor(id, true); g.toast('The cellar door is open.'); } else { Sound.play('door_locked'); g.toast('It is locked.'); } return; }
      const o = !w.isOpen(id); w.setDoor(id, o); Sound.play(o ? 'door_open' : 'door_close', { pos: w.doorPos(id) }); if (id === 'front') Sound.play('bell', { pos: [3.5, 2, 4] }); }, { r: 2.1, cone: 0.6 }));
    // cellar
    add('stairsUp', S.stairsUp, () => 'Go upstairs', () => g.leaveCellar(), { r: 2.6, cone: 0.3 });
    add('board', S.board, () => 'Study the wall of IDs', () => g.readDoc('board', () => g.readDoc('ledger', () => g.readDoc('polaroid'))), { r: 2.8, cone: 0.5 });
    add('hatch', S.hatch, () => (F().danny_freed || F().burned ? null : F().hatch_open ? 'Speak to Danny' : 'Open the floor hatch'), () => { if (!F().hatch_open) { F().hatch_open = true; Sound.play('hatch_open'); g.vis('remains', true); Sound.play('stinger_low'); d.later(1.6, () => g.startConv('danny_hatch')); } else g.startConv('danny_hatch'); }, { r: 2.6, cone: 0.35 });
    add('gascan', S.gascan, () => (F().has_gascan ? null : 'Take the gas can'), () => { F().has_gascan = true; g.vis('gasCan', false); Sound.play('pickup'); g.toast('A full can of gasoline.'); }, { r: 2.4, cone: 0.5 });
    add('lighter', S.lighter, () => (F().has_lighter ? null : 'Take the lighter'), () => { F().has_lighter = true; g.vis('lighterM', false); Sound.play('lighter'); g.toast('A brass lighter.'); }, { r: 2.4, cone: 0.5 });
  }
  refreshHold() { const h = this.flags.holding; UI.setHolding(h === 'mop' ? 'Mop' : h === 'box' ? 'Box of chips' : h === 'trash' ? 'Trash bag' : ''); }

  // ---------- interaction ----------
  focus() {
    const p = this.player, ex = p.x, ey = p.eye, ez = p.z, cp = Math.cos(p.pitch), fx = -Math.sin(p.yaw) * cp, fy = Math.sin(p.pitch), fz = -Math.cos(p.yaw) * cp; let best = null, bs = -9;
    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i], lab = s.label(); if (!lab) continue; const q = typeof s.p === 'function' ? s.p() : s.p; if (!q) continue;
      if (Math.abs(q[0] - ex) > 4 && s.r < 4) continue; const dx = q[0] - ex, dz = q[2] - ez, dh = Math.hypot(dx, dz); if (dh > s.r) continue; const dy = q[1] - ey, dd = Math.hypot(dh, dy) || 1e-3, dot = (dx * fx + dy * fy + dz * fz) / dd; if (dot < (dh < 1 ? 0.3 : s.cone)) continue; const sc = dot * 2 - dh * 0.2; if (sc > bs) { bs = sc; best = s; best.lab = lab; }
    }
    return best;
  }
  onUse() { if (this.mode !== 'play' || this.paused || this.ending || !this.input.enabled || this.hold) return; const s = this.focus(); if (s) s.act(); }
  onTap(x, y) {
    if (this.mode !== 'play' || this.paused || this.ending || !this.input.enabled || this.hold) return; const p = this.player, cam = this.world.playerCam, v = new T.Vector3(); let best = null, bd = 80;
    for (let i = 0; i < this.spots.length; i++) { const s = this.spots[i]; if (!s.label()) continue; const q = typeof s.p === 'function' ? s.p() : s.p; if (!q) continue; if (Math.hypot(q[0] - p.x, q[2] - p.z) > s.r + 0.5) continue; v.set(q[0], q[1], q[2]).project(cam); if (v.z > 1) continue; const sx = (v.x * 0.5 + 0.5) * innerWidth, sy = (-v.y * 0.5 + 0.5) * innerHeight, dd = Math.hypot(sx - x, sy - y); if (dd < bd) { bd = dd; best = s; } }
    if (best) best.act();
  }
  startHold(id, secs, label, done) { this.hold = { id, t: 0, need: secs, label, done }; }
  updateHold(dt) {
    const H = this.hold; if (!H) { UI.holdRing(null); return; } const f = this.focusSpot;
    if (!f || f.id !== H.id || this.player.moveSpeed > 0.45 || UI.anyOpen()) { this.hold = null; UI.holdRing(null); return; }
    H.t += dt; UI.holdRing(H.t / H.need); if (H.t >= H.need) { this.hold = null; UI.holdRing(null); H.done(); }
  }
  toggleFlash() {
    if (this.mode !== 'play' || this.paused) return; const s = this.state;
    if (!this.flags.has_flashlight) { this.toast('You do not have a flashlight yet.'); return; }
    if (!s.flashOn && s.battery <= 0 && s.batteries <= 0) { this.toast('The batteries are dead.'); return; }
    s.flashOn = !s.flashOn; Sound.play('flashlight_click');
  }
  toggleJournal() { if (this.mode !== 'play' || this.paused || this.ending) return; if (this.inJournal) { show($('journal'), false); this.h.journalClosed(); } else if (!UI.anyOpen()) UI.openJournal(this.h, false); }
  onPauseKey() {
    if (this.mode !== 'play' || this.ending) return; if (this.paused) { this.setPaused(false); return; } if (this.inJournal) { show($('journal'), false); this.h.journalClosed(); return; }
    if (UI.anyOpen()) { UI.closeTop(); return; } this.setPaused(true);
  }
  setPaused(v) { if (this.mode !== 'play') return; this.paused = v; UI.showPause(v); if (v) Sound.suspend(); else { Sound.resume(); this.last = performance.now(); } }

  // ---------- devices ----------
  openPOS() {
    const g = this, d = this.dir; Sound.play('register_open');
    UI.openPOS({ pumps: () => [1, 2, 3, 4].map((n) => ({ n, state: d.pumpState[n] })), customer: () => { const c = d.customer; return c && c.npc && SERVING.indexOf(c.state) >= 0 && c.order.length ? { name: NAMES[c.kind] || c.kind, order: c.order } : null; },
      items: { coffee: { name: 'Coffee', price: 1.89 }, jerky: { name: 'Beef Jerky', price: 3.49 }, chips: { name: 'Salt Chips', price: 2.29 }, soda: { name: 'Cola', price: 1.99 }, gum: { name: 'Gum', price: 1.25 }, water: { name: 'Water', price: 1.49 }, usual: { name: 'The Usual (11/14/89)', price: 1.14, hidden: () => !(d.customer && d.customer.kind === 'raincoat') } },
      keyAvailable: () => false, onKey: () => {}, onAuth: (n) => { if (d.pumpState[n] === 'waiting') { d.pumpState[n] = 'auth'; Sound.play('pump_authorize'); } },
      onPay: (sel) => { const c = d.customer; if (!c || !c.order.length || SERVING.indexOf(c.state) < 0) { g.toast('There is no customer to charge.'); return; } if (sel.slice().sort().join() !== c.order.slice().sort().join()) { Sound.play('ui_error'); g.toast('That is not what they ordered. Check the order slip.'); return; } if (c.kind === 'walt' && d.pumpState[2] !== 'auth') { Sound.play('ui_error'); g.toast('Authorize pump 2 first.'); return; } g.state.served++; c.sold = true; d.finishSale(true); },
      onClose: () => { const c = d.customer; if (c && c.state === 'serve') { c.state = 'wait'; if (c.leaveAfter) { c.leaveAfter = false; d.leaveCustomer(); } } } });
  }
  openPC() {
    const g = this, s = this.state; UI.openPC({ loggedIn: () => s.pcLogged, noteSeen: () => !!s.docs.note_sticky, onLogin: () => { s.pcLogged = true; }, minutes: () => Math.floor(s.t), clockedIn: () => !!s.tasks.clockin, onClockIn: () => g.doTask('clockin'), onClue: (k) => g.addClue(k), cam6: () => !!g.flags.cam6, onCam6: () => { g.flags.cam6 = true; g.toast('Camera 6 reconnected.'); }, onClose: () => {} });
  }
  openCCTV() {
    const g = this; this.cctvOpen = true; this.doTaskLater = null; UI.openCCTV({ cams: this.world.cams, cam6: () => !!g.flags.cam6, index: this.camIndex, select: (i) => { g.camIndex = i; }, onClose: () => { g.cctvOpen = false; g.doTask('cams'); } });
  }
  callOut() {
    const F = this.flags, s = this.state; if (F.sheriff_called) { this.toast('Help is already on the way.'); return; }
    if (F.danny_freed) { Sound.play('dial'); this.startConv('sheriff_real'); } else if (s.t >= 150) { Sound.play('dial'); this.startConv('sheriff_early'); } else this.toast('Nothing is wrong yet. Who would you call?');
  }

  // ---------- story effects (conversation fx) ----------
  fx(name) {
    const d = this.dir, F = this.flags, w = this.world;
    switch (name) {
      case 'garyLeaves': { const n = this.gary; if (!n) break; n.faceMode = 'move'; n.walk([[-1, 3.1], [3.2, 3.2], [3.5, 4.8], [3.5, 6.4], [8, 9], [14, 9]], 1.5, () => { d.removeNpc(n); this.gary = null; Sound.play('car_start', { pos: [14, 1, 9] }); d.later(1.6, () => Sound.play('car_leave', { pos: [14, 1, 9] })); }); break; }
      case 'openPos': d.openPos(); break;
      case 'customerLeaves': case 'raincoatLeaves': { const c = d.customer; if (!c || c.state === 'leaving') break; if (c.state === 'serve') c.leaveAfter = !c.sold; else d.leaveCustomer(); break; }
      case 'marissaGoes': d.marissaGoes(); break;
      case 'giveKey': F.key_given = true; break;
      case 'womanLeaves': d.womanLeaves(); break;
      case 'hangup': Sound.play('phone_hangup'); break;
      case 'marissaCall': F.marissa_called = true; Sound.play('static_burst', { vol: 0.5 }); d.later(5, () => Sound.play('door_creak', { pos: [4.5, 1, -3] })); this.toast('The restroom door creaks open.'); break;
      case 'dannyCall': F.danny_called = true; Sound.play('static_burst', { vol: 0.6 }); d.later(2, () => Sound.play('thump_heavy', { pos: [-0.5, 0, -8] })); this.addClue('danny_missing'); this.toast('He keeps the cellar key in the office safe.', 5); break;
      case 'earlHunt': F.hunt_wanted = true; d.startHunt(); break;
      case 'earlyHelp': d.later(14, () => { if (!this.ending) this.endGame('help_on_the_way'); }); break;
      case 'realHelp': F.sheriff_called = true; this.state.helpT = 85; this.toast('Stay alive until they arrive.', 5); F.hunt_wanted = true; d.later(7, () => d.startHunt(true)); this.checkpoint(); break;
      case 'dannyFreed': F.danny_freed = true; F.locket_given = true; this.vis('remains', false); Sound.play('ghost_vanish'); w.flickerT = 1.4; UI.flash(0.7, 900); F.hunt_wanted = true; d.later(6, () => d.startHunt()); this.toast('Go upstairs. Call the sheriff.', 6); this.checkpoint(); break;
      case 'endFire': F.burned = true; Sound.play('gas_pour'); d.later(1.6, () => { Sound.play('fire_whoosh'); UI.flash(1, 1800); }); d.later(3.8, () => this.endGame('trial_by_fire')); break;
      case 'endNextClerk': UI.fade(1, 1500); d.later(1.7, () => this.endGame('next_clerk')); break;
      default: break;
    }
  }
  caught() {
    if (this.caughtT > 0 || this.ending) return; const d = this.dir; this.caughtT = 3; Sound.play('jumpscare'); UI.scare(900); this.player.shake = 1.5; d.stopHunt(); UI.fade(1, 700);
    d.later(1.6, () => { const w = this.world; this.player.teleport(w.spawn.x, w.spawn.z, w.spawn.yaw); this.state.flashOn = false; this.state.stats.deaths = (this.state.stats.deaths || 0) + 1; UI.fade(0, 1400); this.toast('You blacked out. Something dragged you back to the counter.', 5); if (this.flags.hunt_wanted && !this.ending) d.later(22, () => d.startHunt(true)); });
  }
  endGame(kind, alt) {
    if (this.ending) return; this.ending = true; this.input.setEnabled(false); UI.holdRing(null); UI.fade(1, 1200); Sound.setHeartbeat(0); this.dir.stopHunt();
    const E = store.getJSON(END_KEY) || []; if (E.indexOf(kind) < 0) { E.push(kind); store.setJSON(END_KEY, E); }
    setTimeout(() => { UI.closeTop(); UI.showHud(false); Sound.duck(0.2, 4); UI.fade(0, 400); UI.playEnding(kind, !!alt, this.h); }, 1500);
  }

  // ---------- state sync ----------
  applyWorld() {
    const w = this.world, s = this.state, F = this.flags, O = w.obj; this.dir.clearAll(); this.hold = null;
    DOORS.forEach((id) => { w.setDoor(id, !!(s.doors && s.doors[id]), true); }); w.doors.cellar.locked = !F.cellar_unlocked; w.setPower(s.power); w.flickerT = 0;
    Sound.setLights(s.power ? 'on' : 'off'); Sound.setFridge(s.power); Sound.setRadio(F.radio === 'on' && s.power ? 'music' : 'off'); Sound.setMusicBox(false); Sound.setHeartbeat(0); Sound.setTension(0.15);
    this.vis('spill', !s.tasks.mop); this.vis('mop', !(F.holding === 'mop')); this.vis('boxChips', !(s.tasks.restock || F.holding === 'box')); this.vis('rackStock', !!s.tasks.restock); this.vis('trashBag', !(s.tasks.trash || F.holding === 'trash'));
    this.vis('gasCan', !F.has_gascan); this.vis('lighterM', !F.has_lighter); this.vis('remains', !!F.hatch_open && !F.danny_freed); this.vis('windowHelp', !!s.done.window); this.vis('windowHand', !!s.done.window);
    this.props.flashlight.visible = !F.has_flashlight; this.props.locket.visible = !F.has_locket; for (let i = 0; i < 3; i++) this.props['bat' + i].visible = !s.picked['bat' + i];
    if (O.coffeeLed) O.coffeeLed.material.color.setHex(s.tasks.coffee ? 0x33ff66 : 0x331100); if (O.safeDoor) O.safeDoor.rotation.y = F.safe_open ? -1.7 : 0; if (O.fuseLever) O.fuseLever.rotation.z = s.power ? 0 : 0.9;
    const home = !F.marissa_has_key; this.vis('theKey', home); this.vis('keyHook', home);
    this.hatchA = F.hatch_open ? 1.9 : 0; if (O.hatchPivot) O.hatchPivot.rotation.z = this.hatchA;
    this.refreshHold(); UI.setBattery(s.battery, true); show($('battery'), !!F.has_flashlight); this.world.flashlight.intensity = 0;
  }
  resetRuntime() { this.state = fresh(); this.flags = { radio: 'off' }; this.ending = false; this.caughtT = 0; this.gary = null; this.cctvOpen = false; }
  newGame() { this.audioUp(); this.resetRuntime(); const w = this.world; this.player.teleport(w.spawn.x, w.spawn.z, w.spawn.yaw); this.applyWorld(); this.begin(true); }
  continueGame() {
    this.audioUp(); const sv = store.getJSON(SAVE_KEY); if (!sv || !sv.state) { this.newGame(); return; }
    this.resetRuntime(); this.state = Object.assign(fresh(), sv.state); this.state.doors = sv.doors || {}; this.flags = Object.assign({ radio: 'off' }, sv.flags); delete this.flags.hunt; this.state.flashOn = false;
    this.player.teleport(sv.p.x, sv.p.z, sv.p.yaw); this.applyWorld(); this.begin(false);
  }
  begin(isNew) {
    this.mode = 'play'; this.paused = false; UI.showMenu(false); UI.hideEnding(); UI.showHud(true); UI.showPause(false); UI.fade(1, 0); setTimeout(() => UI.fade(0, 1800), 80); this.applySettings();
    const dl = $('dayLine'); if (dl) dl.textContent = 'NOV 14  -  MILE 41 GAS & GO'; Sound.setRain(1); Sound.setWind(0.5); this.last = performance.now();
    if (isNew) { const n = this.dir.npc('gary'); n.place(-2.1, 2.9, 0); n.faceMode = 'player'; this.gary = n; this.dir.later(2.4, () => this.startConv('gary_intro')); UI.toast('Mile 41 Gas & Go. 11:00 PM. Walk with the stick, tap things to use them.', 6); }
    else { UI.toast('Welcome back. ' + fmtClock(this.state.t), 3); if (this.flags.hunt_wanted && !this.flags.danny_freed) this.dir.later(30, () => this.dir.startHunt(true)); else if (this.flags.hunt_wanted) this.dir.later(25, () => this.dir.startHunt(true)); }
  }
  audioUp() { try { Sound.init(); } catch (e) {} const p = Sound.unlock && Sound.unlock(); if (p && p.then) p.then(() => this.applySettings()); }
  quitToMenu() { this.dir.clearAll(); this.mode = 'menu'; this.paused = false; this.ending = false; this.hold = null; this.input.setEnabled(false); this._inpOn = false; UI.closeTop(); show($('journal'), false); show($('pause'), false); show($('settings'), false); UI.hideEnding(); UI.showHud(false); UI.fade(0, 0); UI.vignette(0.3); Sound.resume(); Sound.setHeartbeat(0); Sound.setTension(0.1); Sound.setMusicBox(false); Sound.setCellar(false); Sound.setLights('on'); this.world.flashlight.intensity = 0; UI.showMenu(true); }

  // ---------- save / settings ----------
  hasSave() { const s = store.getJSON(SAVE_KEY); return !!(s && s.state); }
  endingsUnlocked() { return store.getJSON(END_KEY) || []; }
  save(manual) {
    if (this.mode !== 'play' || this.ending) return false; const w = this.world, p = this.player, doors = {}; DOORS.forEach((id) => { doors[id] = w.isOpen(id); }); const s = Object.assign({}, this.state); delete s.doors;
    return store.setJSON(SAVE_KEY, { v: 1, at: Date.now(), state: s, flags: this.flags, doors, p: { x: p.x, z: p.z, yaw: p.yaw } }) !== false;
  }
  checkpoint() { if (this.mode === 'play' && !this.ending && !this.flags.hunt) this.save(false); }
  autosave() { if (!this.busy() && !this.flags.hunt) this.save(false); }
  saveSettings() { store.setJSON(SET_KEY, this.settings); }
  eraseAll() { store.del(SAVE_KEY); store.del(END_KEY); store.del(SET_KEY); }
  applySettings() {
    const S = this.settings; Sound.setVolumes({ master: S.volume, sfx: 1, music: 0.9 }); this.input.sens = S.sens; this.input.invert = S.invert; document.body.classList.toggle('lefty', !!S.left); this.player.bobOn = !!S.bob;
    this.renderer.toneMappingExposure = 0.55 + S.bright * 0.9; if (S.quality !== this.quality && !this._qWarned && this.mode !== 'boot') { this._qWarned = true; UI.toast('Graphics quality applies the next time the page loads.', 4); }
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(this.pr); this.renderer.setSize(w, h, false); this.world.playerCam.aspect = w / h; this.world.playerCam.updateProjectionMatrix(); this.world.cctvCam.aspect = w / h; this.world.cctvCam.updateProjectionMatrix(); UI.rotateCheck();
  }

  // ---------- frame ----------
  frame(now) {
    requestAnimationFrame(this._frame); const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; if (this.paused) return; this.time += dt;
    try { if (this.mode === 'play') this.updatePlay(dt); else this.updateMenu(dt); } catch (e) { if (!this._errShown) { this._errShown = true; console.error(e); const b = $('errbar'); if (b) { b.textContent = 'Error: ' + (e && e.message); show(b, true); } } }
    this.adaptRes(dt);
  }
  updateMenu(dt) {
    const w = this.world, c = w.playerCam, t = this.time; c.position.set(9 + Math.sin(t * 0.07) * 1.2, 2.3, 24); c.rotation.order = 'YXZ'; c.lookAt(-1.5 + Math.sin(t * 0.05), 1.7, 4); w.update(dt, t, { zone: 'out', rain: 1 });
    Sound.setListener(c.position.x, c.position.y, c.position.z, 0); Sound.setEnv({ indoors: false, canopy: false, room: 'outside' }); Sound.update(dt); this.renderer.render(w.scene, c);
  }
  updatePlay(dt) {
    const w = this.world, p = this.player, s = this.state, F = this.flags, inp = this.input, anyUI = UI.anyOpen(), frozen = anyUI || this.ending || this.caughtT > 0, t = this.time;
    const on = !frozen; if (on !== this._inpOn) { this._inpOn = on; inp.setEnabled(on); }
    const lk = inp.consumeLook(); if (on) p.look(lk[0], lk[1]); p.update(dt, inp, frozen); if (!this.settings.shake) p.shake = 0; this.caughtT = Math.max(0, this.caughtT - dt);
    if (!this.busy() && !this.inJournal) { s.t += dt / SEC_PER_MIN; if (s.helpT !== null) { s.helpT -= dt; if (s.helpT <= 0) { s.helpT = null; Sound.play('siren_chirp'); UI.flash(0.8, 1200); this.endGame('closing_time'); } } }
    this.dir.tick(dt); this.scripted(dt);
    // flashlight
    const fl = w.flashlight; if (s.flashOn) { s.battery -= dt / 540; if (s.battery <= 0) { if (s.batteries > 0) { s.batteries--; s.battery = 1; this.toast('You swap in fresh batteries.'); } else { s.battery = 0; s.flashOn = false; Sound.play('flashlight_click'); this.toast('The flashlight died.'); } } fl.intensity = s.flashOn ? 130 * (s.battery < 0.12 ? 0.5 + Math.random() * 0.5 : 1) : 0; } else fl.intensity = damp(fl.intensity, 0, 30, dt);
    UI.setBattery(s.battery, s.flashOn);
    // focus + prompt
    this.focusSpot = frozen ? null : this.focus(); const f = this.focusSpot; this.updateHold(dt);
    UI.setPrompt(this.hold ? this.hold.label : f ? f.lab : '', !!f); UI.setClock(fmtClock(s.t)); UI.setObjective(this.objectiveText());
    // cellar transitions
    const zn = this.zone(); if (zn !== 'cellar' && w.isOpen('cellar') && p.z < -8.3 && p.x > -1.0 && p.x < 0) this.enterCellar();
    if (zn === 'out' && p.z > 26) this.fleeCheck();
    // hatch animation
    const hp = w.obj.hatchPivot; if (hp) { this.hatchA = damp(this.hatchA, F.hatch_open ? 1.9 : 0, 3, dt); hp.rotation.z = this.hatchA; }
    // audio + world
    Sound.setListener(p.x, p.eye, p.z, p.yaw); Sound.setEnv({ indoors: zn !== 'out', canopy: underCanopy(p.x, p.z), room: roomAt(p.x, p.z) }); Sound.setCellar(zn === 'cellar'); Sound.setRain(0.8 + 0.2 * Math.min(1, s.t / 250)); if (!F.hunt) Sound.setTension(0.12 + 0.55 * Math.min(1, s.t / 420)); Sound.update(dt);
    UI.vignette(F.hunt ? 0.9 : 0.45 + 0.3 * Math.min(1, s.t / 420));
    w.update(dt, t, { zone: zn, rain: 0.8 + 0.2 * Math.min(1, s.t / 250) });
    this.monitor(dt);
    this.saveT += dt; if (this.saveT > 45) { this.saveT = 0; this.autosave(); }
    // render
    let cam = w.playerCam; if (this.cctvOpen) { w.placeCam(this.camIndex, t); cam = w.cctvCam; const sec = Math.floor(t) | 0; if (sec !== this.clockSec) { this.clockSec = sec; UI.cctvTime(fmtClock24(Math.floor(s.t), Math.floor((s.t % 1) * 60))); } } else p.applyToCamera(cam, t);
    this.renderer.render(w.scene, cam);
  }
  scripted(dt) {
    const s = this.state, F = this.flags, w = this.world, p = this.player; if (this.busy()) return;
    if (s.t >= 180 && !s.done.two) { s.done.two = 1; UI.toast('2:00 AM', 3); Sound.play('stinger_low', { vol: 0.5 }); }
    if (s.t >= 268 && !s.done.window && this.zone() === 'store') { s.done.window = 1; this.vis('windowHelp', true); this.vis('windowHand', true); w.strike(1.3); Sound.play('stinger_hit', { vol: 0.6 }); p.shake = 0.8; s.stats.scares++; }
    if (F.marissa_called && !s.done.restscare && roomAt(p.x, p.z) === 'restroom') { s.done.restscare = 1; w.flickerT = 1.2; Sound.play('lights_flicker'); Sound.play('stinger_hit', { vol: 0.7 }); Sound.play('water_drip', { pos: [5, 1, -5] });
      try { const O = w.obj, c = O.mirrorCanvas, g2 = c.getContext('2d'); g2.font = 'bold 54px serif'; g2.fillStyle = 'rgba(210,235,255,0.95)'; g2.textAlign = 'center'; g2.fillText('UNDER US', c.width / 2, c.height / 2); O.mirrorTex.needsUpdate = true; this.vis('mirrorText', true); } catch (e) {} this.toast('The key is on the floor. She is gone.', 5); s.stats.scares++; }
  }
  monitor(dt) { // static + faint picture on the counter monitor
    this.monT -= dt; if (this.monT > 0) return; this.monT = 0.12; const O = this.world.obj; if (!O.cctvCanvas || !O.cctvTex) return; const c = O.cctvCanvas, g = c.getContext('2d'), W = c.width, H = c.height, on = this.state.power; g.fillStyle = on ? '#0b110d' : '#000'; g.fillRect(0, 0, W, H);
    if (on) { for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(150,255,170,' + (Math.random() * 0.35) + ')'; g.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 20, 1); } g.fillStyle = 'rgba(120,230,150,0.8)'; g.font = Math.floor(H / 9) + 'px monospace'; g.fillText('CAM ' + (this.camIndex + 1) + '  REC', 6, H / 7); }
    O.cctvTex.needsUpdate = true;
  }
  enterCellar() { const p = this.player; p.teleport(CELLAR_X, -3.9, 0); Sound.play('step_stairs'); UI.fade(1, 0); UI.fade(0, 900); this.checkpoint(); }
  leaveCellar() { const p = this.player; p.teleport(-0.5, -7.2, Math.PI); Sound.play('step_stairs'); UI.fade(1, 0); UI.fade(0, 900); }
  fleeCheck() {
    const s = this.state; if (this.ending) return; if (s.t < 100) { this.player.z = 25.9; if (!this._wallT || performance.now() - this._wallT > 4000) { this._wallT = performance.now(); UI.toast('Your shift has barely started. You can not leave yet.', 3); } return; }
    if (this.player.z > 28) { this.flags.fled = true; this.endGame('long_walk', false); }
  }
  adaptRes(dt) {
    this.fpsT += dt; this.fpsN++; if (this.fpsT < 2.5) return; const fps = this.fpsN / this.fpsT; this.fpsT = 0; this.fpsN = 0; if (this.mode !== 'play') return;
    if (fps < 38 && this.pr > 0.7) { this.pr = Math.max(0.7, this.pr - 0.2); this.resize(); } else if (fps > 57 && this.pr < this.prMax) { this.pr = Math.min(this.prMax, this.pr + 0.1); this.resize(); }
  }
}
