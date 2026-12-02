// Exterior (forecourt, canopy, road, forest, rear lot), cellar, doors, cameras and global lighting.
import { rng } from './util.js';
import { buildStore } from './level.js';
const T = window.THREE;
export const CELLAR_X = 60;

export function zoneAt(x, z) {
  if (x > 40) return 'cellar';
  if (x > -6.1 && x < 6.1 && z > -8.2 && z < 4.2) { if (z > -3) return 'store'; return 'back'; }
  return 'out';
}
export function roomAt(x, z) {
  if (x > 40) return 'cellar';
  if (x > -6.1 && x < 6.1 && z > -8.2 && z < 4.2) { if (z > -3) return 'store'; return x > 3 ? 'restroom' : 'back'; }
  return 'outside';
}
export const underCanopy = (x, z) => x > -8.5 && x < 8.5 && z > 7.5 && z < 16.5;

function mergeGeos(list) {
  const pos = [], nor = [], uv = [], idx = []; let n = 0;
  list.forEach((g) => { const p = g.attributes.position.array, nr = g.attributes.normal.array, u = g.attributes.uv.array, ix = g.index.array; for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(nr[i]); } for (let i = 0; i < u.length; i++) uv.push(u[i]); for (let i = 0; i < ix.length; i++) idx.push(ix[i] + n); n += p.length / 3; });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(new T.BufferAttribute(new Uint32Array(idx), 1)); return g;
}

export function buildAll(w, quality) {
  const r = rng(5), tex = w.tex, O = w.obj;
  buildStore(w, quality); const S = w.spots;
  // ---------------- exterior ----------------
  w.zone = 'ground';
  w.boxC('grass', -120, -0.5, -120, 120, -0.02, 120, { uv: 4 });
  w.boxC('concrete', -16, -0.3, 4.2, 16, 0.0, 28, { uv: 3 });
  w.boxC('concrete', -9, -0.3, -14, 9, 0.0, -8.2, { uv: 3 });
  w.boxC('concrete', 6.2, -0.3, -8.2, 9, 0.0, 4.2, { uv: 3 }); w.boxC('concrete', -9, -0.3, -8.2, -6.2, 0.0, 4.2, { uv: 3 });
  w.boxC('asphalt', -120, -0.3, 28, 120, 0.005, 41, { uv: 4 });
  for (let x = -60; x < 60; x += 5) w.boxC('yellow', x, 0.006, 34.4, x + 2.4, 0.012, 34.6, { uv: 0 });
  w.boxC('white', -120, 0.006, 28.8, 120, 0.012, 28.95, { uv: 0 }); w.boxC('white', -120, 0.006, 40, 120, 0.012, 40.15, { uv: 0 });
  // canopy
  w.zone = 'out';
  w.boxC('white', -8.5, 4.5, 7.5, 8.5, 4.9, 16.5, { uv: 0 }); w.boxC('red', -8.6, 4.55, 7.4, 8.6, 4.85, 7.55, { uv: 0 }); w.boxC('red', -8.6, 4.55, 16.45, 8.6, 4.85, 16.6, { uv: 0 });
  [[-7, 8.3], [7, 8.3], [-7, 15.7], [7, 15.7]].forEach(([x, z]) => { w.boxC('white', x - 0.25, 0, z - 0.25, x + 0.25, 4.5, z + 0.25, { uv: 0 }); w.collider(x - 0.3, z - 0.3, x + 0.3, z + 0.3); });
  [[-3.5, 9.8], [3.5, 9.8], [-3.5, 14.2], [3.5, 14.2]].forEach(([x, z]) => w.boxC('tube', x - 0.9, 4.46, z - 0.3, x + 0.9, 4.5, z + 0.3, { uv: 0 }));
  // pump islands
  [-3, 3].forEach((x, i) => {
    w.solidBox('concrete', x - 0.6, 0, 10.3, x + 0.6, 0.22, 13.7, { uv: 1.2 }); w.boxC('yellow', x - 0.6, 0.22, 10.3, x + 0.6, 0.24, 10.35, { uv: 0 });
    w.boxC(i ? 'blue' : 'red', x - 0.38, 0.22, 11.6, x + 0.38, 1.9, 12.4, { uv: 0 }); w.boxC('dark', x - 0.3, 1.5, 11.55, x + 0.3, 1.8, 12.45, { uv: 0 });
    w.boxC('white', x - 0.4, 1.9, 11.55, x + 0.4, 2.1, 12.45, { uv: 0 });
    [1, -1].forEach((s) => { const m = new T.Mesh(new T.PlaneGeometry(0.5, 0.62), w.basic(tex.signPump)); m.position.set(x + s * 0.385, 1.05, 12); m.rotation.y = s * Math.PI / 2; w.scene.add(m); });
  });
  S.pumps = [[-3, 1.3, 12], [3, 1.3, 12]];
  // pole sign + street lamp
  w.boxC('metal', 10.3, 0, 21.8, 10.7, 6.0, 22.2, { uv: 1 }); w.collider(10.2, 21.7, 10.8, 22.3);
  [1, -1].forEach((s) => { const m = new T.Mesh(new T.PlaneGeometry(3.4, 1.7), w.basic(tex.signPole)); m.position.set(10.5, 7.0, 22 + s * 0.12); if (s < 0) m.rotation.y = Math.PI; w.scene.add(m); });
  w.boxC('dark', 8.7, 6.15, 21.9, 12.3, 7.9, 22.1, { uv: 0 }); O.poleSign = w.scene.children[w.scene.children.length - 1];
  w.boxC('metal', -13.1, 0, 26.9, -12.9, 6.6, 27.1, { uv: 1 }); w.boxC('metal', -13.1, 6.5, 26.9, -11.6, 6.6, 27.1, { uv: 1 }); { const lamp = new T.Mesh(new T.BoxGeometry(0.5, 0.1, 0.3), new T.MeshBasicMaterial({ color: 0xffb060 })); lamp.position.set(-11.8, 6.45, 27); w.scene.add(lamp); }
  // vending, ice, bins, air station
  w.solidBox('white', -6.7, 0, 5.2, -5.9, 1.3, 6.4, { uv: 0 }); w.solidBox('red', 6.3, 0, 5.2, 7.1, 1.9, 5.9, { uv: 0 }); w.solidBox('dark', 5.0, 0, 6.5, 5.5, 0.9, 7.0, { uv: 0 }); S.trashOut = [5.25, 1.0, 6.75];
  // rear lot: dumpster + bulkhead cellar doors
  w.zone = 'out';
  w.solidBox('green', 3.4, 0, -11.4, 5.6, 1.3, -9.8, { uv: 0 }); w.boxC('dark', 3.3, 1.3, -11.5, 5.7, 1.4, -9.7, { uv: 0 }); S.dumpster = [4.5, 1.2, -9.7];
  w.solidBox('rust', -3.7, 0, -11.6, -1.3, 0.55, -9.6, { uv: 1 }); w.boxC('metal', -3.6, 0.55, -11.2, -1.4, 0.65, -9.8, { uv: 1, rotX: 0.35 }); w.boxC('dark', -2.6, 0.5, -10.6, -2.4, 0.7, -10.4, { uv: 0 }); S.bulkhead = [-2.5, 0.8, -9.5];
  w.box('metal', -2.5, 0.65, -10.3, 1.4, 0.04, 0.04, { uv: 0, rotZ: 0.1 });
  // trees (instanced)
  { const geos = [new T.CylinderGeometry(0.18, 0.28, 2.2, 6).translate(0, 1.1, 0), new T.ConeGeometry(1.6, 3.0, 7).translate(0, 3.2, 0), new T.ConeGeometry(1.25, 2.6, 7).translate(0, 4.7, 0), new T.ConeGeometry(0.85, 2.2, 7).translate(0, 6.1, 0)];
    const pine = mergeGeos(geos), mat = new T.MeshLambertMaterial({ color: 0x14261a }), cnt = quality === 'low' ? 70 : 130, im = new T.InstancedMesh(pine, mat, cnt), d = new T.Object3D(); let k = 0, tries = 0;
    while (k < cnt && tries++ < 3000) { const x = (r() - 0.5) * 110, z = -60 + r() * 100; if (z > 26 && z < 43) continue; if (x > -19 && x < 19 && z > -16 && z < 27) continue; if (Math.hypot(x, z) < 24 && z > -16) continue; d.position.set(x, 0, z); d.rotation.y = r() * 6.28; const s = 0.8 + r() * 0.9; d.scale.set(s, s * (0.9 + r() * 0.5), s); d.updateMatrix(); im.setMatrixAt(k++, d.matrix); }
    im.count = k; im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; w.scene.add(im); O.trees = im; }
  // ---------------- cellar ----------------
  w.zone = 'cellar'; const X = CELLAR_X;
  w.boxC('concrete', X - 3, -0.3, -20, X + 3, 0, -0.8, { uv: 2 }); w.boxC('concrete', X - 3, 2.6, -20.2, X + 3, 2.9, -0.8, { uv: 2 });
  w.boxC('brick', X - 3.2, -0.3, -20.2, X - 3, 2.9, -0.6, { uv: 2 }); w.boxC('brick', X + 3, -0.3, -20.2, X + 3.2, 2.9, -0.6, { uv: 2 }); w.boxC('brick', X - 3.2, -0.3, -20.3, X + 3.2, 2.9, -20.0, { uv: 2 }); w.boxC('brick', X - 3.2, -0.3, -0.8, X + 3.2, 2.9, -0.6, { uv: 2 });
  w.collider(X - 3.3, -20.4, X - 3, 0); w.collider(X + 3, -20.4, X + 3.3, 0); w.collider(X - 3.3, -20.4, X + 3.3, -20.0); w.collider(X - 3.3, -1.0, X + 3.3, 0);
  for (let i = 0; i < 8; i++) w.boxC('wood', X - 1.0, 0, -3.2 + i * 0.3, X + 1.0, (i + 1) * 0.25, -0.9, { uv: 1 });
  w.solidBox('dark', X - 3.0, 0, -10.6, X - 1.9, 1.5, -8.2, { uv: 0 }); w.solidBox('wood', X + 1.1, 0, -14.8, X + 2.9, 0.9, -14.0, { uv: 1 }); w.solidBox('shelf', X - 3.0, 0, -6.6, X - 2.5, 1.8, -4.4, { uv: 0 }); w.solidBox('shelf', X + 2.5, 0, -8.8, X + 3.0, 1.8, -6.6, { uv: 0 });
  [-3.4, -7.0, -11.0, -15.0, -18.8].forEach((z) => { w.cyl('metal', X - 2.4, 2.35, z, 0.07, 0.07, 6, 6, { rotX: Math.PI / 2 }); });
  w.cyl('metal', X + 2.2, 2.45, -10, 0.09, 0.09, 19, 6, { rotX: Math.PI / 2 }); w.cyl('rust', X - 1.2, 2.25, -10, 0.06, 0.06, 19, 6, { rotX: Math.PI / 2 });
  [-4, -9, -14, -18].forEach((z) => { const b = new T.Mesh(new T.SphereGeometry(0.07, 8, 6), new T.MeshBasicMaterial({ color: 0xffe0a0 })); b.position.set(X, 2.35, z); w.scene.add(b); const c = new T.Mesh(new T.CylinderGeometry(0.005, 0.005, 0.25, 3), w.m('dark')); c.position.set(X, 2.5, z); w.scene.add(c); });
  { const cc = document.createElement('canvas'); cc.width = 256; cc.height = 128; const g = cc.getContext('2d'), rr = rng(9); g.fillStyle = '#5a4630'; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 18; i++) { const x = 8 + (i % 6) * 40, y = 10 + Math.floor(i / 6) * 38; g.fillStyle = '#e6e0cc'; g.fillRect(x, y, 32, 26); g.fillStyle = '#888'; g.fillRect(x + 3, y + 3, 11, 13); g.fillStyle = '#222'; g.fillRect(x + 16, y + 5, 13, 2); g.fillRect(x + 16, y + 10, 10, 2); g.fillRect(x + 3, y + 19, 24, 2); }
    g.strokeStyle = '#b01010'; g.lineWidth = 1.5; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(10 + rr() * 236, 10 + rr() * 108); g.lineTo(10 + rr() * 236, 10 + rr() * 108); g.stroke(); }
    const bt = new T.CanvasTexture(cc); if (T.SRGBColorSpace) bt.colorSpace = T.SRGBColorSpace; const bd = new T.Mesh(new T.PlaneGeometry(2.6, 1.3), new T.MeshStandardMaterial({ map: bt, roughness: 1 })); bd.position.set(X, 1.5, -19.95); w.scene.add(bd); S.board = [X, 1.5, -19.8]; }
  // hatch to the old fuel tank
  O.hatchPivot = new T.Group(); O.hatchPivot.position.set(X - 0.65, 0.05, -16.5); w.scene.add(O.hatchPivot);
  { const lid = new T.Mesh(new T.CylinderGeometry(0.65, 0.65, 0.08, 20), w.solid(0x4a4d50, 0.5, 0.7)); lid.position.set(0.65, 0, 0); const ring = new T.Mesh(new T.TorusGeometry(0.66, 0.04, 6, 24), w.m('rust')); ring.rotation.x = Math.PI / 2; ring.position.set(0.65, 0.01, 0); O.hatchPivot.add(lid, ring); }
  { const hole = new T.Mesh(new T.CircleGeometry(0.62, 20), new T.MeshBasicMaterial({ color: 0x020202 })); hole.rotation.x = -Math.PI / 2; hole.position.set(X, 0.004, -16.5); w.scene.add(hole); }
  O.remains = new T.Group(); O.remains.position.set(X, -0.25, -16.5); O.remains.visible = false; w.scene.add(O.remains);
  { const bn = w.m('bone'); const add = (geo, x, y, z, rx, ry, rz, m) => { const mm = new T.Mesh(geo, m || bn); mm.position.set(x, y, z); mm.rotation.set(rx || 0, ry || 0, rz || 0); O.remains.add(mm); return mm; };
    add(new T.SphereGeometry(0.11, 10, 8), -0.1, 0, 0.1); add(new T.CylinderGeometry(0.03, 0.03, 0.5, 6), 0.1, -0.03, -0.1, 0, 0, 1.4); add(new T.CylinderGeometry(0.03, 0.03, 0.5, 6), 0.0, -0.03, 0.2, 0, 0.4, 1.5); add(new T.CylinderGeometry(0.025, 0.025, 0.4, 6), 0.2, -0.04, 0.12, 0.2, 0, 1.2);
    add(new T.BoxGeometry(0.5, 0.05, 0.4), 0.05, -0.06, 0.02, 0, 0.3, 0, w.solid(0x2d3a52, 1)); add(new T.TorusGeometry(0.1, 0.012, 6, 10), 0.3, -0.02, -0.1, Math.PI / 2, 0, 0, w.solid(0xc0c0c0, 0.3, 0.9)); }
  S.hatch = [X, 0.35, -16.5]; S.stairsUp = [X, 0.9, -2.6]; S.gascan = [X + 2.0, 1.0, -14.5]; S.lighter = [X + 2.5, 0.93, -14.3];
  O.gasCan = new T.Mesh(new T.BoxGeometry(0.3, 0.4, 0.18), w.solid(0xb02020, 0.5)); O.gasCan.position.set(X + 2.0, 1.1, -14.5); w.scene.add(O.gasCan);
  O.lighterM = new T.Mesh(new T.BoxGeometry(0.04, 0.06, 0.015), w.solid(0xc0c0c0, 0.3, 0.9)); O.lighterM.position.set(X + 2.5, 0.93, -14.3); w.scene.add(O.lighterM);
  [-4, -9, -14, -18].forEach((z, i) => w.addLight('cellar' + i, X, 2.2, z, 0xffd9a0, 13, 8, 'cellar', { power: false, flick: i === 2 ? 0.5 : 0 }));
  // ---------------- doors ----------------
  w.addDoor('front', { x: 3.0, z: 4.1, w: 1.0, h: 2.3, axis: 'x', swing: 1, glass: true });
  w.addDoor('office', { x: -4.0, z: -3.0, w: 1.0, h: 2.2, axis: 'x', swing: -1, matKey: 'wood' });
  w.addDoor('stock', { x: 0.25, z: -3.0, w: 1.0, h: 2.2, axis: 'x', swing: -1, matKey: 'metal', label: tex.signStaff });
  w.addDoor('restroom', { x: 4.0, z: -3.0, w: 1.0, h: 2.2, axis: 'x', swing: -1, matKey: 'wood' });
  w.addDoor('back', { x: 1.6, z: -8.1, w: 1.0, h: 2.2, axis: 'x', swing: 1, matKey: 'metal', locked: false });
  w.addDoor('cellar', { x: -0.95, z: -8.1, w: 0.9, h: 2.2, axis: 'x', swing: 1, matKey: 'wood', label: tex.signCellar, locked: true });
  // ---------------- cameras ----------------
  w.cams = [
    { name: 'CAM 1  PUMPS', p: [0, 3.1, 4.6], t: [0, 0.8, 14], fov: 72, pan: 0.15 }, { name: 'CAM 2  AISLES', p: [5.7, 2.8, 3.7], t: [-1, 0.8, -2], fov: 78, pan: 0.12 },
    { name: 'CAM 3  STOCK ROOM', p: [2.7, 2.6, -7.7], t: [0, 0.8, -4.2], fov: 82, pan: 0.1 }, { name: 'CAM 4  ROAD', p: [10.5, 5.2, 21.5], t: [-2, 0.5, 34], fov: 62, pan: 0.2 },
    { name: 'CAM 5  REAR LOT', p: [-3, 3, -8.5], t: [1, 0.5, -12.5], fov: 78, pan: 0.15 }, { name: 'CAM 6  CELLAR', p: [X, 2.3, -1.8], t: [X, 1, -17], fov: 72, pan: 0.05, hidden: true },
  ];
  w.cams.slice(0, 5).forEach((c) => { const m = new T.Mesh(new T.BoxGeometry(0.16, 0.12, 0.2), w.m('dark')); m.position.set(c.p[0], c.p[1], c.p[2]); m.lookAt(c.t[0], c.t[1], c.t[2]); w.scene.add(m); });
  // ---------------- lights ----------------
  const L = (id, x, y, z, col, i, rg, zone, o) => w.addLight(id, x, y, z, col, i, rg, zone, o);
  L('canopy1', -3.2, 4.1, 12, 0xfff4e0, 50, 16, 'out'); L('canopy2', 3.2, 4.1, 12, 0xfff4e0, 50, 16, 'out'); L('canopy3', 0, 4.1, 9, 0xfff4e0, 30, 14, 'out');
  L('street', -11.8, 6.2, 27, 0xffa050, 70, 24, 'out', { power: false }); L('sign', 10.5, 5.6, 20.5, 0xfff0c0, 24, 12, 'out'); L('backdoor', 2.1, 2.8, -9.0, 0xffd090, 18, 9, 'out'); L('front', 0, 2.6, 4.9, 0xff3a2a, 6, 7, 'out');
  w.hemi = new T.HemisphereLight(0x7f94b8, 0x2d2822, 0.7); w.hemiBase = 0.7; w.scene.add(w.hemi);
  w.lightningDir = new T.DirectionalLight(0xaac4ff, 0); w.lightningDir.position.set(8, 20, 6); w.scene.add(w.lightningDir);
  const fl = new T.SpotLight(0xfff0d0, 0, 26, 0.5, 0.55, 1.4); fl.position.set(0.12, -0.1, 0); fl.target.position.set(0, 0, -8); fl.layers.set(1); w.playerCam.add(fl); w.playerCam.add(fl.target);
  if (quality === 'high' || quality === 'med') { fl.castShadow = true; fl.shadow.mapSize.set(quality === 'high' ? 1024 : 512, quality === 'high' ? 1024 : 512); fl.shadow.camera.near = 0.2; fl.shadow.camera.far = 22; fl.shadow.bias = -0.0005; }
  w.flashlight = fl;
  const ss = new T.SpotLight(0xfff0d8, 30, 14, 1.15, 0.6, 1.4); ss.position.set(0.8, 2.92, 0.5); ss.target.position.set(0.8, 0, 0.3); w.scene.add(ss, ss.target); w.storeSpot = ss;
  if (quality === 'high') { ss.castShadow = true; ss.shadow.mapSize.set(1024, 1024); ss.shadow.camera.near = 0.3; ss.shadow.camera.far = 10; ss.shadow.bias = -0.0006; }
  w.anim.push(() => { ss.intensity = (quality === 'low' ? 14 : 24) * Math.max(0, (w.tubeLevel === undefined ? 1 : w.tubeLevel)); });
  w.finalizeStatic(); w.initPool(quality === 'low' ? 4 : 5);
  w.bounds = { x0: -17, x1: 17, z0: -15, z1: 29 };
  w.spawn = { x: -3.6, z: 2.9, yaw: 0 };
  return w;
}
