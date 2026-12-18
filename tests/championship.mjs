import assert from 'node:assert/strict'
import {
  Race,
  finish,
  setStage,
  stage,
  center,
  bend,
  slope,
  clamp,
} from '../src/race.js'
import { levels, models, passed } from '../src/stages.js'
assert.equal(levels.length, 100)
assert.equal(new Set(levels.map((l) => l.course)).size, 100)
assert.equal(models.length, 7)
const signatures = new Set()
const tilt = process.argv.includes('--tilt')
let wins = 0,
  failures = []
// Test-only controller. Aim for the next bottle or a changing line on drift runs.
// No writes to race state or to the steering model.
function driver(r) {
  const drift = stage.kind === 2
  const bottle = r.bottles.find((p) => p.s > r.s)
  const target = drift
    ? Math.sin(r.time * 1.7) * 4.2
    : stage.kind === 3
      ? bottle?.x || 0
      : 0
  const slide = drift && r.v > 20 && r.time % 2 < 0.78
  const curvature = bend(r.s + r.v * 0.1) / Math.hypot(1, slope(r.s))
  const angle = Math.atan((target - r.x) / Math.max(12, r.v * 0.49))
  const yawRate = -curvature * r.v + (angle - r.angle) * 4.1
  // Look ahead for the highest yaw demand. Carry a short brake slide into
  // the switchback if the turn needs more grip than the car has at speed.
  const roadGrip = r.car.grip * stage.surface
  const available =
    (1.26 * roadGrip * (1 + Math.min(0.22, 0.000017 * r.v * r.v))) /
    (1 + 0.011 * r.v)
  let peak = Math.abs(curvature)
  if (r.v > 68 && !drift)
    for (const step of [0.34, 0.65, 1.01]) {
      const pos = r.s + r.v * step
      peak = Math.max(peak, Math.abs(bend(pos)) / Math.hypot(1, slope(pos)))
    }
  const brake = !drift && r.v > 68 && peak * r.v > available * 0.94 && !r.flying
  const axis = clamp(yawRate / available, -1, 1)
  return {
    axis,
    tilt,
    gas: !brake,
    brake,
    boost:
      r.charge > 10 &&
      !drift &&
      !brake &&
      !r.drift &&
      peak * r.v < available * 0.81,
    drift: slide,
  }
}
for (let id = 0; id < levels.length; id++) {
  setStage(id)
  const metres = id < 50 ? 2600 + 150 * id : 10400 + 400 * (id - 50)
  assert.equal(stage.sectors, id < 50 ? 4 : 10)
  for (let i = 1; i < stage.sectors; i++) {
    const gate = (finish * i) / stage.sectors
    assert.ok(stage.ramps.every((r) => gate < r.s - 46 || gate > r.s + 185))
  }
  assert.equal(stage.km, metres / 1000)
  let measured = 0
  for (let s = 0; s < finish; s++) {
    const end = Math.min(s + 1, finish)
    measured += Math.hypot(
      end - s,
      center(end) - center(s),
      stage.height(end) - stage.height(s),
    )
    if (s % 17 === 0)
      assert.ok(Math.abs(metres - measured - stage.metresLeft(end)) < 1)
  }
  assert.ok(Math.abs(metres - measured) < 0.1)
  assert.equal(stage.metresLeft(finish), 0)
  signatures.add([center(0), center(160), center(850), finish].join('/'))
  for (let car = 0; car < models.length; car++) {
    const r = new Race(car)
    assert.equal(passed(r), false)
    assert.ok(r.bottles.every((p) => p.s < finish && Math.abs(p.x) < 8))
    assert.ok(finish - r.bottles.at(-1).s < 194)
    let maxGear = 0
    while (r.s < finish && r.time < Math.max(210, metres / 36)) {
      r.step(1 / 60, driver(r))
      maxGear = Math.max(maxGear, r.gear)
      assert.ok(r.charge >= 0 && r.charge <= 100 && Math.abs(r.x) <= 9.2)
      assert.ok(Number.isFinite(r.v + r.x + r.rpm + r.yaw))
    }
    if (!passed(r))
      failures.push([
        id + 1,
        car,
        r.time.toFixed(1),
        r.rank,
        r.picked,
        Math.floor(r.driftMetres),
        r.crashes,
      ])
    else wins++
    assert.ok(r.s >= finish && maxGear >= 3)
    r.time = 1000
    r.picked = 0
    r.driftMetres = 0
    r.rank = 5
    assert.equal(passed(r), false)
  }
}
assert.equal(signatures.size, levels.length)
console.log(wins, 'clears. Failed runs', failures.length, failures.slice(0, 10))
assert.equal(failures.length, 0)
