import assert from 'node:assert/strict'
import { Race, finish } from '../src/race.js'
const drive = (r, seconds, controls = {}) => {
  for (let i = 0; i < seconds * 120; i++)
    r.step(1 / 120, {
      gas: true,
      left: false,
      right: false,
      boost: false,
      brake: false,
      drift: false,
      ...controls,
    })
}
const r = new Race()
drive(r, 2, { boost: true })
assert.ok(r.v > 50 && r.v < 60 && r.charge < 13 && r.gear >= 3)
drive(r, 0.25, { drift: true, right: true })
assert.ok(r.drift && r.charge > 11 && r.vx > 0)
r.bots = [] // Isolate the braking distance from impacts from behind.
drive(r, 4, { brake: true })
assert.equal(r.v, 0)
const wall = new Race()
drive(wall, 2, { left: true })
assert.ok(wall.x >= -9.2 && wall.hit > 0)
const contact = new Race()
contact.s = 8
contact.x = -6
drive(contact, 0.1)
assert.ok(contact.hit > 0)
const bot = new Race()
while (bot.s < finish && bot.time < 90) {
  const target = bot.pads.find((p) => p.s > bot.s)?.x || 0
  const delta = bot.x + bot.vx * 0.16 - target
  drive(bot, 1 / 60, {
    left: delta > 0.28,
    right: delta < -0.28,
    boost: bot.charge > 8,
  })
}
assert.equal(bot.rank, 1)
assert.ok(bot.s >= finish && bot.pads.filter((p) => p.used).length > 12)
const end = bot.time
drive(bot, 1)
assert.equal(bot.time, end)
console.log('Race simulation passed, winning time', end.toFixed(2))
