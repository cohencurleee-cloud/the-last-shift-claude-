// World infrastructure: static batching, materials, doors, colliders, light pool, rain, environment map, CCTV cameras.
// Level content (what is built where) lives in level.js. THREE comes from window.THREE.
import { clamp, lerp, rand, damp } from './util.js';

const T = window.THREE;
const _o = new T.Object3D();
const _v = new T.Vector3();

export class World {
  constructor(tex, quality, renderer) {
    this.tex = tex; this.quality = quality; this.renderer = renderer;
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x070a10);
    this.scene.fog = new T.FogExp2(0x070a10, 0.03);
    this.playerCam = new T.PerspectiveCamera(72, 1.7, 0.08, 120);
    this.playerCam.layers.enable(1); // layer 1 = only the player sees it, layer 2 = only CCTV sees it
    this.scene.add(this.playerCam);
    this.cctvCam = new T.PerspectiveCamera(62, 1.7, 0.1, 100);
    this.cctvCam.layers.disable(1); this.cctvCam.layers.enable(2);
    this.scene.add(this.cctvCam);
    this.batches = {}; this.zone = 'ground'; this.mats = {}; this.colliders = []; this.doors = {}; this.lightsL = []; this.pool = []; this.anim = [];
    this.power = true; this.lightLevel = 1; this.flickerT = 0; this.flash = 0; this.flashQueue = []; this.time = 0;
    this.emissives = []; this.zoneMeshes = {}; this.obj = {};
    this.shadowsOn = quality !== 'low';
  }

  // ---------- materials ----------
  m(name) {
    if (this.mats[name]) return this.mats[name];
    const tx = this.tex, env = 0.5;
    const std = (o) => new T.MeshStandardMaterial(o);
    const defs = {
      floor: () => std({ map: tx.floorTile, roughness: 0.32, metalness: 0.05, envMapIntensity: 0.9 }),
      ceil: () => std({ map: tx.ceilTile, roughness: 0.95 }),
      wall: () => std({ map: tx.wall, roughness: 0.9 }),
      concrete: () => std({ map: tx.concrete, roughness: 0.42, metalness: 0.1, envMapIntensity: 1.0 }),
      asphalt: () => std({ map: tx.asphalt, roughness: 0.3, metalness: 0.1, envMapIntensity: 1.2 }),
      grass: () => new T.MeshLambertMaterial({ map: tx.grass }),
      brick: () => std({ map: tx.brick, roughness: 0.95 }),
      metal: () => std({ map: tx.metal, roughness: 0.5, metalness: 0.6, envMapIntensity: 1 }),
      wood: () => std({ map: tx.wood, roughness: 0.8 }),
      carpet: () => std({ map: tx.carpet, roughness: 1 }),
      counter: () => std({ map: tx.counter, roughness: 0.45, envMapIntensity: 0.6 }),
      tileWhite: () => std({ map: tx.tileWhite, roughness: 0.3, envMapIntensity: 0.6 }),
      products: () => std({ map: tx.products, roughness: 0.6 }),
      shelf: () => std({ color: 0x8a8d8f, roughness: 0.5, metalness: 0.5 }),
      dark: () => std({ color: 0x151515, roughness: 0.7 }),
      plastic: () => std({ color: 0xbfbfb0, roughness: 0.6 }),
      glass: () => new T.MeshStandardMaterial({ color: 0x9fb8c8, roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.14, envMapIntensity: 2.2, depthWrite: false }),
      coolGlass: () => new T.MeshStandardMaterial({ color: 0xaaccdd, roughness: 0.05, transparent: true, opacity: 0.18, envMapIntensity: 1.8, depthWrite: false }),
      tube: () => new T.MeshBasicMaterial({ color: 0xfff6e0 }),
      coolInside: () => new T.MeshBasicMaterial({ color: 0x9ed8e8 }),
      red: () => std({ color: 0x8a1c14, roughness: 0.5, envMapIntensity: 0.8 }),
      yellow: () => std({ color: 0xc9a020, roughness: 0.6 }),
      white: () => std({ color: 0xd8d8d0, roughness: 0.55 }),
      green: () => std({ color: 0x2f5a3c, roughness: 0.7 }),
      blue: () => std({ color: 0x24406a, roughness: 0.6 }),
      rust: () => std({ map: tx.metal, color: 0xa05a30, roughness: 0.8, metalness: 0.3 }),
      bone: () => std({ color: 0xcfc6ac, roughness: 0.9 }),
      cloth: () => std({ color: 0x3a2f2a, roughness: 1 }),
      black: () => new T.MeshBasicMaterial({ color: 0x000000 }),
    };
    if (!defs[name]) { console.warn('material?', name); return this.m('plastic'); }
    return (this.mats[name] = defs[name]());
  }
  solid(hex, rough = 0.7, metal = 0) { const k = 's' + hex + '_' + rough + '_' + metal; return this.mats[k] || (this.mats[k] = new T.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal })); }
  basic(map, color) { const k = 'b' + (map ? map.uuid : '') + (color || ''); return this.mats[k] || (this.mats[k] = new T.MeshBasicMaterial({ map: map || null, color: color === undefined ? 0xffffff : color })); }

  // ---------- static batching ----------
  _add(key, geo, uvScale) {
    const zk = this.zone + '|' + key; let b = this.batches[zk];
    if (!b) b = this.batches[zk] = { key, zone: this.zone, pos: [], nor: [], uv: [], idx: [], n: 0 };
    const p = geo.attributes.position.array, nr = geo.attributes.normal.array, uv = geo.attributes.uv.array, ix = geo.index.array, cnt = p.length / 3;
    for (let i = 0; i < cnt; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], nx = nr[i * 3], ny = nr[i * 3 + 1], nz = nr[i * 3 + 2];
      b.pos.push(x, y, z); b.nor.push(nx, ny, nz);
      if (uvScale) { const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz); let u, v; if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; } b.uv.push(u / uvScale, v / uvScale); }
      else b.uv.push(uv[i * 2], uv[i * 2 + 1]);
    }
    for (let i = 0; i < ix.length; i++) b.idx.push(ix[i] + b.n);
    b.n += cnt; geo.dispose();
  }
  box(key, cx, cy, cz, w, h, d, o) {
    o = o || {}; const g = new T.BoxGeometry(w, h, d);
    if (o.cell !== undefined) { // map every face to one cell of the 4x4 product atlas
      const n = this.tex.productsCell || 4, col = o.cell % n, row = Math.floor(o.cell / n), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + uv.getX(i)) / n, 1 - (row + 1) / n + uv.getY(i) / n);
      o.uv = 0;
    }
    if (o.rotY || o.rotX || o.rotZ) { _o.position.set(cx, cy, cz); _o.rotation.set(o.rotX || 0, o.rotY || 0, o.rotZ || 0); _o.updateMatrix(); g.applyMatrix4(_o.matrix); } else g.translate(cx, cy, cz);
    this._add(key, g, o.uv === undefined ? 2 : o.uv); return this;
  }
  // box by corners
  boxC(key, x0, y0, z0, x1, y1, z1, o) { return this.box(key, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), o); }
  cyl(key, cx, cy, cz, rt, rb, h, seg, o) { o = o || {}; const g = new T.CylinderGeometry(rt, rb, h, seg || 12); if (o.rotX || o.rotZ) { _o.position.set(cx, cy, cz); _o.rotation.set(o.rotX || 0, 0, o.rotZ || 0); _o.updateMatrix(); g.applyMatrix4(_o.matrix); } else g.translate(cx, cy, cz); this._add(key, g, o.uv === undefined ? 0 : o.uv); return this; }
  free(geo, mat, x, y, z, o) { // standalone (non-merged) mesh
    o = o || {}; const m = new T.Mesh(geo, mat); m.position.set(x, y, z); if (o.rotY) m.rotation.y = o.rotY; m.castShadow = !!o.cast; m.receiveShadow = o.recv !== false; (o.parent || this.scene).add(m); if (o.layer !== undefined) m.layers.set(o.layer); return m;
  }
  fbox(mat, x, y, z, w, h, d, o) { return this.free(new T.BoxGeometry(w, h, d), typeof mat === 'string' ? this.m(mat) : mat, x, y, z, o); }
  collider(x0, z0, x1, z1, id) { const c = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), enabled: true, id: id || '' }; this.colliders.push(c); return c; }
  // solid box with collision
  solidBox(key, x0, y0, z0, x1, y1, z1, o) { this.boxC(key, x0, y0, z0, x1, y1, z1, o); return this.collider(x0, z0, x1, z1); }
  finalizeStatic() {
    Object.keys(this.batches).forEach((zk) => {
      const b = this.batches[zk], g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(b.pos), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(b.nor), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(b.uv), 2));
      g.setIndex(new T.BufferAttribute(new Uint32Array(b.idx), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
      const mat = typeof b.key === 'string' && b.key.charAt(0) === '#' ? this.solid(parseInt(b.key.slice(1), 16), 0.7, 0) : this.m(b.key);
      const mesh = new T.Mesh(g, mat); mesh.castShadow = b.zone !== 'ground' && b.zone !== 'cellarfloor'; mesh.receiveShadow = true; mesh.name = zk; this.scene.add(mesh);
      (this.zoneMeshes[b.zone] = this.zoneMeshes[b.zone] || []).push(mesh);
    });
    this.batches = {};
  }

  // ---------- doors ----------
  addDoor(id, o) {
    // o: {x,z (hinge), w, h, axis:'x' (leaf spans +x when closed) | 'z' (spans +z), swing:+1/-1, matKey, glass, label, locked, open}
    const d = { id, o, t: o.open ? 1 : 0, target: o.open ? 1 : 0, locked: !!o.locked, speed: o.speed || 2.2 };
    const pivot = new T.Group(); pivot.position.set(o.x, 0, o.z); this.scene.add(pivot);
    const th = o.thick || 0.07, w = o.w, h = o.h;
    const mat = o.glass ? new T.MeshStandardMaterial({ color: 0x8aa0aa, roughness: 0.1, transparent: true, opacity: 0.22, envMapIntensity: 2, depthWrite: false }) : this.m(o.matKey || 'wood');
    const leaf = new T.Mesh(new T.BoxGeometry(o.axis === 'x' ? w : th, h, o.axis === 'x' ? th : w), mat);
    leaf.position.set(o.axis === 'x' ? w / 2 : 0, h / 2, o.axis === 'x' ? 0 : w / 2); leaf.castShadow = !o.glass; leaf.receiveShadow = true; pivot.add(leaf);
    if (o.glass) { // metal frame
      const fm = this.m('dark'); const fr = (sx, sy, sz, px, py, pz) => { const m = new T.Mesh(new T.BoxGeometry(sx, sy, sz), fm); m.position.set(px, py, pz); pivot.add(m); };
      if (o.axis === 'x') { fr(w, 0.06, th + 0.02, w / 2, 0.03, 0); fr(w, 0.06, th + 0.02, w / 2, h - 0.03, 0); fr(0.06, h, th + 0.02, 0.03, h / 2, 0); fr(0.06, h, th + 0.02, w - 0.03, h / 2, 0); fr(0.04, 0.3, 0.1, w - 0.15, 1.0, 0); }
    } else { // handle
      const hm = this.solid(0xb0b0b0, 0.3, 0.8); const hnd = new T.Mesh(new T.BoxGeometry(o.axis === 'x' ? 0.12 : 0.1, 0.05, o.axis === 'x' ? 0.1 : 0.12), hm); hnd.position.set(o.axis === 'x' ? w - 0.15 : 0, 1.0, o.axis === 'x' ? 0 : w - 0.15); pivot.add(hnd);
    }
    if (o.label) { const sm = this.basic(o.label); const sp = new T.Mesh(new T.PlaneGeometry(0.3, 0.15), sm); if (o.axis === 'x') { sp.position.set(w / 2, 1.55, th / 2 + 0.005); } else { sp.rotation.y = Math.PI / 2; sp.position.set(th / 2 + 0.005, 1.55, w / 2); } pivot.add(sp); if (o.labelBack) { const sp2 = sp.clone(); sp2.rotation.y += Math.PI; if (o.axis === 'x') sp2.position.z = -th / 2 - 0.005; else sp2.position.x = -th / 2 - 0.005; pivot.add(sp2); } }
    const c = o.axis === 'x' ? this.collider(o.x, o.z - 0.1, o.x + w, o.z + 0.1, 'door_' + id) : this.collider(o.x - 0.1, o.z, o.x + 0.1, o.z + w, 'door_' + id);
    d.pivot = pivot; d.leaf = leaf; d.collider = c; this.doors[id] = d; this._poseDoor(d); return d;
  }
  _poseDoor(d) { const a = (d.o.swing || 1) * d.t * (d.o.maxAngle || 1.75); d.pivot.rotation.y = d.o.axis === 'x' ? -a : a; d.collider.enabled = d.t < 0.3; }
  setDoor(id, open, instant) { const d = this.doors[id]; if (!d) return; d.target = open ? 1 : 0; if (instant) { d.t = d.target; this._poseDoor(d); } }
  isOpen(id) { const d = this.doors[id]; return d ? d.target > 0.5 : false; }
  doorPos(id) { const d = this.doors[id]; return d ? [d.o.x + (d.o.axis === 'x' ? d.o.w / 2 : 0), 1, d.o.z + (d.o.axis === 'z' ? d.o.w / 2 : 0)] : [0, 1, 0]; }

  // ---------- logical lights + pool ----------
  addLight(id, x, y, z, color, intensity, range, zone, o) {
    const l = Object.assign({ id, pos: new T.Vector3(x, y, z), color: new T.Color(color), base: intensity, cur: intensity, range, on: true, zone: zone || 'store', flick: 0, mul: 1, boost: 1, power: true }, o || {}); this.lightsL.push(l); return l;
  }
  light(id) { return this.lightsL.find((l) => l.id === id); }
  initPool(n) {
    for (let i = 0; i < n; i++) { const pl = new T.PointLight(0xffffff, 0, 10, 2); pl.castShadow = false; this.scene.add(pl); this.pool.push({ light: pl, id: null, fade: 0 }); }
  }
  updateLights(cam, dt) {
    const t = this.time; let best = [];
    for (const l of this.lightsL) {
      let target = l.on && (l.power ? this.power : true) ? l.base * l.mul * l.boost : 0;
      if (l.flick > 0 && target > 0) target *= 1 - l.flick * (Math.sin(t * 61 + l.pos.x) > 0.2 ? 0.0 : 0.8) * (Math.random() < 0.6 ? 1 : 0.3);
      if (this.flickerT > 0 && l.zone !== 'out' && l.power) target *= Math.random() < 0.55 ? 0.05 : 1;
      l.cur += (target - l.cur) * Math.min(1, dt * 14);
      const d2 = l.pos.distanceToSquared(cam) + 2; l.score = l.cur * l.range / d2 * (l.zone === this.camZone ? 3 : 1); best.push(l);
    }
    best.sort((a, b) => b.score - a.score); const top = best.slice(0, this.pool.length);
    const free = this.pool.filter((s) => !top.some((l) => l.id === s.id));
    top.forEach((l) => { if (!this.pool.some((s) => s.id === l.id)) { const s = free.pop(); if (s) { s.id = l.id; s.fade = 0; } } });
    this.pool.forEach((s) => {
      const l = this.lightsL.find((x) => x.id === s.id); const pl = s.light; if (!l) { pl.intensity = 0; return; }
      s.fade = Math.min(1, s.fade + dt * 4); pl.position.copy(l.pos); pl.color.copy(l.color); pl.distance = l.range; pl.intensity = l.cur * s.fade;
    });
  }

  // ---------- environment map (reflections on wet ground, glass, metal) ----------
  buildEnvironment() {
    try {
      const es = new T.Scene(); es.add(new T.Mesh(new T.SphereGeometry(40, 16, 12), new T.MeshBasicMaterial({ color: 0x0b1018, side: T.BackSide })));
      const glow = (x, y, z, w, h, d, r, g, b) => { const m = new T.MeshBasicMaterial(); m.color.setRGB(r, g, b); const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); es.add(mesh); };
      glow(0, 14, 0, 14, 0.5, 6, 2.6, 2.6, 2.4); glow(-14, 6, 8, 2, 8, 8, 0.9, 0.7, 0.3); glow(14, 8, -6, 2, 5, 8, 0.8, 0.8, 1.0); glow(0, 3, 22, 18, 3, 1, 1.4, 1.4, 1.2); glow(0, 12, -22, 20, 6, 1, 0.12, 0.18, 0.3);
      const pm = new T.PMREMGenerator(this.renderer); this.envRT = pm.fromScene(es, 0.04); this.scene.environment = this.envRT.texture; if ('environmentIntensity' in this.scene) this.scene.environmentIntensity = 0.45; pm.dispose();
    } catch (e) { console.warn('env map failed', e); }
  }

  // ---------- rain ----------
  buildRain(count) {
    const verts = new Float32Array(count * 6), ends = new Float32Array(count * 2), seeds = new Float32Array(count * 2), R = 22;
    for (let i = 0; i < count; i++) {
      const x = Math.random() * R * 2, y = Math.random() * 16, z = Math.random() * R * 2, s = Math.random();
      verts.set([x, y, z, x, y, z], i * 6); ends[i * 2] = 0; ends[i * 2 + 1] = 1; seeds[i * 2] = s; seeds[i * 2 + 1] = s;
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(verts, 3)); g.setAttribute('aEnd', new T.BufferAttribute(ends, 1)); g.setAttribute('aSeed', new T.BufferAttribute(seeds, 1));
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 0, 0), 1e5);
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
      uniforms: { uTime: { value: 0 }, uCam: { value: new T.Vector3() }, uAlpha: { value: 1 }, uInt: { value: 1 } },
      vertexShader: [
        'uniform float uTime; uniform vec3 uCam; uniform float uAlpha; uniform float uInt;', 'attribute float aEnd; attribute float aSeed; varying float vA;',
        'void main(){ float R = 22.0; vec3 p = position;',
        ' float y = mod(p.y - uTime * (13.0 + aSeed * 4.0), 16.0);',
        ' vec3 w = vec3(p.x + y * 0.10, y, p.z);',
        ' w.x = mod(w.x - uCam.x + R, 2.0 * R) - R + uCam.x; w.z = mod(w.z - uCam.z + R, 2.0 * R) - R + uCam.z;',
        ' w.y += aEnd * 0.55; w.x += aEnd * 0.055;',
        ' float inB = step(-7.2, w.x) * step(w.x, 7.2) * step(-8.2, w.z) * step(w.z, 4.2);',
        ' float inC = step(-8.5, w.x) * step(w.x, 8.5) * step(7.5, w.z) * step(w.z, 16.5) * step(w.y, 4.7);',
        ' float d = length(w - uCam); vA = uAlpha * uInt * (1.0 - inB) * (1.0 - inC) * (0.18 + 0.5 * aSeed) * (1.0 - smoothstep(14.0, 22.0, d)) * smoothstep(0.4, 1.5, d);',
        ' gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }'].join('\n'),
      fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(0.62, 0.72, 0.85, vA); }',
    });
    this.rain = new T.LineSegments(g, mat); this.rain.frustumCulled = false; this.rain.renderOrder = 5; this.scene.add(this.rain);
  }

  // ---------- lightning ----------
  strike(strength) { this.flashQueue.push(...[[0, 1], [0.09, 0.15], [0.17, 0.85], [0.4, 0.3]].map((p) => [this.time + p[0], p[1] * (strength || 1)])); }
  _updateFlash() {
    let f = 0; this.flashQueue = this.flashQueue.filter((q) => { if (this.time >= q[0]) { f = Math.max(f, q[1] * Math.max(0, 1 - (this.time - q[0]) * 6)); return this.time - q[0] < 0.3; } return true; });
    this.flash = f;
    if (this.lightningDir) { this.lightningDir.intensity = f * 5; }
    this.hemi.intensity = this.hemiBase + f * 2.5;
    this.scene.background.setRGB(0.027 + f * 0.35, 0.04 + f * 0.4, 0.063 + f * 0.5);
  }

  // ---------- power ----------
  setPower(on) { this.power = on; const r = this.light('emerg1'), r2 = this.light('emerg2'); if (r) r.on = !on; if (r2) r2.on = !on; }

  // ---------- CCTV ----------
  placeCam(i, t) {
    const c = this.cams[i]; if (!c) return; const pan = Math.sin(t * 0.35 + i) * c.pan;
    this.cctvCam.position.set(c.p[0], c.p[1], c.p[2]); this.cctvCam.fov = c.fov || 62; this.cctvCam.updateProjectionMatrix();
    _v.set(c.t[0], c.t[1], c.t[2]); this.cctvCam.lookAt(_v); this.cctvCam.rotateY(pan); this.cctvCam.updateMatrixWorld(true);
  }

  update(dt, t, st) {
    this.time = t; this.lightLevel = this.power ? 1 : 0; this.flickerT = Math.max(0, this.flickerT - dt);
    const cp = this.playerCam.position; this.camZone = st.zone;
    this._updateFlash();
    this.doorsAnim(dt);
    // tube emissive follows power & flicker
    let lv = this.power ? 1 : 0; if (this.flickerT > 0) lv *= Math.random() < 0.5 ? 0.1 : 1;
    this.tubeLevel = damp(this.tubeLevel === undefined ? 1 : this.tubeLevel, lv, 30, dt);
    const tm = this.m('tube'); tm.color.setRGB(1 * this.tubeLevel + 0.03, 0.96 * this.tubeLevel + 0.03, 0.88 * this.tubeLevel + 0.03);
    const cm = this.m('coolInside'); const cl = this.power ? 1 : 0.04; cm.color.setRGB(0.6 * cl + 0.02, 0.85 * cl + 0.03, 0.9 * cl + 0.03);
    if (this.rain) { this.rain.material.uniforms.uTime.value = t; this.rain.material.uniforms.uCam.value.copy(cp); this.rain.material.uniforms.uAlpha.value = st.zone === 'cellar' ? 0 : 1; this.rain.material.uniforms.uInt.value = st.rain === undefined ? 1 : st.rain; }
    this.updateLights(cp, dt);
    this.anim.forEach((f) => f(dt, t));
  }
  doorsAnim(dt) { for (const id in this.doors) { const d = this.doors[id]; if (d.t !== d.target) { const s = d.speed * dt; d.t = d.t < d.target ? Math.min(d.target, d.t + s) : Math.max(d.target, d.t - s); this._poseDoor(d); } } }
}
