# DOSNAP · Redline Coast 4.0

An offline arcade racer with seven original Blender cars, 50 events across ten regions, touch and tilt steering, rival takedowns and collectible energy bottles.

[Download Android APK](https://github.com/Rememberfrxst/DOSNAP/raw/refs/heads/main/downloads/Redline-Coast.apk) · [Download browser build](https://github.com/Rememberfrxst/DOSNAP/raw/refs/heads/main/index.html) · [APK checksum](downloads/SHA256SUMS)

![Mobile gameplay](art/gameplay.png)

## Start racing

**Android** requires Android 8.0 or newer, an up-to-date Android System WebView, WebGL 2 and WebAssembly. Open the APK from Downloads to install or update. It uses the same package ID and test signing certificate as releases 1 through 3. This landscape app bundles the game offline, requests no permissions and is distributed outside Google Play. APK contents, signing and browser emulation were checked. Installation and performance on physical phones remain unverified.

**Browser** users can open the downloaded HTML in a modern browser with WebGL 2, WebAssembly and hardware acceleration. If local HTML is restricted, run `python3 -m http.server 3000` in the project folder and visit `http://localhost:3000`.

**Upgrading from 3.0** keeps cleared levels, stars, cars, paint, controls and driving preferences when updating in place. New personal times start fresh because the course lengths have changed. The previous records stay in the old local save. Version 2 saves also migrate, with manual acceleration and a fresh button layout. Progress is local to the device and browser.

### Choose your steering

Open **Settings → Driving**. **Left / Right Buttons** gives you two thumb controls. Tap for a small correction or hold for a tighter turn. Slide across the gap to change direction without releasing the throttle.

For **Phone Tilt**, follow these steps.

1. Select **Phone Tilt**. Allow motion access if your browser asks. Android uses the gravity sensor or accelerometer. The browser version uses device orientation when supported, typically on HTTPS or localhost.
2. Hold the phone in your normal driving position and tap **Set center**. The readout should show 0°. A two-degree dead zone filters small hand movements. **Full tilt at** changes how far you need to tilt for full steering lock.
3. Hold **GAS** and lower the left or right edge to turn. Tap **Center** during a race to recalibrate. During tilt driving, the arrows disappear and the wheel shows your steering input. If there is no motion signal or access is denied, the arrows return automatically.

The Android app only samples while calibrating or driving. It passes the lateral angle to the offline game and stores the chosen center per orientation on the device. It does not send sensor readings over the network.

![Tilt settings](art/steering.png)

### At the wheel

- Hold **GAS** to leave the grid. The timer and opponents start when you accelerate. Releasing the steering keeps your heading as the road bends.
- Lift off or **BRAKE** before a bend. Wet roads and snow reduce grip. Hold **DRIFT** while steering above 54 km/h to slide and recharge. Slide your thumb from GAS to **NITRO** for a boost once above 18 km/h.
- From 90 km/h, ram a slower rival from behind with a speed advantage of about 51 km/h, or slam into its side. Nitro lowers the impact threshold. A takedown gives **100 points and 22 nitro**. The rival spins or rolls, slides out of the way and rejoins after a short recovery.
- Light door contact pushes cars apart. Ordinary rear impacts transfer momentum. Scraping a barrier slows you down until you steer clear. Hard impacts or zero body health cause a spin and a reset with two seconds of protection.
- Near misses give nine nitro units. Collect bottles less than five seconds apart to multiply pickup points up to four times. The cap for both nitro and body health is 100.

| Bottle | Effect |
| --- | --- |
| Cyan lightning | +36 nitro |
| Gold lightning | +65 nitro |
| Green cross | +18 nitro and +38 body health |

![Nitro takedown in the controlled collision test](art/takedown.png)

## Garage

![Garage](art/garage.png)

Swipe to inspect a car, use the arrows to switch models and tap a swatch to repaint. The seven cars have individual mass, grip, engine, gearing thresholds, braking and top speed settings.

| Model | Style | Engine character |
| --- | --- | --- |
| Falken R6 | Sport coupé | Six cylinders |
| Strata S8 | Sportback | Eight cylinders |
| Vela XR | Mid-engine GT | Ten cylinders |
| Voss RS | Performance estate | Five cylinders |
| Rossa T6 | Open speedster | Six cylinders |
| Iron V8 | Muscle fastback | Eight cylinders |
| Nova R5 | Rally hatch | Five cylinders |

Web Audio crossfades three recorded engine loops as the revs rise. Four synthesized cylinder patterns, ignition and collision samples, gear changes, passing cars, tyre slip, road noise, rain, boost and pickup tones complete the mix.

## Levels

The ten regions include the bridges of Redline Coast, Granite Pass, Neon Harbour, Amber Mesa, the village of Cedar Vale, Port Haven town, snowy Glacier Peak, Metro Storm, Alpine Ridge and New York. The final five routes feature original city layouts inspired by Manhattan, including yellow cabs, fire escapes and avenue signs. Street geometry and buildings are fictional.

![New York](art/city.png)

Each region has five routes. All 50 are selectable. Bay Bridge starts at 2.60 km. Each event adds 150 m, reaching 9.95 km on Empire Mile. The distance display accounts for curves and hills and counts down in metres over the last kilometre. Pass the gates at 25%, 50% and 75% to see split times. Clearing a goal earns a star. Earn another by avoiding wrecks and a third by reaching the bottle quota shown beside the star on the event card. The level list remembers clears, stars and personal times. A clear lets you continue to the next event.

| Event | Goal |
| --- | --- |
| Sprint | Finish in the top three or top two |
| Time attack | Beat the countdown |
| Drift | Accumulate the specified slide distance and finish |
| Charge hunt | Collect the required number of bottles and finish |
| Showdown | Finish first |

## Settings

- **Driving** switches between buttons and tilt and adjusts steering sensitivity, damping and the camera. Select Hood for a bonnet view.
- **Touch** enables optional auto acceleration, swaps steering side and resizes buttons. Choose **Move buttons**, drag each control and press **Done**. Portrait and landscape positions are stored separately. Changing sides or acceleration mode restores the default layout.
- **Keys** remaps driving controls. Defaults are W / S for throttle and brake, A / D for steering, Space for drifting and Shift for nitro. Arrow keys also work. P or Escape pauses and R restarts.
- **Audio** has engine and effects sliders and a mute option.

The graphics button cycles mobile profiles. Resolution can drop dynamically to reduce GPU load. Frame limits are targets.

| Mode | Frame limit | Pixel budget |
| --- | ---: | ---: |
| Auto | 60 fps | 1 MP |
| Eco | 30 fps | 0.49 MP |
| HD | 60 fps | 1.85 MP |

## Development

Use Node.js 20 or newer and install dependencies with `npm ci`. Run `npm run build` to produce the portable HTML. The Android WebView and desktop browser use the same assets and WebAssembly module. Rendering, menus, sound and input are implemented in JavaScript. The game draws cars with batched wheels and simplified distant models. Reusable particles, three pooled bottle models and instanced scenery limit per-frame work. The renderer streams 160 m road sections near the player and discards old ones. Physics substeps run inside WebAssembly. A cursor tracks the next bottle so the simulation can skip all previously passed items.

- `npm run physics` uses Zig 0.13.0 as a cross-compiler. Set `ZIG` to the executable path if needed. It compiles the C11 vehicle contact solver and C++17 driving simulation to WebAssembly, then regenerates `src/drive.generated.js`. The checked-in file lets normal builds run without Zig. Physics substeps are at most 1/120 second. Each race owns a fixed block of WebAssembly memory shared with JS through typed views.
- `npm run model` regenerates all seven GLBs with Blender 4.3.2 on PATH. Rebuild the HTML after asset or physics changes.
- `npm test` checks the models, driving dynamics, collisions, all 350 car and event combinations using a test-only controller, and Chromium rendering. Set `CHROME` if the executable differs from `/usr/bin/chromium`.
- `npm run tilt-test` uses simulated inputs to test landscape and portrait direction, calibration, saved controls, permission-independent fallback and sensor subscription changes. Test on a physical phone to measure real motion response.
- `npm run stream-test` checks road coverage across four routes up to level 50, restarts, the seven-section cache limit and a rendered nitro takedown.
- `node tests/benchmark.mjs /path/to/v3` compares the median time for 120,000 simulation steps on each version’s own first route. It does not measure graphics or phone FPS.
- `npm run mobile-test` checks manual launch, bottle collection, boost, simultaneous touch, steering slides, a wreck, rotation, pause and graphics budgets.
- `npm run tour-test` checks the garage, stage selection, controls, layout editing and persistence. Screenshots go to `test-output/`.
- `node tests/sound.cjs` renders all seven cars offline and checks signal levels and pause behavior.
- `android/build.sh` builds and verifies `dist/Redline-Coast.apk`. Set `ANDROID_HOME` with SDK platform 35 and build tools 35.0.0 installed. Use JDK 17 or 21 and zip/unzip. Set `ECJ` to the Eclipse compiler JAR to use it instead of javac. The script creates an ignored local test key in `dist/`. Keep it private. Updating an installed APK requires the same signing key.

## Asset credits

Surface photos from Poly Haven are [CC0](https://polyhaven.com/license). The game uses [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Cliff Side](https://polyhaven.com/a/cliff_side), [Road Damaged Clean](https://polyhaven.com/a/road_damaged_clean), [Asphalt Snow](https://polyhaven.com/a/asphalt_snow), [Rock Face 03](https://polyhaven.com/a/rock_face_03) and [Red Bricks 04](https://polyhaven.com/a/red_bricks_04).

Audio samples from OpenGameArt are [CC0](https://creativecommons.org/publicdomain/zero/1.0/) and converted to mono 24 kHz PCM for offline playback.

- [Racing car engine sound loops](https://opengameart.org/content/racing-car-engine-sound-loops) by domasx2, loops 0, 2 and 4 derived from public-domain car audio.
- [Car engine Start Up 02](https://opengameart.org/content/car-engine-start-up-02) by looneybits.
- [Crash Collision](https://opengameart.org/content/crash-collision) by qubodup.

The build includes Three.js, fflate, Barlow and Barlow Condensed with license notices in the generated HTML.
