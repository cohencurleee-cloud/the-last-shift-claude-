// The gas station itself: sales floor, counter, back rooms. (Exterior + cellar are in outside.js.)
// Coordinates: x = right, z = toward the pumps (front), y = up. Player spawns behind the counter facing -z.
import { rand, rng } from './util.js';
const T = window.THREE;

export function wallZ(w, zc, x0, x1, gaps, key, o) { // wall running along X at z=zc with door gaps
  o = o || {}; const th = o.th || 0.2, y0 = o.y0 || 0, y1 = o.y1 || 3.0, lint = o.lint || 2.25; let cur = x0;
  const seg = (a, b) => { if (b - a < 0.01) return; w.boxC(key, a, y0, zc - th / 2, b, y1, zc + th / 2, { uv: 2.5 }); if (!o.noCol) w.collider(a, zc - th / 2, b, zc + th / 2); };
  (gaps || []).slice().sort((a, b) => a[0] - b[0]).forEach((g) => { seg(cur, g[0]); w.boxC(key, g[0], lint, zc - th / 2, g[1], y1, zc + th / 2, { uv: 2.5 }); cur = g[1]; });
  seg(cur, x1);
}
export function wallX(w, xc, z0, z1, gaps, key, o) { // wall running along Z at x=xc
  o = o || {}; const th = o.th || 0.2, y0 = o.y0 || 0, y1 = o.y1 || 3.0, lint = o.lint || 2.25; let cur = z0;
  const seg = (a, b) => { if (b - a < 0.01) return; w.boxC(key, xc - th / 2, y0, a, xc + th / 2, y1, b, { uv: 2.5 }); if (!o.noCol) w.collider(xc - th / 2, a, xc + th / 2, b); };
  (gaps || []).slice().sort((a, b) => a[0] - b[0]).forEach((g) => { seg(cur, g[0]); w.boxC(key, xc - th / 2, lint, g[0], xc + th / 2, y1, g[1], { uv: 2.5 }); cur = g[1]; });
  seg(cur, z1);
}

function shelfRow(w, cx, z0, z1, r, opts) {
  opts = opts || {};
  w.boxC('shelf', cx - 0.36, 0, z0, cx + 0.36, 0.12, z1); w.boxC('shelf', cx - 0.02, 0, z0, cx + 0.02, 1.85, z1);
  [z0, z1 - 0.04].forEach((z) => { w.boxC('shelf', cx - 0.36, 0, z, cx + 0.36, 1.85, z + 0.04); });
  const levels = [0.14, 0.62, 1.08, 1.52];
  levels.forEach((y) => w.boxC('shelf', cx - 0.36, y, z0, cx + 0.36, y + 0.03, z1));
  w.boxC('shelf', cx - 0.36, 1.85, z0, cx + 0.36, 1.9, z1);
  w.collider(cx - 0.38, z0, cx + 0.38, z1);
  [-1, 1].forEach((side) => levels.forEach((y) => {
    for (let z = z0 + 0.08; z < z1 - 0.15; z += 0.17) {
      if (r() < 0.1) continue; const h = 0.18 + r() * 0.16, cell = Math.floor(r() * 16);
      w.box('products', cx + side * 0.17, y + 0.03 + h / 2, z + 0.07, 0.24, h, 0.14, { cell });
    }
  }));
}

export function buildStore(w, quality) {
  const r = rng(77), tex = w.tex;
  w.zone = 'store';
  // --- shell: floors, ceiling, walls ---
  w.boxC('floor', -6.2, -0.2, -3.1, 6.2, 0, 4.2, { uv: 2 });
  w.boxC('carpet', -6.0, -0.2, -8.0, -1.5, 0, -3.1, { uv: 2 });
  w.boxC('concrete', -1.5, -0.2, -8.0, 3.0, 0, -3.1, { uv: 2.5 });
  w.boxC('tileWhite', 3.0, -0.2, -8.0, 6.0, 0, -3.1, { uv: 1.6 });
  w.boxC('ceil', -6.2, 3.0, -8.2, 6.2, 3.2, 4.2, { uv: 2 });
  // outer walls (west / east / north / front / back-of-sales-floor)
  wallX(w, -6.1, -8.2, 4.2, [], 'wall'); wallX(w, 6.1, -8.2, 4.2, [], 'wall');
  wallZ(w, -8.1, -6.2, 6.2, [[-0.95, -0.05], [1.6, 2.6]], 'wall');
  wallZ(w, -3.0, -6.1, 6.1, [[-4.0, -3.0], [0.25, 1.25], [4.0, 5.0]], 'wall');
  wallX(w, -1.5, -8.0, -3.0, [], 'wall'); wallX(w, 3.0, -8.0, -3.0, [], 'wall');
  // front wall: sill, header, glass, mullions
  w.boxC('wall', -6.2, 0, 4.0, 3.0, 0.5, 4.2, { uv: 2.5 }); w.boxC('wall', 4.0, 0, 4.0, 6.2, 0.5, 4.2, { uv: 2.5 }); w.boxC('wall', -6.2, 2.4, 4.0, 6.2, 3.0, 4.2, { uv: 2.5 });
  w.collider(-6.2, 4.0, 3.0, 4.2, 'win1'); w.collider(4.0, 4.0, 6.2, 4.2, 'win2');
  for (let x = -6; x <= 6; x += 2) if (x < 3 || x > 3.9) w.boxC('dark', x - 0.05, 0.5, 4.04, x + 0.05, 2.4, 4.16, { uv: 0 });
  w.boxC('dark', 3.0 - 0.05, 0.5, 4.04, 3.0 + 0.05, 2.4, 4.16, { uv: 0 }); w.boxC('dark', 3.95, 0.5, 4.04, 4.05, 2.4, 4.16, { uv: 0 });
  const glass = new T.Mesh(new T.PlaneGeometry(12.4, 1.9), w.m('glass')); glass.position.set(0, 1.45, 4.1); glass.renderOrder = 3; w.scene.add(glass); w.obj.frontGlass = glass;
  w.zone = 'store';

  // --- fluorescent fixtures ---
  [[-3.5, 0.9], [0.8, 0.9], [4.0, 1.2], [-3.2, -1.6], [1.0, -1.6], [4.2, -1.6]].forEach(([x, z]) => { w.boxC('tube', x - 0.7, 2.93, z - 0.12, x + 0.7, 2.99, z + 0.12, { uv: 0 }); w.boxC('dark', x - 0.76, 2.99, z - 0.16, x + 0.76, 3.0, z + 0.16, { uv: 0 }); });
  [[-3.8, -5.5], [0.7, -5.5], [4.5, -5.5]].forEach(([x, z]) => { w.boxC('tube', x - 0.5, 2.93, z - 0.1, x + 0.5, 2.99, z + 0.1, { uv: 0 }); });

  // --- counter (clerk side is z > 2.0) ---
  w.solidBox('dark', -5.7, 0, 1.3, -1.6, 1.0, 2.0, { uv: 0 }); w.boxC('counter', -5.8, 1.0, 1.25, -1.5, 1.06, 2.1, { uv: 1 });
  w.boxC('plastic', -5.7, 0.55, 1.25, -1.6, 0.6, 1.3, { uv: 0 }); // kick
  w.solidBox('dark', -6.0, 0, 3.3, -4.7, 0.9, 3.95, { uv: 0 }); // lottery cabinet behind the clerk
  w.boxC('products', -5.95, 0.9, 3.35, -4.75, 1.3, 3.9, { cell: 3 });
  // --- shelves ---
  shelfRow(w, -0.4, -1.6, 0.8, r); shelfRow(w, 1.8, -1.6, 0.8, r); shelfRow(w, 4.0, -1.6, 0.8, r);
  // chip rack on east wall + product on the walls
  const rk = { x: 5.55, z0: -1.4, z1: 0.2 };
  w.boxC('shelf', rk.x - 0.4, 0, rk.z0, rk.x + 0.4, 0.1, rk.z1); [0.12, 0.62, 1.12, 1.6].forEach((y) => w.boxC('shelf', rk.x - 0.4, y, rk.z0, rk.x + 0.4, y + 0.03, rk.z1)); w.boxC('shelf', rk.x + 0.38, 0, rk.z0, rk.x + 0.42, 1.9, rk.z1); w.boxC('shelf', rk.x - 0.4, 0, rk.z0, rk.x - 0.36, 1.9, rk.z0 + 0.04); w.boxC('shelf', rk.x - 0.4, 0, rk.z1 - 0.04, rk.x - 0.36, 1.9, rk.z1);
  w.collider(rk.x - 0.4, rk.z0, rk.x + 0.4, rk.z1);
  [0.15, 0.65, 1.55].forEach((y) => { for (let z = rk.z0 + 0.08; z < rk.z1 - 0.15; z += 0.17) { if (r() < 0.1) continue; w.box('products', rk.x + 0.1, y + 0.2, z + 0.07, 0.22, 0.34, 0.14, { cell: 5 + Math.floor(r() * 4) }); } });
  w.obj.rackStock = new T.Group(); w.scene.add(w.obj.rackStock); w.obj.rackStock.visible = false;
  for (let z = rk.z0 + 0.08; z < rk.z1 - 0.15; z += 0.17) { const b = new T.Mesh(new T.BoxGeometry(0.22, 0.34, 0.14), w.m('products')); const uv = b.geometry.attributes.uv, cell = 2; for (let i = 0; i < uv.count; i++) uv.setXY(i, (cell % 4 + uv.getX(i)) / 4, 1 - (Math.floor(cell / 4) + 1) / 4 + uv.getY(i) / 4); b.position.set(rk.x + 0.1, 1.12 + 0.2, z + 0.07); w.obj.rackStock.add(b); }
  // coolers along the back wall (gaps are the three doorways)
  [[-6.0, -4.15], [-2.85, 0.15], [1.35, 3.85], [5.15, 6.0]].forEach(([a, b], ci) => {
    w.solidBox('dark', a, 0, -2.95, b, 0.15, -2.1, { uv: 0 }); w.boxC('dark', a, 0, -2.95, b, 2.1, -2.9, { uv: 0 }); w.boxC('dark', a, 2.0, -2.95, b, 2.15, -2.1, { uv: 0 });
    w.boxC('coolInside', a + 0.04, 0.15, -2.92, b - 0.04, 2.0, -2.9, { uv: 0 });
    [0.5, 0.95, 1.4, 1.8].forEach((y) => { w.boxC('white', a + 0.04, y, -2.9, b - 0.04, y + 0.025, -2.3, { uv: 0 }); for (let x = a + 0.12; x < b - 0.15; x += 0.14) { if (r() < 0.12) continue; w.box('products', x, y + 0.14, -2.62 + r() * 0.1, 0.1, 0.24, 0.1, { cell: Math.floor(r() * 16) }); } });
    for (let x = a; x <= b + 0.01; x += (b - a) / Math.max(1, Math.round((b - a) / 0.7))) w.boxC('dark', x - 0.025, 0.15, -2.14, x + 0.025, 2.0, -2.1, { uv: 0 });
    const gl = new T.Mesh(new T.PlaneGeometry(b - a, 1.85), w.m('coolGlass')); gl.position.set((a + b) / 2, 1.075, -2.08); gl.renderOrder = 3; w.scene.add(gl);
  });
  w.zone = 'store';
  // wall details
  const sp = (map, px, py, pz, sw, sh, ry) => { const m = new T.Mesh(new T.PlaneGeometry(sw, sh), w.basic(map)); m.position.set(px, py, pz); m.rotation.y = ry || 0; w.scene.add(m); return m; };
  sp(tex.signCool, -1.35, 2.5, -2.05, 2.0, 0.5, 0); sp(tex.poster, -5.98, 1.6, 0.4, 0.8, 0.8, Math.PI / 2); sp(tex.poster, 5.98, 1.9, 2.4, 0.8, 0.8, -Math.PI / 2);
  sp(tex.signRest, 4.5, 2.5, -2.88, 0.7, 0.35, 0); sp(tex.signWet, 0.7, 0.3, -0.4, 0.5, 0.5, 0); w.obj.wetSign = w.scene.children[w.scene.children.length - 1]; w.obj.wetSign.visible = false;
  sp(tex.signStaff, 0.75, 2.45, -2.88, 0.5, 0.25, 0);
  w.obj.openSign = sp(tex.signOpen, 1.0, 2.0, 3.95, 0.6, 0.3, Math.PI); // faces the forecourt
  w.obj.signFront = sp(tex.signFront, -1.5, 2.72, 4.27, 3.6, 0.7, 0);
  w.obj.windowHelp = null;

  // --- interactive props (free meshes) ---
  const O = w.obj, S = w.spots = {};
  const dk = w.m('dark'), pl = w.m('plastic');
  // register + terminal
  O.register = new T.Group(); O.register.position.set(-3.1, 1.06, 1.65); w.scene.add(O.register);
  { const b = new T.Mesh(new T.BoxGeometry(0.42, 0.14, 0.4), dk); b.position.y = 0.07; const sc = new T.Mesh(new T.BoxGeometry(0.3, 0.2, 0.03), dk); sc.position.set(0, 0.26, -0.08); sc.rotation.x = -0.35; const dsp = new T.Mesh(new T.PlaneGeometry(0.26, 0.16), new T.MeshBasicMaterial({ color: 0x6ff29a })); dsp.position.set(0, 0.26, -0.065); dsp.rotation.x = -0.35 + 0; dsp.position.z += 0.02; O.regScreen = dsp; O.register.add(b, sc, dsp); O.register.rotation.y = Math.PI; }
  S.register = [-3.1, 1.25, 1.65];
  // CCTV monitor on the counter
  O.cctvCanvas = document.createElement('canvas'); O.cctvCanvas.width = 96; O.cctvCanvas.height = 64; O.cctvTex = new T.CanvasTexture(O.cctvCanvas); if (T.SRGBColorSpace) O.cctvTex.colorSpace = T.SRGBColorSpace;
  { const g = new T.Group(); g.position.set(-4.5, 1.06, 1.65); const body = new T.Mesh(new T.BoxGeometry(0.46, 0.34, 0.06), dk); body.position.y = 0.3; const stand = new T.Mesh(new T.BoxGeometry(0.1, 0.18, 0.1), dk); stand.position.y = 0.09; const scr = new T.Mesh(new T.PlaneGeometry(0.4, 0.28), new T.MeshBasicMaterial({ map: O.cctvTex })); scr.position.set(0, 0.3, 0.035); g.add(body, stand, scr); g.rotation.y = Math.PI; w.scene.add(g); O.cctvMon = g; }
  S.cctv = [-4.5, 1.35, 1.65];
  // phone, radio
  O.phone = new T.Group(); O.phone.position.set(-2.2, 1.06, 1.7); w.scene.add(O.phone);
  { const b = new T.Mesh(new T.BoxGeometry(0.22, 0.07, 0.26), dk); b.position.y = 0.035; const h = new T.Mesh(new T.BoxGeometry(0.06, 0.05, 0.24), dk); h.position.set(0, 0.095, 0); const led = new T.Mesh(new T.BoxGeometry(0.02, 0.01, 0.02), new T.MeshBasicMaterial({ color: 0x330000 })); led.position.set(0.08, 0.075, 0.1); O.phoneLed = led; O.phoneRecv = h; O.phone.add(b, h, led); }
  S.phone = [-2.2, 1.2, 1.7];
  O.radio = new T.Group(); O.radio.position.set(-5.35, 1.06, 1.62); w.scene.add(O.radio);
  { const b = new T.Mesh(new T.BoxGeometry(0.32, 0.18, 0.12), w.solid(0x4a3a2a, 0.6)); b.position.y = 0.09; const sg = new T.Mesh(new T.PlaneGeometry(0.16, 0.12), dk); sg.position.set(-0.05, 0.09, 0.062); const an = new T.Mesh(new T.CylinderGeometry(0.004, 0.004, 0.3, 4), w.m('metal')); an.position.set(0.12, 0.3, 0); an.rotation.z = 0.3; O.radio.add(b, sg, an); }
  S.radio = [-5.35, 1.2, 1.62];
  // restroom key hanging on a hubcap on the counter
  O.keyHook = new T.Group(); O.keyHook.position.set(-2.7, 1.06, 1.45); w.scene.add(O.keyHook);
  { const hc = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.015, 14), w.m('metal')); hc.position.y = 0.01; const key = new T.Mesh(new T.BoxGeometry(0.03, 0.01, 0.1), w.solid(0xc9a64a, 0.3, 0.8)); key.position.set(0, 0.025, 0); O.keyHook.add(hc, key); O.theKey = key; }
  S.key = [-2.7, 1.15, 1.45];
  // coffee station (west wall of sales floor)
  w.solidBox('dark', -6.0, 0, -0.9, -5.2, 0.9, 0.5, { uv: 0 }); w.boxC('counter', -6.0, 0.9, -0.95, -5.15, 0.95, 0.55, { uv: 1 });
  O.coffee = new T.Group(); O.coffee.position.set(-5.6, 0.95, -0.2); w.scene.add(O.coffee);
  { const body = new T.Mesh(new T.BoxGeometry(0.3, 0.42, 0.3), dk); body.position.y = 0.21; const pot = new T.Mesh(new T.CylinderGeometry(0.06, 0.07, 0.14, 10), w.m('glass')); pot.position.set(0, 0.1, 0.1); const led = new T.Mesh(new T.BoxGeometry(0.03, 0.02, 0.01), new T.MeshBasicMaterial({ color: 0x400000 })); led.position.set(0, 0.34, 0.152); O.coffeeLed = led; const fill = new T.Mesh(new T.CylinderGeometry(0.052, 0.062, 0.1, 10), new T.MeshBasicMaterial({ color: 0x2a1408 })); fill.position.set(0, 0.07, 0.1); fill.scale.y = 0.01; O.coffeeFill = fill; O.coffee.add(body, pot, led, fill); O.coffee.rotation.y = Math.PI / 2; }
  S.coffee = [-5.6, 1.2, -0.2];
  // spill on the floor + mop bucket
  { const sm = new T.MeshStandardMaterial({ map: tex.spill, transparent: true, roughness: 0.05, metalness: 0.1, depthWrite: false, envMapIntensity: 2 }); const sl = new T.Mesh(new T.PlaneGeometry(1.5, 1.5), sm); sl.rotation.x = -Math.PI / 2; sl.position.set(0.7, 0.012, -0.4); sl.renderOrder = 2; w.scene.add(sl); O.spill = sl; S.spill = [0.7, 0.1, -0.4]; }
  w.zone = 'back';
  // ---- stock room ----
  w.boxC('metal', -1.45, 0, -7.9, -0.95, 0.06, -4.7, { uv: 1 }); // low shelf frames along west partition
  [0.5, 1.0, 1.5, 2.0].forEach((y) => w.boxC('shelf', -1.45, y, -7.9, -0.95, y + 0.04, -4.7, { uv: 0 })); w.boxC('shelf', -1.0, 0, -7.9, -0.96, 2.05, -7.86); w.boxC('shelf', -1.0, 0, -4.74, -0.96, 2.05, -4.7); w.collider(-1.5, -7.9, -0.9, -4.7);
  [0.54, 1.04, 1.54].forEach((y) => { for (let z = -7.8; z < -4.9; z += 0.5) { if (r() < 0.2) continue; w.boxC('#8a6b45', -1.4, y, z, -1.0, y + 0.3 + r() * 0.15, z + 0.4, { uv: 0 }); } });
  w.solidBox('#7a5a3a', 1.7, 0, -7.9, 2.7, 0.9, -7.0, { uv: 0 }); w.solidBox('#7a5a3a', 2.1, 0, -6.9, 2.8, 0.6, -6.3, { uv: 0 }); // box stacks near the back door
  w.solidBox('#7a5a3a', 0.3, 0, -7.9, 1.0, 1.1, -7.2, { uv: 0 });
  // fuse box on east partition
  O.fuse = new T.Group(); O.fuse.position.set(2.88, 1.5, -5.4); w.scene.add(O.fuse);
  { const b = new T.Mesh(new T.BoxGeometry(0.1, 0.7, 0.5), w.solid(0x4a5a50, 0.5, 0.4)); const lv = new T.Mesh(new T.BoxGeometry(0.06, 0.28, 0.06), w.solid(0xcc2222, 0.4)); lv.position.set(-0.07, 0.15, 0); lv.geometry.translate(0, -0.1, 0); lv.rotation.z = 0; O.fuseLever = lv; const lm = new T.Mesh(new T.PlaneGeometry(0.1, 0.1), new T.MeshBasicMaterial({ color: 0x00aa33 })); lm.position.set(-0.052, 0.28, 0.15); lm.rotation.y = -Math.PI / 2; O.fuseLed = lm; O.fuse.add(b, lv, lm); }
  S.fuse = [2.7, 1.5, -5.4];
  // mop + bucket, trash bag, delivery box
  O.mop = new T.Group(); O.mop.position.set(-0.7, 0, -3.5); w.scene.add(O.mop);
  { const bk = new T.Mesh(new T.CylinderGeometry(0.2, 0.16, 0.3, 10), w.solid(0xc9a020, 0.5)); bk.position.y = 0.15; const st = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 1.3, 6), w.m('wood')); st.position.set(0.05, 0.75, 0); st.rotation.z = 0.12; const hd = new T.Mesh(new T.SphereGeometry(0.1, 8, 6), w.solid(0xdddddd, 1)); hd.position.set(-0.03, 0.34, 0); hd.scale.y = 0.6; O.mop.add(bk, st, hd); }
  S.mop = [-0.7, 0.6, -3.5];
  O.trashBag = new T.Mesh(new T.SphereGeometry(0.28, 10, 8), w.solid(0x0c0c0c, 0.35, 0.1)); O.trashBag.scale.set(1, 1.15, 1); O.trashBag.position.set(2.3, 0.3, -3.7); w.scene.add(O.trashBag); S.trash = [2.3, 0.4, -3.7];
  O.boxChips = new T.Mesh(new T.BoxGeometry(0.5, 0.3, 0.35), w.m('products')); { const uv = O.boxChips.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (2 + uv.getX(i)) / 4, 1 - 1 / 4 + uv.getY(i) / 4); } O.boxChips.position.set(0.3, 0.15, -5.2); w.scene.add(O.boxChips); S.box = [0.3, 0.3, -5.2];
  // ---- office ----
  w.solidBox('wood', -5.3, 0, -8.0, -2.9, 0.75, -7.25, { uv: 1.2 }); w.boxC('counter', -5.35, 0.75, -8.0, -2.85, 0.79, -7.2, { uv: 1 });
  w.solidBox('shelf', -2.2, 0, -7.7, -1.55, 1.3, -6.9, { uv: 0 }); w.boxC('metal', -2.2, 1.3, -7.7, -1.55, 1.34, -6.9, { uv: 1 }); // filing cabinet
  O.chair = new T.Group(); O.chair.position.set(-4.2, 0, -6.7); O.chair.rotation.y = 0.5; w.scene.add(O.chair);
  { const sd = new T.Mesh(new T.BoxGeometry(0.5, 0.08, 0.5), dk); sd.position.y = 0.48; const bk = new T.Mesh(new T.BoxGeometry(0.5, 0.6, 0.07), dk); bk.position.set(0, 0.8, 0.24); const lg = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.45, 5), w.m('metal')); lg.position.y = 0.23; O.chair.add(sd, bk, lg); }
  O.pcScreenMat = new T.MeshBasicMaterial({ color: 0x0a2a14 });
  { const g = new T.Group(); g.position.set(-4.1, 0.79, -7.6); const mon = new T.Mesh(new T.BoxGeometry(0.46, 0.38, 0.4), w.solid(0xcfc9b8, 0.6)); mon.position.y = 0.2; const scr = new T.Mesh(new T.PlaneGeometry(0.34, 0.26), O.pcScreenMat); scr.position.set(0, 0.22, 0.201); const kb = new T.Mesh(new T.BoxGeometry(0.4, 0.03, 0.14), w.solid(0xb9b3a2, 0.6)); kb.position.set(0, 0.015, 0.4); g.add(mon, scr, kb); w.scene.add(g); O.pc = g; }
  S.pc = [-4.1, 1.05, -7.5]; S.pcNote = [-4.1, 0.85, -7.2];
  O.tape = new T.Group(); O.tape.position.set(-3.3, 0.79, -7.55); w.scene.add(O.tape);
  { const b = new T.Mesh(new T.BoxGeometry(0.3, 0.09, 0.2), w.solid(0x2a2a2a, 0.5)); b.position.y = 0.045; const w1 = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.01, 10), w.solid(0x999999, 0.3, 0.8)); w1.position.set(-0.06, 0.095, 0.03); const w2 = w1.clone(); w2.position.x = 0.06; O.tape.add(b, w1, w2); }
  S.tape = [-3.3, 0.9, -7.55];
  // safe in the west corner
  O.safe = new T.Group(); O.safe.position.set(-5.65, 0, -4.4); w.scene.add(O.safe);
  { const b = new T.Mesh(new T.BoxGeometry(0.6, 0.8, 0.6), w.solid(0x2a2d30, 0.4, 0.7)); b.position.y = 0.4; const dr = new T.Group(); dr.position.set(0.3, 0.4, -0.3); const door = new T.Mesh(new T.BoxGeometry(0.03, 0.7, 0.56), w.solid(0x3a3d40, 0.35, 0.8)); door.position.set(0.0, 0, 0.28); const knob = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.03, 12), w.solid(0xb0b0b0, 0.3, 0.9)); knob.rotation.z = Math.PI / 2; knob.position.set(0.03, 0.05, 0.28); dr.add(door, knob); O.safeDoor = dr; O.safe.add(b, dr); }
  w.collider(-5.95, -4.7, -5.35, -4.1); S.safe = [-5.3, 0.5, -4.4];
  // missing poster + corkboard, calendar
  O.missing = sp(tex.signMissing, -1.58, 1.5, -5.0, 0.5, 0.62, -Math.PI / 2); S.missing = [-1.6, 1.5, -5.0];
  { const cc = document.createElement('canvas'); cc.width = 128; cc.height = 160; const g = cc.getContext('2d'); g.fillStyle = '#efe9d6'; g.fillRect(0, 0, 128, 160); g.fillStyle = '#a01010'; g.fillRect(0, 0, 128, 28); g.fillStyle = '#fff'; g.font = 'bold 18px Arial'; g.textAlign = 'center'; g.fillText('NOVEMBER 1989', 64, 20);
    g.fillStyle = '#222'; g.font = '11px Arial'; for (let i = 0; i < 31; i++) { const cx = 10 + (i % 7) * 17, cy = 48 + Math.floor(i / 7) * 22; g.fillText(String(i + 1), cx, cy); if (i === 13) { g.strokeStyle = '#c00'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx - 3, cy - 4, 10, 0, 6.3); g.stroke(); } }
    g.fillStyle = '#c00'; g.font = '10px Arial'; g.fillText('D.P. last shift', 64, 148); const ct = new T.CanvasTexture(cc); if (T.SRGBColorSpace) ct.colorSpace = T.SRGBColorSpace; O.calendar = sp(ct, -2.6, 1.7, -7.97, 0.4, 0.5, 0); S.calendar = [-2.6, 1.7, -7.9]; }
  w.obj.keyCabinet = null;
  // ---- restroom ----
  w.solidBox('tileWhite', 5.55, 0, -5.7, 5.95, 0.85, -4.7, { uv: 1 }); w.boxC('counter', 5.5, 0.85, -5.75, 5.95, 0.9, -4.65, { uv: 1 }); // sink
  w.solidBox('white', 4.9, 0, -7.95, 5.5, 0.42, -7.35, { uv: 0 }); w.boxC('white', 5.0, 0.42, -7.95, 5.4, 0.9, -7.8, { uv: 0 }); // toilet
  { const mir = new T.Mesh(new T.PlaneGeometry(0.9, 0.7), new T.MeshStandardMaterial({ color: 0xcfd8e0, roughness: 0.05, metalness: 1, envMapIntensity: 1.5 })); mir.position.set(5.97, 1.55, -5.2); mir.rotation.y = -Math.PI / 2; w.scene.add(mir); O.mirror = mir; S.mirror = [5.9, 1.5, -5.2];
    const mc = document.createElement('canvas'); mc.width = 256; mc.height = 128; O.mirrorCanvas = mc; O.mirrorTex = new T.CanvasTexture(mc); const mt = new T.Mesh(new T.PlaneGeometry(0.9, 0.45), new T.MeshBasicMaterial({ map: O.mirrorTex, transparent: true, opacity: 0.9, depthWrite: false })); mt.position.set(5.955, 1.6, -5.2); mt.rotation.y = -Math.PI / 2; mt.visible = false; w.scene.add(mt); O.mirrorText = mt; }
  w.solidBox('tileWhite', 3.1, 0, -4.2, 3.6, 1.6, -3.2, { uv: 1 }); // trash bin / divider near door
  // window writing (shown by events)
  { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = 'rgba(220,235,245,0.0)'; g.font = 'bold 60px "Bradley Hand", Marker Felt, cursive'; g.textAlign = 'center'; g.fillStyle = 'rgba(210,230,245,.75)'; g.fillText('HELP', 128, 80); for (let i = 0; i < 14; i++) { g.fillRect(40 + i * 13, 84, 2, 8 + Math.random() * 30); } const t = new T.CanvasTexture(c); const m = new T.Mesh(new T.PlaneGeometry(1.5, 0.75), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.position.set(1.5, 1.5, 3.98); m.rotation.y = Math.PI; m.visible = false; m.renderOrder = 4; w.scene.add(m); O.windowHelp = m; }
  { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.fillStyle = 'rgba(200,225,240,.7)'; g.beginPath(); g.ellipse(32, 38, 15, 18, 0, 0, 6.3); g.fill(); for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(14 + i * 9, 14 + (i === 0 || i === 4 ? 6 : 0) - (i === 2 ? 4 : 0), 4, 11, 0, 0, 6.3); g.fill(); } const t = new T.CanvasTexture(c); const m = new T.Mesh(new T.PlaneGeometry(0.28, 0.28), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.position.set(-0.4, 1.35, 3.98); m.rotation.y = Math.PI; m.visible = false; m.renderOrder = 4; w.scene.add(m); O.windowHand = m; }
  // newspaper rack by the door
  w.solidBox('metal', 2.0, 0, 3.4, 2.6, 1.0, 3.8, { uv: 1 }); O.news = new T.Mesh(new T.BoxGeometry(0.5, 0.3, 0.02), w.basic(tex.poster)); O.news.position.set(2.3, 0.75, 3.385); O.news.rotation.y = Math.PI; w.scene.add(O.news); S.news = [2.3, 0.8, 3.4];
  // spots for pickups
  S.flashlight = [-3.7, 0.84, -7.4]; S.locket = [-5.65, 0.8, -4.4]; S.batteries = [[-2.0, 1.1, 1.75], [0.8, 0.5, -6.6], [4.1, 1.0, 3.6]];
  S.sticky = [-4.0, 0.82, -7.1];

  // ---- store-side lights ----
  const L = (id, x, y, z, col, i, rng2, zone, o) => w.addLight(id, x, y, z, col, i, rng2, zone, o);
  L('store1', -3.4, 2.75, 0.9, 0xfff1d6, 24, 10, 'store'); L('store2', 0.8, 2.75, 0.9, 0xfff1d6, 24, 10, 'store'); L('store3', 4.0, 2.75, 1.2, 0xfff1d6, 22, 10, 'store'); L('store4', 1.0, 2.75, -1.6, 0xfff1d6, 18, 9, 'store'); L('store5', -3.2, 2.75, -1.6, 0xfff1d6, 18, 9, 'store');
  L('cooler', 0.5, 1.4, -2.0, 0x9fe0f0, 10, 6, 'store'); L('emerg1', -3.5, 2.6, 1.0, 0xff2a1a, 9, 9, 'store', { on: false, power: false }); L('emerg2', 3.5, 2.6, 1.5, 0xff2a1a, 9, 9, 'store', { on: false, power: false });
  L('office', -3.8, 2.65, -5.3, 0xffe2b0, 16, 7, 'back'); L('stock', 0.7, 2.65, -5.5, 0xfff0d0, 16, 7, 'back'); L('rest', 4.5, 2.65, -5.5, 0xf0f4ff, 14, 6, 'back');
  L('deskLamp', -3.4, 1.2, -7.5, 0xffc880, 6, 4, 'back', { on: false });
}
