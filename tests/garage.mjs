import assert from 'node:assert/strict'
import {
  restoreGarage,
  purchase,
  prices,
  award,
  packages,
  showroom,
  specFor,
} from '../src/garage.js'
import { Race, setStage } from '../src/race.js'
import { levels, models } from '../src/stages.js'
const prefs = { car: 0, paint: [], records: {} }
restoreGarage(prefs)
const account = prefs.garage
assert.deepEqual(Object.keys(account.cars), ['r6', 'nova'])
const old = {
  car: 5,
  paint: [null, 123],
  records: { 0: { clear: true }, 1: { clear: false } },
}
restoreGarage(old)
assert.equal(old.garage.coins, 150)
assert.ok(old.garage.cars.s8 && old.garage.cars.iron)
assert.equal(purchase(account, 1, 'car', 850), false)
const win = () => ({ stage: levels[0], coins: 250 })
const replay = award(account, win(), 3, { stars: 3, clear: true })
const first = win()
assert.ok(award(account, first, 3) > replay)
assert.equal(award(account, first, 3), 0)
assert.equal(award(account, win(), 0), 0)
const base = specFor(0, account)
for (let n = 0; n < 4; n++) award(account, win(), 3)
assert.ok(purchase(account, 1, 'car', 850))
assert.equal(purchase(account, 1, 'car', 850), false)
assert.equal(purchase(account, 2, 'tyres', 200), false)
assert.equal(purchase(account, 0, 'tank', -1), false)
assert.equal(purchase(account, 0, 'engine', 0), false)
account.coins = 20000
for (const { key } of packages) {
  for (const cost of prices) {
    const previous = account.coins
    assert.ok(purchase(account, 0, key, cost))
    assert.equal(account.coins, previous - cost)
    assert.ok(!purchase(account, 0, key, cost))
  }
}
const copy = JSON.parse(JSON.stringify(prefs))
restoreGarage(copy)
assert.deepEqual(copy.garage, account)
const tuned = new Race(0, copy.garage)
assert.ok(
  tuned.car.drive > base.drive &&
    tuned.car.grip > base.grip &&
    tuned.car.top > base.top &&
    tuned.car.brakes > base.brakes,
)
assert.equal(tuned.charge, 60)
assert.equal(new Race(1, copy.garage).charge, 45)
assert.equal(
  new Set(Object.values(showroom).map((p) => p.name)).size,
  models.length,
)
function roll(i, input, garage) {
  const r = new Race(i, garage)
  r.bots.length = 0
  Object.assign(r, { v: 48, gear: 4, started: 1, charge: 25 })
  r.step(0.2, input)
  return r
}
const drift = { drift: true, right: true, gas: true }
assert.ok(roll(0, drift).charge > roll(1, drift).charge)
assert.ok(roll(1, { brake: true }).charge > 26)
const boost = { gas: true, boost: true }
assert.ok(roll(2, boost).v > roll(5, boost).v)
assert.ok(roll(4, boost).charge > roll(0, boost).charge)
assert.ok(roll(0, boost, account).charge > roll(0, boost).charge)
function knock(i) {
  const r = new Race(i)
  Object.assign(r, { s: 58, x: 0, v: 79, started: 1, charge: 20 })
  r.bots.length = 1
  Object.assign(r.bots[0], { s: 62.54, x: 0, v: 32, base: 0 })
  r.step(0.05, boost)
  assert.equal(r.takedowns, 1)
  return r.charge
}
assert.ok(knock(5) > knock(1) + 17)
function dent(i) {
  const r = new Race(i)
  r.bots.length = 1
  Object.assign(r, { v: 48, started: 1 })
  Object.assign(r.bots[0], { s: 4.58, x: 0, v: 36, base: 0, mass: 1600 })
  r.step(1 / 120, { gas: true })
  assert.equal(r.impacts, 1)
  return r.integrity
}
assert.ok(dent(3) > dent(1))
setStage(30)
assert.ok(new Race(6).car.grip > models[6].grip)
setStage(0)
assert.equal(new Race(6).car.grip, models[6].grip)
console.log(
  'Payouts, save migration, ownership, tier caps, 7 driving abilities and tuned physics passed',
)
