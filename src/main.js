import * as T from 'three'
import { Race, finish, clamp, heading, grade } from './race.js'
import { world, trackPos } from './world.js'
import { effects } from './effects.js'
import { cars, initPads } from './cars.js'

const $ = (id) => document.getElementById(id),
  body = document.body
const keys = {
  KeyW: 'gas',
  ArrowUp: 'gas',
  ArrowDown: 'brake',
  KeyS: 'brake',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'drift',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
}
const pressed = new Set(),
  touch = new Map()
const mobile = matchMedia('(pointer:coarse),(max-width:810px)')
let audio,
  engine,
  volume,
  filter,
  muted = false
function unlock() {
  if (!window.AudioContext || muted) return
  if (audio) {
    audio.resume()
    return
  }
  audio = new AudioContext()
  engine = audio.createOscillator()
  engine.type = 'sawtooth'
  volume = audio.createGain()
  volume.gain.value = 0
  filter = audio.createBiquadFilter()
  engine.connect(filter).connect(volume).connect(audio.destination)
  engine.start()
}
function beep(freq, length = 0.16) {
  if (!audio || muted) return
  const osc = audio.createOscillator(),
    amp = audio.createGain()
  osc.frequency.value = freq
  osc.connect(amp).connect(audio.destination)
  amp.gain.value = 0.12
  amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + length)
  osc.start()
  osc.stop(audio.currentTime + length)
}
function motor() {
  if (!audio) return
  const now = audio.currentTime,
    v = race.v
  engine.frequency.setTargetAtTime(44 + v * 0.87 + (v % 18) * 2.7, now, 0.05)
  filter.frequency.setTargetAtTime(
    220 + v * 6 + (race.boost ? 550 : 0),
    now,
    0.09,
  )
  volume.gain.setTargetAtTime(mode === 'run' && !muted ? 0.065 : 0, now, 0.045)
}
let mode = 'loading',
  race = new Race(),
  count = 3,
  best
try {
  best = Number(localStorage.redlineBest) || 0
} catch {}
function change(next) {
  mode = body.dataset.mode = next
  if (['pause', 'finish', 'menu'].includes(next)) {
    pressed.clear()
    touch.clear()
    document
      .querySelectorAll('.active')
      .forEach((b) => b.classList.remove('active'))
    $('impact').style.opacity = 0
  }
  motor()
}
function start() {
  unlock()
  race = new Race()
  count = 3
  change('count')
  beep(410)
}
function pause() {
  if (mode === 'pause') {
    change('run')
    return
  }
  if (mode !== 'run') return
  $('title').textContent = 'PAUSED'
  $('summary').textContent = ''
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
  const record = !best || race.time < best
  if (record) {
    best = race.time
    try {
      localStorage.redlineBest = best
    } catch {}
  }
  $('title').textContent = race.rank === 1 ? 'VICTORY' : 'FINISH'
  $('summary').textContent =
    'POSITION  ' +
    race.rank +
    ' / 5     •     ' +
    clock(race.time) +
    '\n' +
    (record ? 'NEW PERSONAL BEST' : 'BEST  ' + clock(best))
  $('resume').textContent = 'RACE AGAIN'
  change('finish')
  beep(880, 0.65)
}
$('start').onclick = $('restart').onclick = start
$('pause').onclick = pause
$('resume').onclick = () => (mode === 'finish' ? start() : pause())
$('home').onclick = () => {
  race = new Race()
  change('menu')
}
$('sound').onclick = () => {
  muted = !muted
  $('sound').classList.toggle('muted', muted)
  unlock()
  motor()
  beep(680)
}
if (!document.fullscreenEnabled) $('full').style.display = 'none'
$('full').onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : body.requestFullscreen().catch(() => {})
addEventListener('keydown', (e) => {
  if (e.code in keys) {
    e.preventDefault()
    pressed.add(e.code)
  }
  if (e.repeat) return
  if (e.code === 'Escape' || e.code === 'KeyP') pause()
  if (e.code === 'KeyR' && mode !== 'loading') start()
  if (e.code === 'Enter' && e.target.tagName !== 'BUTTON') {
    if (mode === 'menu' || mode === 'finish') start()
    else if (mode === 'pause') pause()
  }
})
addEventListener('keyup', (e) => pressed.delete(e.code))
addEventListener('blur', () => {
  pressed.clear()
  if (mode === 'run') pause()
})
for (const b of document.querySelectorAll('[data-key]')) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId)
    touch.set(e.pointerId, b.dataset.key)
    b.classList.add('active')
  }
  b.onlostpointercapture = (e) => {
    touch.delete(e.pointerId)
    b.classList.remove('active')
  }
  b.oncontextmenu = (e) => e.preventDefault()
}
function input() {
  const controls = {
    gas: mobile.matches,
    left: false,
    right: false,
    boost: false,
    brake: false,
    drift: false,
  }
  for (const code of pressed) controls[keys[code]] = true
  for (const key of touch.values()) controls[key] = true
  return controls
}
async function init() {
  const renderer = new T.WebGLRenderer({
    canvas: $('race'),
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(44, 1, 0.08, 1500)
  scene.add(new T.HemisphereLight(0xffecef, 0x967abb, 1.38))
  const sun = new T.DirectionalLight(0xffdfac, 2.37)
  sun.position.set(42, 24, -32)
  scene.add(sun)
  const rim = new T.DirectionalLight(0xffceb9, 1.72)
  rim.position.set(-19, 21, 18)
  scene.add(rim)
  const fx = effects(scene, cam)
  const scenery = world(scene),
    fleet = await cars(scene),
    pads = initPads(scene, race.pads)
  function resize() {
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        1.65,
        Math.sqrt(
          (mobile.matches ? 1400000 : 2800000) / (innerWidth * innerHeight),
        ),
      ),
    )
    renderer.setSize(innerWidth, innerHeight)
    cam.aspect = innerWidth / innerHeight
  }
  addEventListener('resize', resize)
  resize()
  change('menu')
  let last = performance.now(),
    t = 0,
    slow = 0,
    fast = 0
  function update(now) {
    const dt = clamp((now - last) / 1000, 0, 0.14)
    last = now
    if (mode === 'pause' || mode === 'finish') {
      renderer.render(scene, cam)
      return
    }
    // Lower internal resolution when the device misses its frame budget.
    if (mode === 'run') {
      slow = dt > 0.033 ? slow + 1 : 0
      fast = dt < 0.019 ? fast + 1 : 0
      const ratio = renderer.getPixelRatio()
      if (slow > 24 && ratio > 0.65) {
        renderer.setPixelRatio(Math.max(0.65, ratio * 0.8))
        slow = 0
      }
      if (fast > 150 && ratio < 1) {
        renderer.setPixelRatio(Math.min(1, ratio + 0.1))
        fast = 0
      }
    }
    const controls = input()
    t += dt
    if (mode === 'count') {
      let before = Math.ceil(count)
      count -= dt
      if (Math.ceil(count) < before) beep(count <= 0 ? 820 : 410)
      $('count').textContent = Math.ceil(count)
      if (count <= 0) change('run')
    } else if (mode === 'run') {
      const flash = race.flash,
        hit = race.hit
      const n = Math.ceil(dt * 120)
      for (let j = 0; j < n; j++) race.step(dt / n, controls)
      if (flash < race.flash) beep(1080, 0.3)
      if (hit < race.hit) beep(80, 0.38)
      if (race.s >= finish) finishRace()
    }
    motor()
    const { s, x, v, boost, drift, charge, rank, time, hit, flash, vx } = race
    const menu = mode === 'menu',
      portrait = cam.aspect <= 1
    fleet[0](race, dt, true, controls.brake || drift)
    race.bots.forEach((b, i) =>
      fleet[i + 1](b, dt, !menu && b.s > s - 12 && b.s < s + 295, false),
    )
    pads.children.forEach((m, i) => {
      const p = race.pads[i]
      m.visible = !menu && !p.used && p.s > s - 7 && p.s < s + 260
    })
    if (menu) {
      const angle = -heading(0) + 0.515 + 0.065 * Math.sin(t * 0.38)
      const radius = portrait ? 7.4 : Math.max(6.51, 11.24 / cam.aspect)
      cam.fov = portrait
        ? (2 * Math.atan(0.46 / cam.aspect) * 180) / Math.PI
        : 41
      cam.position.set(
        -Math.sin(angle) * radius,
        trackPos(0).y + 1.49 + 0.054 * Math.sin(t * 0.5),
        Math.cos(angle) * radius,
      )
      cam.lookAt(trackPos(0, 0, 0.92))
      cam.setViewOffset(
        innerWidth,
        innerHeight,
        portrait ? 0 : -innerWidth * 0.146,
        portrait ? -innerHeight * 0.187 : 0,
        innerWidth,
        innerHeight,
      )
    } else {
      cam.clearViewOffset()
      const target = (portrait ? 78 : 58) + v * 0.097 + (boost ? 9 : 0)
      cam.fov += (target - cam.fov) * (1 - Math.exp(-dt * 6))
      const chase = trackPos(
        s - 6.5 - (portrait ? 2 : 0),
        x * 0.91,
        3.05 + v * 0.004,
      )
      cam.position.copy(chase)
      cam.position.x += hit * (Math.random() - 0.5) * 0.4
      cam.lookAt(trackPos(s + 12, x * 0.82, 1.09))
      cam.rotateZ(-vx * 0.0029)
      $('pos').textContent = rank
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
                      ? 'HOLD W TO ACCELERATE'
                      : ''
      $('impact').style.opacity = hit * 1.44
    }
    cam.updateProjectionMatrix()
    fx(race, dt, mode === 'run')
    scenery(cam, s, t)
    renderer.render(scene, cam)
  }
  renderer.setAnimationLoop(update)
}
init().catch((e) => {
  console.error(e)
  document.querySelector('.loading').textContent =
    'Unable to start. Enable WebGL 2 and reload.'
})
