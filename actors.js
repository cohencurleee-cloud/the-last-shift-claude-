// People (procedural humanoids) and vehicles. THREE from window.THREE.
import { clamp, angDiff, damp, TAU } from './util.js';
const T = window.THREE;

const PRESETS = {
  gary: { skin: '#c2977a', hair: '#4a3a2a', shirt: '#3b5a3b', pants: '#2a2a30', hat: '#27402a', h: 1.02, face: {} },
  walt: { skin: '#c9a58d', hair: '#b5b5b0', shirt: '#7a2a2a', pants: '#2e3a52', hat: '#2a4a2a', h: 1.0, face: { beard: '#a8a8a0' } },
  marissa: { skin: '#d8b7a0', hair: '#2a1e18', shirt: '#5a4a6a', pants: '#2e3a52', h: 0.94, long: true, face: { sad: true, longHair: true } },
  raincoat: { skin: '#cfd2c8', shirt: '#b99a1c', pants: '#202020', coat: '#c9a420', hat: '#141414', brim: true, h: 1.1, ghost: 0.0, face: { shadowBrow: true, grin: true, pale: true } },
  woman: { skin: '#cfd6d8', hair: '#0d0d10', shirt: '#d8d6cc', pants: '#d8d6cc', dress: '#d4d2c6', h: 0.99, long: true, wet: true, face: { hairFace: true, longHair: true, pale: true } },
  boy: { skin: '#d0d4d2', hair: '#2a2218', shirt: '#d8b020', pants: '#222', coat: '#d8b020', h: 0.58, face: { hollow: true, pale: true, sad: true } },
  earl: { skin: '#b8bcb0', hair: '#111', shirt: '#1a1a14', pants: '#14140f', coat: '#16160f', hat: '#0c0c0a', brim: true, h: 1.24, face: { hollow: true, grin: true, pale: true, shadowBrow: true } },
  danny: { skin: '#cdb8a8', hair: '#4a3626', shirt: '#3a5a8a', pants: '#2a2a30', h: 0.99, face: { sad: true, pale: true } },
  sheriff: { skin: '#c8b8a8', hair: '#222', shirt: '#8a7a56', pants: '#4a4a3a', hat: '#5a4a30', brim: true, h: 1.05, face: { pale: true, hollow: true } },
};

export function buildHuman(w, kind) {
  const P = PRESETS[kind] || PRESETS.walt, tex = w.tex, g = new T.Group(), mats = [];
  const mk = (hex, rough, extra) => { const m = new T.MeshStandardMaterial(Object.assign({ color: hex, roughness: rough === undefined ? 0.85 : rough, transparent: true, opacity: 1 }, extra || {})); mats.push(m); return m; };
  const skin = mk(P.skin, 0.7), shirt = mk(P.shirt, P.wet ? 0.3 : 0.9), pants = mk(P.pants, 0.9), coat = P.coat ? mk(P.coat, 0.35, { metalness: 0.05 }) : null;
  const root = new T.Group(); root.scale.setScalar(P.h); g.add(root);
  const part = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };
  const mkLimb = (r, len, mat, x, y) => { const piv = new T.Group(); piv.position.set(x, y, 0); const m = part(new T.CapsuleGeometry(r, len, 4, 8), mat, 0, -len / 2 - r, 0); piv.add(m); root.add(piv); return piv; };
  const legL = mkLimb(0.085, 0.62, coat && P.coat && kind === 'earl' ? coat : pants, -0.1, 0.92), legR = mkLimb(0.085, 0.62, pants, 0.1, 0.92);
  const armL = mkLimb(0.06, 0.5, coat || shirt, -0.26, 1.46), armR = mkLimb(0.06, 0.5, coat || shirt, 0.26, 1.46);
  const torso = part(new T.CapsuleGeometry(0.2, 0.34, 4, 10), coat || shirt, 0, 1.2, 0); torso.scale.set(1, 1, 0.7); root.add(torso);
  if (coat) { const skirt = part(new T.CylinderGeometry(0.22, 0.34, 0.7, 12, 1, true), coat, 0, 0.82, 0); skirt.material.side = T.DoubleSide; root.add(skirt); }
  if (P.dress) { const sk = part(new T.CylinderGeometry(0.2, 0.3, 0.75, 12, 1, true), mk(P.dress, 0.8), 0, 0.78, 0); sk.material.side = T.DoubleSide; root.add(sk); }
  const neck = part(new T.CylinderGeometry(0.05, 0.06, 0.1, 8), skin, 0, 1.55, 0); root.add(neck);
  const headG = new T.Group(); headG.position.set(0, 1.68, 0); root.add(headG);
  const faceTex = tex.face(Object.assign({ skin: P.skin, hair: P.hair }, P.face));
  const head = part(new T.SphereGeometry(0.125, 18, 14), new T.MeshStandardMaterial({ map: faceTex, roughness: 0.7, transparent: true }), 0, 0, 0); mats.push(head.material); head.scale.set(0.95, 1.12, 1.0); headG.add(head);
  if (P.hat) { const hm = mk(P.hat, 0.7); const crown = part(new T.CylinderGeometry(0.12, 0.13, 0.1, 12), hm, 0, 0.12, 0); const brim = part(new T.CylinderGeometry(P.brim ? 0.24 : 0.14, P.brim ? 0.24 : 0.14, 0.015, 14), hm, 0, 0.075, P.brim ? 0 : 0.07); headG.add(crown, brim); }
  if (P.long && !(P.face && P.face.hairFace)) { const lh = part(new T.BoxGeometry(0.3, 0.3, 0.1), mk(P.hair, 0.9), 0, -0.1, -0.1); headG.add(lh); }
  if (P.face && P.face.hairFace) { const lh = part(new T.SphereGeometry(0.15, 12, 10), mk(P.hair, 0.4), 0, -0.04, 0.0); lh.scale.set(1, 1.55, 0.95); headG.add(lh); }
  g.userData = { kind };
  const mats2 = mats.slice(); mats2.forEach((m) => { m.transparent = true; });
  return { group: g, root, legL, legR, armL, armR, headG, torso, mats: mats2, h: P.h, kind };
}

export class NPC {
  constructor(world, kind, opts) {
    opts = opts || {}; this.w = world; this.kind = kind; const b = buildHuman(world, kind); Object.assign(this, b);
    this.pos = new T.Vector3(); this.yaw = 0; this.path = []; this.speed = 1.3; this.phase = 0; this.moving = false; this.onArrive = null;
    this.track = true; this.trackLimit = 1.3; this.headYawCur = 0; this.headTilt = 0; this.alpha = 1; this.alphaTarget = 1; this.breath = Math.random() * 6; this.still = false; this.faceMode = 'move'; this.faceTarget = null; this.twitch = 0; this.visible = true; this.fadeSpeed = 1.5; this.ghostFlicker = 0;
    this.openDoors = null; this.layerMode = 'both'; world.scene.add(this.group); this.setAlpha(1, true);
  }
  place(x, z, yaw) { this.pos.set(x, 0, z); this.yaw = yaw || 0; this.group.position.copy(this.pos); this.group.rotation.y = this.yaw; }
  walk(points, speed, cb) { this.path = points.map((p) => (Array.isArray(p) ? { x: p[0], z: p[1] } : p)); this.speed = speed || 1.3; this.onArrive = cb || null; this.moving = this.path.length > 0; }
  stop() { this.path = []; this.moving = false; }
  setAlpha(a, instant) { this.alphaTarget = a; if (instant) { this.alpha = a; this._applyAlpha(); } }
  _applyAlpha() { const a = this.alpha; this.mats.forEach((m) => { m.opacity = a; m.depthWrite = a > 0.95; }); this.group.visible = this.visible && a > 0.01; }
  setVisible(v) { this.visible = v; this._applyAlpha(); }
  setLayer(mode) { // 'both' (0) | 'player' (1) | 'cam' (2)
    this.layerMode = mode; const l = mode === 'player' ? 1 : mode === 'cam' ? 2 : 0; this.group.traverse((o) => { o.layers.set(l); });
  }
  lookAtPoint(x, z) { this.faceTarget = { x, z }; this.faceMode = 'point'; }
  update(dt, t, player) {
    if (!this.group.visible && this.alphaTarget < 0.01) return;
    this.alpha = damp(this.alpha, this.alphaTarget, this.fadeSpeed * 3, dt); if (Math.abs(this.alpha - this.alphaTarget) < 0.005) this.alpha = this.alphaTarget; this._applyAlpha();
    let desired = this.yaw;
    if (this.path.length) {
      const p = this.path[0], dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.08) { this.path.shift(); if (!this.path.length) { this.moving = false; const cb = this.onArrive; this.onArrive = null; if (cb) cb(this); } }
      else { const st = Math.min(d, this.speed * dt); this.pos.x += dx / d * st; this.pos.z += dz / d * st; desired = Math.atan2(dx, dz); this.moving = true; }
    }
    if (!this.moving) { if (this.faceMode === 'player' && player) desired = Math.atan2(player.x - this.pos.x, player.z - this.pos.z); else if (this.faceMode === 'point' && this.faceTarget) desired = Math.atan2(this.faceTarget.x - this.pos.x, this.faceTarget.z - this.pos.z); }
    this.yaw += clamp(angDiff(this.yaw, desired), -5 * dt, 5 * dt) * (this.moving ? 1.5 : 1); this.group.position.copy(this.pos); this.group.rotation.y = this.yaw;
    // animation
    const sp = this.moving ? 1 : 0; this.phase += dt * this.speed * 5.2 * sp; const sw = Math.sin(this.phase) * 0.7 * sp;
    this.legL.rotation.x = sw; this.legR.rotation.x = -sw; this.armL.rotation.x = -sw * 0.8; this.armR.rotation.x = sw * 0.8;
    this.breath += dt * (this.still ? 0 : 1.6); this.torso.scale.y = 1 + Math.sin(this.breath) * 0.012; this.root.position.y = this.moving ? Math.abs(Math.sin(this.phase)) * 0.02 : 0;
    if (!this.moving && !this.still) { this.armL.rotation.x = Math.sin(this.breath * 0.5) * 0.03; this.armR.rotation.x = -Math.sin(this.breath * 0.5) * 0.03; }
    // head tracks the player (too precisely, too long)
    let hy = 0;
    if (this.track && player) { const toP = Math.atan2(player.x - this.pos.x, player.z - this.pos.z); hy = clamp(angDiff(this.yaw, toP), -this.trackLimit, this.trackLimit); }
    this.headYawCur = damp(this.headYawCur, hy, 6, dt); this.headG.rotation.y = this.headYawCur; this.headG.rotation.z = this.headTilt + (this.twitch > 0 ? Math.sin(t * 60) * 0.05 * this.twitch : 0); this.twitch = Math.max(0, this.twitch - dt);
    if (this.ghostFlicker > 0) { this.group.visible = Math.random() > this.ghostFlicker * 0.4; }
  }
  dispose() { this.group.parent && this.group.parent.remove(this.group); this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.mats.forEach((m) => m.dispose()); }
}

export function buildCar(w, kind, color) {
  const g = new T.Group(), body = new T.MeshStandardMaterial({ color: color || 0x6a1a1a, roughness: 0.25, metalness: 0.5, envMapIntensity: 1.6 }), dk = new T.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.2, metalness: 0.2, envMapIntensity: 1.2 }), glass = new T.MeshStandardMaterial({ color: 0x1a222a, roughness: 0.05, metalness: 0.6, envMapIntensity: 2 });
  const add = (geo, mat, x, y, z, rx) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; m.castShadow = true; g.add(m); return m; };
  const truck = kind === 'truck';
  add(new T.BoxGeometry(1.85, 0.62, 4.4), body, 0, 0.62, 0);
  add(new T.BoxGeometry(1.7, 0.55, truck ? 1.6 : 2.2), glass, 0, 1.18, truck ? 0.5 : -0.1);
  add(new T.BoxGeometry(1.74, 0.06, truck ? 1.7 : 2.3), body, 0, 1.47, truck ? 0.5 : -0.1);
  if (truck) { add(new T.BoxGeometry(1.8, 0.5, 1.9), body, 0, 0.95, -1.25); add(new T.BoxGeometry(1.7, 0.05, 1.75), dk, 0, 0.7, -1.25); }
  [[-0.95, 1.4], [0.95, 1.4], [-0.95, -1.4], [0.95, -1.4]].forEach(([x, z]) => { const wh = add(new T.CylinderGeometry(0.36, 0.36, 0.26, 14), dk, x, 0.36, z); wh.rotation.z = Math.PI / 2; });
  const hl = new T.MeshBasicMaterial({ color: 0xfff4cc }), tl = new T.MeshBasicMaterial({ color: 0xaa1010 });
  [-0.62, 0.62].forEach((x) => { add(new T.BoxGeometry(0.4, 0.14, 0.06), hl, x, 0.68, 2.2); add(new T.BoxGeometry(0.4, 0.12, 0.06), tl, x, 0.7, -2.2); });
  const beamMat = new T.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.1, blending: T.AdditiveBlending, depthWrite: false, fog: true });
  [-0.62, 0.62].forEach((x) => { const c = new T.Mesh(new T.ConeGeometry(1.0, 7, 10, 1, true), beamMat); c.rotation.x = -Math.PI / 2; c.position.set(x, 0.7, 2.2 + 3.5); g.add(c); g.userData.beam = c; });
  g.userData.beamMat = beamMat; g.userData.lights = [hl, tl]; w.scene.add(g); return g;
}

export class Vehicle {
  constructor(w, kind, color) { this.w = w; this.g = buildCar(w, kind, color); this.pos = new T.Vector3(); this.yaw = 0; this.path = []; this.speed = 6; this.onArrive = null; this.moving = false; this.beams = true; this.place(0, 0, 0); }
  place(x, z, yaw) { this.pos.set(x, 0, z); this.yaw = yaw; this.g.position.copy(this.pos); this.g.rotation.y = yaw; }
  drive(points, speed, cb) { this.path = points.map((p) => ({ x: p[0], z: p[1] })); this.speed = speed || 6; this.onArrive = cb; this.moving = true; }
  setBeams(on) { this.beams = on; this.g.userData.beamMat.opacity = on ? 0.1 : 0; this.g.userData.lights[0].color.setHex(on ? 0xfff4cc : 0x222222); }
  update(dt) {
    if (!this.path.length) return; const p = this.path[0], dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz);
    const last = this.path.length === 1, sp = last ? Math.max(1.2, Math.min(this.speed, d * 1.1)) : this.speed;
    if (d < 0.15) { this.path.shift(); if (!this.path.length) { this.moving = false; const cb = this.onArrive; this.onArrive = null; if (cb) cb(this); } return; }
    const st = Math.min(d, sp * dt); this.pos.x += dx / d * st; this.pos.z += dz / d * st; this.yaw += clamp(angDiff(this.yaw, Math.atan2(dx, dz)), -2 * dt, 2 * dt);
    this.g.position.copy(this.pos); this.g.rotation.y = this.yaw;
  }
  dispose() { this.g.parent && this.g.parent.remove(this.g); }
}
