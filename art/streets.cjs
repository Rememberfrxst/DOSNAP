// Offline texture bake. Run with @napi-rs/canvas 0.1.100 and a folder containing
// the six CC0 1K diffuse maps listed below, saved as <asset id>.jpg.
// node art/streets.cjs /path/to/photos
const { createCanvas, loadImage } = require('@napi-rs/canvas')
const { writeFileSync } = require('node:fs')
const { join } = require('node:path')
const photos = {}
let state = 159
const random = () => (state = (state * 16807) % 2147483647) / 2147483647
const save = (canvas, name, quality = 79) =>
  writeFileSync(
    join(__dirname, name + '.webp'),
    canvas.toBuffer('image/webp', quality),
  )
async function bake() {
  for (const name of [
    'clay_roof_tiles_02',
    'concrete_pavement',
    'leafy_grass',
    'white_plaster_02',
    'weathered_plank_siding',
    'red_bricks_04',
  ]) {
    const photo = (photos[name] = await loadImage(
      join(process.argv[2], name + '.jpg'),
    ))
    if (
      ['clay_roof_tiles_02', 'concrete_pavement', 'leafy_grass'].includes(name)
    ) {
      const tile = createCanvas(512, 512)
      tile.getContext('2d').drawImage(photo, 0, 0, 512, 512)
      save(tile, name, 76)
    }
  }
  for (const theme of ['homes', 'highstreet', 'avenue', 'afterdark']) {
    const home = theme === 'homes',
      town = theme === 'highstreet',
      city = !home && !town,
      night = theme === 'afterdark'
    const w = city ? 512 : 768,
      h = city ? 1024 : 512
    const sheet = createCanvas(2 * w, 2 * h)
    const c = sheet.getContext('2d')
    function box(x, y, dx, dy, col) {
      c.fillStyle = col
      c.fillRect(x, y, dx, dy)
    }
    function fade(x, y, dx, dy, ...colors) {
      const g = c.createLinearGradient(x, y, x, y + dy)
      colors.forEach((co, i) => g.addColorStop(i / (colors.length - 1), co))
      box(x, y, dx, dy, g)
    }
    for (let k = 0; k < 4; k++) {
      c.save()
      c.translate((k % 2) * w, (k >> 1) * h)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      const rows = city ? 11 : home ? 2 : 4,
        cols = home ? 4 : city ? [7, 8, 6, 9][k] : [5, 6, 6, 7][k]
      const brick = k === 1,
        modern = k === 3 && city
      const paint = (
        home
          ? ['#fff2cc', '#ffb899', '#d9e8ee', '#d1e3bf']
          : town
            ? ['#ffd6aa', '#d59681', '#ffd995', '#8fb7ba']
            : ['#d3d5d4', '#d68364', '#ffe9c7', '#6a8ba7']
      )[k]
      const map = brick
        ? photos.red_bricks_04
        : home && k > 1
          ? photos.weathered_plank_siding
          : photos.white_plaster_02
      const span = brick ? 197 : 280
      for (let y = 0; y < h; y += span)
        for (let x = 0; x < w; x += span) c.drawImage(map, x, y, span, span)
      c.globalCompositeOperation = 'multiply'
      box(0, 0, w, h, paint)
      c.globalCompositeOperation = 'source-over'
      box(0, 0, w, h, paint + '40')
      if (night) box(0, 0, w, h, '#0b1031bf')
      const accent = ['#18574e', '#892d23', '#1a2c42', '#975335'][k]
      const trim = brick
        ? '#c2aa90'
        : night
          ? '#636070'
          : modern
            ? '#43515e'
            : '#f4e8cf'
      const fw = w / cols,
        fh = h / rows
      const reflected = Array.from({ length: 12 }, () => random() * 0.49 + 0.11)
      function windowBay(x, y, width, height, shop = false) {
        const lit = random() < (night ? 0.59 : 0.095) || shop
        box(x - 5, y - 5, width + 10, height + 12, '#2614144a')
        box(x - 4, y - 3, width + 8, height + 7, trim)
        box(x - 2, y - 2, width + 4, height + 5, '#222333')
        const warm = random() > 0.25
        fade(
          x,
          y,
          width,
          height,
          ...(lit
            ? warm
              ? ['#764736', '#ffc379', '#fff6cf', '#8f6441']
              : ['#264c68', '#d3fff9', '#96cbd9', '#524950']
            : night
              ? ['#152448', '#2e3250', '#101a2e']
              : ['#406383', '#9dbecd', '#50657a', '#202b3b']),
        )
        c.save()
        c.beginPath()
        c.rect(x, y, width, height)
        c.clip()
        const nx = (x + 0.5 * width) / w
        if (lit) {
          box(x + 4, y + height * 0.14, width - 8, 2.5, '#fffad1')
          for (let i = 0; i < 5; i++)
            box(
              x + random() * width,
              y + height * 0.44 + random() * 0.45 * height,
              3 + random() * width * 0.22,
              height,
              '#1c182868',
            )
        } else {
          for (let i = 0; i < 6; i++) {
            const a = x + (i * width) / 6
            const top =
              y + height * (reflected[Math.floor(11 * nx)] + 0.055 * i)
            box(a, top, width * 0.18, height, '#13293d88')
            for (let b = top + 4; b < y + height; b += 7)
              box(a + 1, b, width * 0.1, 2, '#b2c9cc55')
          }
        }
        if (shop) {
          for (let j = 1; j <= 3; j++) {
            const shelf = y + height * (0.12 + j * 0.2)
            for (let n = 0; n < 8; n++)
              box(
                x + (width * n) / 8,
                shelf - random() * height * 0.12,
                width * 0.087,
                height * 0.13,
                ['#ffda8a', '#845243', '#544239', '#461c16'][
                  Math.floor(random() * 4)
                ],
              )
            box(x, shelf, width, 3, '#4b2b24')
          }
        } else if (random() < 0.47) {
          const stop = height * random() * 0.62
          box(x, y, width, stop, lit ? '#b28a50b0' : '#81939fc7')
          for (let i = 0; i < stop; i += 4)
            box(x, y + i, width, 1.2, '#1919296a')
        }
        if (!modern) {
          box(x, y + height * 0.38, width, home ? 5 : 2.5, '#1c1d26')
          box(x, y + height * 0.38 + 2, width, 1, trim)
          box(x + width * 0.49, y, home ? 5 : 2.5, height, '#1e2024')
          box(x + width * 0.49, y, 1, height, trim)
        }
        fade(x, y, width, height * 0.25, '#090d1bc0', '#160e1100')
        c.restore()
        if (!modern && !shop) {
          box(x - 8, y + height + 5, width + 16, 6, '#241e2070')
          box(x - 9, y + height + 3, width + 18, 4, trim)
          box(x - 9, y + height + 3, width + 18, 1.5, '#fff9e8ab')
        }
      }
      for (let row = 0; row < rows; row++) {
        const y = row * fh
        const retail = !home && row === rows - 1
        fade(0, y, w, fh * 0.21, '#251c2580', '#1d102500')
        if (!home) {
          box(0, y, w, 4, trim)
          box(0, y + 4, w, 2, '#0b0e1e85')
        }
        for (let col = 0; col < cols; col++) {
          const ww =
            fw *
            (home ? 0.46 : modern ? 0.9 : retail ? 0.865 : brick ? 0.54 : 0.63)
          const x = col * fw + (fw - ww) / 2
          const top = y + fh * (retail ? 0.28 : modern ? 0.08 : 0.19)
          const wh = fh * (modern ? 0.77 : retail ? 0.69 : 0.61)
          if (home) {
            for (const edge of [x - 33, x + ww + 7]) {
              box(edge, top - 1, 26, wh + 2, '#272625')
              for (let j = 0; j < wh; j += 6)
                box(edge + 1, top + j, 24, 5, accent)
            }
          } else if (!brick && col && !retail) {
            box(col * fw - 3, y + 4, 7, fh - 4, trim)
            box(col * fw + 4, y + 4, 3, fh - 4, '#14172556')
          }
          windowBay(x, top, ww, wh, retail)
        }
        if (retail) {
          box(0, y, w, fh * 0.29, accent)
          box(0, y + fh * 0.27, w, 1.8, '#d7af72')
          c.textAlign = 'center'
          c.font = 'bold ' + Math.floor(fh * 0.18) + 'px sans-serif'
          c.fillStyle = '#fff4da'
          c.fillText(
            (town
              ? [
                  'B R E A D   &   C O .',
                  'WESTPORT    MARKET',
                  'C A F É    L U N A',
                  'PORT   HAVEN   BOOKS',
                ]
              : [
                  'G R A N D    H O T E L',
                  'HUDSON   DELI',
                  'P A R K   P L A Z A',
                  'B R O A D W A Y',
                ])[k],
            w / 2,
            y + fh * 0.207,
            w * 0.9,
          )
        }
      }
      if (home) {
        box(0.42 * w, h - 210, 0.16 * w, 210, trim)
        box(0.43 * w, h - 198, 0.14 * w, 198, accent)
        windowBay(0.448 * w, h - 182, 0.104 * w, 77)
        box(0.53 * w, h - 78, 9, 5, '#ffd75e')
      }
      fade(0, 0, w, h * 0.12, '#160e17a8', '#27192600')
      fade(0, h * 0.83, w, h * 0.17, '#1d162600', '#0b132c78')
      for (let x of [0, w - 14]) {
        box(x, 0, 14, h, trim)
        box(x + 10, 0, 4, h, '#221c2360')
      }
      c.restore()
    }
    save(sheet, theme, 82)
  }
}
bake().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

// Pre-render a sunlit canopy. Two crossed cutouts replace 240 triangles per tree.
function sycamore() {
  const sheet = createCanvas(640, 768)
  const c = sheet.getContext('2d')
  c.translate(320, 0)
  c.scale(0.73, 1)
  c.translate(-353, 0)
  let treeSeed = 1674
  const r = () => (treeSeed = (treeSeed * 16807) % 2147483647) / 2147483647
  const branches = []
  function branch(x, y, a, len, w, n) {
    const ex = x + Math.sin(a) * len,
      ey = y - Math.cos(a) * len
    c.strokeStyle = '#44372b'
    c.lineWidth = w
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(ex, ey)
    c.stroke()
    if (n < 3) branches.push([ex, ey])
    if (n > 0) {
      for (let side of [-1, 1])
        branch(
          ex,
          ey,
          a + side * (r() * 0.48 + 0.2),
          len * (0.62 + r() * 0.18),
          w * 0.57,
          n - 1,
        )
      if (n > 1) branch(ex, ey, a * 0.7 + 0.1, len * 0.61, w * 0.67, n - 1)
    }
  }
  branch(320, 778, 0.02, 215, 26, 5)
  branches.sort((a, b) => a[1] - b[1])
  for (const [x, y] of branches) {
    const h = 36 + r() * 46
    const tone = r() * 14 - 6
    for (let i = 0; i < 560; i++) {
      const a = r() * Math.PI * 2,
        rad = (r() + r()) * 0.51
      const u = Math.cos(a) * rad,
        v = Math.sin(a) * rad
      const lum = 27 + tone + u * 12 - v * 18 + (r() - 0.5) * 19
      c.fillStyle = 'hsl(' + (84 + r() * 16) + ' 39% ' + Math.max(9, lum) + '%)'
      c.beginPath()
      c.ellipse(
        x + u * h,
        y + v * h * 0.8,
        r() * 3 + 1,
        2 + r() * 6,
        r() * Math.PI,
        0,
        Math.PI * 2,
      )
      c.fill()
    }
  }
  save(sheet, 'sycamore', 77)
}
sycamore()
