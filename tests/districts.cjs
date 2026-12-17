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
    require('node:fs').createReadStream('index.html').pipe(res)
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  try {
    for (const [id, view] of [
      [25, 'town'],
      [20, 'village'],
      [45, 'avenue'],
      [11, 'night'],
    ]) {
      if (process.argv.length > 2 && !process.argv.slice(2).includes(view))
        continue
      const page = await browser.newPage({
        viewport: { width: 1024, height: 485 },
        hasTouch: true,
        isMobile: true,
      })
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 600))
      })
      await page.addInitScript((id) => {
        localStorage.redline4 = JSON.stringify({
          id,
          range: id === 25 ? 24 : 20,
          steering: 'Buttons',
          records: { 1: { clear: true, stars: 2, time: 77.2 } },
        })
        localStorage.graphics = 'HD'
      }, id)
      await page.goto('http://127.0.0.1:' + server.address().port)
      await page.waitForSelector('body[data-mode=menu]', { timeout: 60000 })
      await page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      )
      await page.screenshot({ path: 'test-output/' + view + '.png' })
      console.log(view, errors)
      assert.deepEqual(errors, [])
      await page.tap('#settings')
      await page.tap('#tiltMode')
      const save = await page.evaluate(() => JSON.parse(localStorage.redline5))
      assert.equal(save.range, id === 25 ? 15 : 20)
      assert.equal(save.tiltResponse, 'Direct')
      assert.deepEqual(save.records[1], { clear: true, stars: 2, time: 77.2 })
      await page.close()
    }
  } finally {
    server.close()
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
