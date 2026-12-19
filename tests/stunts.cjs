const choose = require('./choose.cjs')
// Use a controlled frame clock in a test-only build of the game. The production
// bundle does not expose race state, frame stepping or a finish shortcut.
const { chromium } = require('playwright')
const { build } = require('esbuild')
const { gzipSync } = require('node:zlib')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const http = require('node:http')
;(async () => {
  const code = (
    await build({
      entryPoints: ['src/main.js'],
      bundle: true,
      write: false,
      loader: { '.webp': 'dataurl', '.wav': 'binary', '.jpg': 'dataurl' },
      plugins: [
        {
          name: 'clock',
          setup(ctx) {
            ctx.onLoad({ filter: /\.glb$/ }, ({ path }) => ({
              loader: 'binary',
              contents: gzipSync(fs.readFileSync(path)),
            }))
            ctx.onLoad({ filter: /main\.js$/ }, ({ path }) => ({
              contents: fs.readFileSync(path, 'utf8').replace(
                'renderer.setAnimationLoop(update)',
                `
 let now=performance.now()
 window.drive={
  prep(){start();change('run');Object.assign(race,{v:61,s:147,time:3,started:1});race.bots.forEach((b,i)=>{b.s=[112,131,245,288][i];b.v=52});pressed.add('KeyW')},
  ram(){Object.assign(race,{s:58,x:0,v:79,angle:0,yaw:0,charge:70})
    Object.assign(race.bots[0],{s:62.54,x:0,v:32,base:0})
    pressed.add('ShiftLeft')},
  bend(){Object.assign(race,{s:544,x:-2,v:56,angle:0,yaw:0});pressed.add('KeyS');pressed.add('KeyD')},
  render(ms=100){update(now+=ms);return {s:race.s,air:race.flying,lift:race.lift,time:race.time,mode,finale,ko:race.takedowns,slow:impactClock.strength,slide:race.slideTime}},
  hop(){race.step(1.45,{gas:true});return race.lift},
  cross(){Object.assign(race,{s:finish-.5,x:0,v:76,time:44,angle:0,yaw:0,lift:0,flying:0,crash:0})},
  get results(){return prefs.records[0]},
  get pose(){
    const {v,s,x,yaw,steer,drift,lift,slide}=finishPose(race,finale,prefs.finishMove)
    return {v,s,x,yaw,steer,drift,lift,slide}
  },
  clock,
  get id(){return stage.id}
 }
 `,
              ),
            }))
          },
        },
      ],
    })
  ).outputFiles[0].text
  const html = fs
    .readFileSync('index.html', 'utf8')
    .replace(
      /<script>[\s\S]*?<\/script>/,
      () =>
        '<script>' + code.replaceAll('</script', '<\\/script') + '</script>',
    )
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html')
    res.end(html)
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 820, height: 400 },
      isMobile: true,
      hasTouch: true,
    })
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 400))
    })
    await page.addInitScript(() => {
      localStorage.graphics = 'HD'
      localStorage.redline5 = JSON.stringify({
        range: 15,
        mapDetails: false,
        centres: { 90: 7 },
      })
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.waitForFunction(() => !!window.drive)
    fs.mkdirSync('test-output', { recursive: true })
    const snap = (name) =>
      page.screenshot({ path: 'test-output/' + name + '.png', timeout: 65000 })
    const draw = (ms) => page.evaluate((n) => drive.render(n), ms)
    // A real bumper contact from the simulation initiates the camera cut.
    async function takedown(slow) {
      await page.evaluate(() => drive.prep())
      await draw()
      await page.evaluate(() => drive.ram())
      const hit = await draw(40)
      assert.equal(hit.ko, 1)
      const after = await draw(100)
      assert.ok(Math.abs(after.time - hit.time - (slow ? 0.032 : 0.1)) < 1e-6)
      if (!slow) return
      await draw(120)
      await draw(100)
      const peak = await draw(110)
      assert.ok(peak.slow > 0.9)
      assert.equal(peak.ko, 1)
      await snap('slow-motion')
      await page.tap('#pause')
      assert.equal((await draw(500)).time, peak.time)
      await page.tap('#resume')
      await draw()
      for (let i = 0; i < 4; i++) await draw(120)
      const restored = await draw(90)
      assert.equal(restored.slow, 0)
      assert.ok(Math.abs((await draw(80)).time - restored.time - 0.08) < 1e-6)
    }
    await takedown(true)
    async function setSlowMotion(value) {
      await page.tap('#pause')
      await page.tap('#tune')
      await choose(page, '[data-opt=slowMo]', String(value))
      await page.tap('#closePanel')
      await page.tap('#resume')
      assert.equal(
        await page.evaluate(() => JSON.parse(localStorage.redline5).slowMo),
        value,
      )
    }
    await setSlowMotion(false)
    await takedown(false)
    await setSlowMotion(true)
    await page.evaluate(() => drive.prep())
    await draw()
    await page.evaluate(() => drive.bend())
    for (let i = 0; i < 5; i++) assert.ok((await draw(85)).slide > 0)
    await snap('brake-drift')
    await page.evaluate(() => drive.prep())
    await draw()
    await draw()
    await snap('approach')
    assert.match(await page.innerText('#time'), /^00:03:\d{3}$/)
    async function checkHud() {
      const box = (id) => page.locator(id).boundingBox()
      const speed = await box('.velocity'),
        timer = await box('.stopwatch')
      assert.ok(speed.x > page.viewportSize().width * 0.6 && speed.y < 50)
      assert.ok(
        timer.y >= speed.y + speed.height && timer.width === speed.width,
      )
      for (const id of [
        '#routeMap',
        '.tank',
        '#pause',
        '.stats',
        '#objective',
      ]) {
        const b = await box(id)
        assert.ok(b.x + b.width <= timer.x || b.y >= timer.y + timer.height, id)
      }
    }
    await checkHud()
    assert.equal(await page.innerText('#pos'), '3')
    assert.equal(await page.isVisible('.opponents'), false)
    assert.equal(await page.isVisible('.mapLabel'), false)
    const routePixels = () =>
      page.locator('#routeMap canvas').evaluate((c) => {
        const a = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
        return a.filter((v, i) => i % 4 === 3 && v > 0).length
      })
    // Verify actual painted pixels, including the full route where the field bunches up.
    const checkCars = async (visible = true) => {
      const result = await page.locator('#routeMap canvas').evaluate((c) => {
        const a = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
        let dots = 0,
          arrow = 0
        for (let i = 0; i < a.length; i += 4) {
          if (a[i] === 255 && a[i + 1] === 207 && a[i + 2] === 56) dots++
          if (a[i] === 54 && a[i + 1] === 244 && a[i + 2] === 255) arrow++
        }
        return { dots, arrow }
      })
      if (visible)
        assert.ok(
          result.dots > 1200 && result.arrow > 450,
          JSON.stringify(result),
        )
      else assert.deepEqual(result, { dots: 0, arrow: 0 })
    }
    await checkCars()
    const live = await routePixels()
    assert.ok(live > 100 && live < 14000)
    await page.tap('#routeMap')
    await draw()
    assert.equal(await page.innerText('#mapMode'), 'FULL ROUTE')
    assert.notEqual(await routePixels(), live)
    await checkCars()
    await snap('full-route')
    await page.tap('#routeMap')
    const lift = await page.evaluate(() => drive.hop())
    assert.ok(lift > 2.5)
    console.log('midair', await draw())
    await snap('jump')
    await page.evaluate(() => drive.cross())
    const line = await draw()
    console.log('timing line', line)
    assert.equal(line.mode, 'celebrate')
    const balance = () =>
      page.evaluate(() => JSON.parse(localStorage.redline5).garage.coins)
    const earned = await balance()
    assert.ok(earned >= 200)
    assert.match(await page.textContent('#payday'), /NITRO COINS/)
    assert.ok(
      Math.abs((await page.evaluate(() => drive.results.time)) - line.time) <
        1e-6,
    )
    await draw()
    for (let i = 0; i < 9; i++) await draw(130)
    const slide = await page.evaluate(() => drive.pose)
    assert.ok(slide.slide && slide.drift && slide.lift === 0)
    assert.ok(
      slide.s > line.s &&
        slide.v > 0 &&
        slide.v < 76 &&
        slide.yaw > 1 &&
        slide.steer < 0,
    )
    assert.deepEqual(
      await page.evaluate(() => [
        drive.clock(59.9999),
        drive.clock(60),
        drive.clock(158.573),
      ]),
      ['00:59:999', '01:00:000', '02:38:573'],
    )
    await snap('finish-slide')
    for (let i = 0; i < 14; i++) await draw(135)
    assert.equal(await page.getAttribute('body', 'data-mode'), 'finish')
    assert.equal(await page.evaluate(() => drive.results.time), line.time)
    assert.equal(await balance(), earned)
    const stopped = await page.evaluate(() => drive.pose)
    assert.ok(
      !stopped.drift &&
        stopped.v === 0 &&
        stopped.s > slide.s &&
        stopped.s <= line.s + 74,
    )
    await snap('results')
    await page.tap('#resume')
    assert.equal(await page.evaluate(() => drive.id), 1)
    const setMap = async (position) => {
      await page.tap('#pause')
      await page.tap('#tune')
      await choose(page, '[data-opt=map]', position)
      await page.tap('#closePanel')
      await page.tap('#resume')
      await draw()
      assert.equal(await page.getAttribute('body', 'data-map'), position)
    }
    await page.evaluate(() => drive.prep())
    await draw()
    await setMap('Right')
    const map = await page.locator('#routeMap').boundingBox()
    assert.ok(map.x > 410 && map.x + map.width < 820)
    await snap('map-right')
    await page.setViewportSize({ width: 640, height: 360 })
    await draw()
    await draw()
    await snap('map-compact')
    await checkHud()
    await page.setViewportSize({ width: 360, height: 740 })
    await draw()
    await draw()
    await snap('map-portrait')
    await checkHud()
    await page.setViewportSize({ width: 820, height: 400 })
    await page.tap('#pause')
    await page.tap('#tune')
    assert.equal(
      await page.getAttribute('[data-opt=mapDetails]', 'value'),
      'Racers',
    )
    const save = await page.evaluate(() => JSON.parse(localStorage.redline5))
    assert.equal(save.range, 9)
    assert.equal(save.centres[90], 7)
    await choose(page, '[data-opt=mapDetails]', 'Route')
    await page.tap('#closePanel')
    await page.tap('#resume')
    await draw()
    await draw()
    await checkCars(false)
    await page.tap('#pause')
    await page.tap('#tune')
    await choose(page, '[data-opt=mapDetails]', 'Detailed')
    await choose(page, '[data-opt=finishMove]', 'Flip')
    await page.tap('#closePanel')
    await page.tap('#resume')
    await draw()
    assert.equal(await page.isVisible('.opponents'), true)
    assert.equal(await page.innerText('#ahead'), '2')
    assert.equal(await page.innerText('#behind'), '2')
    await setMap('Off')
    assert.equal(await page.isVisible('#routeMap'), false)
    await setMap('Left')
    assert.ok(await page.isVisible('#routeMap'))
    await page.evaluate(() => drive.cross())
    assert.equal((await draw()).mode, 'celebrate')
    await draw()
    for (let i = 0; i < 9; i++) await draw(130)
    assert.ok(await page.evaluate(() => drive.pose.lift > 4))
    await snap('finish-flip')
    await page.tap('#skip')
    assert.equal(await page.getAttribute('body', 'data-mode'), 'finish')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await takedown(false)
    await page.evaluate(() => drive.prep())
    await draw()
    await page.evaluate(() => drive.cross())
    assert.equal((await draw()).mode, 'finish')
    await page.tap('#home')
    await page.tap('#levels')
    assert.equal(
      await page.locator('select,button:not(.gameButton)').count(),
      0,
    )
    await page.tap('#endurance')
    assert.equal(await page.getAttribute('#region', 'value'), '10')
    const grid = page.locator('.events')
    await grid.dispatchEvent('pointerdown', { clientX: 420, clientY: 118 })
    await grid.dispatchEvent('pointerup', { clientX: 302, clientY: 124 })
    assert.equal(await page.getAttribute('#region', 'value'), '11')
    await page.tap('#prev')
    await choose(page, '#playMode', 'true')
    assert.equal(await grid.locator('button:disabled .lock').count(), 4)
    await choose(page, '#playMode', 'false')
    assert.equal(await grid.locator('button:disabled').count(), 0)
    await page.tap('#region')
    await page.keyboard.press('Escape')
    await page.locator('#picker').waitFor({ state: 'hidden' })
    await choose(page, '#region', '19')
    await page.tap('[data-level="99"]')
    assert.equal(await page.evaluate(() => drive.id), 99)
    await page.evaluate(() => {
      drive.prep()
      drive.render()
      drive.cross()
    })
    assert.equal((await draw()).mode, 'finish')
    assert.equal(await page.innerText('#resume'), 'RACE AGAIN')
    await page.tap('#home')
    await page.tap('#levels')
    await choose(page, '#region', '9')
    await page.tap('[data-level="49"]')
    await page.evaluate(() => {
      drive.prep()
      drive.render()
      drive.cross()
    })
    assert.equal((await draw()).mode, 'finish')
    await page.tap('#resume')
    assert.equal(await page.evaluate(() => drive.id), 50)
    console.log(
      'Custom picker, swiping, career locks, 50 → 51 progression and the final race passed',
    )
    assert.deepEqual(errors, [])
    console.log(
      'Live map, route toggle, takeoff, frozen timing, drift stop, finish flip, results, progression, map settings, skip and reduced motion passed',
    )
  } finally {
    server.close()
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
