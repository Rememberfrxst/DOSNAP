const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const http = require('node:http')
const fs = require('node:fs')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html')
    fs.createReadStream('index.html').pipe(res)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    const page = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
      viewport: { width: 360, height: 780 },
    })
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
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
      await page.screenshot({
        path: 'test-output/phone-' + name + '.png',
        scale: 'css',
      })
    }
    await page.waitForSelector('[data-mode=menu]')
    const pixels = () =>
      page.locator('#race').evaluate((el) => el.width * el.height)
    assert.ok((await pixels()) <= 1000000)
    await page.tap('#quality')
    assert.equal(await page.innerText('#quality'), 'ECO')
    assert.ok((await pixels()) <= 490000)
    await snap('start')
    await page.setViewportSize({ width: 844, height: 390 })
    await snap('wide')
    await page.tap('#start')
    await page.waitForSelector('[data-mode=run]', { timeout: 70000 })
    await page.waitForTimeout(900)
    assert.equal(await page.innerText('#speed'), '000')
    assert.equal(await page.innerText('#time'), '00:00:000')
    await snap('grid')
    const client = await page.context().newCDPSession(page)
    const point = async (name, id) => {
      const b = await page.locator('[data-key=' + name + ']').boundingBox()
      return { id, x: b.x + b.width / 2, y: b.y + b.height / 2 }
    }
    const send = (type, ...touchPoints) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints })
    const left = await point('left', 1),
      right = await point('right', 1),
      boost = await point('boost', 2)
    await send('touchStart', await point('gas', 2))
    await page.waitForFunction(
      () => Number(document.querySelector('#speed').textContent) > 70,
    )
    await page.waitForFunction(() =>
      document.querySelector('#items').textContent.includes('10 PTS'),
    )
    await send('touchMove', boost)
    await page.waitForFunction(
      () => Number(document.querySelector('#speed').textContent) > 166,
    )
    await snap('boost')
    await page.evaluate(() => {
      const notice = document.querySelector('#notice')
      window.wreckSeen = false
      new MutationObserver(() => {
        if (notice.textContent.includes('WRECK')) window.wreckSeen = true
      }).observe(notice, { childList: true })
    })
    await send('touchStart', left, boost)
    await page.waitForSelector('[data-key=boost].active')
    await page.waitForSelector('[data-key=left].active')
    await send('touchMove', right, boost)
    await page.waitForSelector('[data-key=right].active')
    await page.waitForFunction(() => window.wreckSeen)
    await snap('drive')
    await send('touchEnd')
    assert.equal(await page.locator('#touch .active').count(), 0)
    await page.setViewportSize({ width: 360, height: 780 })
    await snap('portrait')
    await page.tap('#pause')
    await page.waitForSelector('[data-mode=pause]')
    const t = await page.innerText('#time')
    await page.waitForTimeout(350)
    assert.equal(await page.innerText('#time'), t)
    await page.tap('#resume')
    await page.waitForSelector('[data-mode=run]')
    await page.tap('#pause')
    await page.tap('#home')
    await page.tap('#quality')
    assert.equal(await page.innerText('#quality'), 'HD')
    assert.deepEqual(errors, [])
    console.log(
      'Mobile touch, slide, rotation, pause and quality budgets passed',
    )
  } finally {
    server.close()
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
