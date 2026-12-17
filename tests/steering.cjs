const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const http = require('node:http')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html')
    require('fs').createReadStream('index.html').pipe(res)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    const page = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 812, height: 375 },
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    // Inject the same two-method sensor contract as Android. 999 means unavailable.
    await page.addInitScript(() => {
      window.simulated = 999
      window.CoastSteering = {
        enable(v) {
          window.sampling = v
        },
        read() {
          return window.simulated
        },
      }
      localStorage.redline2 = JSON.stringify({
        auto: true,
        records: { 0: { clear: true, time: 67.5 } },
      })
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.tap('#settings')
    await page.tap('#tiltMode')
    await page.waitForFunction(() =>
      document.querySelector('#tiltStatus').textContent.includes('No signal'),
    )
    await page.evaluate(() => (window.simulated = 8))
    await page.waitForFunction(
      () => document.querySelector('#tiltStatus').textContent === '0°',
    )
    await page.evaluate(() => (window.simulated = 14))
    await page.waitForFunction(
      () => document.querySelector('#tiltStatus').textContent === '6°',
    )
    await page.tap('#zeroTilt')
    await page.waitForFunction(
      () => document.querySelector('#tiltStatus').textContent === '0°',
    )
    await page.screenshot({ path: 'test-output/steering.png' })
    await page.tap('#closePanel')
    assert.equal(await page.evaluate(() => window.sampling), false)
    const saved = await page.evaluate(() => JSON.parse(localStorage.redline4))
    assert.equal(saved.auto, false)
    assert.equal(saved.steering, 'Tilt')
    assert.equal(saved.records[0].clear, true)
    assert.equal(saved.records[0].time, undefined)
    assert.ok(Object.values(saved.centres).includes(14))
    await page.tap('#start')
    await page.waitForSelector('[data-mode=run]', { timeout: 90000 })
    await page.evaluate(() => (window.simulated = 27))
    const right = () =>
      parseFloat(
        document.querySelector('#recenter svg').style.transform.slice(7),
      ) > 24
    await page.waitForFunction(right)
    await page.screenshot({ path: 'test-output/tilt-drive.png' })
    assert.equal(await page.innerText('#speed'), '000')
    await page.evaluate(() => (window.simulated = -2))
    await page.waitForFunction(
      () =>
        parseFloat(
          document.querySelector('#recenter svg').style.transform.slice(7),
        ) < -24,
    )
    await page.tap('#recenter')
    await page.waitForFunction(
      () =>
        document.querySelector('#recenter svg').style.transform ===
        'rotate(0deg)',
    )
    await page.evaluate(() => (window.simulated = 999))
    await page.waitForFunction(() =>
      document.getElementById('recenter').textContent.includes('ARROWS'),
    )
    assert.ok(await page.locator('[data-key=left]').isVisible())
    await page.tap('#pause')
    assert.equal(await page.evaluate(() => window.sampling), false)
    await page.tap('#tune')
    await page.tap('#buttonsMode')
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.redline4).steering),
      'Buttons',
    )
    assert.deepEqual(errors, [])
    console.log(
      'Tilt simulation, fallback, calibration, save migration and manual override passed',
    )
  } finally {
    server.close()
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
