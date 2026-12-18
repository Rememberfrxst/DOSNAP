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
 window.setView=async(id,s)=>{
  let done
  const loaded=new Promise(resolve=>{done=resolve})
  T.DefaultLoadingManager.onLoad=done
  T.DefaultLoadingManager.itemStart("frame")
  select(id)
  T.DefaultLoadingManager.itemEnd("frame")
  change('run')
  Object.assign(race,{v:52,s,time:5,started:1,gear:5})
  race.bots.forEach((b,i)=>{b.s=s+[23,34,60,91][i];b.v=49})
  await loaded
  T.DefaultLoadingManager.onLoad=undefined
  cam.fov=62
  update(now+=200)
  const stats=renderer.info.render
  return [stats.calls,stats.triangles,renderer.info.memory.textures]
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
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.waitForFunction(() => !!window.setView)
    fs.mkdirSync('test-output', { recursive: true })
    const results = {}
    const views = [
      [0, 92, 'coast'],
      [20, 58, 'village'],
      [25, 116, 'town'],
      [45, 58, 'city'],
      [30, 101, 'snow'],
      [40, 208, 'alpine'],
      [5, 182, 'forest'],
      [35, 90, 'rain'],
      [10, 70, 'night'],
      [15, 61, 'desert'],
    ]
    for (const [id, s, name] of views) {
      if (process.argv.length > 2 && !process.argv.slice(2).includes(name))
        continue
      const stats = await page.evaluate(
        ([id, s]) => window.setView(id, s),
        [id, s],
      )
      results[name] = stats
      console.log(name, stats)
      assert.ok(stats[0] > 0 && stats[1] > 0 && stats[2] < 100)
      await page.screenshot({ path: 'test-output/view-' + name + '.png' })
      assert.deepEqual(errors, [])
    }
    fs.writeFileSync(
      'test-output/scenery.json',
      JSON.stringify(results, null, 2),
    )
  } finally {
    server.close()
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
