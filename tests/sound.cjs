// Render the actual Web Audio graph offline for reproducible clipping / silence checks.
const { chromium } = require('playwright')
const { buildSync } = require('esbuild')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
  })
  try {
    const page = await browser.newPage()
    const script = buildSync({
      loader: { '.wav': 'binary' },
      stdin: {
        contents:
          "import {Sound} from './src/audio.js'; import {Race} from './src/race.js'; window.Sound=Sound; window.Race=Race;",
        resolveDir: process.cwd(),
      },
      bundle: true,
      write: false,
    }).outputFiles[0].text
    await page.addScriptTag({ content: script })
    const results = await page.evaluate(async () => {
      const readings = []
      for (let i = 0; i < 7; i++) {
        const context = new OfflineAudioContext(1, 44100 * 5, 44100)
        window.AudioContext = function () {
          return context
        }
        const s = new window.Sound({ effects: 83, engine: 80, mute: false }),
          r = new window.Race(i)
        s.open()
        s.startCar()
        const pending = context.suspend(0.025)
        const output = context.startRendering()
        await pending
        for (let n = 1; n < 120; n++) {
          const controls = {
            gas: true,
            boost: n < 38,
            drift: n > 42 && n < 58,
            left: n > 42 && n < 58,
          }
          for (let j = 0; j < 4; j++) r.step(1 / 120, controls)
          s.play(r, 'run', controls)
          if (n === 78) s.burst(500, 0.22, 0.13)
          const next = context.suspend((n + 1) / 30)
          await context.resume()
          await next
        }
        s.play(r, 'pause')
        context.resume()
        const samples = (await output).getChannelData(0)
        let peak = 0,
          power = 0,
          quiet = 0
        for (const [j, v] of samples.entries()) {
          peak = Math.max(peak, Math.abs(v))
          power += v * v
          if (j > 44100 * 4.7) quiet += v * v
        }
        readings.push({
          car: r.car.name,
          peak,
          rms: Math.sqrt(power / samples.length),
          quiet,
        })
      }
      return readings
    })
    console.log(results)
    for (const { peak, rms, quiet } of results) {
      assert.ok(peak < 1 && rms > 0.02 && quiet < 0.001)
    }
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
