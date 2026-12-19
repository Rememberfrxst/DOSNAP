# DOSNAP · Redline Coast 15.0

An offline arcade racer with seven original Blender cars, four rivals in each of 100 events across 20 regions, touch and tilt steering, a live route map, 2,398 launch ramps, rival takedowns and collectible energy bottles.

[Download Android APK](https://github.com/Rememberfrxst/DOSNAP/raw/refs/heads/main/downloads/Redline-Coast.apk) · [Download browser build](https://github.com/Rememberfrxst/DOSNAP/raw/refs/heads/main/index.html) · [APK checksum](downloads/SHA256SUMS)

[**Watch the 30-second trailer · 1080p60**](https://github.com/Rememberfrxst/DOSNAP/raw/refs/heads/main/art/earn-your-speed.mp4) · [See all seven cars, abilities and prices](art/garage-guide.jpg) · [Upgrade screen](art/workshop.png)

**Earn Your Speed** uses 1,800 individually rendered frames from a controlled drive, with custom cameras, slow motion, titles, a stereo score and gameplay audio. The trailer shows the new bodywork, headlights and bends. Its frame rate describes the video. Gameplay performance depends on the device.

[Hear the 14.0 engine demo](https://github.com/Rememberfrxst/DOSNAP/raw/refs/heads/main/art/fleet-sounds.mp4) · [Compare the seven models before and after](art/fleet.jpg)

The 14.0 demo uses controlled driving and custom camera angles. Each engine gets two seconds, followed by a drift at 00:14, a rival takedown at 00:16 and a ramp jump at 00:18.5. The stereo track replays the recorded race states through the game's mixer, without music.

[Watch the 13.0 Full HD trailer](https://github.com/Rememberfrxst/DOSNAP/raw/refs/heads/main/art/dosnap-landscape.mp4) · [Earlier vertical trailer](https://github.com/Rememberfrxst/DOSNAP/raw/refs/heads/main/art/dosnap-ad.mp4) · [Compare controls and menus](art/ui-comparison.jpg)

**Four Rivals, One Winner** follows the Falken R6 across a 33-second, 1920 × 1080 landscape edit. The sequence at 00:14 shows the game HUD and touch controls. The trailer uses the game renderer, a controlled driver, scripted touch inputs, custom camera angles and a new stereo score mixed with game audio. The videos are separate from the offline builds.

![Mobile gameplay](art/gameplay.png)

## Start racing

**Android** requires Android 8.0 or newer, an up-to-date Android System WebView, WebGL 2 and WebAssembly. Open the APK from Downloads to install or update. It uses the same package ID and test signing certificate as releases 1 through 14. This landscape app bundles the game offline, requests no permissions and is distributed outside Google Play. APK contents, signing and browser emulation were checked. Installation and performance on physical phones remain unverified.

**Browser** users can open the downloaded HTML in a modern browser with WebGL 2, WebAssembly and hardware acceleration. If local HTML is restricted, run `python3 -m http.server 3000` in the project folder and visit `http://localhost:3000`.

**Upgrading from 5.0 through 14.0** keeps your cleared levels, stars, times, car, paint, control layout and tilt calibration when updating the installed app in place. The previous 15° setting and the stock 24° setting from 4.0 move to 9° once. Other saved angles stay unchanged. You can set 15° again in Driving. The old plain map gains car markers. A saved detailed panel, side preference or hidden map stays as selected. Existing saves from versions 2 and 3 also migrate, with new times for the longer tracks. Progress stays on the device.

## What's new in 15.0

New splitters, spoilers, roof details and diffuser fins give the cars different profiles. Projector lights sit at the exported bulb positions. The road picks up brake lights and nitro, and highlights move across glass and paint.

All 100 events have revised bends. Look for **Sharp Bends** on 47 events. These pay 40 extra Nitro Coins on a clear. Red roadside arrows mark especially tight turns. The brake cue considers your speed, the curve ahead, tyre grip and surface. Existing best times remain visible even if they were set on an earlier layout.

Choose **Settings → Driving → High FPS → High refresh** on a compatible mobile display. Auto and HD then allow up to 120 frames per second, subject to the browser or WebView, screen refresh rate and GPU. Eco stays capped at 30. The default limit in Auto and HD is 60.

## Cars and sound in 14.0

Each car has a new front fascia, headlamps, body seams, rear lights, diffuser and exhaust layout. The brake lights respond to braking. Nitro flames and particles follow the position and angle of each exhaust, including the central pair on the Vela XR and the four outlets on the Falken R6 and Voss RS. The paint picks up more of the sky at shallow viewing angles. All seven designs are original.

Under **Settings → Audio**, adjust the engine and effects volumes separately. Try braking into a corner, releasing nitro and landing a jump. Light contact makes a panel knock. Harder hits add a hood slam, and a full crash or takedown adds glass and falling metal on the side of the collision.

## Driving buttons

The six driving controls adapt the [Z4drus design from Uiverse](https://uiverse.io/Z4drus/tough-sloth-76) under the MIT license. Their black faces use 59% opacity. The centered icons stay fully opaque and turn amber on press. The face moves 2 px while the hit box stays in place. Taps are silent. You can switch vibration off under **Settings → Touch**.

- Hold the **pedal** for gas and slide your thumb to the **lightning bolt** for nitro.
- Steer using the **chevrons**. Hold the **circled exclamation mark** to brake or use the **skidding car** to drift.
- Open **Settings → Touch** to adjust the size, swap sides or move individual buttons. Auto acceleration hides Gas. Phone tilt hides the steering pair while the sensor is active.

Only keys whose state changes need a visual update. The nitro, progress and health meters use transforms to avoid resizing their layout during a race.

## Mobile menus

| Screen | Previous layout | Now |
| --- | --- | --- |
| Home | Race button below the route description | Start Race at the lower right, with Garage, Levels and Settings grouped at the left |
| Levels | One list of ten regions with a system dropdown | Classic and Endurance tabs, a region sheet, swipe navigation, route profiles, earned stars and bottle goals |
| Garage | Unnumbered bars and small paint chips | Animated bars with values, seven checked paint options per model and a fixed Drive This Car button |
| Settings | Native selectors and small range controls | Driving, Touch, Keys and Audio tabs, large switches, tick marks, numeric badges and in-game choice sheets |
| Race and results | Individual controls and a blurred pause screen | Centered pedal and steering icons, a large pause button and a lightweight results overlay |

**Free Play** is the default. All 100 races are open. For progression, open **Levels → Free Play → Career**. Each region starts with its first race available. Clearing a race unlocks the next one in that region. Previously cleared races remain available. Switching modes preserves stars and personal bests.

Use the chevrons or swipe across the five event cards to change region. Tap the region name to jump to a different one. The top-right close button, Escape and Android Back dismiss an open sheet before closing the screen. The device’s reduced-motion setting skips menu animations.

### Brake drifting and takedowns

[Watch a short in-game capture of the drift and rollover](art/racing.mp4) · Silent, recorded with a controlled test driver.

Above **54 km/h**, steer into a bend and tap **BRAKE**. Use a button or tilt the phone. The rear tyres lose grip and the car keeps sliding for about 0.4 seconds after release. Steer briefly in the opposite direction to straighten up, then accelerate out of the bend. Brake with the wheels straight for normal stopping power. The separate **DRIFT** control still works.

![Braking into a signed right turn](art/brake-drift.png)

A hard hit that knocks out a rival slows the race to **32% speed** for 0.32 seconds, then returns to full speed over the next 0.48 seconds. The cars, particles and race clock slow together. The chase camera follows the hit. Light contact stays at full speed. Disable the effect in **Settings → Driving → Crash slow motion**. The system preference for reduced motion also disables it.

![Rival rolling after a nitro hit](art/slow-motion.png)

### Speed, time and finish moves

The top right shows speed in **km/h** and the race clock in **minutes, seconds and milliseconds**. The small readout underneath shows your gear and distance left. The top left tracks race position and percentage completed. The center strip shows nitro charge. Pause to mute or open Settings.

Your time and position lock when you cross the line. The default **Drift stop** swings the car across the road with countersteer, locked rear wheels, skid marks and tyre smoke. Your approach speed sets the stopping distance. The camera moves around the car as the engine winds down.

![Drift stop after the timing line](art/finish-slide.png)

Select **Settings → Driving → Finish move → Backflip** for the [aerial finish](art/finish-flip.png). Tap **Skip** or press Android Back to go straight to the results. Devices that report a reduced motion preference skip the celebration automatically.

### Map and jumps

The default **Route + cars** map sits beneath your position in the upper left. A cyan arrow shows your car. Gold dots show all four rivals, and red dots show rivals spinning after a hit. Cars ahead appear above your arrow. Those behind appear below it. Rings at the ends of the line show rivals beyond the visible section.

Tap the map to switch between nearby bends and the full route. On a keyboard press **M** unless you assigned it to another action. White marks the route ahead and cyan marks the part already covered.

- **Settings → Driving → Route map** moves the map to the left or right, or turns it off.
- **Settings → Driving → Map details** also offers **Route only** for a plain line and **Cars + stats** for counts ahead and behind, progress, ramps and the finish flag.

![Ramp approach with live route map](art/ramp.png)

Each level has 4 to 57 ramps. Hit the chevrons at speed to clear other cars. Faster approaches give more lift until the ramp reaches its launch limit. You can still steer in the air with reduced authority. Landing after more than 0.62 seconds in the air earns **50 points and 12 nitro**. Rivals can jump too.

[Full route](art/route.png) · [Jump in progress](art/jump.png)

### Choose your steering

Open **Settings → Driving**. **Left / Right Buttons** gives you two thumb controls. Tap for a small correction or hold for a tighter turn. A held button sends the full steering command after 140 ms. Slide across the gap to change direction without releasing the throttle.

For **Phone Tilt**, follow these steps.

1. Select **Phone Tilt**. Allow motion access if your browser asks. Android prefers a rotation vector from the phone’s motion sensors, with gravity and accelerometer fallbacks. The browser version uses device orientation when supported, typically on HTTPS or localhost.
2. Hold the phone in your normal driving position and tap **Set center**. The readout should show 0°. The meter shows direction and steering strength. A 0.75° dead zone filters small hand movements. Set **Tilt response** to **Direct** for the fastest input. **Balanced** and **Smooth** filter more hand movement. **Full tilt at** defaults to 9°. Lower it towards 6° for tighter turns with less wrist movement, or raise it towards 42° for gentler steering.
3. Hold **GAS** and lower the left or right edge to turn. Tap **Center** during a race to recalibrate. During tilt driving, the arrows disappear and the wheel shows your steering input. If there is no motion signal or access is denied, the arrows return automatically.

The Android app requests a 5 ms sensor interval with no batching during calibration and racing. Each input tick reads the latest sample and rejects readings older than 120 ms. The phone controls the actual delivery rate. Tilt input and physics can run on every display callback even when graphics are limited to 30 frames per second. It passes the lateral angle to the offline game and stores the chosen center per orientation on the device. It does not send sensor readings over the network.

![Tilt settings](art/steering.png)

### Steering response

At 5° from center, Direct mode sends 57% steering with the current defaults, up from 26% in 8.0. The following measurements are from a simulation of all seven cars on dry, wet and snowy roads. Reversal measures time to half of the opposite target turning rate. Release measures time to drop below 10% of the full turning rate. The simulation excludes hardware, sensor delivery, rendering and display latency.

| Simulation | Reversal in 8.0 | Reversal in 10.0 | Release in 8.0 | Release in 10.0 |
| --- | ---: | ---: | ---: | ---: |
| 60 Hz | 16.7 ms | 16.7 ms | 33.3 ms | 16.7 ms |
| 90 Hz | 22.2 ms | 11.1 ms | 33.3 ms | 11.1 ms |
| 120 Hz | 16.7 ms | 8.3 ms | 25.0 ms | 8.3 ms |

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

### Earn and spend Nitro Coins

Start with the Falken R6 and Nova R5. Finish the displayed objective in either Free Play or Career to earn **Nitro Coins (NC)**. Each clear pays 60 NC plus 6 for each whole kilometre, 40 on a Sharp Bends route and 5 per 50 race points up to 85. The first clear also pays 180 NC. Every newly earned star adds 35 NC. Replaying a cleared race still pays the repeatable portion. Failed or abandoned runs pay nothing.

Tap the arrows to preview a car. **Buy** shows the total cost and the balance after purchase. **Buy & Equip** confirms it. Tap **Upgrade** on any owned car, select a part and confirm its next tier. The three tiers cost 200, 400 and 750 NC per part, separately for each car. The listed increases apply to the base specification for each tier.

| Part | Benefit per tier |
| --- | --- |
| Engine | 2% more top speed and 4% more drive force |
| Tyres | 3% more grip and 4% more braking |
| Nitro | 6% less drain and 5 more starting charge |

[View the workshop](art/workshop.png) · [View a race payout](art/payout.png)

Purchases and progress are stored on the device. On the first upgrade from an older save, previously selected and painted cars remain owned and every previously cleared event earns a one-time 150 NC credit. Reset Settings preserves the balance and upgrades. Clearing app or site data removes the save.

Swipe to inspect a car, use the arrows to switch models and tap a swatch to repaint. The seven cars have individual mass, grip, engine, gearing thresholds, braking and top speed settings. The Blender models have sculpted haunches, bumper vents, drilled brake discs, fixed calipers and detailed underbodies visible in a rollover. Paint and glass reflect a shared environment made from the current sky when the route loads.

| Model | Cost | Automatic ability |
| --- | ---: | --- |
| Falken R6 | Starter | Slide Charge gives 23 nitro per second during drifts, up from 17 |
| Nova R5 | Starter | All Weather adds 15% grip in rain and on snow |
| Strata S8 | 850 NC | Regen restores 7 nitro per second under braking above 90 km/h |
| Voss RS | 1,100 NC | Reinforced cuts body damage by 30% |
| Iron V8 | 1,450 NC | Knockout grants 18 extra nitro per takedown |
| Rossa T6 | 1,850 NC | Long Burn lowers nitro drain by 20% |
| Vela XR | 2,200 NC | Overdrive adds 20% to the thrust from nitro on the road |

Web Audio mixes a separate recording for each car with three shared engine loops. Engine speed, throttle, gear changes and slow motion affect pitch, filtering and loudness. The recordings give each fictional engine a different tone. They are not exact simulations of the cylinder layouts in the table.

All 32 samples ship offline. The mixer switches between tyres on snow and dry road noise. Nearby engines and scrapes pan left or right. In flight, rushing air replaces road contact. The descent speed affects the suspension and body sounds at touchdown. Nitro uses turbo spool and a short pressure release. Countdown and pickup cues still use generated tones.

### Adding another car

The game ships original designs. For a model you have permission to use, import its FBX and textures in Blender, or use OBJ with its matching MTL and textures. Verify scale, orientation, UVs and material slots. Separate all four wheels and put each pivot at the axle. Match the body and wheel names in `art/forge.py`. Export a GLB with the body extras for the headlamps, plate and exhaust positions. Bake or adapt any custom textures since the runtime substitutes its own materials by name.

Register the new mesh and stats in the fleet, garage, audio and LOD lists. Rebuild the simplified meshes, run the car tests, then check the mobile budget and drive the car. Keep third-party source files out of a public repository unless their terms allow redistribution. Check separate rights for brand marks, the downloadable game and its advertising.

## Levels

Press **GAS** to launch alongside four rivals in every event. Time Attack still scores your finish time and Drift scores the distance you slide. Contact, overtaking, takedowns and live position work in both.

Rivals use the acceleration, grip and top speed of their own garage models. They read two stretches of road ahead, choose a line through corners, check for cars alongside and try to pass slower traffic. They can draft, brake and use short nitro bursts. A trailing rival receives extra acceleration and can brake later to close a gap.

Linked S-bends vary by region. On sharper turns look for the yellow arrows on the outside and red and white kerbs on the inside. Wet and snowy courses use gentler bends to account for lower tyre grip. The lengths and goals are unchanged. Saved times from earlier versions were set on the old road layouts.

![Time Attack with tilt steering and four rivals](art/time-attack.png)

The ten Classic regions include the bridges of Redline Coast, Granite Pass, Neon Harbour, Amber Mesa, the village of Cedar Vale, Port Haven town, snowy Glacier Peak, Metro Storm, Alpine Ridge and New York. Levels 46–50 feature original city layouts inspired by Manhattan, including yellow cabs, fire escapes and avenue signs. Street geometry and buildings are fictional.

![New York](art/city.png)

[Port Haven shops](art/town.png) · [Cedar Vale houses](art/village.png) · [Neon Harbour after dark](art/night.png)

Gabled homes, chimneys, porches and hedges line Cedar Vale. Port Haven alternates shopfronts, striped awnings and recessed courtyards. High-rise windows catch the sky at shallow viewing angles. The mountain courses have continuous rock cuts, fir trees and slopes that collect snow according to elevation and exposure. Five photographic skies set the light direction for the scenery, road and water. Everything ships in the offline build.

![Glacier Peak](art/glacier.png)

[Alpine sunset](art/alpine.png) · [Bay Bridge sunlight](art/coast.png)

Each region has five routes. Classic covers levels 1–50, from Bay Bridge at 2.60 km to Empire Mile at 9.95 km. Endurance adds 50 routes in ten more regions from Coral Keys to Empire City. Their lengths increase by 400 m per event, starting at 10.40 km and reaching 30 km at Grand Finale. The new routes use longer sweeps, linked bends and different combinations of existing scenery and lighting. The distance display accounts for curves and hills and counts down in metres over the last kilometre. Classic has three split gates at quarter intervals. Endurance has nine, one every 10%. Clearing a goal earns a star. Earn another by avoiding wrecks and a third by reaching the bottle quota shown beside the bottle icon on the event card. The level list remembers clears, stars and personal times. A clear lets you continue to the next event.

| Event | Goal |
| --- | --- |
| Sprint | Finish in the top three or top two |
| Time attack | Beat the countdown |
| Drift | Accumulate the specified slide distance and finish |
| Charge hunt | Collect the required number of bottles and finish |
| Showdown | Finish first |

## Settings

- **Driving** switches between buttons and tilt and adjusts steering sensitivity, damping and the camera. Select Hood for a bonnet view.
- **Touch** enables optional auto acceleration, swaps steering side, resizes buttons and controls tap vibration. Choose **Move buttons**, drag each control and press **Done**. Portrait and landscape positions are stored separately. Changing sides or acceleration mode restores the default layout.
- **Keys** remaps driving controls. Defaults are W / S for throttle and brake, A / D for steering, Space for drifting and Shift for nitro. Arrow keys also work. P or Escape pauses and R restarts.
- **Audio** has engine and effects sliders and a mute option.

The graphics button cycles mobile profiles. Resolution can drop dynamically to reduce GPU load. After two slow 1.25-second samples, Auto also cuts the scenery distance from 480 m to 380 m. Four healthy samples restore the longer view. Frame limits are targets.

| Mode | Default frame limit | Pixel budget |
| --- | ---: | ---: |
| Auto | 60 fps | 1 MP |
| Eco | 30 fps | 0.49 MP |
| HD | 60 fps | 1.85 MP |

## Rendering on mobile

The nearest cars use the original meshes. Rivals at 17 to 78 m use the same body shapes with simplified triangles and one draw call per car. More distant rivals use silhouettes. Sun shadows from roadside objects are projected onto the road when each section first loads. Night and rain skip that work.

In the controlled drift test with 44 visible smoke particles, the effects pass fell from 45 draw calls in 7.0 to **one draw call** in 8.0. When the smoke clears, the batch uses zero draw calls. The audio mixer releases unused loops and stops the engine sources while paused.

The same ten camera positions in Chromium at 820 × 400 with four rivals produced the following totals, one frame per region. The figures measure renderer work and texture counts. Frame rate and heat on physical phones can vary.

| Metric | 6.0 | 7.0 | 8.0 | 10.0 |
| --- | ---: | ---: | ---: | ---: |
| Draw calls across ten frames | 1,183 | 872 | 842 | 860 |
| Triangles across ten frames | 1,180,046 | 764,768 | 764,768 | 876,866 |
| Peak textures in a frame | 23 | 25 | 25 | 25 |
| Android APK | 5.83 MiB | 5.56 MiB | 6.39 MiB |

## Development

Use Node.js 20 or newer and install dependencies with `npm ci`. Run `npm run build` to produce the portable HTML. The Android WebView and desktop browser use the same assets and WebAssembly modules.

| Component | Responsibility |
| --- | --- |
| `src/drive-button.js`, `src/drive-button.css` and `src/mobile.js` | Driving icons and press states, touch tracking and release when a gesture is interrupted |
| `src/tokens.css`, `src/interface.css` | Shared colors, spacing, typography, motion and responsive screen layouts |
| `src/game-button.js`, `src/picker.js`, `src/menu.js` | Button variants, optional vibration, accessible dialogs, navigation and progression |
| `android/TiltSensor.java` | Android sensor selection, sample freshness, screen rotation and app lifecycle |
| `src/tilt.js` and `src/controls.js` | Calibration, optional smoothing and combining keyboard, touch and sensor inputs |
| `physics/controls.c` | C11 tilt and button response curves shared by calibration and racing |
| `physics/steering.hpp` and `physics/drive.cpp` | C++17 steering, yaw response, vehicle dynamics and race simulation |
| `physics/rivals.hpp` | C++17 passing decisions, traffic checks, corner speeds, braking and nitro |
| `src/garage.js` and `src/workshop.js` | Wallet, garage ownership, performance packages and upgrade confirmations |
| `src/impact.js` | Frame-rate independent slow motion after a takedown |
| `physics/contact.c` | C11 vehicle contact solver |
| `src/map-projection.js` and `src/route-map.js` | Route projection, marker spacing, visibility and canvas drawing |

The game draws cars with batched wheels and simplified distant models. Reusable particles, three pooled bottle models and instanced scenery limit per-frame work. The renderer streams 160 m road sections near the player and discards old ones. Physics substeps run inside WebAssembly. A cursor tracks the next bottle so the simulation can skip all previously passed items. Nearby buildings share a single façade atlas per district. Reusable transform buffers reduce allocations as the road streams in. Distant batches skip small decorative objects.

- `npm run physics` uses Zig 0.13.0 as a cross-compiler. Set `ZIG` to the executable path if needed. It compiles the C and C++ modules to WebAssembly, then regenerates `src/controls.generated.js` and `src/drive.generated.js`. The checked-in files let normal builds run without Zig. Physics substeps are at most 1/120 second. Each race owns a fixed block of WebAssembly memory shared with JS through typed views.
- `npm run model` regenerates all seven GLBs with Blender 4.3.2 on PATH and bakes the compact body indices with meshoptimizer. Run `node art/lod.mjs` after changing an individual model. Rebuild the HTML after asset or physics changes.
- `npm test` checks the models, driving dynamics, collisions, all 700 car and event combinations using a test-only controller that brakes before tight turns, and Chromium rendering. Run `node tests/championship.mjs --tilt` to exercise the analogue steering physics across the same combinations. Set `CHROME` if the executable differs from `/usr/bin/chromium`.
- `npm run tilt-test` uses simulated inputs to test landscape and portrait direction, calibration, saved controls, permission-independent fallback and sensor subscription changes. Test on a physical phone to measure real motion response.
- `node tests/response.mjs /path/to/v8` compares steering with a checkout of version 8.0. Omit the path to test just the current build.
- `node tests/map.mjs` checks 7,000 live and full map layouts across all 100 routes, including tightly packed rivals at the boundaries. `node tests/controls.mjs` checks the compiled input curves, simultaneous buttons, sensor fallback and direction changes.
- `npm run scenery-test` checks road shadows in all levels and renders the ten Classic regions at the camera positions in `tests/scenery.cjs`. Screenshots and `scenery.json` in `test-output/` record each view, draw calls, triangles and active textures.
- `node art/sky.mjs /path/to/domes` bakes the five upper hemispheres from the 2K RGBE downloads named by asset ID with the .hdr extension. `node art/ridges.mjs` computes the distant mountain normal and depth map. Both use ImageMagick 7. `node art/firs.cjs` rebuilds the two seasonal tree variants with @napi-rs/canvas 0.1.100. The original asphalt and cliff JPEGs are compressed to WebP at quality 89 and 88 for the runtime.
- `npm run stream-test` checks road coverage across eight routes up to level 100, restarts, distance-based detail reduction, the seven-section cache limit, smoke batching and a rendered nitro takedown.
- `npm run district-test` checks WebGL rendering in four settings and migration from 4.0, including personal times, steering angles and stars.
- The prebuilt street textures ship in `art/`. To regenerate them, install `@napi-rs/canvas@0.1.100` separately and run `node art/streets.cjs /path/to/photos` from the project root. The script lists the input files.
- `node tests/benchmark.mjs /path/to/v4` compares the median time for 120,000 simulation steps on each version’s own first route. It does not measure graphics or phone FPS.
- `npm run garage-test` checks rewards, migration, duplicate purchase prevention, capped tiers, abilities and a touch purchase in the browser build.
- `npm run stunt-test` checks all 2,398 ramps, landing rewards, rival clearance and both map modes on all routes. A controlled WebGL run checks brake drift, takedown timing, the slow-motion switch, the map settings, the speedometer and timer layout, time at the line, drift and stop, flip, skip, reduced motion and next level.
- `npm run mobile-test` checks manual launch, bottle collection, boost, simultaneous touch, steering slides, a wreck, rotation, pause and graphics budgets.
- `npm run interface-test` checks six landscape and four portrait sizes, manual and auto acceleration, swapped sides, button sizes from 78% to 120%, spacing, centered icons, background opacity, simultaneous holds, slides, cancellation, paint choices, stars, option sheets and silent taps with haptics.
- `npm run tour-test` checks the garage, stage selection, controls, layout editing and persistence. Screenshots go to `test-output/`.
- `node tests/sound.cjs` renders all seven cars offline and checks peaks, stereo, pause, takeoff, landing, gear changes, crashes, the finish and loop cleanup.
- `android/build.sh` builds and verifies `dist/Redline-Coast.apk`. Set `ANDROID_HOME` with SDK platform 35 and build tools 35.0.0 installed. Use JDK 17 or 21 and zip/unzip. Set `ECJ` to the Eclipse compiler JAR to use it instead of javac. The script creates an ignored local test key in `dist/`. Keep it private. Updating an installed APK requires the same signing key.

## Asset credits

Sky panoramas from Poly Haven are [CC0](https://polyhaven.com/license). The game uses [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky), [Evening Road 01 Pure Sky](https://polyhaven.com/a/evening_road_01_puresky), [Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky), [Kloofendal Overcast Pure Sky](https://polyhaven.com/a/kloofendal_overcast_puresky) and [Qwantani Night Pure Sky](https://polyhaven.com/a/qwantani_night_puresky).

Surface photos from Poly Haven are [CC0](https://polyhaven.com/license). The game uses [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Cliff Side](https://polyhaven.com/a/cliff_side), [Road Damaged Clean](https://polyhaven.com/a/road_damaged_clean), [Asphalt Snow](https://polyhaven.com/a/asphalt_snow), [Rock Face 03](https://polyhaven.com/a/rock_face_03) and [Red Bricks 04](https://polyhaven.com/a/red_bricks_04).

The building and landscape textures also use Poly Haven’s [Clay Roof Tiles 02](https://polyhaven.com/a/clay_roof_tiles_02), [Concrete Pavement](https://polyhaven.com/a/concrete_pavement), [Leafy Grass](https://polyhaven.com/a/leafy_grass), [White Plaster 02](https://polyhaven.com/a/white_plaster_02) and [Weathered Plank Siding](https://polyhaven.com/a/weathered_plank_siding) under CC0.

The [Freesound credits](art/audio/SOURCES.md) list the 13 CC0 clips added in 8.0, their creators, source links and cuts. The [18 new recordings in 14.0](art/audio/SOURCES.md#version-14-recordings) replace the earlier boost, impact and glass effects and add engine and terrain layers. The button sound stays out of the build.

Audio samples from OpenGameArt are [CC0](https://creativecommons.org/publicdomain/zero/1.0/) and converted to mono 24 kHz PCM for offline playback.

- [Racing car engine sound loops](https://opengameart.org/content/racing-car-engine-sound-loops) by domasx2, loops 0, 2 and 4 derived from public-domain car audio.
- [Car engine Start Up 02](https://opengameart.org/content/car-engine-start-up-02) by looneybits.
- [Crash Collision](https://opengameart.org/content/crash-collision) by qubodup.

The build includes Three.js, fflate, Barlow and Barlow Condensed with license notices in the generated HTML.
