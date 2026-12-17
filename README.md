# DOSNAP · Redline Coast 2.0

Four original cars, 50 selectable events and ten regions in an offline arcade racer. The garage, controls, car paint and event results are saved locally when device storage is available.

[Download Android APK](https://github.com/Rememberfrxst/DOSNAP/raw/refs/heads/main/downloads/Redline-Coast.apk) · [Download browser build](https://github.com/Rememberfrxst/DOSNAP/raw/refs/heads/main/index.html) · [APK checksum](downloads/SHA256SUMS)

![Mobile gameplay](art/gameplay.png)

## Start racing

**Android** requires Android 8.0 or newer, a current Android System WebView and WebGL 2. Open the APK from Downloads. This is a test-signed package distributed outside Google Play. It uses the same package ID and signing certificate as version 1, bundles the game offline and requests no permissions. The Android app uses landscape orientation. APK contents, signing and browser emulation were checked. Installation and performance on physical phones remain unverified.

**Browser** users can open the downloaded HTML in a WebGL 2 browser with hardware acceleration. If the browser restricts local HTML, run `python3 -m http.server 3000` in the project folder and visit `http://localhost:3000`.

Select **Garage**, swipe the car to inspect it, switch models with the arrows and tap a paint swatch. Use **Levels** to choose any region and event. The road follows the selected route. Steer to manage lateral movement and to compensate for cornering forces. Cyan pads refill nitro and give a speed boost. Hold Drift while steering above 62 km/h to build charge. Grip drops on wet roads and snow. Brake before a corner to avoid sliding into the barrier.

![Garage](art/garage.png)

| Model | Style | Engine character |
| --- | --- | --- |
| Falken R6 | Sport coupé | Six cylinders |
| Strata S8 | Sportback | Eight cylinders |
| Vela XR | Mid-engine GT | Ten cylinders |
| Voss RS | Performance estate | Five cylinders |

All four body designs are original. Blender generates the vehicles, and Web Audio synthesizes engine harmonics, shifts, road noise, tyre slip, impacts and boost effects. Handling uses a road-relative arcade model with automatic gears, speed-dependent drag, gradients, grip limits, steering response and collision impulses.

## Levels

Each region contains five distinct routes. The **Levels** screen shows objectives, clears and personal bests. All 50 events are available from the start. Clear an event to continue directly to the next one.

| Event | Goal |
| --- | --- |
| Sprint | Finish in the top three or top two |
| Time attack | Beat the countdown |
| Drift | Accumulate the required slide distance and finish |
| Charge hunt | Cross the required number of boost pads and finish |
| Showdown | Finish first |

## Controls

- **Settings → Driving** adjusts steering sensitivity, corner assistance and camera distance. Select Hood for a bonnet view.
- **Settings → Touch** switches between automatic and manual acceleration, changes steering side and resizes buttons. Choose **Move buttons**, drag each control and press **Done**. Portrait and landscape positions are stored separately. Changing steering side or acceleration mode restores the default layout.
- **Settings → Keys** remaps driving actions. The defaults are W / S for throttle and brake, A / D for steering, Space for drifting and Shift for nitro. Arrow keys also work. P or Escape pauses and R restarts.
- **Settings → Audio** has separate engine and effects volume sliders and a mute option.

Tap the graphics button on the mobile title screen to cycle profiles. Frame limits are targets. Resolution can decrease during a race to reduce GPU load.

| Mode | Frame limit | Pixel budget |
| --- | ---: | ---: |
| Auto | 60 fps | 1 MP |
| Eco | 30 fps | 0.49 MP |
| HD | 60 fps | 1.85 MP |

## Development

Use Node.js 20 or newer and install dependencies with `npm ci`. Run `npm run build` to regenerate the portable `index.html`. The source lives in `src/`.

- `npm run model` regenerates all four GLB files with Blender 4.3.2 on PATH. Rebuild the HTML after model changes.
- `npm test` runs driving and collision checks, a simulation of all 200 car and event combinations, and a Chromium rendering test. Set `CHROME` if the executable path differs from `/usr/bin/chromium`.
- `npm run mobile-test` tests simultaneous touch input, steering slides, screen rotation, pause and graphics modes.
- `npm run tour-test` checks the garage, stage selection, controls, layout editing and persistence. Screenshots are written to `test-output/`.
- `node tests/sound.cjs` renders the four engine profiles offline and checks the sample levels and pause behavior.
- `android/build.sh` builds and verifies `dist/Redline-Coast.apk`. Set `ANDROID_HOME` with SDK platform 35 and build tools 35.0.0 installed. Use JDK 17 or 21 and zip/unzip. Set `ECJ` to the Eclipse compiler JAR to use it instead of javac. The script creates an ignored local test key in `dist/`. Keep it private. Updating an installed APK requires the same signing key.

## Asset credits

The asphalt and cliff textures come from Poly Haven under [CC0](https://polyhaven.com/license). See [Asphalt 02](https://polyhaven.com/a/asphalt_02) and [Cliff Side](https://polyhaven.com/a/cliff_side). The build includes Three.js, fflate, Barlow and Barlow Condensed with license notices in the generated HTML.
