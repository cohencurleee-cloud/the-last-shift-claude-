// Procedural canvas textures (no image files). THREE comes from window.THREE.
import { rng } from './util.js';

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function grain(g, w, h, amt, r, tint) {
  const id = g.getImageData(0, 0, w, h), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(id, 0, 0);
}
function blobs(g, w, h, n, r, colorFn, rmin, rmax) {
  for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, rad = rmin + r() * (rmax - rmin); const gr = g.createRadialGradient(x, y, 0, x, y, rad); const c = colorFn(r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
}

export function makeTextures(quality) {
  const T = window.THREE, out = {}, S = quality === 'low' ? 0.5 : 1;
  const mk = (c, srgb = true, repeat = true, aniso = 4) => {
    const t = new T.CanvasTexture(c); if (repeat) { t.wrapS = T.RepeatWrapping; t.wrapT = T.RepeatWrapping; }
    if (srgb && T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; t.needsUpdate = true; return t;
  };
  const sz = (n) => Math.max(64, Math.floor(n * S));

  { // floor tile: dirty vinyl checker
    const w = sz(256), c = cv(w, w), g = c.getContext('2d'), r = rng(11);
    const h = w / 4; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#b9b3a2' : '#6f7469'; g.fillRect(x * h, y * h, h, h); }
    g.strokeStyle = 'rgba(30,30,25,.55)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * h, 0); g.lineTo(i * h, w); g.stroke(); g.beginPath(); g.moveTo(0, i * h); g.lineTo(w, i * h); g.stroke(); }
    blobs(g, w, w, 14, r, () => 'rgba(40,35,25,0.18)', 10, 50); grain(g, w, w, 22, r); out.floorTile = mk(c);
  }
  { const w = sz(256), c = cv(w, w), g = c.getContext('2d'), r = rng(12); g.fillStyle = '#c9c6b8'; g.fillRect(0, 0, w, w); g.strokeStyle = '#8f8c80'; g.lineWidth = 3; g.strokeRect(1, 1, w - 2, w - 2); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, w); g.moveTo(0, w / 2); g.lineTo(w, w / 2); g.stroke();
    for (let i = 0; i < 400; i++) { g.fillStyle = 'rgba(90,85,70,.3)'; g.fillRect(r() * w, r() * w, 2, 2); } blobs(g, w, w, 5, r, () => 'rgba(110,85,40,0.25)', 20, 60); grain(g, w, w, 14, r); out.ceilTile = mk(c); }
  { const w = sz(256), c = cv(w, w), g = c.getContext('2d'), r = rng(13); g.fillStyle = '#7d8a7c'; g.fillRect(0, 0, w, w); // painted block wall
    g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 2; const bh = w / 8; for (let y = 0; y < 8; y++) { g.beginPath(); g.moveTo(0, y * bh); g.lineTo(w, y * bh); g.stroke(); const off = (y % 2) * w / 4; for (let x = -1; x < 3; x++) { g.beginPath(); g.moveTo(x * w / 2 + off, y * bh); g.lineTo(x * w / 2 + off, (y + 1) * bh); g.stroke(); } }
    blobs(g, w, w, 12, r, () => 'rgba(20,25,15,.22)', 20, 70); grain(g, w, w, 18, r); out.wall = mk(c); }
  { const w = sz(256), c = cv(w, w), g = c.getContext('2d'), r = rng(14); g.fillStyle = '#4a4d4f'; g.fillRect(0, 0, w, w);
    blobs(g, w, w, 18, r, () => 'rgba(15,15,15,.35)', 15, 60); blobs(g, w, w, 6, r, () => 'rgba(70,60,30,.35)', 8, 30);
    g.strokeStyle = 'rgba(10,10,10,.6)'; g.lineWidth = 1.5; for (let i = 0; i < 4; i++) { g.beginPath(); let x = r() * w, y = r() * w; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 40; y += (r() - 0.2) * 30; g.lineTo(x, y); } g.stroke(); }
    grain(g, w, w, 34, r); out.concrete = mk(c); }
  { const w = sz(256), c = cv(w, w), g = c.getContext('2d'), r = rng(15); g.fillStyle = '#232527'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 2500; i++) { const v = 25 + r() * 60; g.fillStyle = 'rgb(' + v + ',' + v + ',' + (v + 4) + ')'; g.fillRect(r() * w, r() * w, 1.5, 1.5); }
    blobs(g, w, w, 8, r, () => 'rgba(5,5,8,.5)', 20, 60); grain(g, w, w, 16, r); out.asphalt = mk(c); }
  { const w = sz(128), c = cv(w, w), g = c.getContext('2d'), r = rng(16); g.fillStyle = '#2a3a22'; g.fillRect(0, 0, w, w); for (let i = 0; i < 900; i++) { const v = r(); g.fillStyle = 'rgba(' + (20 + v * 40) + ',' + (40 + v * 60) + ',' + (15 + v * 20) + ',.7)'; g.fillRect(r() * w, r() * w, 2, 5); } grain(g, w, w, 20, r); out.grass = mk(c); }
  { const w = sz(256), c = cv(w, w), g = c.getContext('2d'), r = rng(17); g.fillStyle = '#6a3b2c'; g.fillRect(0, 0, w, w); const bh = w / 12, bw = w / 4;
    for (let y = 0; y < 12; y++) for (let x = -1; x < 5; x++) { const o = (y % 2) * bw / 2; const v = 0.75 + r() * 0.5; g.fillStyle = 'rgb(' + (110 * v) + ',' + (58 * v) + ',' + (44 * v) + ')'; g.fillRect(x * bw + o + 2, y * bh + 2, bw - 4, bh - 4); }
    blobs(g, w, w, 10, r, () => 'rgba(10,15,5,.3)', 20, 60); grain(g, w, w, 20, r); out.brick = mk(c); }
  { const w = sz(128), c = cv(w, w), g = c.getContext('2d'), r = rng(18); g.fillStyle = '#6b7075'; g.fillRect(0, 0, w, w); for (let x = 0; x < w; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(.5, 'rgba(0,0,0,.2)'); gr.addColorStop(1, 'rgba(255,255,255,.05)'); g.fillStyle = gr; g.fillRect(x, 0, 16, w); } blobs(g, w, w, 6, r, () => 'rgba(90,40,10,.35)', 8, 24); grain(g, w, w, 20, r); out.metal = mk(c); }
  { const w = sz(128), c = cv(w, w), g = c.getContext('2d'), r = rng(19); g.fillStyle = '#3d2c22'; g.fillRect(0, 0, w, w); for (let i = 0; i < 24; i++) { g.strokeStyle = 'rgba(' + (20 + r() * 25) + ',12,8,.5)'; g.lineWidth = 1 + r() * 2; g.beginPath(); const y = r() * w; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + r() * 8, w * .6, y - r() * 8, w, y + r() * 6); g.stroke(); } grain(g, w, w, 14, r); out.wood = mk(c); }
  { const w = sz(128), c = cv(w, w), g = c.getContext('2d'), r = rng(20); g.fillStyle = '#4b3b3b'; g.fillRect(0, 0, w, w); grain(g, w, w, 40, r); out.carpet = mk(c); }
  { const w = sz(128), c = cv(w, w), g = c.getContext('2d'), r = rng(21); g.fillStyle = '#d8d2c0'; g.fillRect(0, 0, w, w); for (let i = 0; i < 500; i++) { g.fillStyle = r() < .5 ? 'rgba(80,70,60,.35)' : 'rgba(170,160,140,.4)'; g.fillRect(r() * w, r() * w, 2, 2); } grain(g, w, w, 10, r); out.counter = mk(c); }
  { const w = sz(128), c = cv(w, w), g = c.getContext('2d'), r = rng(22); g.fillStyle = '#e4e4de'; g.fillRect(0, 0, w, w); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, w); g.moveTo(0, i * w / 4); g.lineTo(w, i * w / 4); g.stroke(); } blobs(g, w, w, 6, r, () => 'rgba(90,70,30,.25)', 8, 30); grain(g, w, w, 12, r); out.tileWhite = mk(c); }
  // product atlas 4x4
  { const w = sz(256), c = cv(w, w), g = c.getContext('2d'), r = rng(23), n = 4, cs = w / n;
    const cols = ['#c0392b', '#e8b923', '#2d7dd2', '#27ae60', '#8e44ad', '#e67e22', '#16a085', '#d35400', '#f1c40f', '#2c3e50', '#e74c3c', '#1abc9c', '#9b59b6', '#f39c12', '#3498db', '#ecf0f1'];
    for (let i = 0; i < 16; i++) { const x = (i % n) * cs, y = Math.floor(i / n) * cs; g.fillStyle = cols[i]; g.fillRect(x, y, cs, cs); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(x + cs / 2, y + cs * .42, cs * .3, cs * .18, 0, 0, 6.3); g.fill(); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x + cs * .12, y + cs * .72, cs * .76, cs * .08); g.fillRect(x + cs * .2, y + cs * .84, cs * .6, cs * .05); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y, 2, cs); g.fillRect(x, y, cs, 2); }
    grain(g, w, w, 14, r); out.products = mk(c, true, false); out.productsCells = n; }
  // signs
  const sign = (w, h, bg, fg, lines, opt) => { const c = cv(w, h), g = c.getContext('2d'); opt = opt || {}; g.fillStyle = bg; g.fillRect(0, 0, w, h); if (opt.border) { g.strokeStyle = opt.border; g.lineWidth = Math.max(3, h * 0.04); g.strokeRect(g.lineWidth, g.lineWidth, w - g.lineWidth * 2, h - g.lineWidth * 2); } g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((ln, i) => { const fs = ln.size || h * 0.3; g.font = (ln.weight || '800') + ' ' + fs + 'px Arial Narrow, Arial, Helvetica, sans-serif'; if (ln.color) g.fillStyle = ln.color; g.fillText(ln.t, w / 2, h * (ln.y || (i + 1) / (lines.length + 1))); }); return c; };
  out.signPole = mk(sign(512, 256, '#10243d', '#ffd23a', [{ t: 'MILE 41', size: 70, y: 0.2 }, { t: 'GAS & GO', size: 82, y: 0.46, color: '#ffffff' }, { t: 'OPEN 24 HRS   SINCE 1971', size: 30, y: 0.7, color: '#ff6b4a' }, { t: 'UNLEADED 3.49   DIESEL 3.89', size: 26, y: 0.88, color: '#9be59b' }], { border: '#ffd23a' }), true, false);
  out.signFront = mk(sign(512, 96, '#0d0d10', '#ff4b4b', [{ t: 'GAS & GO  •  OPEN 24 HRS', size: 46, y: 0.52 }], { border: '#aa2222' }), true, false);
  out.signOpen = mk(sign(128, 64, '#050505', '#ff2a2a', [{ t: 'OPEN', size: 40, y: 0.5 }], { border: '#ff2a2a' }), true, false);
  out.signRest = mk(sign(128, 64, '#1c3d6b', '#fff', [{ t: 'RESTROOM', size: 24, y: 0.35 }, { t: 'ask for key', size: 16, y: 0.72, weight: '400' }]), true, false);
  out.signStaff = mk(sign(128, 64, '#7a1b1b', '#fff', [{ t: 'EMPLOYEES', size: 24, y: 0.35 }, { t: 'ONLY', size: 24, y: 0.72 }]), true, false);
  out.signCellar = mk(sign(128, 64, '#222', '#e0c040', [{ t: 'CELLAR', size: 26, y: 0.35 }, { t: 'KEEP OUT', size: 22, y: 0.72 }], { border: '#e0c040' }), true, false);
  out.signCool = mk(sign(256, 64, '#0a2540', '#cfefff', [{ t: 'COLD DRINKS', size: 34, y: 0.5 }]), true, false);
  out.signPump = mk(sign(128, 160, '#222', '#fff', [{ t: 'PUMP', size: 24, y: 0.18 }, { t: '$3.49', size: 34, y: 0.5, color: '#9be59b' }, { t: 'PREPAY', size: 20, y: 0.82, color: '#ffd23a' }]), true, false);
  out.signWet = mk(sign(128, 128, '#e8c020', '#222', [{ t: 'CAUTION', size: 22, y: 0.22 }, { t: 'WET', size: 36, y: 0.5 }, { t: 'FLOOR', size: 28, y: 0.8 }], { border: '#222' }), true, false);
  out.signMissing = mk(sign(256, 320, '#e8e2d0', '#222', [{ t: 'MISSING', size: 54, y: 0.09, color: '#a01010' }, { t: 'DANNY PRUITT', size: 30, y: 0.62 }, { t: 'age 19  •  last seen Nov 14, 1989', size: 15, y: 0.72, weight: '400' }, { t: 'Mercer’s Gas & Go, Rt 9', size: 15, y: 0.8, weight: '400' }]), true, false);
  { const c = out.signMissing.image, g = c.getContext('2d'); g.fillStyle = '#9a9488'; g.fillRect(70, 60, 116, 120); g.fillStyle = '#4a4540'; g.beginPath(); g.arc(128, 105, 28, 0, 6.3); g.fill(); g.fillRect(96, 130, 64, 50); out.signMissing.needsUpdate = true; }
  { const w = sz(256), c = cv(w, w), g = c.getContext('2d'); const r = rng(24); g.fillStyle = '#e6e0cc'; g.fillRect(0, 0, w, w); for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(0,0,0,' + (0.3 + r() * 0.3) + ')'; g.fillRect(14, 20 + i * 12, 70 + r() * 150, 3); } g.fillStyle = '#222'; g.font = 'bold 22px Georgia,serif'; g.fillText('LOTTO', 20, 18); grain(g, w, w, 14, r); out.poster = mk(c, true, false); }
  // glow sprite & rain splash
  { const c = cv(64, 64), g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); out.glow = mk(c, false, false); }
  { const c = cv(128, 128), g = c.getContext('2d'), r = rng(25); g.clearRect(0, 0, 128, 128); blobs(g, 128, 128, 3, r, () => 'rgba(30,60,90,.6)', 20, 40); g.fillStyle = 'rgba(40,70,100,.5)'; g.beginPath(); g.ellipse(64, 64, 52, 40, 0.3, 0, 6.3); g.fill(); out.puddle = mk(c, false, false); }
  { const c = cv(128, 128), g = c.getContext('2d'), r = rng(26); g.clearRect(0, 0, 128, 128); g.fillStyle = 'rgba(70,20,10,.0)'; blobs(g, 128, 128, 4, r, () => 'rgba(60,40,20,.8)', 25, 45); out.spill = mk(c, false, false); }
  { const c = cv(256, 128), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 128); out.black = mk(c, true, false); }
  out.faceCache = {};
  out.face = function (o) { // equirect face for a sphere head; front (+Z) is at u = 0.25
    const key = JSON.stringify(o); if (out.faceCache[key]) return out.faceCache[key];
    const w = 256, h = 128, c = cv(w, h), g = c.getContext('2d'); g.fillStyle = o.skin || '#c9a58d'; g.fillRect(0, 0, w, h);
    if (o.hair) { g.fillStyle = o.hair; g.fillRect(0, 0, w, h * 0.3); g.fillRect(w * 0.45, 0, w * 0.55, h); g.fillRect(0, 0, w * 0.06, h); if (o.longHair) { g.fillRect(w * 0.08, 0, w * 0.34, h * 0.28); g.fillRect(w * 0.08, 0, w * 0.05, h); g.fillRect(w * 0.37, 0, w * 0.05, h); } }
    const fx = w * 0.25, fy = h * 0.55; const eye = o.eye || '#111';
    if (o.hairFace) { g.fillStyle = o.hair; g.fillRect(fx - 30, h * 0.2, 60, h * 0.75); } else {
      g.fillStyle = o.hollow ? '#000' : '#f2efe6'; [-1, 1].forEach((s) => { g.beginPath(); g.ellipse(fx + s * 13, fy - 8, o.hollow ? 8 : 6, o.hollow ? 9 : 4, 0, 0, 6.3); g.fill(); });
      if (!o.hollow) { g.fillStyle = eye; [-1, 1].forEach((s) => { g.beginPath(); g.arc(fx + s * 13, fy - 8, 2.4, 0, 6.3); g.fill(); }); }
      g.strokeStyle = 'rgba(60,30,25,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(fx - 20, fy - 17); g.lineTo(fx - 6, fy - 15); g.moveTo(fx + 20, fy - 17); g.lineTo(fx + 6, fy - 15); g.stroke();
      g.beginPath(); g.moveTo(fx, fy - 6); g.lineTo(fx - 3, fy + 5); g.lineTo(fx + 3, fy + 5); g.stroke();
      if (o.grin) { g.strokeStyle = '#2a0808'; g.fillStyle = '#e8e0d0'; g.lineWidth = 2; g.beginPath(); g.moveTo(fx - 24, fy + 13); g.quadraticCurveTo(fx, fy + 34, fx + 24, fy + 13); g.quadraticCurveTo(fx, fy + 22, fx - 24, fy + 13); g.fill(); g.stroke(); }
      else { g.strokeStyle = 'rgba(90,30,30,.8)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(fx - 9, fy + 16); g.lineTo(fx + 9, fy + 16 + (o.sad ? -2 : 0)); g.stroke(); }
      if (o.beard) { g.fillStyle = o.beard; g.fillRect(fx - 26, fy + 8, 52, 22); g.fillStyle = 'rgba(90,30,30,.8)'; g.fillRect(fx - 9, fy + 15, 18, 3); }
    }
    if (o.shadowBrow) { const gr = g.createLinearGradient(0, h * 0.2, 0, h * 0.75); gr.addColorStop(0, 'rgba(0,0,0,.0)'); gr.addColorStop(.35, 'rgba(0,0,0,.92)'); gr.addColorStop(.62, 'rgba(0,0,0,.0)'); g.fillStyle = gr; g.fillRect(fx - 50, 0, 100, h); }
    if (o.pale) { g.fillStyle = 'rgba(200,215,225,.25)'; g.fillRect(0, 0, w, h); }
    const t = mk(c, true, false, 2); out.faceCache[key] = t; return t;
  };
  out.cloth = (hex, seed) => { const c = cv(64, 64), g = c.getContext('2d'), r = rng(seed || 5); g.fillStyle = hex; g.fillRect(0, 0, 64, 64); grain(g, 64, 64, 28, r); return mk(c, true, true, 2); };
  return out;
}
