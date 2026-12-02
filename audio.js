// THE LAST SHIFT - procedural audio engine. Everything is synthesized with WebAudio (no audio files).
// Safe to call before unlock(): requested ambience state is remembered and applied when audio starts.
const AC = window.AudioContext || window.webkitAudioContext;
let ctx = null, master, comp, busAmb, busSfx, busMus, busVoi, revSend, conv, convGain;
let nWhite, nPink, nBrown, patterBuf, roofBuf, ready = false, unlocked = false, silentEl = null;
const warned = {};
const vols = { master: 0.8, sfx: 1, music: 0.8 };
const want = { rain: 0, wind: 0, lights: 'off', fridge: false, tension: 0, heart: 0, radio: 'off', cellar: false, mbox: false, mboxOpts: {}, env: { indoors: 0, canopy: 0, room: 'outside' } };
const L = { x: 0, y: 1.6, z: 0, yaw: 0 };
let amb = {}; // persistent ambience nodes
let voices = [], timers = { heart: 0, drip: 2, mbox: 0, radio: 0, flick: 0, gust: 3, groan: 8, pipe: 5 };
let mboxStep = 0, radioStep = 0, duckUntil = 0, silenceUntil = 0, curDuck = 1;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

function mkNoiseBuf(kind, secs) {
  const sr = ctx.sampleRate, n = Math.floor(sr * secs), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'white') d[i] = w;
    else if (kind === 'pink') { b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; }
    else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
  }
  return b;
}
function mkPatter(secs, rate, lowMix) {
  const sr = ctx.sampleRate, n = Math.floor(sr * secs), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  const hits = Math.floor(secs * rate);
  for (let h = 0; h < hits; h++) {
    const p = Math.floor(Math.random() * (n - 800)), amp = 0.2 + Math.random() * 0.8, len = lowMix ? 500 + Math.random() * 500 : 60 + Math.random() * 160;
    let lp = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; lp = lowMix ? lp + (w - lp) * 0.12 : w; d[p + i] += lp * amp * Math.exp(-i / (len * 0.28)); }
  }
  // crossfade ends so the loop is seamless
  const f = 400; for (let i = 0; i < f; i++) { const k = i / f; d[i] *= k; d[n - 1 - i] *= k; }
  return b;
}
function mkIR(secs, decay) {
  const sr = ctx.sampleRate, n = Math.floor(sr * secs), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
  return b;
}
function src(buf, loop = true) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = loop; if (loop) s.loopStart = 0; return s; }
function startLoop(s) { try { s.start(0, Math.random() * (s.buffer ? s.buffer.duration * 0.9 : 0)); } catch (e) { try { s.start(); } catch (e2) {} } }
function gainNode(v, dest) { const g = ctx.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; }
function filt(type, f, q, dest) { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q !== undefined) n.Q.value = q; if (dest) n.connect(dest); return n; }
function setT(param, v, tc = 0.3) { try { param.setTargetAtTime(v, ctx.currentTime, tc); } catch (e) { param.value = v; } }

// ---------- one-shot helpers ----------
function out(o) { return o && o._dest ? o._dest : busSfx; }
function envG(t, a, dur, vol, dest, curve) {
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(vol, 0.0002), t + Math.max(a, 0.002));
  if (curve === 'hold') { g.gain.setValueAtTime(Math.max(vol, 0.0002), t + dur * 0.7); }
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(dest); return g;
}
function tone(type, f, t, dur, vol, dest, o) {
  o = o || {}; const s = ctx.createOscillator(); s.type = type; s.frequency.setValueAtTime(f, t);
  if (o.fEnd) s.frequency.exponentialRampToValueAtTime(Math.max(o.fEnd, 1), t + dur);
  if (o.detune) s.detune.value = o.detune;
  let d = envG(t, o.a || 0.004, dur, vol, dest, o.curve);
  let tail = d;
  if (o.lp) { const lp = filt('lowpass', o.lp, 0.7); lp.connect(d); tail = lp; }
  s.connect(tail); s.start(t); s.stop(t + dur + 0.05); return s;
}
function noise(kind, t, dur, vol, dest, o) {
  o = o || {}; const s = src(kind === 'white' ? nWhite : kind === 'brown' ? nBrown : nPink, false);
  s.loop = dur > 2.5; let node = s;
  if (o.type) { const f = filt(o.type, o.f || 1000, o.q || 0.7); if (o.fEnd) { f.frequency.setValueAtTime(o.f, t); f.frequency.exponentialRampToValueAtTime(Math.max(o.fEnd, 20), t + dur); } s.connect(f); node = f; }
  const g = envG(t, o.a || 0.003, dur, vol, dest, o.curve); node.connect(g);
  s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return s;
}
function click(t, vol, dest, f) { noise('white', t, 0.02, vol, dest, { type: 'bandpass', f: f || 2500, q: 1.2 }); }
function thump(t, f, vol, dest, dur) { tone('sine', f * 1.6, t, dur || 0.35, vol, dest, { fEnd: f * 0.7 }); click(t, vol * 0.5, dest, 700); noise('brown', t, (dur || 0.35) * 0.7, vol * 0.9, dest, { type: 'lowpass', f: 380 }); }
function chord(t, notes, dur, vol, dest, type, o) { notes.forEach((n, i) => tone(type || 'sine', hz(n), t + (o && o.stag ? i * o.stag : 0), dur, vol / notes.length, dest, o)); }

// ---------- sound table ----------
const S = {};
const def = (names, fn) => names.split(' ').forEach((n) => { S[n] = fn; });
def('ui_click', (t, d, v) => { tone('triangle', 900, t, 0.05, 0.12 * v, d); click(t, 0.05 * v, d, 3000); });
def('ui_back', (t, d, v) => { tone('triangle', 600, t, 0.07, 0.12 * v, d, { fEnd: 420 }); });
def('ui_open', (t, d, v) => { noise('pink', t, 0.25, 0.12 * v, d, { type: 'bandpass', f: 500, fEnd: 2200, q: 1 }); tone('triangle', 520, t + 0.1, 0.1, 0.08 * v, d); });
def('ui_notify', (t, d, v) => { tone('sine', 880, t, 0.5, 0.16 * v, d); tone('sine', 1320, t + 0.12, 0.6, 0.12 * v, d); });
def('ui_error', (t, d, v) => { tone('sawtooth', 120, t, 0.25, 0.1 * v, d, { lp: 600 }); });
def('ui_type', (t, d, v) => { click(t, 0.03 * v, d, 3500); });
def('objective', (t, d, v) => { tone('sine', 196, t, 1.1, 0.18 * v, d); tone('sine', 294, t + 0.15, 1.1, 0.1 * v, d); });
def('bell', (t, d, v) => { tone('sine', 1318, t, 1.4, 0.2 * v, d); tone('sine', 2640, t, 0.9, 0.05 * v, d); tone('sine', 1046, t + 0.45, 1.6, 0.2 * v, d); tone('sine', 2093, t + 0.45, 1, 0.05 * v, d); });
def('door_open', (t, d, v) => { tone('sawtooth', 140, t, 0.8, 0.07 * v, d, { fEnd: 260, lp: 700, a: 0.1 }); noise('pink', t, 0.7, 0.05 * v, d, { type: 'bandpass', f: 500, fEnd: 900, q: 4 }); click(t, 0.15 * v, d, 900); });
def('door_close', (t, d, v) => { thump(t, 90, 0.4 * v, d, 0.2); click(t + 0.05, 0.2 * v, d, 2000); noise('pink', t - 0, 0.3, 0.04 * v, d, { type: 'bandpass', f: 400, q: 3 }); });
def('door_slam', (t, d, v) => { thump(t, 70, 0.95 * v, d, 0.5); noise('white', t, 0.45, 0.5 * v, d, { type: 'bandpass', f: 1200, q: 0.5 }); tone('sawtooth', 200, t + 0.08, 0.5, 0.12 * v, d, { fEnd: 90, lp: 900 }); });
def('door_locked', (t, d, v) => { for (let i = 0; i < 3; i++) { click(t + i * 0.09, 0.3 * v, d, 1500); thump(t + i * 0.09, 120, 0.15 * v, d, 0.08); } });
def('door_unlock', (t, d, v) => { click(t, 0.3 * v, d, 1800); click(t + 0.12, 0.35 * v, d, 1200); tone('triangle', 2400, t + 0.12, 0.05, 0.05 * v, d); });
def('door_creak', (t, d, v) => { tone('sawtooth', 110, t, 2.2, 0.09 * v, d, { fEnd: 340, lp: 600, a: 0.4 }); tone('sawtooth', 113, t, 2.2, 0.06 * v, d, { fEnd: 330, lp: 500, a: 0.4 }); noise('pink', t, 2, 0.03 * v, d, { type: 'bandpass', f: 700, q: 8, a: 0.4 }); });
def('fridge_open', (t, d, v) => { noise('pink', t, 0.35, 0.18 * v, d, { type: 'lowpass', f: 900, fEnd: 300 }); click(t, 0.2 * v, d, 1200); });
def('fridge_close', (t, d, v) => { noise('pink', t, 0.3, 0.2 * v, d, { type: 'lowpass', f: 500, fEnd: 200 }); thump(t + 0.05, 100, 0.4 * v, d, 0.2); });
def('hatch_open', (t, d, v) => { tone('sawtooth', 70, t, 2, 0.12 * v, d, { fEnd: 140, lp: 500, a: 0.5 }); noise('pink', t, 1.8, 0.07 * v, d, { type: 'bandpass', f: 400, fEnd: 800, q: 6, a: 0.3 }); thump(t + 1.8, 55, 0.7 * v, d, 0.6); thump(t + 0.02, 80, 0.4 * v, d, 0.2); });
def('chain_rattle', (t, d, v) => { for (let i = 0; i < 9; i++) { const tt = t + i * rnd(0.05, 0.12); noise('white', tt, 0.05, 0.14 * v, d, { type: 'bandpass', f: rnd(2500, 5000), q: 6 }); } });
def('cabinet', (t, d, v) => { noise('white', t, 0.22, 0.3 * v, d, { type: 'bandpass', f: 1400, q: 3 }); thump(t, 130, 0.3 * v, d, 0.15); });
def('drawer_open', (t, d, v) => { noise('pink', t, 0.35, 0.12 * v, d, { type: 'bandpass', f: 900, fEnd: 500, q: 2 }); click(t + 0.3, 0.15 * v, d, 1500); });
def('drawer_close', (t, d, v) => { thump(t, 140, 0.25 * v, d, 0.12); click(t, 0.2 * v, d, 1800); });
def('locker', (t, d, v) => { noise('white', t, 0.2, 0.25 * v, d, { type: 'bandpass', f: 2000, q: 2 }); thump(t, 100, 0.3 * v, d, 0.12); });
const stepDef = (f, lp, wet, vol) => (t, d, v) => { const j = rnd(0.9, 1.1); thump(t, f * j, vol * v, d, 0.09); noise('pink', t, 0.12, 0.25 * v * vol, d, { type: 'lowpass', f: lp * j }); if (wet) noise('white', t + 0.02, 0.1, 0.08 * v, d, { type: 'bandpass', f: 3500, q: 1 }); };
S.step_tile = stepDef(160, 2600, false, 0.22); S.step_wet = stepDef(120, 1800, true, 0.3); S.step_concrete = stepDef(130, 1500, false, 0.25);
S.step_wood = stepDef(110, 900, false, 0.3); S.step_gravel = (t, d, v) => { noise('white', t, 0.18, 0.25 * v, d, { type: 'bandpass', f: 2200, q: 0.6 }); thump(t, 110, 0.12 * v, d, 0.08); };
S.step_metal = (t, d, v) => { thump(t, 190, 0.2 * v, d, 0.08); tone('triangle', 520, t, 0.25, 0.05 * v, d); };
S.step_stairs = (t, d, v) => { stepDef(95, 800, false, 0.35)(t, d, v); tone('sawtooth', 150, t, 0.25, 0.04 * v, d, { fEnd: 190, lp: 500 }); };
def('phone_pickup', (t, d, v) => { click(t, 0.3 * v, d, 1200); thump(t, 200, 0.15 * v, d, 0.1); });
def('phone_hangup', (t, d, v) => { thump(t, 220, 0.25 * v, d, 0.1); click(t, 0.3 * v, d, 1500); tone('sine', 350, t + 0.1, 0.4, 0.05 * v, d); });
def('dial', (t, d, v) => { [697, 770, 852, 941, 770, 697, 852].forEach((f, i) => { tone('sine', f, t + i * 0.12, 0.09, 0.07 * v, d); tone('sine', 1209 + (i % 3) * 130, t + i * 0.12, 0.09, 0.06 * v, d); }); });
def('register_open', (t, d, v) => { thump(t, 150, 0.35 * v, d, 0.15); tone('sine', 2093, t + 0.06, 1.1, 0.12 * v, d); tone('sine', 3136, t + 0.06, 0.7, 0.05 * v, d); click(t, 0.3 * v, d, 1800); });
def('register_beep', (t, d, v) => { tone('square', 2400, t, 0.1, 0.06 * v, d); });
def('register_ding', (t, d, v) => { tone('sine', 1568, t, 1.2, 0.14 * v, d); tone('sine', 2349, t + 0.08, 1, 0.08 * v, d); });
def('keypad', (t, d, v) => { tone('square', 1800, t, 0.06, 0.05 * v, d); });
def('receipt', (t, d, v) => { noise('white', t, 0.9, 0.08 * v, d, { type: 'bandpass', f: 3500, fEnd: 5500, q: 3, curve: 'hold' }); });
def('pc_boot', (t, d, v) => { tone('square', 1000, t, 0.12, 0.05 * v, d); tone('square', 1500, t + 0.2, 0.12, 0.05 * v, d); noise('pink', t + 0.3, 1.6, 0.1 * v, d, { type: 'bandpass', f: 300, fEnd: 120, q: 2, curve: 'hold' }); for (let i = 0; i < 6; i++) click(t + 0.6 + i * 0.18, 0.1 * v, d, 1200); });
def('pc_key', (t, d, v) => { click(t, 0.09 * v, d, rnd(1800, 3000)); });
def('pc_error', (t, d, v) => { tone('square', 220, t, 0.25, 0.07 * v, d); tone('square', 180, t + 0.18, 0.3, 0.07 * v, d); });
def('pc_ok', (t, d, v) => { tone('square', 880, t, 0.08, 0.06 * v, d); tone('square', 1320, t + 0.09, 0.1, 0.06 * v, d); });
def('tape_play', (t, d, v) => { thump(t, 140, 0.3 * v, d, 0.1); click(t, 0.35 * v, d, 1000); click(t + 0.1, 0.2 * v, d, 1700); noise('pink', t + 0.15, 0.6, 0.05 * v, d, { type: 'highpass', f: 2500 }); });
def('tape_stop', (t, d, v) => { click(t, 0.35 * v, d, 900); thump(t, 120, 0.25 * v, d, 0.1); });
def('flashlight_click', (t, d, v) => { click(t, 0.4 * v, d, 1600); thump(t, 300, 0.1 * v, d, 0.05); });
def('static_burst', (t, d, v) => { noise('white', t, 0.5, 0.22 * v, d, { type: 'bandpass', f: 2200, q: 0.4 }); });
def('radio_tune', (t, d, v) => { noise('white', t, 1.2, 0.14 * v, d, { type: 'bandpass', f: 600, fEnd: 3500, q: 6 }); tone('sine', 400, t + 0.3, 0.2, 0.04 * v, d, { fEnd: 1200 }); });
def('glitch', (t, d, v) => { for (let i = 0; i < 5; i++) tone('square', rnd(200, 1800), t + i * 0.06, 0.05, 0.08 * v, d); });
def('coffee_brew', (t, d, v) => { noise('pink', t, 3, 0.18 * v, d, { type: 'bandpass', f: 700, q: 1.5, curve: 'hold', a: 0.4 }); for (let i = 0; i < 12; i++) tone('sine', rnd(500, 900), t + 0.6 + i * 0.2, 0.08, 0.03 * v, d); });
def('coffee_pour', (t, d, v) => { noise('pink', t, 1.2, 0.2 * v, d, { type: 'bandpass', f: 1200, q: 2, curve: 'hold' }); });
def('mop_slosh', (t, d, v) => { noise('pink', t, 0.5, 0.22 * v, d, { type: 'bandpass', f: 600, fEnd: 1400, q: 1.5 }); });
def('box_pickup', (t, d, v) => { noise('pink', t, 0.2, 0.15 * v, d, { type: 'lowpass', f: 900 }); thump(t, 120, 0.15 * v, d, 0.1); });
def('box_drop', (t, d, v) => { thump(t, 100, 0.55 * v, d, 0.25); noise('pink', t, 0.3, 0.2 * v, d, { type: 'lowpass', f: 700 }); });
def('trash_lift', (t, d, v) => { noise('white', t, 0.5, 0.12 * v, d, { type: 'bandpass', f: 2500, q: 0.5, curve: 'hold' }); });
def('trash_drop', (t, d, v) => { thump(t, 90, 0.5 * v, d, 0.3); noise('white', t, 0.5, 0.3 * v, d, { type: 'bandpass', f: 800, q: 1.5 }); tone('triangle', 330, t + 0.02, 0.6, 0.08 * v, d); });
def('paper', (t, d, v) => { noise('white', t, 0.3, 0.1 * v, d, { type: 'bandpass', f: 4000, q: 0.5, curve: 'hold' }); });
def('keys_jingle', (t, d, v) => { for (let i = 0; i < 7; i++) tone('triangle', rnd(2500, 5000), t + i * 0.045, 0.2, 0.05 * v, d); });
def('safe_dial', (t, d, v) => { for (let i = 0; i < 9; i++) click(t + i * 0.1, 0.18 * v, d, 2200); });
def('safe_open', (t, d, v) => { thump(t, 70, 0.7 * v, d, 0.4); click(t, 0.4 * v, d, 900); tone('sawtooth', 120, t + 0.3, 0.7, 0.05 * v, d, { fEnd: 200, lp: 500 }); });
def('pickup', (t, d, v) => { tone('triangle', 700, t, 0.12, 0.07 * v, d, { fEnd: 1100 }); });
def('lighter', (t, d, v) => { click(t, 0.4 * v, d, 3000); noise('white', t + 0.05, 0.3, 0.1 * v, d, { type: 'bandpass', f: 1500, q: 1 }); });
def('gas_pour', (t, d, v) => { noise('pink', t, 2.2, 0.2 * v, d, { type: 'bandpass', f: 500, fEnd: 700, q: 2, curve: 'hold' }); });
def('fire_whoosh', (t, d, v) => { noise('pink', t, 1.5, 0.4 * v, d, { type: 'lowpass', f: 300, fEnd: 2500, a: 0.1 }); thump(t, 50, 0.6 * v, d, 0.6); });
def('glass_break', (t, d, v) => { noise('white', t, 0.5, 0.4 * v, d, { type: 'highpass', f: 3000 }); for (let i = 0; i < 10; i++) tone('triangle', rnd(3000, 7000), t + rnd(0, 0.5), 0.15, 0.06 * v, d); });
def('can_fall', (t, d, v) => { tone('triangle', 800, t, 0.3, 0.1 * v, d, { fEnd: 500 }); for (let i = 0; i < 6; i++) tone('triangle', rnd(600, 900), t + 0.2 + i * (0.1 + i * 0.03), 0.15, 0.06 * v, d); });
def('shelf_crash', (t, d, v) => { for (let i = 0; i < 8; i++) { noise('white', t + i * rnd(0.03, 0.12), 0.15, 0.2 * v, d, { type: 'bandpass', f: rnd(500, 3000), q: 1 }); thump(t + i * 0.08, rnd(90, 200), 0.2 * v, d, 0.1); } });
def('toilet_flush', (t, d, v) => { noise('pink', t, 3.2, 0.2 * v, d, { type: 'bandpass', f: 800, fEnd: 400, q: 0.8, curve: 'hold' }); });
def('sink_squeak', (t, d, v) => { tone('sine', 1600, t, 0.25, 0.04 * v, d, { fEnd: 2600 }); });
def('pump_click', (t, d, v) => { click(t, 0.35 * v, d, 1200); thump(t, 160, 0.25 * v, d, 0.08); });
def('pump_authorize', (t, d, v) => { click(t, 0.3 * v, d, 2000); tone('square', 1400, t + 0.05, 0.08, 0.05 * v, d); });
def('pump_stop', (t, d, v) => { click(t, 0.4 * v, d, 1000); thump(t, 130, 0.3 * v, d, 0.1); });
const carPass = (arrive, low) => (t, d, v) => {
  const dur = 6, f0 = low ? 38 : 55;
  const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; const lp = filt('lowpass', 400, 0.7); const g = ctx.createGain();
  o1.frequency.setValueAtTime(arrive ? f0 * 1.9 : f0, t); o1.frequency.linearRampToValueAtTime(arrive ? f0 : f0 * 2.1, t + dur * (arrive ? 0.8 : 0.6));
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22 * v, t + (arrive ? dur * 0.7 : 0.4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o1.connect(lp); lp.connect(g); g.connect(d); o1.start(t); o1.stop(t + dur + 0.1);
  noise('pink', t, dur, 0.22 * v, d, { type: 'bandpass', f: 1800, q: 0.6, a: arrive ? dur * 0.6 : 0.5 });
  if (arrive) tone('sine', 3200, t + dur * 0.8, 0.25, 0.03 * v, d, { fEnd: 2400 });
};
S.car_arrive = carPass(true, false); S.car_leave = carPass(false, false); S.truck_arrive = carPass(true, true); S.truck_leave = carPass(false, true);
def('car_door', (t, d, v) => { thump(t, 110, 0.5 * v, d, 0.15); click(t + 0.03, 0.3 * v, d, 1600); });
def('car_start', (t, d, v) => { for (let i = 0; i < 4; i++) tone('sawtooth', 70 + i * 5, t + i * 0.18, 0.15, 0.1 * v, d, { lp: 500 }); tone('sawtooth', 52, t + 0.8, 1.2, 0.14 * v, d, { lp: 350 }); });
def('siren_chirp', (t, d, v) => { tone('sawtooth', 600, t, 0.6, 0.1 * v, d, { fEnd: 1400, lp: 3000 }); });
def('car_horn', (t, d, v) => { tone('square', 440, t, 0.4, 0.07 * v, d); tone('square', 554, t, 0.4, 0.07 * v, d); });
def('thump', (t, d, v) => { thump(t, 75, 0.9 * v, d, 0.4); });
def('thump_heavy', (t, d, v) => { thump(t, 55, 1.2 * v, d, 0.6); noise('pink', t, 0.5, 0.3 * v, d, { type: 'lowpass', f: 500 }); });
def('knock', (t, d, v) => { for (let i = 0; i < 3; i++) { thump(t + i * 0.28, 140, 0.5 * v, d, 0.12); click(t + i * 0.28, 0.4 * v, d, 1100); } });
def('knock_slow', (t, d, v) => { for (let i = 0; i < 4; i++) { thump(t + i * 0.75, 120, 0.6 * v, d, 0.15); click(t + i * 0.75, 0.4 * v, d, 900); } });
def('scrape', (t, d, v) => { tone('sawtooth', 90, t, 1.6, 0.07 * v, d, { fEnd: 60, lp: 700, a: 0.3 }); noise('pink', t, 1.6, 0.15 * v, d, { type: 'bandpass', f: 600, fEnd: 300, q: 4, a: 0.4 }); });
def('creak', (t, d, v) => { tone('sawtooth', 160, t, 0.9, 0.08 * v, d, { fEnd: 240, lp: 500, a: 0.2 }); noise('pink', t, 0.8, 0.03 * v, d, { type: 'bandpass', f: 900, q: 8 }); });
def('footsteps_run', (t, d, v) => { for (let i = 0; i < 9; i++) stepDef(130, 1800, true, 0.35)(t + i * 0.16, d, v); });
def('footsteps_walk', (t, d, v) => { for (let i = 0; i < 5; i++) stepDef(120, 1400, true, 0.3)(t + i * 0.62, d, v); });
const whisp = (dur) => (t, d, v) => { for (let i = 0; i < Math.floor(dur * 3.5); i++) { const tt = t + i * rnd(0.12, 0.3); noise('white', tt, rnd(0.1, 0.25), 0.16 * v, d, { type: 'bandpass', f: rnd(1200, 3200), q: 3.5, a: 0.04 }); } };
S.whisper = whisp(1.2); S.whisper_long = whisp(3.2);
def('breath', (t, d, v) => { noise('pink', t, 1.8, 0.2 * v, d, { type: 'bandpass', f: 900, fEnd: 500, q: 1.2, a: 0.7 }); });
def('giggle', (t, d, v) => { for (let i = 0; i < 5; i++) tone('triangle', rnd(700, 950) * (i % 2 ? 1.1 : 1), t + i * 0.14, 0.1, 0.05 * v, d, { fEnd: 600, detune: -35 }); });
def('moan', (t, d, v) => { [0, 7].forEach((dt) => tone('sawtooth', 190 * Math.pow(2, dt / 12), t, 2.6, 0.06 * v, d, { fEnd: 150 * Math.pow(2, dt / 12), lp: 900, a: 0.8 })); noise('pink', t, 2.4, 0.04 * v, d, { type: 'bandpass', f: 600, q: 5, a: 0.8 }); });
def('growl', (t, d, v) => { tone('sawtooth', 48, t, 2, 0.25 * v, d, { fEnd: 36, lp: 300, a: 0.3 }); tone('square', 52, t, 2, 0.1 * v, d, { lp: 250, a: 0.3 }); noise('brown', t, 2, 0.25 * v, d, { type: 'lowpass', f: 400, a: 0.3 }); });
def('stinger_low', (t, d, v) => { [36, 37, 43, 48].forEach((n) => tone('sawtooth', hz(n), t, 2.6, 0.06 * v, d, { lp: 300, a: 1.1 })); noise('pink', t, 2.4, 0.06 * v, d, { type: 'lowpass', f: 400, a: 1 }); });
def('stinger_hit', (t, d, v) => { [48, 49, 54, 60, 61].forEach((n) => tone('sawtooth', hz(n), t, 1, 0.1 * v, d, { lp: 2500 })); thump(t, 50, 0.9 * v, d, 0.5); noise('white', t, 0.4, 0.25 * v, d, { type: 'highpass', f: 1500 }); });
def('stinger_rise', (t, d, v) => { tone('sawtooth', 110, t, 4, 0.1 * v, d, { fEnd: 880, lp: 2000, a: 3.4 }); tone('sawtooth', 117, t, 4, 0.08 * v, d, { fEnd: 940, lp: 2000, a: 3.4 }); noise('pink', t, 4, 0.2 * v, d, { type: 'bandpass', f: 400, fEnd: 5000, q: 1, a: 3.6 }); });
def('jumpscare', (t, d, v) => { noise('white', t, 1.2, 0.7 * v, d, { type: 'bandpass', f: 2000, q: 0.3 }); [880, 933, 1397, 1480].forEach((f) => tone('sawtooth', f, t, 1.3, 0.12 * v, d, { fEnd: f * 0.5 })); thump(t, 45, 1.3 * v, d, 0.8); });
def('lights_flicker', (t, d, v) => { for (let i = 0; i < 7; i++) { tone('sawtooth', 100, t + i * 0.08, 0.04, 0.1 * v, d, { lp: 1500 }); click(t + i * 0.08, 0.1 * v, d, 4000); } });
def('lights_off', (t, d, v) => { thump(t, 90, 0.6 * v, d, 0.2); click(t, 0.4 * v, d, 1500); tone('sine', 2800, t, 0.8, 0.05 * v, d, { fEnd: 300 }); });
def('lights_on', (t, d, v) => { click(t, 0.3 * v, d, 1800); tone('sine', 3200, t + 0.05, 0.4, 0.05 * v, d, { fEnd: 3000 }); thump(t, 100, 0.25 * v, d, 0.1); });
def('breaker', (t, d, v) => { thump(t, 65, 0.8 * v, d, 0.3); click(t, 0.5 * v, d, 1000); noise('white', t + 0.05, 0.5, 0.2 * v, d, { type: 'highpass', f: 3000 }); });
def('ghost_vanish', (t, d, v) => { noise('pink', t, 1.5, 0.2 * v, d, { type: 'bandpass', f: 4000, fEnd: 400, q: 1, a: 1.2 }); thump(t + 1.4, 60, 0.3 * v, d, 0.3); });
def('ghost_appear', (t, d, v) => { tone('sine', 80, t, 1.8, 0.2 * v, d, { a: 1.2 }); noise('pink', t, 1.5, 0.08 * v, d, { type: 'highpass', f: 3000, a: 1 }); });
def('heart_stop', (t, d, v) => { thump(t, 50, 1.2 * v, d, 0.5); tone('sine', 1500, t + 0.3, 2.5, 0.04 * v, d); });
def('tinnitus', (t, d, v) => { tone('sine', 6200, t, 3, 0.05 * v, d, { a: 0.4 }); });
def('water_drip', (t, d, v) => { tone('sine', rnd(900, 1500), t, 0.12, 0.1 * v, d, { fEnd: rnd(500, 800) }); });
def('sink_run', (t, d, v) => { noise('pink', t, 3, 0.16 * v, d, { type: 'bandpass', f: 1800, q: 0.8, curve: 'hold' }); });
def('ending_sting_good', (t, d, v) => { [69, 73, 76, 81, 85].forEach((n, i) => tone('sine', hz(n), t + i * 0.45, 3.2, 0.12 * v, d)); chord(t + 2, [57, 64, 69], 3.5, 0.2 * v, d, 'triangle', { a: 1 }); });
def('ending_sting_bad', (t, d, v) => { [64, 63, 60, 56, 52].forEach((n, i) => tone('sawtooth', hz(n), t + i * 0.7, 3, 0.07 * v, d, { lp: 800 })); tone('sawtooth', 41, t, 5, 0.12 * v, d, { lp: 200, a: 1 }); });
def('ending_sting_neutral', (t, d, v) => { chord(t, [57, 62, 69], 5, 0.25 * v, d, 'triangle', { a: 1.5 }); tone('sine', hz(81), t + 1.5, 3, 0.05 * v, d); });
def('dawn_chime', (t, d, v) => { tone('sine', 1046, t, 3, 0.15 * v, d); tone('sine', 2093, t, 2, 0.05 * v, d); });

// ---------- voices ----------
const VOICES = {
  gary: { f: 115, form: [600, 1100, 2400], dur: 0.11, ty: 'sawtooth', vol: 0.5 }, walt: { f: 95, form: [520, 1000, 2300], dur: 0.14, ty: 'sawtooth', vol: 0.5, rasp: 1 },
  marissa: { f: 230, form: [700, 1500, 2800], dur: 0.09, ty: 'triangle', vol: 0.45, breath: 1 }, raincoat: { f: 100, form: [450, 900, 2200], dur: 0.2, ty: 'sawtooth', vol: 0.45, double: 1 },
  woman: { f: 210, form: [500, 1700, 2900], dur: 0.17, ty: 'triangle', vol: 0.4, breath: 1, hollow: 1 }, danny: { f: 170, form: [650, 1300, 2600], dur: 0.1, ty: 'sawtooth', vol: 0.4, crush: 1 },
  earl: { f: 62, form: [400, 800, 1800], dur: 0.24, ty: 'sawtooth', vol: 0.6, deep: 1 }, sheriff: { f: 105, form: [580, 1200, 2500], dur: 0.1, ty: 'sawtooth', vol: 0.5 },
  player: { f: 160, form: [650, 1400, 2700], dur: 0.08, ty: 'triangle', vol: 0.3 }, radio: { f: 130, form: [600, 1300, 2500], dur: 0.1, ty: 'sawtooth', vol: 0.4, crush: 1 },
  boy: { f: 300, form: [800, 1800, 3000], dur: 0.1, ty: 'triangle', vol: 0.35, hollow: 1 },
};

// ---------- API ----------
export const Sound = {
  init() {
    if (ctx) return true;
    if (!AC) return false;
    try {
      ctx = new AC({ latencyHint: 'interactive' });
      master = gainNode(vols.master); comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 8; comp.attack.value = 0.004; comp.release.value = 0.25;
      const ws = ctx.createWaveShaper(), curve = new Float32Array(1025); // soft clip so nothing ever hard-clips on phone speakers
      for (let i = 0; i < 1025; i++) { const x = (i / 512) - 1; curve[i] = Math.tanh(x * 1.1) / Math.tanh(1.1) * 0.95; }
      ws.curve = curve; master.connect(comp); comp.connect(ws); ws.connect(ctx.destination);
      busAmb = gainNode(1, master); busSfx = gainNode(vols.sfx, master); busMus = gainNode(vols.music, master); busVoi = gainNode(0.9, master);
      revSend = gainNode(0.2); conv = ctx.createConvolver(); convGain = gainNode(0.6, master);
      conv.buffer = mkIR(1.8, 2.6); revSend.connect(conv); conv.connect(convGain);
      busSfx.connect(revSend); busMus.connect(revSend);
      nWhite = mkNoiseBuf('white', 3); nPink = mkNoiseBuf('pink', 4); nBrown = mkNoiseBuf('brown', 4);
      patterBuf = mkPatter(4, 140, false); roofBuf = mkPatter(4, 60, true);
      buildAmbience(); ready = true; this._debug = { ctx, master };
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.suspend(); });
      applyAll(true);
    } catch (e) { console.warn('audio init failed', e); ctx = null; return false; }
    return true;
  },
  unlock() {
    this.init();
    if (!ctx) return Promise.resolve(false);
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      if (!silentEl) { // lets audio play with the iPhone silent switch on
        silentEl = document.createElement('audio'); silentEl.loop = true; silentEl.setAttribute('playsinline', ''); silentEl.preload = 'auto';
        silentEl.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAABErAAABAAgAZGF0YQAAAAA=';
      }
      const p = silentEl.play(); if (p && p.catch) p.catch(() => {});
      const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
    } catch (e) {}
    const r = ctx.resume ? ctx.resume() : null; unlocked = true;
    const done = () => { applyAll(true); return ctx.state === 'running'; };
    return r && r.then ? r.then(done, () => false) : Promise.resolve(done());
  },
  isRunning() { return !!ctx && ctx.state === 'running'; },
  suspend() { if (ctx && ctx.state === 'running') { try { setT(master.gain, 0, 0.05); setTimeout(() => { if (ctx && ctx._wantSuspend) ctx.suspend(); }, 200); ctx._wantSuspend = true; } catch (e) {} } },
  resume() { if (!ctx) return; ctx._wantSuspend = false; try { const r = ctx.resume(); setT(master.gain, vols.master, 0.1); if (r && r.catch) r.catch(() => {}); } catch (e) {} },
  setVolumes(v) { Object.assign(vols, v); if (!ctx) return; setT(master.gain, vols.master, 0.05); setT(busSfx.gain, vols.sfx, 0.05); setT(busMus.gain, vols.music, 0.05); },
  setListener(x, y, z, yaw) {
    L.x = x; L.y = y; L.z = z; L.yaw = yaw; if (!ctx) return;
    const l = ctx.listener, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (l.positionX) { l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z; l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; }
    else if (l.setPosition) { l.setPosition(x, y, z); l.setOrientation(fx, 0, fz, 0, 1, 0); }
  },
  setEnv(e) { Object.assign(want.env, e); applyAll(); },
  setRain(v) { want.rain = v; applyAll(); }, setWind(v) { want.wind = v; applyAll(); },
  setLights(s) { want.lights = s; applyAll(); }, setFridge(on) { want.fridge = !!on; applyAll(); },
  setTension(v) { want.tension = v; applyAll(); }, setHeartbeat(v) { want.heart = v; },
  setRadio(m) { if (want.radio !== m) { want.radio = m; radioStep = 0; } applyAll(); },
  setCellar(on) { want.cellar = !!on; applyAll(); },
  setMusicBox(on, o) { want.mbox = !!on; want.mboxOpts = o || {}; if (on) mboxStep = 0; },
  play(name, o) {
    if (!ready || ctx.state !== 'running') return null;
    const fn = S[name]; if (!fn) { if (!warned[name]) { warned[name] = 1; console.warn('unknown sound', name); } return null; }
    o = o || {};
    try {
      if (voices.length > 28) voices.shift();
      let dest = busSfx, node = null;
      if (o.pos) { node = mkPanner(o.pos); node.connect(busSfx); dest = node; }
      else if (o.pan && ctx.createStereoPanner) { node = ctx.createStereoPanner(); node.pan.value = o.pan; node.connect(busSfx); dest = node; }
      const t = ctx.currentTime + (o.delay || 0) + 0.005;
      let d2 = dest; if (o.rate && o.rate !== 1) { /* pitch variation is approximated by filter tilt */ const f = filt('peaking', 1000 * o.rate, 0.5, dest); f.gain.value = 3; d2 = f; }
      fn(t, d2, (o.vol === undefined ? 1 : o.vol) * rnd(0.95, 1.05));
      const h = { stop() { try { if (node) node.disconnect(); } catch (e) {} } }; voices.push(h); return h;
    } catch (e) { console.warn('play fail', name, e); return null; }
  },
  loop(name, o) { return makeLoop(name, o || {}); },
  thunder(dist) {
    if (!ready || ctx.state !== 'running') return; dist = clamp01(dist || 0.3);
    const t = ctx.currentTime + 0.02, d = busSfx, v = 1 - dist * 0.65;
    try {
      if (dist < 0.5) { noise('white', t, 0.25, 0.5 * v, d, { type: 'highpass', f: 2500 }); click(t, 0.5 * v, d, 4000); }
      const s = src(nBrown, true), lp = filt('lowpass', 500 - dist * 300, 0.6), g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + dist * 0.8); g.gain.linearRampToValueAtTime(0.9 * v, t + 0.4 + dist * 1.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5 + dist * 4);
      s.connect(lp); lp.connect(g); g.connect(d); g.connect(revSend); s.start(t); s.stop(t + 8 + dist * 4);
      for (let i = 0; i < 4; i++) thump(t + dist * 0.8 + 0.5 + i * rnd(0.5, 1.1), rnd(35, 55), 0.35 * v, d, 1.2);
    } catch (e) {}
  },
  voice(char, text) {
    const V = VOICES[char] || VOICES.gary; text = String(text || ''); const words = text.split(/\s+/).filter(Boolean);
    let tt = 0.02; const q = /\?$/.test(text);
    if (!ready || ctx.state !== 'running') return words.length * 0.28;
    try {
      const t0 = ctx.currentTime + 0.03;
      words.forEach((w, wi) => {
        const syl = Math.max(1, Math.min(3, Math.round(w.length / 3.5))), pitch = V.f * rnd(0.9, 1.18) * (q && wi > words.length - 3 ? 1.2 : 1);
        for (let s = 0; s < syl; s++) {
          const t = t0 + tt, dur = V.dur * rnd(0.8, 1.3), f = pitch * (1 + (s % 2) * 0.07);
          const osc = ctx.createOscillator(); osc.type = V.ty; osc.frequency.setValueAtTime(f, t); osc.frequency.linearRampToValueAtTime(f * rnd(0.9, 1.1), t + dur);
          const sum = gainNode(0); sum.gain.setValueAtTime(0.0001, t); sum.gain.linearRampToValueAtTime(V.vol * 0.28, t + 0.02); sum.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          const fm = V.form.map((ff, i) => { const b = filt('bandpass', ff * rnd(0.85, 1.2), 5 + i * 2); const gg = gainNode(i === 0 ? 1 : 0.6 / i); b.connect(gg); gg.connect(sum); return b; });
          fm.forEach((b) => osc.connect(b));
          let dest = busVoi; if (V.hollow) { const sd = gainNode(0.7); sum.connect(sd); sd.connect(revSend); }
          if (V.crush) { const bp = filt('bandpass', 1600, 0.8); sum.connect(bp); bp.connect(dest); } else sum.connect(dest);
          if (V.breath) noise('white', t, dur, 0.04, dest, { type: 'bandpass', f: 3000, q: 1 });
          osc.start(t); osc.stop(t + dur + 0.05); tt += dur + 0.03;
        }
        tt += /[.,!?]$/.test(w) ? 0.2 : 0.07;
      });
    } catch (e) {}
    return tt;
  },
  duck(amount, secs) { duckUntil = (ctx ? ctx.currentTime : 0) + secs; amb.duckTo = 1 - amount; },
  silence(secs) { if (!ctx) return; silenceUntil = ctx.currentTime + secs; setT(busAmb.gain, 0.05, 0.03); },
  stopAll(fade) {
    if (!ctx) return; fade = fade || 0.5;
    want.rain = want.wind = want.tension = want.heart = 0; want.lights = 'off'; want.fridge = false; want.radio = 'off'; want.cellar = false; want.mbox = false;
    loops.slice().forEach((l) => l.stop(fade)); applyAll();
    voices.forEach((v) => v.stop()); voices = [];
    if (busSfx) { const g = busSfx.gain; try { g.cancelScheduledValues(ctx.currentTime); g.setTargetAtTime(0, ctx.currentTime, fade / 3); setTimeout(() => { if (ctx) g.setTargetAtTime(vols.sfx, ctx.currentTime, 0.05); }, fade * 1000 + 100); } catch (e) {} }
  },
  update(dt) { if (!ready || ctx.state !== 'running') return; tick(dt); },
  names: Object.keys(S),
};
export default Sound;

function mkPanner(pos) {
  const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 1.5; p.rolloffFactor = 1.2; p.maxDistance = 60;
  if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; } else p.setPosition(pos[0], pos[1], pos[2]);
  return p;
}

// ---------- ambience graph ----------
function buildAmbience() {
  const A = amb;
  // rain: pink bed + hiss + droplet patter + roof patter -> lowpass (indoors muffle) -> gain
  A.rainLP = filt('lowpass', 9000, 0.5); A.rainG = gainNode(0, busAmb); A.rainLP.connect(A.rainG);
  const rb = (buf, type, f, q, gv) => { const s = src(buf); const fl = filt(type, f, q); const g = gainNode(gv); s.connect(fl); fl.connect(g); g.connect(A.rainLP); startLoop(s); return g; };
  A.rainBed = rb(nPink, 'bandpass', 2400, 0.35, 0.5); A.rainHiss = rb(nWhite, 'highpass', 5500, 0.5, 0.07); A.rainPat = rb(patterBuf, 'bandpass', 3000, 0.4, 0.55);
  // roof / canopy patter: separate so indoors/canopy can emphasise it
  A.roofLP = filt('lowpass', 1400, 0.5); A.roofG = gainNode(0, busAmb); A.roofLP.connect(A.roofG);
  { const s = src(roofBuf); s.connect(A.roofLP); startLoop(s); const s2 = src(nBrown); const g2 = gainNode(0.5); s2.connect(g2); g2.connect(A.roofLP); startLoop(s2); }
  // gust LFO
  A.gustLfo = ctx.createOscillator(); A.gustLfo.frequency.value = 0.13; const lg = gainNode(0.12); A.gustLfo.connect(lg); lg.connect(A.rainBed.gain); A.gustLfo.start();
  // wind
  { const s = src(nBrown), bp = filt('bandpass', 420, 1.4), g = gainNode(0.0); const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09; const lg2 = gainNode(260); lfo.connect(lg2); lg2.connect(bp.frequency); lfo.start();
    s.connect(bp); bp.connect(g); A.windLP = filt('lowpass', 8000, 0.4); g.connect(A.windLP); A.windLP.connect(busAmb); A.windG = g; startLoop(s); }
  // lights hum
  A.humG = gainNode(0, busAmb); { const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), o3 = ctx.createOscillator(); o1.frequency.value = 120; o2.frequency.value = 240; o3.frequency.value = 360; o2.type = 'sawtooth'; o3.type = 'sawtooth';
    const g2 = gainNode(0.18), g3 = gainNode(0.05); const lp = filt('lowpass', 1500); o1.connect(A.humG); o2.connect(g2); g2.connect(lp); o3.connect(g3); g3.connect(lp); lp.connect(A.humG); o1.start(); o2.start(); o3.start();
    const s = src(nWhite), bp = filt('bandpass', 6500, 4), bg = gainNode(0.015); s.connect(bp); bp.connect(bg); bg.connect(A.humG); startLoop(s); }
  // fridge
  A.fridgeG = gainNode(0, busAmb); { const o = ctx.createOscillator(); o.frequency.value = 58; o.type = 'triangle'; const o2 = ctx.createOscillator(); o2.frequency.value = 116; const g2 = gainNode(0.4); o.connect(A.fridgeG); o2.connect(g2); g2.connect(A.fridgeG); o.start(); o2.start();
    const s = src(nBrown), lp = filt('lowpass', 260); const g = gainNode(0.5); s.connect(lp); lp.connect(g); g.connect(A.fridgeG); startLoop(s); }
  // drone
  A.droneG = gainNode(0, busAmb); A.droneLP = filt('lowpass', 500, 0.6); A.droneLP.connect(A.droneG);
  A.droneOsc = [55, 55.6, 82.4, 58.3].map((f, i) => { const o = ctx.createOscillator(); o.type = i === 3 ? 'sawtooth' : 'triangle'; o.frequency.value = f; const g = gainNode(i === 3 ? 0 : 0.3); o.connect(g); g.connect(A.droneLP); o.start(); return g; });
  A.tremOsc = ctx.createOscillator(); A.tremOsc.frequency.value = 0.3; A.tremG = gainNode(0.0); A.tremOsc.connect(A.tremG); A.tremG.connect(A.droneG.gain); A.tremOsc.start();
  A.toneG = gainNode(0.0, busAmb); { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 3150; o.connect(A.toneG); o.start(); } // faint room tone / ear ring at high tension
  // radio
  A.radioG = gainNode(0); A.radioBP = filt('bandpass', 1200, 0.7); A.radioBP.connect(A.radioG); A.radioPan = mkPanner([-3.8, 1.2, 2]); A.radioG.connect(A.radioPan); A.radioPan.connect(busMus);
  A.radioNoise = gainNode(0, A.radioBP); { const s = src(nWhite); s.connect(A.radioNoise); startLoop(s); }
  // cellar
  A.cellarG = gainNode(0, busAmb); { const s = src(nBrown), lp = filt('lowpass', 180); s.connect(lp); lp.connect(A.cellarG); startLoop(s); const o = ctx.createOscillator(); o.frequency.value = 41; const g = gainNode(0.3); o.connect(g); g.connect(A.cellarG); o.start(); }
}

function applyAll(force) {
  if (!ctx || !ready) return; const A = amb, e = want.env, ind = clamp01(e.indoors), can = clamp01(e.canopy), r = want.rain;
  const outdoor = 1 - ind;
  setT(A.rainLP.frequency, 9000 - ind * 8200 + can * 1500, 0.25);
  setT(A.rainG.gain, r * (0.35 + 0.65 * outdoor) * (1 - can * 0.4) * 1.0, 0.3);
  setT(A.roofG.gain, r * (0.1 + ind * 0.55 + can * 0.9), 0.3);
  setT(A.roofLP.frequency, 700 + can * 1800 + (1 - ind) * 600, 0.3);
  setT(A.windG.gain, want.wind * 0.5, 0.5); setT(A.windLP.frequency, 8000 - ind * 7200, 0.3);
  const hum = want.lights === 'off' ? 0 : 0.045 * (e.room === 'outside' ? 0.15 : 1); setT(A.humG.gain, hum, want.lights === 'off' ? 0.15 : 0.2);
  setT(A.fridgeG.gain, want.fridge ? (e.room === 'store' || e.room === 'cooler' ? 0.05 : 0.02) * (e.room === 'outside' ? 0.2 : 1) : 0, 0.5);
  const t = clamp01(want.tension);
  setT(A.droneG.gain, 0.04 + t * 0.2, 1); setT(A.droneLP.frequency, 300 + t * 900, 1); A.droneOsc[3].gain.setTargetAtTime(t * t * 0.35, ctx.currentTime, 1); setT(A.tremG.gain, t * 0.08, 1); A.tremOsc.frequency.setTargetAtTime(0.3 + t * 5, ctx.currentTime, 1);
  setT(A.toneG.gain, Math.max(0, t - 0.55) * 0.012, 1);
  const rd = want.radio; setT(A.radioG.gain, rd === 'off' ? 0 : 0.7, 0.2); setT(A.radioNoise.gain, rd === 'static' ? 0.5 : rd === 'off' ? 0 : rd === 'voices' ? 0.25 : 0.06, 0.2);
  setT(A.cellarG.gain, want.cellar ? 0.18 : 0, 1);
  const room = e.room; const rv = room === 'cellar' ? 1.0 : room === 'back' || room === 'restroom' || room === 'cooler' ? 0.6 : room === 'store' ? 0.35 : 0.15; setT(revSend.gain, rv, 0.4);
  if (force) { /* nothing extra */ }
}

function tick(dt) {
  const now = ctx.currentTime, A = amb;
  // ducking / silence recovery
  if (silenceUntil && now > silenceUntil) { silenceUntil = 0; setT(busAmb.gain, 1, 0.6); }
  else if (!silenceUntil) { const target = now < duckUntil ? (A.duckTo || 0.5) : 1; if (Math.abs(target - curDuck) > 0.01) { curDuck = target; setT(busAmb.gain, target, 0.25); } }
  // flicker
  if (want.lights === 'flicker') { timers.flick -= dt; if (timers.flick <= 0) { timers.flick = rnd(0.03, 0.22); setT(A.humG.gain, Math.random() < 0.5 ? 0.005 : 0.07, 0.01); } }
  // heartbeat
  if (want.heart > 0.02) { timers.heart -= dt; if (timers.heart <= 0) { const bpm = 55 + want.heart * 75, beat = 60 / bpm, t = now + 0.02, v = 0.25 + want.heart * 0.6;
      thump(t, 58, v, busSfx, 0.22); thump(t + beat * 0.28, 50, v * 0.7, busSfx, 0.2); tone('triangle', 130, t, 0.08, v * 0.15, busSfx); timers.heart = beat; } }
  // cellar drips & groans
  if (want.cellar) { timers.drip -= dt; if (timers.drip <= 0) { timers.drip = rnd(1.2, 4.5); const t = now + 0.01; tone('sine', rnd(800, 1400), t, 0.12, 0.12, busSfx, { fEnd: rnd(400, 700) }); }
    timers.pipe -= dt; if (timers.pipe <= 0) { timers.pipe = rnd(7, 16); S.thump(now + 0.05, busSfx, 0.3); } timers.groan -= dt; if (timers.groan <= 0) { timers.groan = rnd(10, 22); S.creak(now + 0.05, busSfx, 0.7); } }
  // radio distance
  if (want.radio !== 'off') { const d = Math.hypot(L.x + 3.8, L.z - 2); setT(A.radioG.gain, Math.min(1, 1.4 / (0.6 + d * 0.35)) * 0.8, 0.2); timers.radio -= dt;
    if (timers.radio <= 0) { const rt = now + 0.02;
      if (want.radio === 'music') { const mel = [60, 64, 67, 64, 62, 65, 69, 65]; const n = mel[radioStep++ % mel.length]; tone('triangle', hz(n), rt, 0.5, 0.18, A.radioBP); tone('sine', hz(n - 12), rt, 0.5, 0.1, A.radioBP); timers.radio = 0.5; }
      else if (want.radio === 'lullaby') { const mel = [76, 74, 72, 69, 71, 72, 69, 66]; const n = mel[radioStep++ % mel.length] + (Math.random() < 0.15 ? -0.4 : 0); tone('sine', hz(n), rt, 1.3, 0.25, A.radioBP); tone('sine', hz(n) * 2.76, rt, 0.5, 0.05, A.radioBP); timers.radio = rnd(0.5, 0.75); }
      else if (want.radio === 'voices') { if (Math.random() < 0.5) noise('white', rt, rnd(0.1, 0.3), 0.3, A.radioBP, { type: 'bandpass', f: rnd(700, 2500), q: 4 }); timers.radio = rnd(0.2, 0.9); }
      else if (want.radio === 'static') timers.radio = 0.3; else timers.radio = 0.3; } }
  // music box
  if (want.mbox) { timers.mbox -= dt; if (timers.mbox <= 0) { const mel = [76, 74, 72, 74, 76, 76, 76, 74, 74, 74, 76, 79, 79], n = mel[mboxStep++ % mel.length] + (want.mboxOpts.detune || 0) / 100;
      const o = want.mboxOpts; const dest = o.pos ? (A.mboxPan || (A.mboxPan = (() => { const p = mkPanner(o.pos); p.connect(busMus); return p; })())) : busMus; const t = now + 0.02;
      tone('sine', hz(n), t, 1.8, 0.2, dest); tone('sine', hz(n) * 2.76, t, 0.7, 0.04, dest); tone('sine', hz(n) * 5.4, t, 0.3, 0.02, dest);
      timers.mbox = (mboxStep % 13 === 0 ? 1.4 : 0.42) * (1 + (Math.random() < 0.1 ? 0.5 : 0) + Math.min(0.4, mboxStep * 0.004)); } }
  else if (A.mboxPan) { try { A.mboxPan.disconnect(); } catch (e) {} A.mboxPan = null; }
}

// ---------- loops ----------
const loops = [];
function makeLoop(name, o) {
  const dead = { stop() {}, setVol() {}, setPos() {} };
  if (!ready || ctx.state !== 'running') return dead;
  const vol0 = o.vol === undefined ? 1 : o.vol;
  const g = gainNode(0.0001), tail = gainNode(1); g.connect(tail); let pan = null;
  if (o.pos) { pan = mkPanner(o.pos); tail.connect(pan); pan.connect(busSfx); } else tail.connect(busSfx);
  const nodes = [], stoppers = []; let timer = null;
  const addSrc = (s) => { nodes.push(s); startLoop(s); };
  const addOsc = (type, f) => { const os = ctx.createOscillator(); os.type = type; os.frequency.value = f; os.start(); nodes.push(os); return os; };
  const nz = (buf, type, f, q) => { const s = src(buf); const fl = filt(type, f, q); s.connect(fl); addSrc(s); return fl; };
  try {
    switch (name) {
      case 'phoneRing': { const a = addOsc('sine', 440), b = addOsc('sine', 480), am = ctx.createGain(); am.gain.value = 0.5; const lfo = addOsc('square', 20), lg = gainNode(0.5); lfo.connect(lg); lg.connect(am.gain); a.connect(am); b.connect(am); const gate = gainNode(0); am.connect(gate); gate.connect(g);
        const ring = () => { const t = ctx.currentTime; gate.gain.setValueAtTime(0.0001, t); gate.gain.linearRampToValueAtTime(0.35, t + 0.02); gate.gain.setValueAtTime(0.35, t + 1.95); gate.gain.linearRampToValueAtTime(0.0001, t + 2.0); };
        ring(); timer = setInterval(ring, 6000); break; }
      case 'pumpFlow': nz(nPink, 'bandpass', 700, 1.2).connect(g); break;
      case 'carIdle': { const os = addOsc('sawtooth', 48), lp = filt('lowpass', 220); os.connect(lp); lp.connect(g); const lf = addOsc('sine', 11), lgn = gainNode(4); lf.connect(lgn); lgn.connect(os.frequency); nz(nBrown, 'lowpass', 160).connect(g); break; }
      case 'tapeHiss': { nz(nWhite, 'highpass', 3500).connect(gainNode(0.12, g)); const lf = addOsc('sine', 0.7), lgn = gainNode(0.03); lf.connect(lgn); lgn.connect(g.gain); break; }
      case 'sink': nz(nPink, 'bandpass', 1800, 0.8).connect(g); break;
      case 'staticLoop': nz(nWhite, 'bandpass', 2200, 0.4).connect(g); break;
      case 'sirens': { const os = addOsc('sawtooth', 700), lp = filt('lowpass', 1800); os.connect(lp); lp.connect(g); const lf = addOsc('sine', 0.35), lgn = gainNode(350); lf.connect(lgn); lgn.connect(os.frequency); g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.linearRampToValueAtTime(0.1 * vol0, ctx.currentTime + 8); break; }
      case 'fire': { nz(nPink, 'lowpass', 500).connect(gainNode(1.2, g)); timer = setInterval(() => { if (ctx && ctx.state === 'running') click(ctx.currentTime, rnd(0.2, 0.6), g, rnd(1500, 4000)); }, 90); break; }
      case 'chains': timer = setInterval(() => { if (ctx && ctx.state === 'running') S.chain_rattle(ctx.currentTime, g, 0.5); }, 2800); break;
      case 'alarm': { const os = addOsc('square', 1800), gate = gainNode(0); os.connect(gate); gate.connect(g); timer = setInterval(() => { const t = ctx.currentTime; gate.gain.setValueAtTime(0.08, t); gate.gain.setValueAtTime(0, t + 0.25); }, 600); break; }
      case 'dawnBirds': { nz(nPink, 'highpass', 4000).connect(gainNode(0.05, g)); timer = setInterval(() => { if (ctx && ctx.state === 'running') { const f = rnd(2500, 4500), t = ctx.currentTime; for (let i = 0; i < 3; i++) tone('sine', f * (1 + i * 0.1), t + i * 0.09, 0.08, 0.1, g, { fEnd: f * 1.3 }); } }, 1400); break; }
      case 'cellarGroan': { const os = addOsc('sawtooth', 38), lp = filt('lowpass', 150); os.connect(lp); lp.connect(g); const lf = addOsc('sine', 0.08), lgn = gainNode(5); lf.connect(lgn); lgn.connect(os.frequency); break; }
      case 'hatchPulse': { timer = setInterval(() => { if (ctx && ctx.state === 'running') { thump(ctx.currentTime, 48, 0.8, g, 0.5); thump(ctx.currentTime + 0.3, 42, 0.5, g, 0.5); } }, 1200); nz(nPink, 'bandpass', 1500, 6).connect(gainNode(0.03, g)); break; }
      case 'heartbeat2': timer = setInterval(() => { if (ctx && ctx.state === 'running') { thump(ctx.currentTime, 58, 0.8, g, 0.2); thump(ctx.currentTime + 0.25, 50, 0.5, g, 0.2); } }, 900); break;
      default: if (!warned[name]) { warned[name] = 1; console.warn('unknown loop', name); } return dead;
    }
  } catch (e) { console.warn('loop fail', name, e); return dead; }
  if (name !== 'sirens') g.gain.setTargetAtTime(vol0 * (name === 'phoneRing' ? 1 : 0.8), ctx.currentTime, 0.1);
  const h = {
    stop(fade) { const i = loops.indexOf(h); if (i >= 0) loops.splice(i, 1); if (timer) clearInterval(timer); timer = null; try { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, Math.max(0.02, (fade || 0.2) / 3)); } catch (e) {}
      setTimeout(() => { nodes.forEach((n) => { try { n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} }); try { tail.disconnect(); g.disconnect(); if (pan) pan.disconnect(); } catch (e) {} }, ((fade || 0.2) + 0.4) * 1000); },
    setVol(v) { try { setT(g.gain, v, 0.1); } catch (e) {} },
    setPos(p) { if (pan) { if (pan.positionX) { pan.positionX.value = p[0]; pan.positionY.value = p[1]; pan.positionZ.value = p[2]; } else pan.setPosition(p[0], p[1], p[2]); } },
  };
  loops.push(h); return h;
}
