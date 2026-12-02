// Input (touch joystick, look drag, buttons, keyboard + mouse) and the first-person Player with simple circle-vs-box collision.
import { clamp, $, isTouch } from './util.js';

export class Input {
  constructor() {
    this.move = { x: 0, y: 0 }; this.lookDX = 0; this.lookDY = 0; this.running = false; this.enabled = false; this.useHeld = false; this.keys = {};
    this.sens = 1; this.invert = false; this.touchMode = isTouch(); this.cb = {}; this.locked = false;
    document.body.classList.toggle('desktop', !this.touchMode);
    this.joyId = null; this.lookId = null; this.lookStart = null; this.joyC = { x: 0, y: 0 };
    this._bindTouch(); this._bindKeys();
  }
  on(name, fn) { this.cb[name] = fn; return this; }
  fire(name, a, b) { if (this.cb[name]) this.cb[name](a, b); }
  setEnabled(v) { this.enabled = v; if (!v) { this.move.x = this.move.y = 0; this.useHeld = false; this.joyId = null; this.lookId = null; this._knob(0, 0); if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock(); } }
  _knob(x, y) { const k = $('joyKnob'); if (k) k.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }
  consumeLook() { const r = [this.lookDX, this.lookDY]; this.lookDX = this.lookDY = 0; return r; }
  _bindTouch() {
    const joy = $('joy'), lz = $('lookzone'), btn = (id, down, up) => { const el = $(id); if (!el) return; el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (!this.enabled && id !== 'btnPause') return; try { el.setPointerCapture(e.pointerId); } catch (x) {} down && down(e); }); el.addEventListener('pointerup', (e) => { up && up(e); }); el.addEventListener('pointercancel', (e) => { up && up(e); }); };
    const R = 55;
    joy.addEventListener('pointerdown', (e) => { if (!this.enabled || this.joyId !== null) return; e.preventDefault(); this.joyId = e.pointerId; try { joy.setPointerCapture(e.pointerId); } catch (x) {} const r = $('joyBase').getBoundingClientRect(); this.joyC = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; this._joy(e); });
    joy.addEventListener('pointermove', (e) => { if (e.pointerId === this.joyId) { e.preventDefault(); this._joy(e); } });
    const endJoy = (e) => { if (e.pointerId === this.joyId) { this.joyId = null; this.move.x = this.move.y = 0; this._knob(0, 0); } };
    joy.addEventListener('pointerup', endJoy); joy.addEventListener('pointercancel', endJoy);
    this._R = R;
    lz.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return; e.preventDefault();
      if (!this.touchMode) { if (!document.pointerLockElement && lz.requestPointerLock) { try { lz.requestPointerLock(); } catch (x) {} } return; }
      if (this.lookId !== null) return; this.lookId = e.pointerId; try { lz.setPointerCapture(e.pointerId); } catch (x) {} this.lookStart = { x: e.clientX, y: e.clientY, t: performance.now(), lx: e.clientX, ly: e.clientY, moved: 0 };
    });
    lz.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookId || !this.lookStart) return; e.preventDefault(); const s = this.lookStart; const dx = e.clientX - s.lx, dy = e.clientY - s.ly; s.lx = e.clientX; s.ly = e.clientY; s.moved += Math.abs(dx) + Math.abs(dy);
      const k = 0.0052 * this.sens; this.lookDX += dx * k; this.lookDY += dy * k * (this.invert ? -1 : 1);
    });
    const endLook = (e) => { if (e.pointerId !== this.lookId) return; const s = this.lookStart; this.lookId = null; this.lookStart = null; if (s && s.moved < 14 && performance.now() - s.t < 300) this.fire('tap', e.clientX, e.clientY); };
    lz.addEventListener('pointerup', endLook); lz.addEventListener('pointercancel', endLook);
    btn('btnUse', () => { this.useHeld = true; $('btnUse').classList.add('down'); this.fire('use'); }, () => { this.useHeld = false; $('btnUse').classList.remove('down'); });
    btn('btnFlash', () => this.fire('flash')); btn('btnJournal', () => this.fire('journal'));
    btn('btnRun', () => { this.running = !this.running; $('btnRun').classList.toggle('on', this.running); });
    const pb = $('btnPause'); pb.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.fire('pause'); });
    // block page gestures (pinch zoom, double-tap zoom, scroll bounce)
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));
    document.addEventListener('touchmove', (e) => { if (!e.target.closest || !e.target.closest('.panel,.jbody,.paper,.pc-body,.pos-body,input,select')) e.preventDefault(); }, { passive: false });
    let lastEnd = 0; document.addEventListener('touchend', (e) => { const n = Date.now(); if (n - lastEnd < 320 && !(e.target.closest && e.target.closest('input,select'))) e.preventDefault(); lastEnd = n; }, { passive: false });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    // mouse look (desktop)
    document.addEventListener('mousemove', (e) => { if (document.pointerLockElement && this.enabled) { this.lookDX += (e.movementX || 0) * 0.0022 * this.sens; this.lookDY += (e.movementY || 0) * 0.0022 * this.sens * (this.invert ? -1 : 1); } });
    document.addEventListener('mousedown', (e) => { if (document.pointerLockElement && this.enabled && e.button === 0) { this.useHeld = true; this.fire('use'); } });
    document.addEventListener('mouseup', () => { if (!this.touchMode) this.useHeld = false; });
  }
  _joy(e) {
    let dx = e.clientX - this.joyC.x, dy = e.clientY - this.joyC.y; const R = this._R, d = Math.hypot(dx, dy); if (d > R) { dx = dx / d * R; dy = dy / d * R; }
    this._knob(dx, dy); let nx = dx / R, ny = dy / R; const m = Math.hypot(nx, ny); const dead = 0.12; if (m < dead) { nx = ny = 0; } else { const s = (m - dead) / (1 - dead) / m; nx *= s; ny *= s; }
    this.move.x = nx; this.move.y = -ny;
  }
  _bindKeys() {
    const map = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
    window.addEventListener('keydown', (e) => {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (map[e.code]) { this.keys[map[e.code]] = true; if (this.enabled) e.preventDefault(); }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.keys.run = true;
      if (e.repeat) return;
      if (e.code === 'KeyE' || e.code === 'Space') { if (this.enabled) { this.useHeld = true; this.fire('use'); e.preventDefault(); } }
      if (e.code === 'KeyF') this.fire('flash'); if (e.code === 'Tab' || e.code === 'KeyJ') { e.preventDefault(); this.fire('journal'); } if (e.code === 'Escape' || e.code === 'KeyP') this.fire('pause'); if (e.code === 'Enter') this.fire('enter');
    });
    window.addEventListener('keyup', (e) => { if (map[e.code]) this.keys[map[e.code]] = false; if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.keys.run = false; if (e.code === 'KeyE' || e.code === 'Space') this.useHeld = false; });
    window.addEventListener('blur', () => { this.keys = {}; this.useHeld = false; });
  }
  vector() {
    let x = this.move.x, y = this.move.y; const k = this.keys; if (k.l) x -= 1; if (k.r) x += 1; if (k.f) y += 1; if (k.b) y -= 1; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } return { x, y };
  }
  isRunning() { return this.running || this.keys.run; }
}

export class Player {
  constructor(world) {
    this.w = world; this.x = 0; this.z = 0; this.yaw = 0; this.pitch = 0; this.eye = 1.62; this.r = 0.3; this.bob = 0; this.stepDist = 0; this.moveSpeed = 0; this.vx = 0; this.vz = 0; this.stepCb = null; this.lock = false; this.bobOn = true; this.recoil = 0; this.fovKick = 0; this.shake = 0;
  }
  teleport(x, z, yaw) { this.x = x; this.z = z; if (yaw !== undefined) this.yaw = yaw; this.pitch = 0; this.vx = this.vz = 0; }
  look(dx, dy) { this.yaw -= dx; this.pitch = clamp(this.pitch - dy, -1.35, 1.35); }
  update(dt, input, frozen) {
    const v = input.vector(); let tx = 0, tz = 0;
    if (!frozen && !this.lock) {
      const run = input.isRunning(), sp = (run ? 3.5 : 2.15) * Math.min(1, Math.hypot(v.x, v.y)); const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      // forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw)
      const mx = (-sy * v.y + cy * v.x), mz = (-cy * v.y - sy * v.x), ml = Math.hypot(mx, mz) || 1; tx = mx / ml * sp * (ml > 0.001 ? 1 : 0); tz = mz / ml * sp * (ml > 0.001 ? 1 : 0);
      if (Math.hypot(v.x, v.y) < 0.01) { tx = tz = 0; }
    }
    const k = 1 - Math.exp(-14 * dt); this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k;
    const nx = this.x + this.vx * dt, nz = this.z + this.vz * dt; const before = { x: this.x, z: this.z };
    this.x = nx; this.z = nz; this.resolve(); this.resolve();
    const b = this.w.bounds; if (this.x < 40) { this.x = clamp(this.x, b.x0, b.x1); this.z = clamp(this.z, b.z0, b.z1); }
    const moved = Math.hypot(this.x - before.x, this.z - before.z); this.moveSpeed = moved / Math.max(dt, 1e-4);
    this.stepDist += moved; if (this.stepDist > (input.isRunning() ? 1.15 : 0.85)) { this.stepDist = 0; if (this.stepCb) this.stepCb(); }
    this.bob += moved * 5.2; this.recoil = Math.max(0, this.recoil - dt * 3); this.shake = Math.max(0, this.shake - dt * 2.5);
  }
  resolve() {
    const r = this.r, cs = this.w.colliders;
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i]; if (!c.enabled) continue; if (this.x < c.x0 - r || this.x > c.x1 + r || this.z < c.z0 - r || this.z > c.z1 + r) continue;
      const cx = clamp(this.x, c.x0, c.x1), cz = clamp(this.z, c.z0, c.z1), dx = this.x - cx, dz = this.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), p = r - d; this.x += dx / d * p; this.z += dz / d * p; }
      else { const l = this.x - c.x0, rr = c.x1 - this.x, t = this.z - c.z0, b = c.z1 - this.z, m = Math.min(l, rr, t, b); if (m === l) this.x = c.x0 - r; else if (m === rr) this.x = c.x1 + r; else if (m === t) this.z = c.z0 - r; else this.z = c.z1 + r; }
    }
  }
  applyToCamera(cam, t) {
    const bobY = this.bobOn ? Math.sin(this.bob) * 0.028 * Math.min(1, this.moveSpeed / 2) : 0, bobX = this.bobOn ? Math.cos(this.bob * 0.5) * 0.018 * Math.min(1, this.moveSpeed / 2) : 0;
    const sh = this.shake; cam.position.set(this.x + Math.cos(this.yaw) * bobX, this.eye + bobY + (sh ? (Math.random() - 0.5) * 0.04 * sh : 0), this.z - Math.sin(this.yaw) * bobX);
    cam.rotation.order = 'YXZ'; cam.rotation.set(this.pitch + (sh ? (Math.random() - 0.5) * 0.03 * sh : 0), this.yaw + (sh ? (Math.random() - 0.5) * 0.03 * sh : 0), 0);
  }
}
