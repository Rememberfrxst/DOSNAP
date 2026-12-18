import assert from 'node:assert/strict'
import { Race, setStage, heading } from '../src/race.js'
import { models, levels, stars } from '../src/stages.js'

function advance(r, seconds, controls = {}) {
  for (let i = 0; i < Math.round(seconds * 60); i++) r.step(1 / 60, controls)
}
for (const { id } of levels) {
  setStage(id)
  for (let car = 0; car < models.length; car++) {
    const r = new Race(car)
    r.step(1)
    r.step(0.3, { boost: true, left: true })
    r.step(0.3, { drift: true, right: true })
    assert.deepEqual(
      [r.x, r.s, r.v, r.angle, r.steer, r.time],
      [0, 0, 0, 0, 0, 0],
    )
    assert.equal(r.bots.length, 4)
    assert.equal(r.bots[0].s, 11)
    advance(r, 0.5, { gas: true })
    assert.ok(r.bots.every((b) => b.v > 0))
  }
}
setStage(0)
const launch = new Race()
launch.bots = []
for (let i = 0; i < 360 && launch.v * 3.6 < 100; i++)
  launch.step(1 / 120, { gas: true })
assert.ok(launch.v * 3.6 >= 100 && launch.time < 2.15)
console.log('Falken R6, no boost, 0–100 km/h in', launch.time.toFixed(2), 's')
const r = new Race()
r.bots = []
advance(r, 3.6, { gas: true })
assert.ok(r.v > 33 && r.gear >= 3 && r.picked === 1)
assert.ok(Math.abs(heading(r.s) - r.angle - heading(0)) < 0.0001)
assert.ok(Math.abs(r.x) < 0.4)
advance(r, 0.21, { gas: true, drift: true, right: true })
assert.ok(r.drift && r.steer > 0 && r.slip > 0 && r.driftMetres > 0)
advance(r, 4, { brake: true })
assert.equal(r.v, 0)
const resting = r.s
advance(r, 1)
assert.equal(r.s, resting)
const wall = new Race()
wall.bots = []
Object.assign(wall, { x: 9.09, angle: 0.53, v: 75 })
wall.step(1 / 60, { gas: true })
assert.ok(
  wall.hit &&
    wall.crash &&
    wall.spin === 1 &&
    wall.integrity < 100 &&
    wall.impacts === 1,
)
advance(wall, 1.7)
assert.ok(wall.shield && wall.crashes === 1)
assert.deepEqual(
  [wall.s > 0, wall.v, wall.x, wall.angle, wall.integrity],
  [true, 0, 0, 0, 100],
)
const scrape = new Race()
scrape.bots = []
Object.assign(scrape, { x: -9.19, angle: -0.14, v: 34 })
scrape.step(1 / 60, { gas: true })
assert.ok(
  scrape.hit &&
    scrape.integrity < 100 &&
    !scrape.crash &&
    scrape.wall === -1 &&
    scrape.angle < 0,
)
function opponent(x, z, angle, v, rivalSpeed, boost = false) {
  const t = new Race()
  Object.assign(t, { x, angle, v })
  t.bots.length = 1
  Object.assign(t.bots[0], { s: z, x: 0, base: 0, v: rivalSpeed })
  t.step(1 / 120, { gas: true, boost })
  return t
}
const side = opponent(-2, 0.42, 0.12, 45, 45)
assert.ok(side.impacts && side.impactFront === 0 && side.x < -2)
const rear = opponent(0, 4.58, 0, 48, 36)
assert.ok(rear.impactFront === 1 && rear.v < 48 && rear.bots[0].v > 36)
const heavy = opponent(0, 4.6, 0, 83, 25)
assert.ok(!heavy.crashes && heavy.bots[0].stun && heavy.bots[0].tumble)
assert.ok(
  heavy.takedowns === 1 &&
    heavy.coins === 100 &&
    heavy.charge > 66 &&
    heavy.rank === 1,
)
advance(heavy, 0.56, { gas: true })
assert.ok(Math.abs(heavy.bots[0].x) > 2 && heavy.bots[0].stun > 1)
advance(heavy, 1.65, { gas: true })
assert.equal(heavy.takedowns, 1)
assert.ok(heavy.bots[0].recovery > 0 && !heavy.bots[0].stun)
advance(heavy, 1.5, { gas: true })
assert.ok(heavy.bots[0].v > 10 && !heavy.bots[0].recovery)
const boosted = opponent(0, 4.55, 0, 52, 48, true)
assert.equal(boosted.takedowns, 1)
const sideRam = opponent(-2, 0.5, 0.24, 49, 46)
assert.equal(sideRam.takedowns, 1)
const rearEnded = opponent(0, -4.55, 0, 28, 67)
assert.ok(rearEnded.crash && !rearEnded.takedowns)
assert.ok(!rear.takedowns && !side.takedowns)
const near = opponent(-2.58, 0.01, 0, 48, 35)
assert.ok(!near.impacts && near.nearMiss && near.charge > 50)
for (const [kind, charge] of [
  [0, 36],
  [1, 65],
  [2, 18],
]) {
  const t = new Race()
  t.bots = []
  Object.assign(t, { s: 47.9, charge: 10, integrity: 51, v: 44 })
  t.bottles[0].kind = kind
  t.step(1 / 60, { gas: true })
  assert.equal(t.picked, 1)
  assert.equal(t.integrity, kind === 2 ? 89 : 51)
  assert.ok(Math.abs(t.charge - 10 - charge) < 0.1)
  assert.ok(t.bottles[0].used && t.flash && t.coins)
  t.s = 47.9
  t.step(1 / 60, { gas: true })
  assert.equal(t.picked, 1)
}
const boost = new Race()
boost.bots = []
advance(boost, 1.7, { gas: true, boost: true })
assert.ok(boost.v > 38 && boost.boost && boost.charge < 21)
boost.s = boost.stage.length
boost.rank = 1
assert.equal(stars(boost), 2)
boost.picked = 10
assert.equal(stars(boost), 3)
const end = boost.time
boost.step(1, { gas: true })
assert.equal(boost.time, end)
console.log(
  '700 stationary grids, steering, gears, drift, braking, impacts, recovery, boosts, pickups and stars passed',
)
const rail = new Race()
rail.bots = []
Object.assign(rail, { x: 9.19, angle: 0.1, v: 39 })
advance(rail, 0.5, { gas: true })
assert.equal(rail.wall, 1)
assert.ok(rail.v < 39 && rail.angle > 0)
advance(rail, 0.45, { gas: true, left: true })
assert.ok(!rail.wall && rail.x < 9)
const noSteer = new Race()
while (noSteer.s < noSteer.stage.length && noSteer.time < 100)
  noSteer.step(0.05, { gas: true })
assert.ok(noSteer.impacts > 0 && stars(noSteer) === 0)
console.log(
  'Wall friction, driver-controlled recovery and throttle-only regression passed',
)
