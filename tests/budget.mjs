// Drive the mobile display controller with known frame periods.
import assert from 'node:assert/strict'
const button = { querySelector: () => ({}) }
globalThis.matchMedia = () => ({ matches: true, addEventListener() {} })
globalThis.document = { getElementById: () => button }
globalThis.addEventListener = () => {}
Object.assign(globalThis, {
  innerWidth: 844,
  innerHeight: 390,
  devicePixelRatio: 3,
  localStorage: {},
})
const { display, profiles, raceLimit } = await import('../src/mobile.js')
assert.equal(raceLimit(profiles.AUTO, true), 120)
assert.equal(raceLimit(profiles.HD, true), 120)
assert.equal(raceLimit(profiles.ECO, true), 30)
assert.equal(raceLimit(profiles.AUTO, false), 60)
let ratio
const controller = display(
  {
    setPixelRatio(value) {
      ratio = value
    },
    getPixelRatio() {
      return ratio
    },
    setSize() {},
  },
  {},
)
function simulate(rate, seconds) {
  for (let i = 0; i < rate * seconds; i++) controller.sample(1 / rate)
}
const initial = ratio
simulate(30, 2)
assert.equal(controller.quality, profiles.AUTO)
assert.ok(ratio < initial)
simulate(30, 2)
assert.equal(controller.quality.distance, 380)
assert.equal(controller.quality.fps, 60)
simulate(60, 8)
assert.equal(controller.quality, profiles.AUTO)
assert.ok(ratio <= initial)
button.onclick()
simulate(30, 5)
assert.equal(controller.quality, profiles.ECO)
button.onclick()
simulate(24, 5)
assert.equal(controller.quality, profiles.HD)
console.log(
  'Adaptive scenery distance, recovery and explicit graphics modes passed',
)
