import assert from 'node:assert/strict'
import { Race, setStage, stage } from '../src/race.js'
import { levels } from '../src/stages.js'
import { navigation } from '../src/route-map.js'

function approach(deck, speed, lane = deck.x) {
  const car = new Race()
  car.bots = []
  car.bottles = []
  return Object.assign(car, { s: deck.s - 8, x: lane, v: speed, charge: 10 })
}

let count = 0
for (const course of levels) {
  setStage(course.id)
  assert.ok(course.ramps.length >= 4)
  for (const [i, deck] of course.ramps.entries()) {
    const id = 'stage ' + (course.id + 1) + ', ramp ' + (i + 1)
    assert.ok(deck.s + 200 < course.length, id)
    assert.ok(!i || deck.s - course.ramps[i - 1].s >= 340, id)
    const car = approach(deck, 41)
    car.step(0.1, { gas: true })
    assert.ok(car.lift > 0 && !car.flying, id)
    car.step(0.18, { gas: true })
    assert.ok(car.flying && car.lift > deck.rise, id)
    for (let j = 0; j < 180 && car.flying; j++) car.step(1 / 120, { gas: true })
    assert.equal(car.lift, 0, id)
    assert.equal(car.jumps, 1, id)
    assert.ok(car.landing > 0, id)
    assert.equal(car.coins, 50, id)
    assert.ok(car.charge >= 22 && car.charge < 24, id)
    assert.equal(car.impacts, 0, id)
    const bypass = approach(deck, 48, deck.x >= 0 ? -5 : 5)
    bypass.step(0.35, { gas: true })
    assert.ok(!bypass.flying && !bypass.lift && !bypass.jumps, id)
    count++
  }

  const r = new Race()
  r.s = course.length / 2
  r.bots.forEach((b, i) => {
    b.s = r.s + [-500, -30, 15, 520][i]
  })
  const nav = navigation(r, false)
  assert.equal(nav.ahead, 2)
  assert.equal(nav.behind, 2)
  assert.deepEqual(
    nav.bots.map((b) => b.edge),
    [true, false, false, true],
  )
  assert.ok(nav.bots[1].y > nav.player.y && nav.bots[2].y < nav.player.y)
  const full = navigation(r, true)
  assert.equal(full.start, 0)
  assert.equal(full.end, course.length)
  assert.ok(full.bots.every((b) => !b.edge))
  assert.ok(full.curve.every((p) => p.x === course.center(p.s)))
}
setStage(0)
const first = stage.ramps[0]
function peak(speed) {
  const r = approach(first, speed)
  let peak = 0
  for (let i = 0; i < 175; i++) {
    r.step(1 / 120, { gas: true })
    peak = Math.max(peak, r.lift)
  }
  return peak
}
assert.ok(peak(62) > peak(26))
const edge = approach(first, 40)
edge.step(0.1, { gas: true })
const lift = edge.lift
edge.x = first.x + 4
edge.step(1 / 120, { gas: true })
assert.ok(edge.flying && edge.lift === lift)
edge.step(0.6, { gas: true })
assert.ok(!edge.flying && !edge.lift && !edge.jumps)
const r = new Race()
const bot = r.bots[0]
Object.assign(bot, { s: first.s - 9, v: 55, base: first.x, x: first.x })
r.step(0.3, { gas: true })
assert.ok(bot.flying && bot.lift > first.rise)
Object.assign(r, { s: bot.s - 1, x: bot.x, v: 80 })
r.step(1 / 60, { gas: true, boost: true })
assert.equal(r.impacts, 0)
assert.equal(r.takedowns, 0)
console.log(
  count,
  'ramps tested across',
  levels.length,
  'routes. Takeoff, bypass, landing, edge fall, speed, rival clearance and map checks passed.',
)
