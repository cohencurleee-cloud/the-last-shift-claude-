// The Director: scripted story beats, customers, paranormal scares and Earl's hunt. Operates on a Game instance.
import { clamp, rand, pick, TAU } from './util.js';
import { NPC, Vehicle } from './actors.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';
import { CELLAR_X } from './outside.js';

const DOOR = { x: 3.5, z: 4.1 };
const CUST_SPOT = [-3.2, 0.98];
const IN_PATH = [[3.5, 6.4], [3.5, 4.8], [3.5, 3.2], [3.0, 1.05], CUST_SPOT];
const NODES = { // waypoint graph for Earl (only straight, wall-free edges)
  ctr: [-3.5, 3.0], door: [3.5, 3.2], mid: [0.7, 1.05], aisle: [0.7, -1.0], back: [0.7, -2.0], stockF: [0.75, -2.0], stockI: [0.75, -4.6], offF: [-3.5, -2.0], offI: [-3.5, -5.5], restF: [4.5, -2.0], restI: [4.5, -5.5], out: [3.5, 6.4], backI: [2.1, -7.2], lot: [2.1, -10.5], cellD: [-0.5, -7.2], east: [4.75, 0.5], eastN: [4.75, -1.8],
};
const EDGES = [['ctr', 'mid'], ['door', 'mid'], ['mid', 'aisle'], ['aisle', 'back'], ['back', 'stockF'], ['back', 'offF'], ['back', 'restF'], ['stockF', 'stockI'], ['offF', 'offI'], ['restF', 'restI'], ['door', 'out'], ['stockI', 'backI'], ['stockI', 'cellD'], ['backI', 'lot'], ['mid', 'east'], ['east', 'eastN'], ['eastN', 'restF'], ['back', 'mid']];

export class Director {
  constructor(g) {
    this.g = g; this.w = g.world; this.npcs = []; this.veh = []; this.customer = null; this.phone = null; this.timers = []; this.ambT = 70; this.lightningT = 12; this.hunt = null; this.pumpState = { 1: 'idle', 2: 'idle', 3: 'idle', 4: 'idle' }; this.doorHold = 0; this.doorAuto = false; this.woman = null; this.silhouette = null; this.camGhost = null; this.endTimer = null; this.ghostLoop = null;
    this.events = [
      { id: 'walt', at: 14, run: () => this.spawnWalt() }, { id: 'gary1', at: 47, run: () => this.ring('phone_gary1') }, { id: 'marissa', at: 82, run: () => this.spawnMarissa() },
      { id: 'thump1', at: 105, run: () => this.noiseStock() }, { id: 'radio', at: 132, run: () => this.radioVoices() }, { id: 'silhouette', at: 158, run: () => this.silhouetteFlash() },
      { id: 'raincoat', at: 180, run: () => this.spawnRaincoat() }, { id: 'mcall', at: 203, cond: () => g.flags.marissa_gone, run: () => { this.g.flags.key_back = true; this.w.obj.theKey.visible = true; this.w.obj.keyHook.visible = true; this.ring('phone_marissa'); } },
      { id: 'camghost', at: 215, run: () => this.camGhostOn() }, { id: 'woman', at: 225, run: () => this.spawnWoman() }, { id: 'pump3', at: 232, run: () => this.pumpGhost() },
      { id: 'power', at: 242, run: () => this.powerOut() }, { id: 'dannycall', at: 258, cond: () => g.state.power, run: () => this.ring('phone_danny') },
      { id: 'gary2', at: 300, run: () => this.ring('phone_gary2') }, { id: 'earlcall', at: 332, run: () => this.ring('phone_earl') }, { id: 'dawn', at: 398, run: () => { g.flags.dawn = true; g.say('radio', 'Sunrise in twenty minutes.', 3); } },
    ];
  }
  later(sec, fn) { this.timers.push({ t: sec, fn }); }
  npc(kind) { const n = new NPC(this.w, kind); this.npcs.push(n); return n; }
  removeNpc(n) { n.dispose(); this.npcs = this.npcs.filter((x) => x !== n); }
  clearAll() { this.npcs.forEach((n) => n.dispose()); this.npcs = []; this.veh.forEach((v) => v.dispose()); this.veh = []; this.customer = null; this.stopRing(); this.timers = []; this.hunt = null; this.woman = null; this.silhouette = null; this.camGhost = null; this.endTimer = null; if (this.ghostLoop) { this.ghostLoop.stop(0.1); this.ghostLoop = null; } this.pumpState = { 1: 'idle', 2: 'idle', 3: 'idle', 4: 'idle' }; }

  // ---------- timeline ----------
  tick(dt) {
    const g = this.g, st = g.state;
    this.timers = this.timers.filter((x) => { x.t -= dt; if (x.t <= 0) { x.fn(); return false; } return true; });
    if (!g.busy()) for (const e of this.events) { if (!g.state.done[e.id] && st.t >= e.at && (!e.cond || e.cond())) { if (e.id === 'walt' || e.id === 'marissa' || e.id === 'raincoat' || e.id === 'woman') { if (this.customer || (this.phone && this.phone.ringing) || this.woman) continue; } else { g.state.done[e.id] = 1; } e.run(); break; } }
    this.updateNpcs(dt); this.updateDoor(dt); this.updateWoman(dt); this.updateHunt(dt); this.ambient(dt);
    if (this.phone && this.phone.ringing) { this.phone.t -= dt; const led = this.w.obj.phoneLed; led.material.color.setHex(Math.sin(performance.now() / 120) > 0 ? 0xff2200 : 0x330000); if (this.phone.t <= 0) this.stopRing(true); }
    if (this.endTimer !== null) { this.endTimer -= dt; if (this.endTimer <= 0) { const k = this.endKind; this.endTimer = null; g.endGame(k); } }
    if (st.t >= 419.5 && !g.ending) this.resolveDawn();
  }
  resolveDawn() {
    const f = this.g.flags;
    if (f.earl_pact && !f.hatch_open) this.g.endGame('customer_service'); else if (f.locket_given && f.sheriff_called) this.g.endGame('closing_time'); else this.g.endGame('long_walk', !f.fled);
  }

  // ---------- phone ----------
  ring(conv) { this.stopRing(); this.phone = { ringing: true, conv, t: 42, loop: Sound.loop('phoneRing', { pos: this.w.spots.phone, vol: 1 }) }; this.g.toast('The phone is ringing.'); }
  stopRing(missed) { if (!this.phone) return; if (this.phone.loop) this.phone.loop.stop(0.05); this.w.obj.phoneLed.material.color.setHex(0x330000); const was = this.phone; this.phone = null; if (missed && was.conv === 'phone_danny') this.g.state.done.dannycall = 0; }
  answerPhone() { const p = this.phone; if (!p) return; const conv = p.conv; this.stopRing(); Sound.play('phone_pickup'); this.g.startConv(conv); }

  // ---------- customers ----------
  customerPath(extra) { return IN_PATH.concat(extra || []); }
  spawnWalt() {
    const g = this.g, w = this.w, v = new Vehicle(w, 'truck', 0x2a4a2a); v.place(-0.9, 40, Math.PI); this.veh.push(v); Sound.play('truck_arrive', { pos: [-0.9, 1, 22], vol: 1.1 }); v.setBeams(true);
    this.customer = { kind: 'walt', veh: v, state: 'driving', wait: 0, order: ['coffee', 'jerky'], pump: 2 };
    v.drive([[-0.9, 30], [-0.9, 20], [-0.9, 12]], 8, () => { v.setBeams(false); Sound.play('car_door', { pos: [-0.9, 1, 12] }); this.pumpState[2] = 'waiting'; const n = this.npc('walt'); n.place(-1.9, 12.5, 0); n.setLayer('both'); this.customer.npc = n; this.customer.state = 'walking'; n.walk([[-3, 8], ...this.customerPath()], 1.35, () => { this.customer.state = 'wait'; n.faceMode = 'player'; }); });
  }
  spawnMarissa() {
    const n = this.npc('marissa'); n.place(-14, 26, 0); this.customer = { kind: 'marissa', npc: n, state: 'walking', wait: 0, order: [], conv: 'marissa' }; n.speed = 1.5;
    n.walk([[-10, 16], [-1, 7.5], ...this.customerPath()], 1.5, () => { this.customer.state = 'wait'; n.faceMode = 'player'; });
  }
  spawnRaincoat() {
    const n = this.npc('raincoat'); n.place(-15, 24, 0); n.still = true; this.customer = { kind: 'raincoat', npc: n, state: 'walking', wait: 0, order: ['usual'], conv: 'raincoat' };
    Sound.play('stinger_low', { vol: 0.6 }); n.walk([[-9, 15], [-1, 7.5], ...this.customerPath()], 1.15, () => { this.customer.state = 'wait'; n.faceMode = 'player'; n.headTilt = 0.18; });
  }
  talkTarget() { const c = this.customer; return c && c.state === 'wait' && c.npc ? c : null; }
  talk() { const c = this.talkTarget(); if (!c) return; c.state = 'talk'; c.wait = 0; this.g.startConv(c.conv || c.kind, () => {}); }
  customerOrder() { const c = this.customer; return c && (c.state === 'serve' || c.state === 'talk') && c.order.length ? c : null; }
  openPos() { const c = this.customer; if (!c) return; c.state = 'serve'; this.g.openPOS(); }
  finishSale(ok) { const c = this.customer; if (!c) return; Sound.play('register_ding'); Sound.play('receipt', { vol: 0.5 }); if (c.kind === 'raincoat') { this.g.flags.raincoat_served = true; this.g.say('raincoat', 'Thank you. It says paid in full, 11/14/1989.', 4); this.later(2.5, () => this.leaveCustomer()); } else { if (c.kind === 'walt') { this.pumpState[2] = 'auth'; Sound.play('pump_authorize', { pos: [-1, 1, 12] }); } this.g.say('walt', 'Keep the change. Be seeing you.', 3.5); this.later(1.5, () => this.leaveCustomer()); } UI.closePOS(); c.state = 'leaving'; }
  leaveCustomer() {
    const c = this.customer; if (!c || !c.npc) { this.customer = null; return; } const n = c.npc; c.state = 'leaving'; const back = IN_PATH.slice().reverse();
    if (c.kind === 'walt') n.walk(back.concat([[3.5, 6.4], [-3, 8], [-1.9, 12.5]]), 1.4, () => { c.veh.setBeams(true); Sound.play('car_start', { pos: [-0.9, 1, 12] }); this.removeNpc(n); this.later(1.2, () => { Sound.play('truck_leave', { pos: [-0.9, 1, 20], vol: 1.1 }); c.veh.drive([[-0.9, 18], [-0.9, 30], [-0.9, 45]], 8, () => { c.veh.dispose(); this.veh = this.veh.filter((x) => x !== c.veh); }); this.pumpState[2] = 'idle'; this.customer = null; this.g.state.done.walt = 1; this.g.checkpoint(); }); });
    else if (c.kind === 'raincoat') { n.faceMode = 'point'; n.backward = true; n.faceTarget = { x: DOOR.x, z: 3 }; n.walk(back.slice(0, 1).concat([[3.0, 1.05], [3.5, 3.2], [3.5, 4.8], [3.5, 6.4], [0, 14], [-12, 30]]), 1.05, () => { this.removeNpc(n); this.customer = null; this.g.state.done.raincoat = 1; this.g.checkpoint(); }); n.onNear = null; }
    else { n.walk(back.concat([[3.5, 6.4], [3.5, 12], [3.5, 30]]), 1.4, () => { this.removeNpc(n); this.customer = null; this.g.state.done[c.kind] = 1; }); }
  }
  marissaGoes() { const c = this.customer; if (!c) return; const n = c.npc; this.g.flags.marissa_has_key = true; this.w.obj.theKey.visible = false; this.w.obj.keyHook.visible = false; c.state = 'leaving'; n.faceMode = 'move';
    n.walk([[-3.2, 1.05], [4.75, 1.05], [4.75, -1.8], [4.5, -2.5]], 1.4, () => { this.w.setDoor('restroom', true); Sound.play('door_open', { pos: [4.5, 1, -3] }); n.walk([[4.5, -4.5]], 1.2, () => { n.setAlpha(0); this.later(1, () => { this.removeNpc(n); this.w.setDoor('restroom', false); Sound.play('door_close', { pos: [4.5, 1, -3] }); this.customer = null; this.g.flags.marissa_gone = true; this.g.state.done.marissa = 1; this.g.checkpoint(); }); }); }); }
  womanLeaves() { const wm = this.woman; if (!wm) return; wm.n.faceMode = 'player'; this.later(1.4, () => { if (!this.woman) return; Sound.play('ghost_vanish', { pos: [wm.n.pos.x, 1, wm.n.pos.z] }); this.w.flickerT = 1.0; Sound.play('lights_flicker'); wm.n.setAlpha(0); this.later(1.2, () => { this.removeNpc(wm.n); this.woman = null; if (this.ghostLoop) { this.ghostLoop.stop(0.4); this.ghostLoop = null; } Sound.setMusicBox(false); this.g.state.done.woman = 1; this.g.checkpoint(); }); }); }

  // ---------- paranormal set pieces ----------
  noiseStock() { Sound.play('thump_heavy', { pos: [0.7, 1, -6.5], vol: 1 }); this.later(1.2, () => { Sound.play('can_fall', { pos: [0.7, 0.3, -5.5] }); Sound.play('creak', { pos: [-0.5, 1, -8] }); const d = this.w.doors.cellar; d.target = d.t = 0.12; this.w._poseDoor(d); this.g.flags.noise_heard = true; this.g.toast('Something fell in the stock room.'); }); }
  radioVoices() { this.g.flags.radio_creep = true; if (this.g.flags.radio === 'off' || !this.g.flags.radio) { this.g.flags.radio = 'on'; } Sound.play('radio_tune'); Sound.setRadio('lullaby'); this.later(6, () => { Sound.setRadio('voices'); this.g.say('radio', '...Danny... Danny, are you there...?', 4); }); this.later(14, () => { Sound.setRadio(this.g.flags.radio === 'on' ? 'music' : 'off'); }); }
  silhouetteFlash() { const n = this.npc('woman'); n.place(-1.5, 8.6, Math.PI); n.still = true; n.setLayer('player'); this.w.strike(1.2); this.later(0.1, () => Sound.thunder(0.05)); this.later(0.45, () => { this.removeNpc(n); }); }
  camGhostOn() { const n = this.npc('earl'); n.place(-2.5, -9.4, 0.3); n.setLayer('cam'); n.still = true; n.track = false; n.faceMode = 'move'; this.camGhost = n; this.later(110, () => { if (this.camGhost) { this.removeNpc(this.camGhost); this.camGhost = null; } }); }
  pumpGhost() { this.pumpState[3] = 'fueling'; this.ghostLoop && this.ghostLoop.stop(0.1); const h = Sound.loop('pumpFlow', { pos: [3, 1, 12], vol: 0.9 }); Sound.play('pump_click', { pos: [3, 1, 12] }); this.later(14, () => { h.stop(0.5); this.pumpState[3] = 'idle'; Sound.play('pump_stop', { pos: [3, 1, 12] }); }); this.g.flags.pump_ghost = true; }
  powerOut() {
    const g = this.g; g.state.power = false; this.w.setPower(false); Sound.play('lights_off'); Sound.setLights('off'); Sound.setFridge(false); Sound.setRadio('off'); Sound.silence(1.8); Sound.play('stinger_hit', { vol: 0.5, delay: 0.3 });
    g.toast(g.flags.has_flashlight ? 'The power is out. Use your flashlight.' : 'The power is out. Find a flashlight in the office.', 5);
  }
  powerBack() {
    const g = this.g; g.state.power = true; this.w.setPower(true); Sound.play('breaker'); this.later(0.5, () => { Sound.play('lights_on'); Sound.setLights('flicker'); this.w.flickerT = 1.6; Sound.setFridge(true); });
    this.later(2.2, () => { Sound.setLights('on'); this.w.flickerT = 0; const e = this.npc('earl'); e.place(0.75, -3.6, 0); e.still = true; e.setLayer('player'); e.setAlpha(1, true); Sound.play('stinger_hit', { vol: 0.8 }); Sound.play('growl', { vol: 0.6, pos: [0.75, 1, -3.6] }); g.player.shake = 1; this.later(1.1, () => { Sound.play('ghost_vanish'); e.setAlpha(0); this.later(1, () => this.removeNpc(e)); }); g.flags.saw_earl = true; g.checkpoint(); });
  }
  spawnWoman() {
    const n = this.npc('woman'); n.place(2.9, -0.7, Math.PI / 2 * 0); n.still = true; n.track = false; n.faceMode = 'point'; n.faceTarget = { x: 4.2, z: -0.7 }; n.yaw = Math.atan2(4.2 - 2.9, 0); this.woman = { n, state: 'stand', seenT: 0, cd: 0 }; n.setAlpha(1, true);
    this.ghostLoop = Sound.loop('tapeHiss', { vol: 0 }); Sound.setMusicBox(true, { pos: [2.9, 1.2, -0.7] }); this.g.toast('Someone is humming in aisle 3.');
  }
  updateWoman(dt) {
    const wm = this.woman; if (!wm) return; const g = this.g, n = wm.n, p = g.player; wm.cd -= dt;
    const dx = n.pos.x - p.x, dz = n.pos.z - p.z, d = Math.hypot(dx, dz), fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), dot = (dx * fx + dz * fz) / (d || 1), seen = dot > 0.72 && d < 14;
    if (wm.state === 'stand' || wm.state === 'stalk') {
      if (seen) { n.moving = false; } else if (d > 1.2) { const sp = 0.55, nx = n.pos.x - dx / d * sp * dt, nz = n.pos.z - dz / d * sp * dt; n.pos.x = nx; n.pos.z = nz; n.faceMode = 'player'; n.moving = false; wm.state = 'stalk'; }
      if (d < 2.3 && seen && wm.state !== 'talked') { wm.state = 'talked'; n.faceMode = 'player'; n.track = true; g.startConv('woman'); }
      if (d <= 1.25 && !seen) { Sound.play('stinger_hit', { vol: 0.7 }); g.player.shake = 1; this.w.flickerT = 0.8; Sound.play('lights_flicker'); n.place(2.9, -0.7, n.yaw); wm.state = 'stand'; g.flags.woman_scare = true; }
    }
  }
  updateNpcs(dt) { const p = this.g.player, t = this.g.time; this.npcs.forEach((n) => n.update(dt, t, p)); this.veh.forEach((v) => v.update(dt));
    const c = this.customer; if (c && c.state === 'wait') { c.wait += dt; if (c.wait === dt || Math.floor(c.wait) === 35 && Math.floor(c.wait - dt) < 35) { if (c.kind === 'walt') this.g.say('walt', 'Hello? Anyone working this counter?', 3); } if (c.wait > 100) { this.leaveCustomer(); } } }
  updateDoor(dt) {
    const w = this.w; let near = false; this.npcs.forEach((n) => { if (n.alpha > 0.1 && Math.hypot(n.pos.x - DOOR.x, n.pos.z - DOOR.z) < 2.4 && n.pos.x > 2) near = true; });
    if (near) { if (this.doorHold <= 0 && !w.isOpen('front')) { w.setDoor('front', true); this.doorAuto = true; Sound.play('bell', { pos: [3.5, 2, 4] }); Sound.play('door_open', { pos: [3.5, 1, 4] }); } this.doorHold = 1.6; }
    else if (this.doorHold > 0) { this.doorHold -= dt; if (this.doorHold <= 0 && this.doorAuto && w.isOpen('front')) { w.setDoor('front', false); this.doorAuto = false; Sound.play('door_close', { pos: [3.5, 1, 4] }); } }
  }

  // ---------- ambient scares + weather ----------
  ambient(dt) {
    const g = this.g, t = g.state.t, w = this.w;
    this.lightningT -= dt; if (this.lightningT <= 0) { const dist = rand(0.1, 0.9); w.strike(1 - dist * 0.5); this.later(dist * 2.4, () => Sound.thunder(dist)); this.lightningT = rand(22, 55) * (t > 200 ? 0.7 : 1); }
    if (t < 100 || g.state.t > 395 || g.busy() || g.zone() === 'cellar') return; this.ambT -= dt; if (this.ambT > 0) return; this.ambT = rand(32, 70) * (t > 250 ? 0.7 : 1);
    const opts = [() => { w.flickerT = 0.9; Sound.play('lights_flicker'); }, () => Sound.play('thump', { pos: [rand(-4, 4), 1.5, rand(-7, -3)], vol: 0.7 }), () => Sound.play('footsteps_walk', { pos: [rand(-3, 3), 0, rand(-6, 1)], vol: 0.7 }), () => Sound.play('whisper', { pos: [g.player.x + rand(-2, 2), 1.6, g.player.z + rand(-2, 2)], vol: 0.7 }),
      () => { Sound.play('bell', { pos: [3.5, 2, 4] }); }, () => { Sound.play('can_fall', { pos: [0.7, 0.3, -0.4] }); }, () => Sound.play('knock', { pos: [1.5, 1.4, 4.1], vol: 0.8 }), () => { if (t > 160) Sound.play('giggle', { pos: [g.player.x - 2, 1, g.player.z - 2], vol: 0.6 }); }, () => Sound.play('door_creak', { pos: [4.5, 1, -3], vol: 0.8 })];
    pick(opts)(); g.state.stats.scares++;
  }

  // ---------- Earl hunts ----------
  startHunt(far) {
    if (this.hunt) return; const g = this.g, e = this.npc('earl'); e.track = true; e.still = true; e.speed = 1.5; e.setLayer('both'); const pz = g.zone(); let sx = 2.1, sz = -10.5; if (pz === 'cellar') { sx = CELLAR_X; sz = -3.2; } else if (far && Math.hypot(g.player.x - sx, g.player.z - sz) < 8) { sx = 3.5; sz = 8; }
    e.place(sx, sz, 0); e.setAlpha(0, true); e.setAlpha(1); this.hunt = { e, path: [], rep: 0, growl: 4, grace: 6, cell: pz === 'cellar' }; g.flags.hunt = true; g.toast('Something is coming.'); Sound.play('stinger_rise'); Sound.play('growl', { vol: 0.9 }); g.checkpoint();
  }
  stopHunt() { if (!this.hunt) return; this.hunt.e.setAlpha(0); const e = this.hunt.e; this.later(1, () => this.removeNpc(e)); this.hunt = null; this.g.flags.hunt = false; }
  nearestNode(x, z) { let b = null, bd = 1e9; for (const k in NODES) { const d = Math.hypot(NODES[k][0] - x, NODES[k][1] - z); if (d < bd) { bd = d; b = k; } } return b; }
  route(a, b) { const dist = {}, prev = {}, q = Object.keys(NODES); q.forEach((k) => { dist[k] = 1e9; }); dist[a] = 0; while (q.length) { q.sort((x, y) => dist[x] - dist[y]); const u = q.shift(); if (u === b || dist[u] >= 1e9) break; EDGES.forEach(([p, r]) => { const v = p === u ? r : r === u ? p : null; if (!v) return; const nd = dist[u] + Math.hypot(NODES[u][0] - NODES[v][0], NODES[u][1] - NODES[v][1]); if (nd < dist[v]) { dist[v] = nd; prev[v] = u; } }); } const out = []; let c = b; while (c && c !== a) { out.unshift(NODES[c]); c = prev[c]; } return out; }
  updateHunt(dt) {
    const H = this.hunt; if (!H) return; const g = this.g, e = H.e, p = g.player, w = this.w; H.grace -= dt; H.growl -= dt;
    const inCellar = g.zone() === 'cellar', eCell = e.pos.x > 40;
    if (inCellar !== eCell) { H.xfer = (H.xfer || 0) + dt; if (H.xfer > 6) { H.xfer = 0; if (inCellar) e.place(CELLAR_X, -3.0, 0); else e.place(0.75, -4.6, 0); e.stop(); H.path = []; Sound.play('step_stairs', { pos: [e.pos.x, 0, e.pos.z] }); } return; } H.xfer = 0;
    const dx = p.x - e.pos.x, dz = p.z - e.pos.z, d = Math.hypot(dx, dz);
    // flashlight stuns him when pointed at him
    let stunned = false; if (g.state.flashOn && d < 11 && d > 0.6) { const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); if ((-dx * fx + -dz * fz) / d > 0.88 || false) stunned = ((e.pos.x - p.x) * fx + (e.pos.z - p.z) * fz) / d > 0.88; }
    e.speed = H.grace > 0 ? 0 : stunned ? 0.25 : (g.state.t > 380 ? 1.95 : 1.6);
    if (inCellar || d < 5.5) { e.stop(); e.faceMode = 'player'; if (H.grace <= 0 && !stunned) { const sp = e.speed; e.pos.x += dx / d * sp * dt; e.pos.z += dz / d * sp * dt; e.yaw = Math.atan2(dx, dz); e.moving = true; e.phase += dt * sp * 5; } else e.moving = false; }
    else { H.rep -= dt; if (H.rep <= 0 || !e.path.length) { H.rep = 1.2; const a = this.nearestNode(e.pos.x, e.pos.z), b = this.nearestNode(p.x, p.z); const r = this.route(a, b); e.walk(r.length ? r : [[p.x, p.z]], e.speed, null); } e.speed = e.speed; }
    // doors open for him
    ['stock', 'office', 'restroom', 'back', 'front'].forEach((id) => { const dp = w.doorPos(id); if (Math.hypot(dp[0] - e.pos.x, dp[2] - e.pos.z) < 1.7 && !w.isOpen(id)) { w.setDoor(id, true); Sound.play('door_open', { pos: dp }); } });
    if (H.growl <= 0 && d < 14) { H.growl = rand(5, 9); Sound.play('growl', { pos: [e.pos.x, 1.4, e.pos.z], vol: 0.8 }); }
    if (e.moving && Math.floor(e.phase * 0.5 / Math.PI * 2) !== H.lastStep) { H.lastStep = Math.floor(e.phase * 0.5 / Math.PI * 2); Sound.play('step_wet', { pos: [e.pos.x, 0, e.pos.z], vol: 1.3 }); }
    const near = clamp(1 - d / 12, 0, 1); Sound.setHeartbeat(Math.max(near, 0.1)); Sound.setTension(Math.max(0.6, near));
    if (d < 0.95 && H.grace <= 0) g.caught();
  }
  endIn(sec, kind) { this.endTimer = sec; this.endKind = kind; }
}
