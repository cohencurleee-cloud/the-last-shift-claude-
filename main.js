// Boot: load Three.js (local vendor copy first, then CDNs), build the world, start the game.
// NOTE: modules that touch window.THREE are imported dynamically AFTER Three.js is loaded.
import { $, show, store, isTouch, isIOS } from './util.js';
import { UI } from './ui.js';

const THREE_URLS = [
  './vendor/three.module.min.js',
  'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
  'https://unpkg.com/three@0.160.0/build/three.module.js',
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r160/three.module.min.js',
];

function fail(msg) { const b = $('errbar'); if (b) { b.textContent = msg; show(b, true); } }
window.addEventListener('error', (e) => { if (e && e.message && !/ResizeObserver/.test(e.message)) fail('Error: ' + e.message); });
window.addEventListener('unhandledrejection', (e) => { const m = e && e.reason && (e.reason.message || String(e.reason)); if (m) fail('Error: ' + m); });

const tick = (ms) => new Promise((r) => setTimeout(r, ms || 16));
function hasGL() { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } }

async function loadThree() {
  let last = null;
  for (let i = 0; i < THREE_URLS.length; i++) {
    try { UI.setLoading(0.05 + i * 0.04, i === 0 ? 'Loading 3D engine...' : 'Trying another server (' + (i + 1) + '/' + THREE_URLS.length + ')...'); const m = await import(THREE_URLS[i]); if (m && m.WebGLRenderer) { window.THREE = m; return m; } } catch (e) { last = e; }
  }
  throw new Error('Could not download Three.js. Check your connection or put three.module.min.js in the vendor folder. ' + (last && last.message ? last.message : ''));
}

function pickQuality() {
  const saved = store.getJSON('tls_settings_v1'); if (saved && saved.quality) return saved.quality;
  return isIOS() || isTouch() ? 'med' : 'high';
}

async function boot() {
  UI.setLoading(0.02, 'Starting...');
  UI.bootInit && UI.bootInit();
  if (!hasGL()) { UI.loadError('Your browser does not support WebGL, which this game needs. Try Safari or Chrome with hardware acceleration on.'); return; }
  const THREE = await loadThree(); const quality = pickQuality(); UI.setLoading(0.25, 'Preparing the station...'); await tick();
  const [tx, wd, od] = await Promise.all([import('./textures.js'), import('./world.js'), import('./outside.js')]); const { Game } = await import('./game.js');
  const dpr = window.devicePixelRatio || 1, cap = quality === 'high' ? 2 : quality === 'med' ? 1.5 : 1.25;
  const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: quality !== 'low' && dpr < 2.5, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(dpr, cap)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1; renderer.setClearColor(0x070a10, 1);
  renderer.shadowMap.enabled = quality !== 'low'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  UI.setLoading(0.35, 'Painting the walls...'); await tick(); const tex = tx.makeTextures(quality);
  UI.setLoading(0.5, 'Building the gas station...'); await tick(); const world = new wd.World(tex, quality, renderer); od.buildAll(world, quality);
  UI.setLoading(0.75, 'Turning on the rain...'); await tick(); world.buildEnvironment(); world.buildRain(quality === 'low' ? 1400 : quality === 'med' ? 2600 : 4000);
  UI.setLoading(0.9, 'Warming up the lights...'); await tick(); try { renderer.compile(world.scene, world.playerCam); } catch (e) { /* not fatal */ }
  const game = new Game(world, renderer, quality); game.mode = 'menu';
  if (/[?&]debug/.test(location.search)) window.TLS = { game, THREE, world, renderer, UI };
  UI.setLoading(1, 'Ready'); await tick(120); UI.hideLoading(); UI.showMenu(true);
}

boot().catch((e) => { console.error(e); UI.loadError((e && e.message) || String(e)); });
