// Small helpers shared by every module. No THREE dependency.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const TAU = Math.PI * 2;
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

// seeded RNG so procedural textures look the same every run
export function rng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const isTouch = () => ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
export const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);

// clock: minutes after 23:00 -> "11:42 PM"
export function fmtClock(min) {
  let total = (23 * 60 + Math.floor(min)) % (24 * 60);
  let h = Math.floor(total / 60), m = total % 60;
  const ap = h >= 12 ? 'PM' : 'AM';
  let h12 = h % 12; if (h12 === 0) h12 = 12;
  return h12 + ':' + (m < 10 ? '0' : '') + m + ' ' + ap;
}
export function fmtClock24(min, sec) {
  let total = (23 * 60 + Math.floor(min)) % (24 * 60);
  const h = Math.floor(total / 60), m = total % 60, s = Math.floor(sec || 0) % 60;
  const p = (n) => (n < 10 ? '0' : '') + n;
  return p(h) + ':' + p(m) + ':' + p(s);
}

// safe storage (iOS private mode can throw)
const mem = {};
export const store = {
  ok: true,
  get(k) { try { const v = localStorage.getItem(k); return v === null ? (mem[k] ?? null) : v; } catch (e) { this.ok = false; return mem[k] ?? null; } },
  set(k, v) { try { localStorage.setItem(k, v); mem[k] = v; return true; } catch (e) { this.ok = false; mem[k] = v; return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} delete mem[k]; },
  getJSON(k, d) { try { const v = this.get(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  setJSON(k, v) { try { return this.set(k, JSON.stringify(v)); } catch (e) { return false; } },
};

export class Emitter {
  constructor() { this.h = {}; }
  on(e, f) { (this.h[e] = this.h[e] || []).push(f); return this; }
  emit(e, ...a) { (this.h[e] || []).slice().forEach((f) => f(...a)); }
}

export const $ = (id) => document.getElementById(id);
export const show = (el, on = true) => { if (el) el.classList.toggle('hidden', !on); };
