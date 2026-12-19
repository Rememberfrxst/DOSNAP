// Run the shipped single-file build in an isolated mobile browser profile.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'reduce',
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 220))
    })
    page.setDefaultTimeout(60000)
    await page.route('http://localhost/**', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: fs.readFileSync('index.html'),
      }),
    )
    await page.goto('http://localhost/')
    const snap = async (name) => {
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: 'test-output/shop-' + name + '.png' })
    }
    const tap = (id) => page.tap('#' + id)
    const state = async () =>
      page.evaluate(() => JSON.parse(localStorage.redline5))
    await page.waitForSelector('body[data-mode="menu"]')
    await snap('home')
    await tap('garage')
    await snap('owned')
    await tap('nextCar')
    await snap('locked')
    await tap('chooseCar')
    await snap('short')
    assert.ok(await page.isDisabled('#pay'))
    await tap('dismissPicker')
    await tap('closePanel')
    assert.equal((await state()).car, 0)
    // A returning player receives 150 NC per previously completed event.
    await page.evaluate(() => {
      const saved = JSON.parse(localStorage.redline5)
      delete saved.garage
      for (let id = 0; id < 10; id++)
        saved.records[id] = { clear: true, stars: 2 }
      localStorage.redline5 = JSON.stringify(saved)
    })
    await page.reload()
    await tap('garage')
    await tap('nextCar')
    await tap('chooseCar')
    await snap('buy')
    await tap('pay')
    await page.waitForSelector('#picker', { state: 'hidden' })
    assert.equal((await state()).garage.coins, 650)
    assert.equal((await state()).car, 1)
    await tap('upgrade')
    await page.tap('[data-part="tyres"]')
    await snap('parts')
    await tap('pay')
    await page.waitForSelector('#picker', { state: 'hidden' })
    assert.equal((await state()).garage.coins, 450)
    await tap('chooseCar')
    await page.reload()
    await page.waitForSelector('body[data-mode="menu"]')
    assert.match(await page.innerText('#currentCar'), /STRATA/)
    assert.match(await page.innerText('#cash'), /450/)
    assert.equal((await state()).garage.cars.s8.tyres, 1)
    await tap('garage')
    await page.setViewportSize({ width: 640, height: 320 })
    await snap('small')
    await tap('upgrade')
    await page.tap('[data-part="tank"]')
    await snap('small-sheet')
    await tap('dismissPicker')
    await page.setViewportSize({ width: 360, height: 800 })
    await snap('tall')
    await tap('closePanel')
    await tap('settings')
    await tap('defaults')
    assert.equal((await state()).garage.cars.s8.tyres, 1)
    assert.equal((await state()).garage.coins, 450)
    assert.deepEqual(errors, [])
    console.log(
      'Insufficient balance, preview isolation, purchase, tuning, reload and settings reset passed',
    )
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
