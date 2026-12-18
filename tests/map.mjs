import assert from 'node:assert/strict'
import { levels } from '../src/stages.js'
import { createProjection } from '../src/map-projection.js'

// Include every car in the same lane, packed on the line and out of range.
const project = createProjection()
let cases = 0
for (const stage of levels) {
  const race = { stage, x: 0, yaw: 0, s: 0, bots: [{}, {}, {}, {}] }
  for (const full of [true, false]) {
    for (const fraction of [0, 0.01, 0.25, 0.49, 0.73, 0.99, 1]) {
      race.s = stage.length * fraction
      for (const gaps of [
        [11, 21, 31, 41],
        [0, 0, 0, 0],
        [-12, -6, 6, 12],
        [-500, -400, 480, 700],
        [450, 451, 452, 453],
      ]) {
        for (let i = 0; i < 4; i++)
          Object.assign(race.bots[i], {
            s: Math.min(stage.length, Math.max(0, race.s + gaps[i])),
            x: 0,
            stun: i === 1 ? 1 : 0,
          })
        const nav = project(race, full)
        assert.equal(nav.bots.length, 4)
        assert.equal(nav.ahead + nav.behind, 4)
        assert.ok(Number.isFinite(nav.player.heading))
        assert.equal(nav.bots[1].stun, 1)
        for (const [i, b] of nav.bots.entries()) {
          assert.ok(b.x >= 8 && b.x <= 132 && b.y >= 9 && b.y <= 137)
          const vehicle = race.bots[i]
          assert.equal(b.edge, vehicle.s < nav.start || vehicle.s > nav.end)
          assert.equal(
            Math.sign(nav.player.y - b.y),
            Math.sign(vehicle.s - race.s),
          )
          assert.ok(
            Math.hypot(b.x - nav.player.x, b.y - nav.player.y) >= 19 - 1e-6,
          )
          for (const other of nav.bots.slice(0, i))
            assert.ok(Math.hypot(b.x - other.x, b.y - other.y) >= 14 - 1e-6)
        }
        cases++
      }
    }
  }
  race.s = 0
  const old = project(race, true).revision
  race.s += 0.1
  assert.equal(project(race, true).revision, old)
  assert.ok(project(race, false).revision > old)
}
console.log(cases, 'live and full map layouts passed across all 100 routes')
