// Test DOM controls without a GPU. Full rendering is covered by tour and stunts.
const { chromium } = require('playwright')
const { buildSync } = require('esbuild')
const { readFileSync, mkdirSync } = require('node:fs')
const assert = require('node:assert/strict')
const choose = require('./choose.cjs')
;(async () => {
  const entry = buildSync({
    bundle: true,
    write: false,
    stdin: {
      resolveDir: process.cwd(),
      contents: `
 import {feedback} from './src/game-button.js'
 import {menu,prefs} from './src/menu.js'
 const noop=()=>{}
 window.taps=window.clicks=0
 window.CoastFeedback={tap(){window.taps++}}
 feedback({open:noop,click(){window.clicks++}},prefs)
 document.body.dataset.mode='menu'
 prefs.records[0]={stars:3,time:42.56,clear:true}
 menu({select(id){prefs.id=id},tilt:{sync:noop,permit:noop,zero:noop},release:noop,audio:noop})
 `,
    },
  }).outputFiles[0].text
  const html = readFileSync('index.html', 'utf8').replace(
    /<script>[\s\S]*?<\/script>/,
    () => '<script>' + entry + '</script>',
  )
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
  })
  try {
    const page = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'reduce',
    })
    const failures = []
    page.on('pageerror', (e) => failures.push(e.message))
    await page.route('http://localhost/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: html }),
    )
    await page.goto('http://localhost/')
    await page.evaluate(() => document.fonts.ready)
    mkdirSync('test-output', { recursive: true })
    const tap = (id) => page.tap('#' + id)
    const box = (id) => page.locator(id).boundingBox()
    const separate = async (a, b) => {
      const x = await box(a),
        y = await box(b)
      assert.ok(
        x.x + x.width <= y.x + 1 || x.y + x.height <= y.y + 1,
        [
          page.viewportSize().width,
          a,
          b,
          JSON.stringify(x),
          JSON.stringify(y),
        ].join(' '),
      )
    }
    const controls = async () => {
      const errors = await page.evaluate(() => {
        const bad = []
        for (const b of document.querySelectorAll('button')) {
          const box = b.getBoundingClientRect()
          if (!box.width || getComputedStyle(b).visibility === 'hidden')
            continue
          const min = b.dataset.variant === 'icon' ? 56 : 48
          if (
            !b.dataset.variant ||
            b.offsetWidth < min ||
            b.offsetHeight < min ||
            box.x < 0 ||
            box.right > innerWidth + 0.5 ||
            b.scrollWidth > b.clientWidth + 2 ||
            b.scrollHeight > b.clientHeight + 2
          )
            bad.push(
              [
                b.id || b.textContent.trim().slice(0, 18),
                box.width,
                box.height,
                b.scrollWidth,
                b.scrollHeight,
              ].join('/'),
            )
        }
        return bad
      })
      if (errors.length) failures.push([page.viewportSize().width, ...errors])
    }
    for (const [width, height] of [
      [568, 320],
      [640, 360],
      [740, 360],
      [844, 390],
      [915, 412],
      [1280, 720],
    ]) {
      await page.setViewportSize({ width, height })
      await controls()
      await separate('nav', '.launch')
      await tap('levels')
      await controls()
      await separate('#panelTitle', '.tourPick')
      await separate('.tourPick', '.region')
      await separate('#next', '#closePanel')
      await separate('.details', 'nav')
      assert.equal(await page.innerText('[data-level="0"] .stars i'), '★★★')
      await choose(page, '#playMode', 'true')
      assert.equal(await page.locator('button:disabled .lock').count(), 3)
      await choose(page, '#playMode', 'false')
      await choose(page, '#region', '19')
      await controls()
      await tap('garage')
      await controls()
      await separate('nav', '.choices')
      for (let i = 0; i < 7; i++) {
        assert.equal(
          await page.locator('.swatches [aria-pressed=true]').count(),
          1,
        )
        assert.equal(
          await page
            .locator('.swatches button')
            .evaluateAll((bs) => new Set(bs.map((b) => b.dataset.color)).size),
          7,
        )
        await tap('nextCar')
      }
      await page.tap('.swatches button:nth-child(2)')
      await tap('settings')
      await controls()
      await separate('#panelTitle', '.tabs')
      await tap('tiltMode')
      await controls()
      await tap('buttonsMode')
      await choose(page, '[data-opt=map]', 'Right')
      await page.tap('[data-tab=Touch]')
      await controls()
      await page.tap('[data-tab=Keys]')
      await controls()
      await page.tap('[data-tab=Audio]')
      await controls()
      await tap('closePanel')
    }
    const [taps, clicks] = await page.evaluate(() => [
      window.taps,
      window.clicks,
    ])
    assert.ok(taps > 100 && clicks === taps)
    assert.deepEqual(failures, [])
    console.log(
      'Six landscape sizes, button dimensions, 7 paint palettes, stars, region picker, settings, haptics and sound hooks passed',
    )
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
