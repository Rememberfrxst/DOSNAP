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
 import {touchControls} from './src/mobile.js'
 touchControls()
 const noop=()=>{}
 window.taps=window.audioStarts=0
 window.AudioContext=class {constructor(){window.audioStarts++}}
 window.CoastFeedback={tap(){window.taps++}}
 feedback(prefs)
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
          const face = b.querySelector('.driveFace') || b
          if (
            !b.matches('#routeMap, [data-color]') &&
            getComputedStyle(face).backgroundColor !== 'rgba(0, 0, 0, 0.59)'
          ) {
            bad.push([
              b.id || b.textContent,
              getComputedStyle(face).backgroundColor,
            ])
          }
          if (b.matches('[data-variant=icon]:not(#quality)')) {
            const icon = b.querySelector('svg').getBoundingClientRect()
            if (
              Math.abs(icon.left + icon.width / 2 - box.left - box.width / 2) >
                0.5 ||
              Math.abs(icon.top + icon.height / 2 - box.top - box.height / 2) >
                0.5
            )
              bad.push([b.id, 'off center'])
          }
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
    // Use real touch events so pointer capture, cross-key slides and the
    // first key's native :active state are all exercised.
    const cdp = await page.context().newCDPSession(page)
    const send = (type, ...touchPoints) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    const point = async (key, id) => {
      const b = await box('[data-key=' + key + ']')
      return { id, x: b.x + b.width / 2, y: b.y + b.height / 2 }
    }
    const faces = async (...keys) => {
      await page.waitForFunction(
        (expected) => {
          const visible = [
            ...document.querySelectorAll('#touch button.active'),
          ].map((b) => b.dataset.key)
          return (
            expected.length === visible.length &&
            expected.every((k) => visible.includes(k))
          )
        },
        keys,
        { timeout: 4000 },
      )
      const result = await page.evaluate(() =>
        [...document.querySelectorAll('#touch button')].flatMap((b) => {
          const face = getComputedStyle(b.querySelector('.driveFace'))
          const held = b.classList.contains('active')
          if (
            new DOMMatrix(face.transform).m42 !== (held ? 2 : 0) ||
            face.color !==
              (held ? 'rgb(255, 203, 92)' : 'rgb(255, 255, 255)') ||
            face.backgroundColor !== 'rgba(0, 0, 0, 0.59)'
          )
            throw Error('Wrong pressed style for ' + b.dataset.key)
          return held ? [b.dataset.key] : []
        }),
      )
      assert.deepEqual(result.sort(), keys.sort())
    }
    const sizeCheck = async () => {
      const sizes = await page.evaluate(() => {
        document.body.dataset.mode = 'run'
        const keys = [
          ...document.querySelectorAll('#touch [data-variant=drive]'),
        ]
        const originalClasses = document.body.className
        const invalid = []
        for (const manual of [true, false]) {
          document.body.classList.toggle('manual', manual)
          const buttons = keys.filter((b) => b.offsetWidth)
          if (buttons.length !== (manual ? 6 : 5))
            invalid.push('gas visibility')
          for (const swap of [true, false]) {
            document.body.classList.toggle('swap', swap)
            for (const size of [0.78, 1, 1.2]) {
              document.body.style.setProperty('--scale', size)
              for (const b of buttons) {
                const r = b.getBoundingClientRect()
                const face = b.querySelector('.driveFace')
                const icon = face.querySelector('svg').getBoundingClientRect()
                const overlap = buttons.some((other) => {
                  if (other === b) return false
                  const q = other.getBoundingClientRect()
                  return (
                    Math.max(
                      r.left - q.right,
                      q.left - r.right,
                      r.top - q.bottom,
                      q.top - r.bottom,
                    ) < 8
                  )
                })
                if (
                  !b.ariaLabel ||
                  overlap ||
                  icon.width < 24 ||
                  Math.abs(icon.left + icon.width / 2 - r.left - r.width / 2) >
                    0.5 ||
                  Math.abs(icon.top + icon.height / 2 - r.top - r.height / 2) >
                    0.5 ||
                  getComputedStyle(face).backgroundColor !==
                    'rgba(0, 0, 0, 0.59)' ||
                  r.width < 48 ||
                  r.height < 48 ||
                  r.x < 0 ||
                  r.right > innerWidth + 1 ||
                  r.bottom > innerHeight + 1 ||
                  face.scrollWidth > face.clientWidth + 1 ||
                  face.scrollHeight > face.clientHeight + 1
                )
                  invalid.push([
                    innerWidth,
                    size,
                    b.dataset.key,
                    r.width,
                    r.height,
                    face.clientWidth,
                    face.scrollWidth,
                  ])
              }
            }
          }
        }
        document.body.className = originalClasses
        document.body.style.setProperty('--scale', 1)
        document.body.dataset.mode = 'menu'
        return [keys.length, invalid]
      })
      assert.deepEqual(sizes, [6, []])
    }
    for (const [width, height] of [
      [320, 568],
      [360, 780],
      [390, 844],
      [430, 932],
    ]) {
      await page.setViewportSize({ width, height })
      await sizeCheck()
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
      await sizeCheck()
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
    await page.setViewportSize({ width: 844, height: 390 })
    await page.evaluate(() => {
      document.body.dataset.mode = 'run'
    })
    const gas = await point('gas', 1),
      nitro = await point('boost', 1)
    const left = await point('left', 2),
      right = await point('right', 2)
    await faces()
    await send('touchStart', gas, left)
    await faces('left', 'gas')
    await send('touchMove', nitro, right)
    await faces('right', 'boost')
    await send('touchCancel')
    await faces()
    const brake = await point('brake', 1),
      drift = await point('drift', 2)
    await send('touchStart', brake, drift)
    await faces('brake', 'drift')
    await send('touchMove', brake, { ...brake, id: 2, x: brake.x + 4 })
    await faces('brake')
    await send('touchMove', nitro, { ...brake, id: 2, x: brake.x + 4 })
    await faces('boost', 'brake')
    await send('touchEnd')
    await faces()
    assert.equal(await page.locator('#touch.tracking').count(), 0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const duration = await page
      .locator('.driveFace')
      .first()
      .evaluate((face) => getComputedStyle(face).transitionDuration)
    assert.equal(duration, '0.08s')
    const [taps, audioStarts] = await page.evaluate(() => [
      window.taps,
      window.audioStarts,
    ])
    assert.ok(taps > 100)
    assert.equal(audioStarts, 0)
    assert.deepEqual(failures, [])
    console.log(
      'Six landscape and four portrait sizes, manual, auto, swapped sides, centered icons, spacing, 59% black surfaces, press states, slides, multi-touch, button dimensions, 7 paint palettes, stars, region picker, settings, haptics and silent taps passed',
    )
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
