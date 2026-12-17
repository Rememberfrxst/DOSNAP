import assert from 'node:assert/strict'
import { Race, finish, setStage, stage, center } from '../src/race.js'
import { levels, models, passed } from '../src/stages.js'
assert.equal(levels.length, 50)
const signatures = new Set()
let wins = 0
for (let id = 0; id < levels.length; id++) {
  setStage(id)
  signatures.add([center(0), center(160), center(850), finish].join('/'))
  for (let car = 0; car < models.length; car++) {
    const r = new Race(car)
    assert.equal(passed(r), false)
    assert.ok(r.pads.every((p) => p.s < finish && Math.abs(p.x) < 8))
    let maxGear = 0
    while (r.s < finish && r.time < 110) {
      const pad = r.pads.find((p) => p.s > r.s)
      const drift = stage.kind === 2
      const target = drift ? Math.sin(r.time * 1.44) * 5 : (pad?.x ?? 0)
      const delta = r.x + r.vx * (drift ? 0.38 : 0.22) - target
      r.step(1 / 120, {
        left: delta > 0.28,
        right: delta < -0.28,
        gas: true,
        boost: r.charge > 6 && !drift,
        drift,
      })
      maxGear = Math.max(maxGear, r.gear)
      assert.ok(r.charge >= 0 && r.charge <= 100 && Math.abs(r.x) <= 9.2)
      assert.ok(Number.isFinite(r.v + r.x + r.rpm + r.yaw))
    }
    assert.ok(r.s >= finish && maxGear >= 3)
    assert.ok(
      passed(r),
      'Unreachable target for ' + r.car.name + ' level ' + (id + 1),
    )
    wins++
    // Test that failing an event condition prevents a clear.
    r.time = 200
    r.picked = 0
    r.driftMetres = 0
    r.rank = 5
    assert.equal(passed(r), false)
  }
}
assert.equal(signatures.size, 50)
console.log(
  'All ' + wins + ' car and event combinations completed by simulation',
)
