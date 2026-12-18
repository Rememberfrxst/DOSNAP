import { binary } from './controls.generated.js'

// Pure C curves run in both the phone and browser builds.
const module = new WebAssembly.Module(
  Uint8Array.from(atob(binary), (c) => c.charCodeAt(0)),
)
export const { steering, buttonAxis } = new WebAssembly.Instance(module).exports
export const defaultRange = 9

const arrows = {
  ArrowUp: 'gas',
  ArrowDown: 'brake',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

// Resolve all input sources once per simulation tick. Reuse the snapshot so
// even a 120 Hz display needs no array allocations on the hot path.
export function drivingInput(prefs, pressed, touch, tilt, mobile) {
  const controls = {}
  let heldFor = 0,
    lastDirection = 0
  function reset() {
    lastDirection = heldFor = 0
    pressed.clear()
    touch.clear()
  }
  function sample(dt) {
    controls.gas = mobile.matches && prefs.auto
    controls.left = controls.right = false
    controls.brake = controls.drift = controls.boost = false
    controls.sensitivity = prefs.sensitivity / 100
    controls.assist = prefs.assist / 100
    for (const action in prefs.keys)
      if (pressed.has(prefs.keys[action])) controls[action] = true
    for (const code in arrows)
      if (pressed.has(code)) controls[arrows[code]] = true
    if (prefs.keys.boost === 'ShiftLeft' && pressed.has('ShiftRight'))
      controls.boost = true
    for (const key of touch.values()) if (key) controls[key] = true
    const direction = Number(controls.right) - Number(controls.left)
    heldFor = direction && direction === lastDirection ? heldFor + dt : 0
    lastDirection = direction
    const axis = tilt.sample(dt)
    // Simultaneous left and right cancel each other and override tilt.
    controls.tilt = !controls.left && !controls.right && tilt.connected
    controls.axis = controls.tilt ? axis : buttonAxis(direction, heldFor)
    return controls
  }
  return { sample, reset }
}
