import { finishPose, finishCamera, confetti, duration } from './finish.js'
import { createMap } from './route-map.js'
import { createTilt } from './tilt.js'
import { menu as setupMenu, prefs, save, idLabel } from './menu.js'
import { Sound } from './audio.js'
import { passed, objective, stars } from './stages.js'
import { phone as mobile, display, touchControls } from './mobile.js'
import * as T from 'three'
import { Race, finish, clamp, heading, grade, setStage, stage } from './race.js'
import { world, trackPos, disposeTrack } from './world.js'
import { effects, trails } from './effects.js'
import { cars } from './cars.js'
import { initBottles } from './bottles.js'

const $ = (id) => document.getElementById(id),
  body = document.body
let resetClock = false,
  finale = 0
setStage(prefs.id)
const pressed = new Set(),
  touch = touchControls()
const sound = new Sound(prefs)
const tilt = createTilt(prefs, save)
const routeMap = createMap(prefs)
let mode = 'loading',
  race = new Race(prefs.car),
  count = 3,
  rotate = 0
let ui, loadTrack
function release() {
  pressed.clear()
  touch.clear()
}
function select(id) {
  prefs.id = id
  setStage(id)
  race = new Race(prefs.car)
  loadTrack()
  ui.refresh()
  save()
}
function change(next) {
  resetClock = true
  mode = body.dataset.mode = next
  tilt.sync()
  if (['pause', 'finish', 'menu', 'celebrate'].includes(next)) {
    pressed.clear()
    touch.clear()
    document
      .querySelectorAll('.active')
      .forEach((b) => b.classList.remove('active'))
    $('impact').style.opacity = 0
    $('surge').style.opacity = 0
  }
  sound.play(race, mode)
}
function start() {
  if (body.dataset.panel || mode === 'loading') return
  release()
  sound.open()
  race = new Race(prefs.car)
  count = 3
  change('count')
  sound.startCar()
  sound.beep(410)
}
function pause() {
  if (mode === 'pause') {
    sound.open()
    change('run')
    return
  }
  if (mode !== 'run') return
  $('title').textContent = 'PAUSED'
  $('overlay').querySelector('.tag').textContent = stage.name.toUpperCase()
  $('summary').textContent = stage.goal
  $('resume').textContent = 'RESUME'
  change('pause')
}
function clock(t) {
  return (
    Math.floor(t / 60) +
    ':' +
    (Math.floor(t) % 60).toString().padStart(2, '0') +
    '.' +
    String(Math.floor(t * 100) % 100).padStart(2, '0')
  )
}
function notice(r) {
  if (mode === 'count') return ''
  if (r.crash) return 'WRECK   /   RESET ' + r.crash.toFixed(1)
  if (r.koTimer) return 'TAKEDOWN  +100'
  if (r.flying) return 'AIR  ' + r.airTime.toFixed(2) + ' S'
  if (r.landing) return 'LANDING  +50'
  if (r.hit) return 'IMPACT'
  if (r.wall) return r.wall < 0 ? 'STEER RIGHT  ❯❯' : '❮❮  STEER LEFT'
  if (r.shield)
    return (
      'SHIELD   /   ' +
      (r.started
        ? r.shield.toFixed(1)
        : mobile.matches
          ? 'HOLD GAS'
          : 'ACCELERATE')
    )
  if (r.flash)
    return (
      ['NITRO', 'SUPER NITRO', 'REPAIR'][r.lastKind] +
      (r.chain > 1 ? '  ×' + r.chain : '')
    )
  if (r.nearMiss) return 'NEAR MISS'
  if (r.splitUntil > r.time) return 'GATE ' + r.sector + '   /   ' + r.split
  const ramp = stage.ramps[r.nextRamp]
  if (ramp && r.v > 6 && ramp.s - r.s < 142) {
    const dx = ramp.x - r.x
    return (
      'RAMP  ' +
      (Math.abs(dx) < ramp.width * 0.5 ? '↑' : dx > 0 ? '→' : '←') +
      '  ' +
      Math.ceil(ramp.s - r.s) +
      ' M'
    )
  }
  if (r.drift) return 'DRIFT'
  if (r.boost) return 'NITRO'
  if (r.v < 1)
    return mobile.matches
      ? prefs.auto
        ? 'RELEASE BRAKE'
        : 'HOLD GAS'
      : 'ACCELERATE'
  return r.time < 0.85 ? 'GO!' : ''
}
function finishRace() {
  const clear = passed(race),
    prev = prefs.records[stage.id]
  const best = !prev?.time || race.time < prev.time
  prefs.records[stage.id] = {
    clear: clear || !!prev?.clear,
    stars: Math.max(stars(race), prev?.stars || (prev?.clear ? 1 : 0)),
    points: Math.max(race.coins, prev?.points || 0),
    time: best ? race.time : prev.time,
  }
  save()
  $('overlay').querySelector('.tag').textContent =
    idLabel(stage.id) + ' / ' + stage.name.toUpperCase()
  $('title').textContent = clear ? 'CLEARED' : 'TRY AGAIN'
  $('summary').textContent =
    (clear ? '★'.repeat(stars(race)) + '   •   ' : '') +
    objective(race) +
    '  •  P' +
    race.rank +
    '\n' +
    clock(race.time) +
    '   •   ' +
    (best ? 'PERSONAL BEST' : 'BEST ' + clock(prev.time)) +
    '\n' +
    race.picked +
    ' BOTTLES   •   ' +
    race.coins +
    ' PTS   •   ' +
    race.crashes +
    ' WRECKS   •   ' +
    race.takedowns +
    ' KO   •   ' +
    race.jumps +
    ' JUMPS'
  $('resume').textContent = clear && stage.id < 49 ? 'NEXT LEVEL' : 'RACE AGAIN'
  finale = 0
  $('crossing').textContent =
    'P' + race.rank + ' / 5    •    ' + clock(race.time)
  change(
    matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'finish'
      : 'celebrate',
  )
  sound.beep(clear ? 880 : 240, 0.65)
}
function skipFinish() {
  if (mode === 'celebrate') change('finish')
}
$('skip').onclick = skipFinish
$('start').onclick = $('restart').onclick = start
$('pause').onclick = pause
$('resume').onclick = () => {
  if (mode === 'finish') {
    if (passed(race) && stage.id < 49) select(stage.id + 1)
    start()
  } else pause()
}
$('home').onclick = () => {
  race = new Race(prefs.car)
  change('menu')
}
$('sound').onclick = () => {
  prefs.mute = !prefs.mute
  save()
  ui?.refresh()
  sound.open()
  sound.levels()
  sound.beep(680)
}
if (
  !document.fullscreenEnabled ||
  location.href.startsWith('file:///android_asset/')
)
  $('full').style.display = 'none'
$('full').onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : body.requestFullscreen().catch(() => {})
addEventListener('keydown', (e) => {
  if (
    e.code.startsWith('Arrow') ||
    Object.values(prefs.keys).includes(e.code) ||
    e.code === 'ShiftRight'
  ) {
    e.preventDefault()
    pressed.add(e.code)
  }
  if (e.repeat) return
  if (mode === 'celebrate' && ['Escape', 'Enter', 'Space'].includes(e.code)) {
    e.preventDefault()
    skipFinish()
    return
  }
  if (e.code === 'Escape' || e.code === 'KeyP') pause()
  if (e.code === 'KeyR' && mode !== 'loading') start()
  if (e.code === 'Enter' && e.target.tagName !== 'BUTTON') {
    if (mode === 'menu') start()
    else if (mode === 'finish') $('resume').click()
    else if (mode === 'pause') pause()
  }
})
addEventListener('keyup', (e) => pressed.delete(e.code))
function suspend() {
  pressed.clear()
  touch.clear()
  if (mode === 'run') pause()
  if (mode === 'celebrate') skipFinish()
  if (mode === 'count') change('menu')
}
addEventListener('blur', suspend)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    suspend()
    sound.ctx?.suspend()
  }
})
addEventListener('pagehide', suspend)
addEventListener('orientationchange', () => touch.clear())
function input() {
  const controls = {
    gas: mobile.matches && prefs.auto,
    sensitivity: prefs.sensitivity / 100,
    assist: prefs.assist / 100,
    left: false,
    right: false,
    boost: false,
    brake: false,
    drift: false,
  }
  for (const [action, code] of Object.entries(prefs.keys))
    if (pressed.has(code)) controls[action] = true
  for (const [code, action] of Object.entries({
    ArrowUp: 'gas',
    ArrowDown: 'brake',
    ArrowLeft: 'left',
    ArrowRight: 'right',
  }))
    if (pressed.has(code)) controls[action] = true
  if (prefs.keys.boost === 'ShiftLeft' && pressed.has('ShiftRight'))
    controls.boost = true
  for (const key of touch.values()) controls[key] = true
  return controls
}
async function init() {
  const renderer = new T.WebGLRenderer({
    canvas: $('race'),
    antialias: !mobile.matches,
    alpha: false,
    powerPreference: mobile.matches ? 'default' : 'high-performance',
  })
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(44, 1, 0.08, 1500)
  const ambient = new T.HemisphereLight(0xffecef, 0x967abb, 1.38)
  scene.add(ambient)
  const sun = new T.DirectionalLight(0xffdfac, 2.37)
  sun.position.set(42, 24, -32)
  scene.add(sun)
  const rim = new T.DirectionalLight(0xffceb9, 1.72)
  rim.position.set(-19, 21, 18)
  scene.add(rim)
  const streamers = confetti(scene)
  const fx = effects(scene, cam),
    rubber = trails(scene)
  const fleet = await cars(scene)
  const bottles = initBottles(scene)
  let scenery, track
  loadTrack = () => {
    if (track) disposeTrack(track)
    track = new T.Group()
    scene.add(track)
    scenery = world(track)
    scene.fog = track.fog
    const dark = stage.sky === 'night',
      overcast = stage.sky === 'rain'
    sun.intensity = dark ? 0.45 : overcast ? 0.85 : 2.15
    sun.color.set(dark ? 0x819eff : overcast ? 0xccdcff : 0xffdfac)
    ambient.intensity = dark ? 0.67 : 1.37
    rim.intensity = dark ? 1.11 : 1.57
    rim.color.set(dark ? 0x87cefd : 0xffddd0)
  }
  loadTrack()
  ui = setupMenu({
    tilt,
    select,
    release,
    spin: (delta) => (rotate += delta),
    audio: () => {
      sound.open()
      sound.levels()
    },
  })
  const screenProfile = display(renderer, cam)
  const redraw = () => {
    if (mode === 'pause' || mode === 'finish') {
      cam.updateProjectionMatrix()
      renderer.render(scene, cam)
    }
  }
  addEventListener('resize', redraw)
  $('race').addEventListener('webglcontextlost', suspend)
  $('race').addEventListener('webglcontextrestored', redraw)
  change('menu')
  let last = performance.now(),
    t = 0,
    due = 0,
    lastMode = '',
    lastDraw = 0,
    lastHud = -1,
    heldFor = 0,
    lastDirection = 0
  // Reset the scheduler when returning from a suspended frame.
  addEventListener('focus', () => {
    last = performance.now()
    due = last
  })
  // Leave unchanged labels alone so the WebView can reuse their text nodes.
  function hudText(id, value) {
    const node = $(id)
    const text = String(value)
    if (node.textContent !== text) node.textContent = text
  }
  function update(now) {
    if (document.hidden || mode === 'pause' || mode === 'finish') return
    if (body.dataset.panel && body.dataset.panel !== 'Garage') return
    const quality = screenProfile.quality
    const fps = mode === 'menu' && mobile.matches ? 20 : quality.fps
    // Read tilt and step physics on every display callback. The draw budget
    // can stay at 30/60 even on a 90/120 Hz phone.
    const draw = lastMode !== mode || resetClock || now >= due - 1
    if (!draw && (mode !== 'run' || prefs.steering !== 'Tilt')) return
    if (lastMode !== mode || resetClock) {
      last = now
      due = lastDraw = now
      lastMode = mode
      resetClock = false
    }
    const period = 1000 / fps
    if (draw) due = Math.max(due + period, now + period * 0.5)
    const tick = clamp((now - last) / 1000, 0, 0.14)
    last = now
    const dt = clamp((now - lastDraw) / 1000, 0, 0.14)
    if (draw) lastDraw = now
    if (draw && mode === 'run') screenProfile.sample(dt)
    const controls = input()
    // Make brief digital taps precise while retaining full lock on a long hold.
    const direction = Number(controls.right) - Number(controls.left)
    heldFor = direction && direction === lastDirection ? heldFor + tick : 0
    lastDirection = direction
    controls.axis = direction * (0.48 + 0.52 * Math.min(1, heldFor / 0.24))
    const roll = tilt.sample(tick)
    if (!direction) controls.axis = roll
    controls.tilt = !direction && tilt.connected
    t += tick
    if (mode === 'count') {
      let before = Math.ceil(count)
      count -= dt
      if (Math.ceil(count) < before) sound.beep(count <= 0 ? 820 : 410)
      $('count').textContent = Math.ceil(count)
      if (count <= 0) change('run')
    } else if (mode === 'celebrate') {
      const before = finale
      finale = Math.min(duration, finale + tick)
      if (before < 0.24 && finale >= 0.24)
        sound.burst(410, 0.28, 0.7, false, 1260)
      if (before < 2.11 && finale >= 2.11) {
        sound.burst(155, 0.65, 0.4, false, 43)
        sound.burst(1550, 0.23, 0.17, true)
      }
    } else if (mode === 'run') {
      race.step(tick, controls)
      const gate = Math.floor((4 * race.s) / finish)
      if (gate > race.sector && gate < 4) {
        race.sector = gate
        race.split = clock(race.time)
        race.splitUntil = race.time + 1.25
        sound.beep(730, 0.26)
      }
      if (race.s >= finish) finishRace()
    }
    if (!draw && mode === 'run') return
    if (mode !== 'menu') sound.play(race, mode, controls)
    const show = mode === 'celebrate'
    const pose = show ? finishPose(race, finale) : race
    const { s, x, v, boost, drift, charge, rank, time, hit, flash, vx } = pose
    const menu = mode === 'menu',
      portrait = cam.aspect <= 1
    const showcase = body.dataset.panel === 'Garage'
    fleet[prefs.car](
      pose,
      dt,
      true,
      controls.brake || drift,
      0,
      prefs.paint[prefs.car] ?? undefined,
    )
    for (let j = 1; j < fleet.length; j++) {
      const i = (prefs.car + j) % fleet.length
      const b = race.bots[j - 1]
      fleet[i](
        b,
        dt,
        !!b && !menu && !show && b.s > s - 12 && b.s < s + 295,
        false,
        b ? b.s - s : 0,
      )
    }
    bottles(race, t, !menu && !show)
    streamers(race, show ? finale : 0)
    if (show) {
      finishCamera(cam, race, pose, finale, portrait)
    } else if (menu) {
      const angle =
        -heading(0) +
        (showcase
          ? rotate + 0.86 + 0.05 * Math.sin(t * 0.42)
          : 0.565 + 0.057 * Math.sin(t * 0.38))
      const radius = portrait ? 7.46 : Math.max(6.58, 11.68 / cam.aspect)
      cam.fov = portrait
        ? (2 * Math.atan(0.46 / cam.aspect) * 180) / Math.PI
        : 41
      cam.position.set(
        trackPos(0).x - Math.sin(angle) * radius,
        trackPos(0).y + (showcase ? 1.96 : 1.64) + 0.054 * Math.sin(t * 0.5),
        Math.cos(angle) * radius,
      )
      cam.lookAt(trackPos(0, 0, 0.92))
      cam.setViewOffset(
        innerWidth,
        innerHeight,
        portrait ? 0 : -innerWidth * 0.146,
        portrait ? -innerHeight * (showcase ? 0.231 : 0.168) : 0,
        innerWidth,
        innerHeight,
      )
    } else {
      cam.clearViewOffset()
      const ko =
        race.koTimer && !race.crash
          ? Math.sin(Math.PI * (1 - race.koTimer / 1.18) ** 0.58)
          : 0
      const hood = prefs.camera === 'Hood' && !race.crash,
        far = prefs.camera === 'Far' || race.crash
      const target =
        (portrait ? 78 : hood ? 72 : 58) +
        v * 0.097 +
        (boost ? 9 : 0) +
        ko * 6 +
        race.lift * 1.2
      cam.fov += (target - cam.fov) * (1 - Math.exp(-dt * 6))
      const chase = trackPos(
        s - (far ? 9.6 : 7.52) - ko * 3.8 - (portrait ? 2 : 0),
        clamp(x * 0.97 - Math.sin(race.angle) * 3.1, -9.83, 9.83),
        (far ? 4.55 : 3.04) + v * 0.004 + ko * 0.81 + race.lift * 0.72,
      )
      cam.position.copy(chase)
      cam.position.x += hit * (Math.random() - 0.5) * 0.62
      cam.position.y +=
        hit * (Math.random() - 0.5) * 0.47 +
        Math.sin(race.travel * 1.8) * v * 0.0002
      cam.lookAt(
        trackPos(
          s + 12,
          x * 0.94 + clamp(Math.sin(race.angle) * 7, -3.75, 3.75),
          0.76 + race.lift * 0.56,
        ),
      )
      if (hood) {
        cam.position.copy(trackPos(s + 1.22, x, 1.39 + race.lift))
        cam.lookAt(
          trackPos(
            s + 23,
            x + race.yaw * 9,
            0.1 + race.lift * 0.83 + race.incline * 12,
          ),
        )
      }
      if (race.landing)
        cam.position.y -=
          Math.sin((0.74 - race.landing) * 31) *
          0.28 *
          Math.exp(-(0.74 - race.landing) * 8)
      cam.rotateZ(-vx * 0.0022 + hit * 0.06 * Math.sin(time * 42))
      if (
        now - lastHud > (time === 0 ? 120 : 50) ||
        mode === 'finish' ||
        resetClock
      ) {
        lastHud = now
        routeMap(race, now)
        hudText('posLabel', 'POS')
        hudText('pos', rank)
        hudText('field', ' / 5')
        hudText('objective', objective(race))
        const metres = stage.metresLeft(s)
        const remaining =
          metres < 1000
            ? Math.ceil(metres) + ' M'
            : (metres / 1000).toFixed(2) + ' KM'
        hudText('gear', 'G' + race.gear + '  ·  ' + remaining + ' LEFT')
        hudText('time', clock(time))
        hudText(
          'speed',
          Math.round(v * 3.6)
            .toString()
            .padStart(3, '0'),
        )
        $('nitro').style.width = charge + '%'
        $('bar').style.width = (1 - metres / (stage.km * 1000)) * 100 + '%'
        $('health').style.width = race.integrity + '%'
        $('health').style.background =
          race.integrity < 40 ? '#ff5a32' : 'var(--acid)'
        hudText('items', '⚡ ' + race.picked + '   ·   ' + race.coins + ' PTS')
        hudText('status', 'BODY ' + Math.ceil(race.integrity) + '%')
        const turn = heading(s) - heading(s + 28 + v * 0.67)
        hudText(
          'direction',
          mode === 'run' &&
            v > 12 &&
            Math.abs(turn) > 0.048 &&
            !race.crash &&
            !race.wall
            ? turn < 0
              ? '❮❮  LEFT'
              : 'RIGHT  ❯❯'
            : '',
        )
        hudText('notice', notice(race))
        $('notice').classList.toggle('ko', !!race.koTimer && !race.crash)
        $('impact').style.opacity = Math.min(1, hit * 1.38)
        $('surge').style.opacity =
          mode === 'run' ? (boost ? 0.63 : flash * 0.5) : 0
      }
    }
    cam.updateProjectionMatrix()
    fx(race, dt, mode === 'run')
    rubber(race, mode === 'run')
    scenery(cam, s, t, quality.distance, pose)
    renderer.render(scene, cam)
    if (show && finale >= duration) change('finish')
  }
  renderer.setAnimationLoop(update)
}
init().catch((e) => {
  console.error(e)
  document.querySelector('.loading').textContent =
    'Unable to start. Enable WebGL 2 and reload.'
})
