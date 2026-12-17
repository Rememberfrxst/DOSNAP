// Return gravity projection along the display's short or long edge as it rotates.
const rad = Math.PI / 180
export function roll(beta, gamma, rotation) {
  const rot = rotation * rad
  const proj =
    Math.cos(beta * rad) * Math.sin(gamma * rad) * Math.cos(rot) +
    Math.sin(beta * rad) * Math.sin(rot)
  return Math.asin(Math.max(-1, Math.min(1, proj))) / rad
}
export function steering(angle, centre, range) {
  const diff = angle - centre
  const x = Math.min(1, Math.max(0, (Math.abs(diff) - 2) / (range - 2)))
  return Math.sign(diff) * x * (0.68 + 0.32 * x)
}
export function createTilt(prefs, save) {
  const native = window.CoastSteering
  let active = false,
    angle = null,
    centre = null,
    axis = 0,
    denied = false,
    rotation = null,
    preview = null
  const readOrientation = () =>
    window.screen.orientation?.angle ?? window.orientation ?? 0
  function measure(v) {
    if (!Number.isFinite(v) || Math.abs(v) > 90) {
      angle = null
      axis = 0
      return
    }
    angle = v
    if (centre === null) centre = prefs.centres?.[readOrientation()] ?? v
  }
  function onMove(e) {
    if (!active || e.beta == null || e.gamma == null) return
    measure(roll(e.beta, e.gamma, readOrientation()))
  }
  function reset() {
    centre = null
    axis = 0
    angle = null
  }
  function zero() {
    if (angle === null) return
    centre = angle
    axis = 0
    prefs.centres[readOrientation()] = centre
    save()
  }
  function sync() {
    const { mode, panel } = document.body.dataset
    const setup = panel === 'Settings' && !!document.getElementById('zeroTilt')
    const enable =
      prefs.steering === 'Tilt' &&
      !document.hidden &&
      (mode === 'run' || mode === 'count' || setup)
    if (enable !== active) {
      active = enable
      reset()
      if (native) native.enable(enable)
      else if (enable) window.addEventListener('deviceorientation', onMove)
      else window.removeEventListener('deviceorientation', onMove)
    }
    if (preview) clearInterval(preview)
    preview = null
    if (enable && setup) preview = setInterval(() => sample(0.05), 50)
    if (!enable) document.body.classList.remove('tilting')
  }
  async function permit() {
    try {
      if (
        !native &&
        typeof window.DeviceOrientationEvent?.requestPermission === 'function'
      )
        denied =
          (await window.DeviceOrientationEvent.requestPermission()) !==
          'granted'
    } catch {
      denied = true
    }
  }
  function sample(dt) {
    if (!active) return 0
    const current = readOrientation()
    if (rotation !== null && current !== rotation) reset()
    rotation = current
    if (native) measure(native.read())
    const ok = angle !== null && !denied
    const target = ok ? steering(angle, centre, prefs.range) : 0
    axis += (target - axis) * (1 - Math.exp(-dt * 15))
    if (Math.abs(axis) < 0.001) axis = 0
    const status = document.getElementById('tiltStatus')
    const value = ok
      ? Math.round(angle - centre) + '°'
      : 'No signal · use arrows'
    if (status)
      status.textContent = denied ? 'Motion denied · use arrows' : value
    const button = document.getElementById('recenter')
    const label = button.querySelector('span')
    const nextLabel = ok ? 'CENTER' : 'ARROWS'
    if (label.textContent !== nextLabel) label.textContent = nextLabel
    if (ok)
      button.querySelector('svg').style.transform =
        'rotate(' + axis * 110 + 'deg)'
    document.body.classList.toggle('tilting', ok)
    return ok ? axis : 0
  }
  document.getElementById('recenter').onclick = zero
  document.addEventListener('visibilitychange', sync)
  return { sync, sample, zero, permit }
}
