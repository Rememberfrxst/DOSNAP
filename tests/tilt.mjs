import assert from 'node:assert/strict'
import { roll, steering, tiltAxis } from '../src/tilt.js'
for (const [beta, gamma, rotation] of [
  [0, 20, 0],
  [20, 44, 90],
  [0, -20, 180],
  [-20, 41, 270],
  [-20, 3, -90],
]) {
  assert.ok(Math.abs(roll(beta, gamma, rotation) - 20) < 1e-6)
  assert.ok(Math.abs(roll(-beta, -gamma, rotation) + 20) < 1e-6)
}
assert.equal(steering(5.75, 5, 22), 0)
assert.equal(steering(27, 5, 22), 1)
assert.equal(steering(-40, 5, 22), -1)
assert.ok(steering(11, 0, 14) > steering(11, 0, 32))
console.log(
  'Portrait and both landscape directions, dead zone, calibration and range passed',
)

assert.equal(tiltAxis(1, -1, 1 / 120, 'Direct'), -1)
const balanced = tiltAxis(0, 1, 1 / 60, 'Balanced')
const smooth = tiltAxis(0, 1, 1 / 60, 'Smooth')
assert.ok(smooth > 0 && balanced > smooth && balanced < 1)
assert.ok(steering(5, 0, 15) > 0.25)
