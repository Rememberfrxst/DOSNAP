import { menu as setupMenu, prefs, save, idLabel } from './menu.js'
import { Sound } from './audio.js'
import { passed, objective, levels } from './stages.js'
import { phone as mobile, display, touchControls } from './mobile.js'
import * as T from 'three'
import { Race, finish, clamp, heading, grade, setStage, stage } from './race.js'
import { world, trackPos, disposeTrack } from './world.js'
import { effects, trails } from './effects.js'
import { cars, initPads } from './cars.js'

const $ = (id) => document.getElementById(id),
  body = document.body
let resetClock = false
setStage(prefs.id)
const pressed = new Set(),
  touch = touchControls()
const sound = new Sound(prefs)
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
  if (['pause', 'finish', 'menu'].includes(next)) {
    pressed.clear()
    touch.clear()
    document
      .querySelectorAll('.active')
      .forEach((b) => b.classList.remove('active'))
    $('impact').style.opacity = 0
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
function finishRace() {
  const clear = passed(race),
    prev = prefs.records[stage.id]
  const best = !prev || race.time < prev.time
  prefs.records[stage.id] = {
    clear: clear || !!prev?.clear,
    time: best ? race.time : prev.time,
  }
  save()
  $('overlay').querySelector('.tag').textContent =
    idLabel(stage.id) + ' / ' + stage.name.toUpperCase()
  $('title').textContent = clear ? 'CLEARED' : 'TRY AGAIN'
  $('summary').textContent =
    objective(race) +
    (stage.solo ? '' : '  •  P' + race.rank) +
    '\n' +
    clock(race.time) +
    '   •   ' +
    (best ? 'PERSONAL BEST' : 'BEST ' + clock(prev.time))
  $('resume').textContent = clear && stage.id < 49 ? 'NEXT LEVEL' : 'RACE AGAIN'
  change('finish')
  sound.beep(clear ? 880 : 240, 0.65)
}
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
  const fx = effects(scene, cam),
    rubber = trails(scene)
  const fleet = await cars(scene)
  let scenery, pads, track
  loadTrack = () => {
    if (track) disposeTrack(track)
    if (pads) {
      pads.removeFromParent()
      for (const p of pads.children) {
        p.material.dispose()
        p.geometry.dispose()
      }
    }
    track = new T.Group()
    scene.add(track)
    scenery = world(track)
    scene.fog = track.fog
    pads = initPads(scene, race.pads)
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
    lastHud = -1
  // Reset the scheduler when returning from a suspended frame.
  addEventListener('focus', () => {
    last = performance.now()
    due = last
  })
  function update(now) {
    if (document.hidden || mode === 'pause' || mode === 'finish') return
    if (body.dataset.panel && body.dataset.panel !== 'Garage') return
    const quality = screenProfile.quality
    const fps = mode === 'menu' && mobile.matches ? 20 : quality.fps
    if (lastMode === mode && now < due - 1) return
    if (lastMode !== mode || resetClock) {
      last = now
      due = now
      lastMode = mode
      resetClock = false
    }
    const period = 1000 / fps
    due = Math.max(due + period, now + period * 0.5)
    const dt = clamp((now - last) / 1000, 0, 0.14)
    last = now
    if (mode === 'run') screenProfile.sample(dt)
    const controls = input()
    t += dt
    if (mode === 'count') {
      let before = Math.ceil(count)
      count -= dt
      if (Math.ceil(count) < before) sound.beep(count <= 0 ? 820 : 410)
      $('count').textContent = Math.ceil(count)
      if (count <= 0) change('run')
    } else if (mode === 'run') {
      const n = Math.ceil(dt * 120)
      for (let j = 0; j < n; j++) race.step(dt / n, controls)
      if (race.s >= finish) finishRace()
    }
    if (mode !== 'menu') sound.play(race, mode, controls)
    const { s, x, v, boost, drift, charge, rank, time, hit, flash, vx } = race
    const menu = mode === 'menu',
      portrait = cam.aspect <= 1
    const showcase = body.dataset.panel === 'Garage'
    fleet[prefs.car](
      race,
      dt,
      true,
      controls.brake || drift,
      0,
      prefs.paint[prefs.car] ?? undefined,
    )
    let bot = 0
    for (let i = 0; i < fleet.length; i++) {
      if (i === prefs.car) continue
      const b = race.bots[bot++]
      fleet[i](
        b,
        dt,
        !!b && !menu && b.s > s - 12 && b.s < s + 295,
        false,
        b ? b.s - s : 0,
      )
    }
    pads.children.forEach((m, i) => {
      const p = race.pads[i]
      m.visible = !menu && !p.used && p.s > s - 7 && p.s < s + 260
    })
    if (menu) {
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
      const hood = prefs.camera === 'Hood',
        far = prefs.camera === 'Far'
      const target =
        (portrait ? 78 : hood ? 72 : 58) + v * 0.097 + (boost ? 9 : 0)
      cam.fov += (target - cam.fov) * (1 - Math.exp(-dt * 6))
      const chase = trackPos(
        s - (far ? 9 : 6.75) - (portrait ? 2 : 0),
        x * 0.91,
        (far ? 4.55 : 3.04) + v * 0.004,
      )
      cam.position.copy(chase)
      cam.position.x += hit * (Math.random() - 0.5) * 0.4
      cam.lookAt(trackPos(s + 12, x * 0.82, 1.09))
      if (hood) {
        cam.position.copy(trackPos(s + 1.22, x, 1.39))
        cam.lookAt(trackPos(s + 23, x + race.yaw * 9, 0.1))
      }
      cam.rotateZ(-vx * 0.0029)
      if (now - lastHud > 45 || mode === 'finish' || time === 0) {
        lastHud = now
        $('posLabel').textContent = stage.solo ? 'LEVEL' : 'POS'
        $('pos').textContent = stage.solo ? idLabel(stage.id) : rank
        $('field').textContent = stage.solo ? '' : ' / 5'
        $('objective').textContent = objective(race)
        $('gear').textContent =
          'G' + race.gear + '  ·  ' + Math.round(race.rpm / 100) * 100 + ' RPM'
        $('time').textContent = clock(time)
        $('speed').textContent = Math.round(v * 3.6)
          .toString()
          .padStart(3, '0')
        $('nitro').style.width = charge + '%'
        $('bar').style.width = (s / finish) * 100 + '%'
        $('notice').textContent =
          mode === 'count'
            ? ''
            : time < 0.8
              ? 'GO!'
              : flash
                ? 'NITRO +36'
                : hit
                  ? 'IMPACT'
                  : drift
                    ? 'DRIFT'
                    : boost
                      ? 'NITRO'
                      : v < 1
                        ? mobile.matches
                          ? prefs.auto
                            ? 'RELEASE BRAKE'
                            : 'HOLD GAS'
                          : 'ACCELERATE'
                        : ''
        $('impact').style.opacity = hit * 1.44
      }
    }
    cam.updateProjectionMatrix()
    fx(race, dt, mode === 'run')
    rubber(race, mode === 'run')
    scenery(cam, s, t, quality.distance, race)
    renderer.render(scene, cam)
  }
  renderer.setAnimationLoop(update)
}
init().catch((e) => {
  console.error(e)
  document.querySelector('.loading').textContent =
    'Unable to start. Enable WebGL 2 and reload.'
})
