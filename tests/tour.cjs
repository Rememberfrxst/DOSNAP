const choose = require('./choose.cjs')
const { chromium } = require('playwright')
const http = require('node:http')
const assert = require('node:assert/strict')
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
      hasTouch: true,
      isMobile: true,
      viewport: { width: 812, height: 375 },
    })
    const errors = []
    page.on('pageerror', (e) => {
      console.log(e)
      errors.push(e.message)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') {
        errors.push(m.text())
        console.log(m.text())
      }
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    const snap = async (name) => {
      await page.waitForTimeout(500)
      await page.screenshot({ path: 'test-output/' + name + '.png' })
      console.log(name)
    }
    await page.tap('#garage')
    for (let i = 0; i < 7; i++) {
      if (i) await page.tap('#nextCar')
      await snap('garage' + i)
    }
    await page.tap('#chooseCar')
    await page.tap('#settings')
    await page.tap('[data-tab=Touch]')
    await choose(page, '[data-opt=auto]', 'false')
    await snap('settings')
    await page.tap('#editLayout')
    const b = await page.locator('[data-key=gas]').boundingBox()
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    await page.mouse.down()
    await page.mouse.move(490, 208, { steps: 3 })
    await page.mouse.up()
    await snap('editing')
    await page.tap('#saveLayout')
    await page.tap('[data-tab=Keys]')
    await page.tap('[data-bind=left]')
    await page.keyboard.press('j')
    await page.tap('#closePanel')
    const saved = await page.evaluate(() => JSON.parse(localStorage.redline5))
    assert.equal(saved.keys.left, 'KeyJ')
    assert.equal(saved.car, 6)
    assert.equal(saved.auto, false)
    assert.ok(saved.layout.wide.gas)
    for (const z of [6, 9, 5, 8, 2, 3, 4]) {
      await page.tap('#levels')
      await choose(page, '#region', String(z))
      if (z === 2) await snap('levels')
      await page.tap('[data-level="' + (5 * z + 1) + '"]')
      await page.waitForSelector('body:not([data-panel])')
      await snap('route' + z)
    }
    await page.reload()
    await page.waitForSelector('#start')
    assert.match(await page.innerText('#location'), /CEDAR/)
    assert.match(await page.innerText('#currentCar'), /NOVA/)
    assert.deepEqual(errors, [])
  } finally {
    server.close()
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
