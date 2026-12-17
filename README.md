# DOSNAP · Redline Coast

Drive the Vela GT across 4.2 km of coastal highway in a five-car sunset sprint. Pass four AI drivers, hit cyan boost pads, and beat your personal best.

![Redline Coast gameplay](art/gameplay.png)

## Play

[Download the single-file game](https://github.com/Rememberfrxst/DOSNAP/raw/refs/heads/main/index.html) and open the saved `index.html` in a browser with WebGL 2 and hardware acceleration. The models, shaders, code and fonts are all bundled. If your device restricts local HTML, serve the repository with `python3 -m http.server 3000` and visit `http://localhost:3000`.

Press **Start Race**. The car follows the direction of the highway. Steer to hold a line through bends and avoid contact. Drift while steering above 80 km/h to recharge nitro. Driving over a cyan pad adds 36 points of charge and a burst of speed. After emptying the tank, let it recharge to 10 before boosting again.

| Action | Keyboard |
| --- | --- |
| Accelerate / brake | W / S or ↑ / ↓ |
| Steer | A / D or ← / → |
| Drift | Space + steer |
| Nitro | Shift |
| Pause or resume | P or Escape |
| Restart | R |

Touch controls appear on phones and narrow screens. Acceleration is automatic there. Landscape orientation gives you the widest view. The best time is stored locally when the browser allows it.

## Build and test

Use Node.js 20 or newer. Install dependencies with `npm ci`, edit the files under `src/`, then run `npm run build` to regenerate the root HTML.

- `npm run model` regenerates `art/vela.glb` from `art/forge.py` with Blender 4.3.2 on PATH. Rebuild the HTML after changing the car.
- `node tests/race.mjs` simulates steering, collisions, boosting and a complete winning run.
- `npm test` rebuilds the game, runs the simulation, then starts a temporary loopback server for Chromium rendering and interaction tests. Set `CHROME` to your Chromium executable if it differs from `/usr/bin/chromium`. Screenshots go to `test-output/`.

This build uses Three.js, Barlow and Barlow Condensed. License notices are included in the generated HTML.
