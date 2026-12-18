const choose = require('./choose.cjs')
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
        id: 1, // Time attack also starts with four rivals.
        auto: true,
        records: { 0: { clear: true, time: 67.5 } },
      })
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.tap('#settings')
    await page.tap('#tiltMode')
    assert.equal(
      await page.getAttribute('[data-opt=tiltResponse]', 'value'),
      'Direct',
    )
    assert.equal(await page.inputValue('[data-opt=range]'), '9')
    await choose(page, '[data-opt=tiltResponse]', 'Smooth')
    await choose(page, '[data-opt=tiltResponse]', 'Direct')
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
    assert.ok(
      await page
        .locator('#tiltMeter')
        .evaluate((el) => Number(el.style.getPropertyValue('--turn')) > 0.6),
    )
    await page.tap('#zeroTilt')
    await page.waitForFunction(
      () => document.querySelector('#tiltStatus').textContent === '0°',
    )
    assert.equal(
      await page
        .locator('#tiltMeter')
        .evaluate((el) => el.style.getPropertyValue('--turn')),
      '0',
    )
    await page.screenshot({ path: 'test-output/steering.png' })
    await page.tap('#closePanel')
    assert.equal(await page.evaluate(() => window.sampling), false)
    const saved = await page.evaluate(() => JSON.parse(localStorage.redline5))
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
    assert.ok(!(await page.locator('[data-key=left]').isVisible()))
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
    assert.equal((await page.innerText('#field')).trim(), '/ 5')
    await page.keyboard.down('w')
    await page.waitForFunction(
      () => Number(document.getElementById('speed').textContent) > 87,
      null,
      { timeout: 60000 },
    )
    await page.evaluate(() => {
      // No arrow input. Keep full right tilt until the car reaches a rival or rail.
      const notice = document.getElementById('notice')
      window.impact = false
      new MutationObserver(() => {
        if (/WRECK|IMPACT|STEER LEFT|TAKEDOWN/.test(notice.textContent))
          window.impact = true
      }).observe(notice, { childList: true })
      window.simulated = 15
    })
    await page.waitForFunction(right)
    await page.waitForFunction(() => window.impact, null, { timeout: 45000 })
    await page.keyboard.up('w')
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
      await page.evaluate(() => JSON.parse(localStorage.redline5).steering),
      'Buttons',
    )
    assert.deepEqual(errors, [])
    console.log(
      'Tilt driving, four-rival time attack, fallback, calibration, save migration and manual override passed',
    )
  } finally {
    server.close()
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
