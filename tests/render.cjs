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
      viewport: { width: 1280, height: 720 },
    })
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') {
        console.log(m.text())
        errors.push(m.text())
      }
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.waitForSelector('body[data-mode="menu"]', { timeout: 14000 })
    async function capture(name) {
      await page.waitForTimeout(650)
      await page.screenshot({
        path: 'test-output/' + name + '.png',
        timeout: 25000,
      })
    }
    await capture('menu')
    await page.setViewportSize({ width: 390, height: 844 })
    await capture('mobile')
    await page.setViewportSize({ width: 1080, height: 608 })
    await page.click('#start')
    await page.keyboard.down('w')
    await page.waitForSelector('body[data-mode="run"]', { timeout: 65000 })
    await page.waitForFunction(
      () => Number(document.getElementById('speed').textContent) > 90,
    )
    await page.keyboard.down('Shift')
    await capture('chase')
    await page.keyboard.press('p')
    assert.equal(await page.getAttribute('body', 'data-mode'), 'pause')
    await page.setViewportSize({ width: 750, height: 375 })
    await page.click('#restart')
    await page.keyboard.up('w')
    await page.keyboard.down('w')
    await page.waitForSelector('body[data-mode="count"]')
    await page.waitForSelector('body[data-mode="run"]', { timeout: 65000 })
    await page.waitForFunction(
      () => Number(document.getElementById('speed').textContent) > 5,
    )
    await page.locator('[data-key=right]').click()
    await capture('touch')
    await page.click('#pause')
    await page.click('#home')
    assert.equal(await page.getAttribute('body', 'data-mode'), 'menu')
    assert.deepEqual(errors, [])
    console.log('WebGL render and input passed')
  } finally {
    server.close()
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
