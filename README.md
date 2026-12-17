# DOSNAP · Redline Coast

Drive the Vela GT across 4.2 km of coastal highway in a five-car sunset sprint. Pass four AI drivers, hit cyan boost pads, and beat your personal best.

![Redline Coast gameplay](art/gameplay.png)

## Mobile

[Download the Android test APK](https://github.com/Rememberfrxst/DOSNAP/raw/refs/heads/main/downloads/Redline-Coast.apk) · [SHA-256 checksum](downloads/SHA256SUMS)

The APK bundles the offline game in Android System WebView. It requires Android 8.0 or newer, an up-to-date WebView and WebGL 2 support. Open the downloaded APK on Android to install. This is a locally signed test build distributed outside Google Play. It requests no Android permissions. Android package checks and Chromium mobile emulation have been run. Physical device performance and installation remain unverified.

Use your left thumb to steer. Slide between arrows without lifting. Hold **DRIFT** with the other thumb to build charge, or **NITRO** to boost. The accelerator is automatic. The Android app runs in landscape, and the browser build also supports portrait.

Tap **AUTO** in the top row of the menu to change graphics settings. The game remembers the selection locally and can reduce the rendering resolution during a race. These are upper limits, and actual performance varies by device.

| Mode | Race frame limit | Render budget | Use |
| --- | ---: | ---: | --- |
| Auto | 60 fps | 1 MP | Start here |
| Eco | 30 fps | 0.49 MP | Reduce GPU load and heat |
| HD | 60 fps | 1.85 MP | Sharper scenery on faster phones |

The menu targets 20 fps on mobile. Pausing stops continuous scene rendering. Returning from another app requires tapping Resume during a race.

## Browser version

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

- `npm run mobile-test` tests a phone viewport with touch input, graphics modes, rotation, simultaneous steering and nitro, and pause/resume.
- `android/build.sh` builds and verifies `dist/Redline-Coast.apk`. Set `ANDROID_HOME` with SDK platform 35 and build tools 35.0.0 installed. Use JDK 17 or 21 and zip/unzip. Set `ECJ` to an Eclipse compiler JAR to use it instead of javac. The script creates an ignored local test key in `dist/`. Keep it private. APK updates must use the same signing key, and rebuilding on another machine will produce a different signature.

This build uses Three.js, fflate, Barlow and Barlow Condensed. License notices are included in the generated HTML.
