import assert from 'node:assert/strict'
import { Race, setStage } from '../src/race.js'
import { levels, models } from '../src/stages.js'
import { ImpactClock } from '../src/impact.js'

for (const id of [0, 30, 35]) {
  setStage(id)
  for (const [car] of models.entries()) {
    for (const axis of [-1, 1]) {
      const r = new Race(car)
      r.bots = []
      Object.assign(r, { v: 51, started: 1 })
      r.step(0.18, { brake: true })
      assert.ok(r.braking && !r.drift && !r.slideTime && r.v < 51)
      r.step(0.25, { brake: true, axis })
      assert.ok(r.drift && r.slideTime > 0 && r.driftMetres > 4)
      assert.ok((r.yaw - r.angle) * axis > 0.21)
      assert.ok(Math.abs(r.vx - Math.sin(r.angle) * r.v) < 0.5)
      r.step(0.09, { axis, gas: true })
      assert.ok(!r.braking && r.slideTime > 0)
      r.step(0.19, { axis: -axis, gas: true })
      assert.ok(!r.drift && !r.slideTime && Math.abs(r.slip) < 0.12)
    }
  }
}
setStage(0)
for (const [car] of models.entries()) {
  const r = new Race(car)
  for (const [i, b] of r.bots.entries()) {
    const other = models[(car + 1 + i) % models.length]
    for (const prop of ['top', 'drive', 'mass', 'grip'])
      assert.equal(b[prop], other[prop])
  }
  // Measure a full opening sector so an overtake or brief lift at a bend
  // does not count as a rival's maximum speed.
  const peak = r.bots.map(() => 0)
  for (let frame = 0; frame < 150; frame++) {
    r.step(0.1, { gas: true })
    r.bots.forEach((b, i) => {
      peak[i] = Math.max(peak[i], b.v / b.top)
      assert.ok(b.v <= b.top + 24)
    })
  }
  assert.ok(peak.every((v) => v > 0.84))
}
function traffic(s, gap, x, v) {
  const r = new Race()
  Object.assign(r, { s: s + gap, x, started: 1, v: 62 })
  r.bots.length = 1
  Object.assign(r.bots[0], { s, v, x: 0, base: 0 })
  r.step(1 / 60, { gas: true })
  return r
}
const pass = traffic(133, 17, 0, 81)
const rival = pass.bots[0]
assert.ok(rival.boost && rival.draft && Math.abs(rival.goal) > 2.1)
pass.step(0.88, { gas: true })
assert.ok(rival.s > pass.s && !pass.impacts && !pass.takedowns)
const straight = traffic(120, 12, 5, 95).bots[0]
const chase = traffic(120, 65, 5, 95).bots[0]
assert.ok(
  chase.boost && chase.pace > straight.pace + 10 && chase.v > straight.v,
)
const corner = traffic(510, 12, 5, 95).bots[0]
assert.ok(
  corner.braking && !straight.braking && corner.pace < straight.pace - 10,
)
for (const fps of [24, 30, 60, 90, 120]) {
  const clock = new ImpactClock()
  clock.start()
  let time = 0
  for (let n = 0; n < fps; n++) {
    if (n === 5) clock.start() // contact in a pile-up cannot extend the effect
    time += clock.step(1 / fps)
  }
  assert.ok(Math.abs(time - (1 - 0.68 * (0.32 + 0.48 / 2))) < 1e-9)
  assert.equal(clock.strength, 0)
  assert.equal(clock.step(0.08), 0.08)
  clock.reset()
  assert.equal(clock.step(0.04), 0.04)
}
let turning = 0
for (const level of levels) {
  let last = Math.atan(level.slope(0))
  for (let s = 5; s < level.length; s += 5) {
    const numeric = (level.center(s + 0.01) - level.center(s - 0.01)) / 0.02
    assert.ok(Math.abs(numeric - level.slope(s)) < 1e-6)
    const next = Math.atan(level.slope(s))
    turning += Math.abs(next - last)
    last = next
  }
}
assert.ok(turning > 650)
console.log(
  'Brake drifts, countersteering, rival pace, overtaking, corner braking, slow motion and road tangents passed',
)
