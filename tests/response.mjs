import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { models } from '../src/stages.js'

// Inject a known change of angle at the JS sensor boundary. Report the time
// to half the steady turning rate under throttle, excluding hardware/display.
for (const path of [...process.argv.slice(2), '.']) {
  const source = (name) =>
    import(pathToFileURL(resolve(path, 'src/' + name + '.js')))
  const { Race, setStage } = await source('race')
  const { steering, tiltAxis } = await source('tilt')
  const limit =
    path === '.' ? (await source('controls')).defaultRange : tiltAxis ? 15 : 24
  console.log(
    path,
    'full lock',
    limit,
    'degrees, steering at 5°',
    (100 * steering(5, 0, limit)).toFixed(1) + '%',
  )
  for (const fps of [30, 60, 90, 120]) {
    let worst = 0,
      reverse = 0,
      release = 0
    const dt = 1 / fps
    for (const id of [0, 28, 30]) {
      setStage(id)
      for (const [car, model] of models.entries()) {
        const race = new Race(car)
        race.bots = []
        race.v = 45
        let axis = 0
        function change(dir) {
          const next = steering(dir * limit, 0, limit)
          for (let n = 1; n <= fps; n++) {
            axis = tiltAxis
              ? tiltAxis(axis, next, dt, 'Direct')
              : axis + (next - axis) * (1 - Math.exp(-dt * 15))
            race.step(dt, { axis, gas: true, tilt: true })
            const fraction =
              (race.rate * (1 + 0.011 * race.v)) /
              (1.26 * model.grip * race.stage.surface)
            if (dir ? fraction * dir >= 0.5 : Math.abs(fraction) < 0.1)
              return n * dt * 1000
          }
          throw Error('No steering response')
        }
        worst = Math.max(worst, change(1))
        reverse = Math.max(reverse, change(-1))
        release = Math.max(release, change(0))
      }
    }
    console.log(
      path,
      fps + 'Hz, worst simulated ms to turn / reverse / return',
      [worst, reverse, release].map((x) => x.toFixed(1)),
    )
    if (path === '.') {
      assert.ok(Math.max(worst, reverse, release) <= 1000 / fps + 1e-6)
    }
  }
}
