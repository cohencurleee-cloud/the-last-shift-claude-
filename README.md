# THE LAST SHIFT

A first-person 3D horror game for the browser (Three.js r160, plain HTML/CSS/JS, no build step). You are the teenage night clerk at Mile 41 Gas & Go. Normal duties first. Then 2 AM.

## Play locally
Serve the folder with any static server (modules do not load from file://):

    python3 -m http.server 8000     # then open http://localhost:8000

## Host it
* **GitHub Pages**: push this folder to a repo, Settings -> Pages -> deploy from branch (root). `.nojekyll` is included.
* **Vercel**: `vercel` in this folder (or import the repo). No framework, no build command, output directory is the root.

## Three.js
`js/main.js` loads Three.js r160 from `./vendor/three.module.min.js` first, then jsDelivr, unpkg, cdnjs. To run offline or avoid CDN dependence, download
`https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js` and save it as `vendor/three.module.min.js`.

## Controls
* **Phone (landscape)**: left stick moves, drag the right side to look, tap an object (or press USE) to interact, torch button for the flashlight, running button, journal, pause.
* **Desktop**: WASD move, mouse look (click to capture), E / Space / click use, F flashlight, Shift run, J journal, Esc pause.

## Notes
* Progress autosaves to `localStorage` (checkpoints and every 45 s). The pause menu has a manual save. Six endings; unlocked endings are listed in the menu.
* Graphics quality (Low/Medium/High) is in Settings and applies on the next page load. The game also lowers its render resolution automatically if the frame rate drops.
* `tests/` holds a headless smoke test that runs the game logic against a permissive Three.js stand-in (no rendering). It needs Playwright.
