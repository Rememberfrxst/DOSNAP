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
        const voice = s.voices.get(r.car.voice)
        const data = voice.src.buffer.getChannelData(0)
        const fingerprint = data.reduce(
          (hash, x) => Math.imul(hash ^ Math.round(x * 32767), 16777619),
          2166136261,
        )
        const rate = voice.src.playbackRate.value
        s.play(r, 'pause')
        // Change cars in the same audio context. No previous motor may survive.
        const other = new window.Race((i + 1) % 7)
        s.play(other, 'count')
        const switched =
          s.voices.has(other.car.voice) &&
          !s.voices.has(r.car.voice) &&
          !s.clips[r.car.voice]
        s.play(other, 'pause')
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
          motor: r.car.voice,
          fingerprint,
          switched,
          rate,
          peak,
          rms: Math.sqrt(power / samples.length),
          quiet,
        })
      }
      return readings
    })
    const events = await page.evaluate(async () => {
      const c = new OfflineAudioContext(2, 44100 * 6, 44100)
      window.AudioContext = function () {
        return c
      }
      const sound = new window.Sound({ engine: 100, effects: 100, mute: false })
      const r = new window.Race(2)
      sound.open()
      const shots = [],
        contacts = []
      const play = sound.oneShot.bind(sound)
      sound.oneShot = (name, ...args) => {
        shots.push(name)
        if (name === 'panel') contacts.push([args[0], args[3]])
        play(name, ...args)
      }
      sound.play(r, 'count')
      sound.startCar()
      const pause = c.suspend(0.18)
      const output = c.startRendering()
      await pause
      const advance = async (t) => {
        const next = c.suspend(t)
        await c.resume()
        await next
      }
      Object.assign(r, {
        v: 60,
        rpm: 6400,
        gear: 4,
        slip: 0.2,
        drift: 1,
        boost: 1,
        wall: 1,
        nearMiss: 0.74,
      })
      r.stage = { ...r.stage, sky: 'rain' }
      sound.play(r, 'run', { gas: true })
      const engine = ['idle', 'mid', 'high', r.car.voice]
      const effects = () =>
        [...sound.voices.keys()].filter((name) => !engine.includes(name)).sort()
      const skid = effects()
      await advance(0.4)
      Object.assign(r, { force: 3, impacts: 1, impactSide: -1 })
      sound.play(r, 'run')
      await advance(0.55)
      sound.play(r, 'run')
      const light = shots.slice(shots.indexOf('panel'))
      await advance(0.7)
      Object.assign(r, { wall: 1, flying: 1, drift: 0, lift: 3, vertical: -11 })
      sound.play(r, 'run')
      const flight = effects()
      await advance(1.1)
      Object.assign(r, {
        flying: 0,
        jumps: 1,
        boost: 0,
        impacts: 2,
        crash: 1,
        takedowns: 1,
        force: 20,
      })
      sound.play(r, 'run')
      await advance(1.43)
      Object.assign(r, { impacts: 3, impactSide: 1, force: 26 })
      sound.play(r, 'run')
      await advance(1.58)
      r.stage = { ...r.stage, sky: 'day', land: 'snow' }
      sound.play(r, 'run')
      const ice = effects()
      r.stage = { ...r.stage, sky: 'rain', land: 'palm' }
      await advance(1.8)
      r.slide = true
      r.bots = []
      sound.play(r, 'celebrate')
      await advance(2.2)
      sound.play(r, 'celebrate')
      await advance(3.9)
      r.v = 0
      r.rpm = 940
      sound.play(r, 'celebrate')
      const stopped = [...sound.voices.keys()]
      await advance(4.6)
      sound.play(r, 'finish')
      await c.resume()
      const buffer = await output
      let peak = 0,
        quiet = 0,
        stereo = 0,
        power = 0
      const l = buffer.getChannelData(0),
        right = buffer.getChannelData(1)
      for (let i = 0; i < l.length; i++) {
        peak = Math.max(peak, Math.abs(l[i]), Math.abs(right[i]))
        stereo += Math.abs(l[i] - right[i])
        if (i > 5.1 * 44100) quiet += l[i] ** 2 + right[i] ** 2
        if (i > 2.3 * 44100 && i < 3.8 * 44100) power += l[i] ** 2
      }
      return {
        shots,
        skid,
        ice,
        light,
        contacts,
        flight,
        stopped,
        peak,
        quiet,
        stereo,
        power,
        voices: sound.voices.size,
      }
    })
    console.log(events)
    assert.deepEqual(events.skid, [
      'rain',
      'rival',
      'road',
      'scrape',
      'tyre',
      'wind',
    ])
    assert.deepEqual(events.flight, ['air', 'rain', 'rival', 'wind'])
    assert.ok(events.ice.includes('snow') && !events.ice.includes('road'))
    assert.deepEqual(events.light, ['panel'])
    assert.equal(events.contacts.length, 4)
    const [light, , , hard] = events.contacts
    assert.ok(light[1] < 0 && hard[1] > 0 && hard[0] > light[0])
    for (const [key, total] of Object.entries({
      boost: 1,
      valve: 1,
      bump: 1,
      suspension: 2,
      debris: 2,
      glass: 2,
      impact: 2,
    })) {
      assert.equal(
        events.shots.filter((name) => name === key).length,
        total,
        key,
      )
    }
    assert.deepEqual(events.stopped.sort(), ['idle', 'rain', 'vela'])
    assert.ok(!events.shots.includes('button'))
    assert.equal(events.voices, 0)
    for (const name of [
      'ignition',
      'rev',
      'shift',
      'boost',
      'pass',
      'skid',
      'impact',
      'glass',
      'crowd',
    ])
      assert.ok(events.shots.includes(name), name)
    assert.equal(events.shots.filter((name) => name === 'crowd').length, 1)
    assert.ok(
      events.peak < 1 &&
        events.quiet < 0.001 &&
        events.stereo > 1 &&
        events.power > 1,
    )
    console.log(results)
    assert.equal(new Set(results.map((r) => r.motor)).size, 7)
    assert.equal(new Set(results.map((r) => r.fingerprint)).size, 7)
    assert.ok(results.every((r) => r.rate > 0 && r.switched))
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
