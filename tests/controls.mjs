import assert from 'node:assert/strict'
import {
  drivingInput,
  defaultRange,
  steering,
  buttonAxis,
} from '../src/controls.js'
import { Race } from '../src/race.js'

assert.equal(defaultRange, 9)
for (const range of [6, defaultRange, 15, 42]) {
  let prev = 0
  for (let i = 0; i <= 500; i++) {
    const d = i / 10
    const value = steering(d, 0, range)
    assert.ok(value >= prev && value <= 1)
    assert.equal(value + steering(-d, 0, range), 0)
    if (d <= 0.75) assert.equal(value, 0)
    if (d >= range) assert.equal(value, 1)
    prev = value
  }
}
assert.ok(steering(5, 0, defaultRange) > 0.56)
const prefs = {
  keys: { gas: 'KeyW', left: 'KeyJ', right: 'KeyL', boost: 'ShiftLeft' },
  assist: 74,
  sensitivity: 100,
}
const pressed = new Set()
const touch = new Set()
const axis = 0.56
const tilt = { connected: true, sample: () => axis }
const input = drivingInput(prefs, pressed, touch, tilt, { matches: true })
const sample = () => input.sample(1 / 120)
assert.equal(sample().axis, 0.56)
pressed.add('KeyJ')
touch.add('gas')
pressed.add('ShiftRight')
const tap = sample()
assert.ok(tap.gas && tap.boost && !tap.tilt)
assert.equal(tap.axis, buttonAxis(-1, 0))
for (let i = 0; i < 18; i++) sample()
assert.equal(sample().axis, -1)
touch.add('right')
assert.equal(sample().axis, 0)
pressed.delete('KeyJ')
assert.equal(sample().axis, 0.56)
input.reset()
tilt.connected = false
assert.ok(!sample().gas && !sample().boost && sample().axis === 0)
pressed.add('ArrowUp')
pressed.add('ArrowLeft')
const race = new Race()
race.v = 42
for (let i = 0; i < 18; i++) race.step(1 / 120, sample())
assert.ok(race.rate < 0)
pressed.delete('ArrowLeft')
pressed.add('ArrowRight')
let ticks = 0
while (race.rate <= 0 && ticks < 20) {
  race.step(1 / 120, sample())
  ticks++
}
assert.ok(ticks <= 12)
console.log(
  'C curves, touch, keyboard, tilt override and fallback passed. Button reversal crossed zero at',
  ticks,
  'ticks of 120 Hz',
)
