// Run with an optional path to a second checkout, e.g. node tests/benchmark.mjs ../DOSNAP-v2
// This times simulation work only. Each version runs its own opening route.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
for (const path of [...process.argv.slice(2), '.']) {
  const { Race, setStage } = await import(
    pathToFileURL(resolve(path, 'src/race.js'))
  )
  setStage(0)
  const times = []
  for (let n = 0; n < 6; n++) {
    const start = performance.now()
    for (let k = 0; k < 40; k++) {
      const r = new Race(k % 4)
      const controls = { gas: true, left: false, right: false }
      for (let i = 0; i < 3000; i++) r.step(1 / 120, controls)
      if (r.s >= r.stage.length)
        throw new Error('Route too short for this comparison')
    }
    if (n) times.push(performance.now() - start)
  }
  console.log(
    path,
    'median ms for 120,000 physics steps',
    times.sort((a, b) => a - b)[2].toFixed(1),
  )
}
