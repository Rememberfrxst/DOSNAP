// Pre-render two branching patterns and two seasons for the crossed tree planes.
const { createCanvas } = require('@napi-rs/canvas')
const { writeFileSync } = require('node:fs')
const { join } = require('node:path')
const canvas = createCanvas(1024, 1024)
const c = canvas.getContext('2d')
function twig(x, y, endX, endY, width, color) {
  c.beginPath()
  c.strokeStyle = color
  c.lineWidth = width
  c.moveTo(x, y)
  c.lineTo(endX, endY)
  c.stroke()
}
c.lineCap = 'round'
for (let i = 0; i < 4; i++) {
  let state = 37 + (i % 2) * 937
  const rand = () => (state = (state * 16807) % 2147483647) / 2147483647
  const winter = i >= 2,
    slim = i % 2
  const trunk = (y) => 256 + 7 * Math.sin(y * 0.005)
  c.save()
  c.translate(512 * (i % 2), 512 * (i >> 1))
  c.scale(1, 0.5)
  twig(256, 1015, 256, 255, 18, '#453227')
  twig(262, 1015, 261, 255, 6, '#946d51')
  for (let y = 255; y > 54; y--)
    twig(trunk(y + 1), y + 1, trunk(y), y, y / 19, '#493328')
  for (let ring = 0; ring < 29; ring++) {
    const t = ring / 29
    const base = (slim ? 810 : 882) * (1 - t) + 22
    const size = (slim ? 177 : 220) * Math.pow(1 - t, 0.68) + 9
    for (let b = 0; b < 7; b++) {
      const a = ring * 1.396 + (b * 2 * Math.PI) / 7
      const dir = Math.cos(a)
      const len = size * (0.75 + 0.25 * rand())
      const reach = dir * len
      const rise = 0.06 + 0.31 * rand()
      const y = base + rand() * 24
      const u = trunk(y)
      const light = rand() * 0.32 + dir * 0.25 + t * 0.25
      for (let j = 0; j < 30; j++) {
        const f = j / 30
        const x = u + f * reach
        const v =
          y +
          len * (rise * f + 0.42 * f * (1 - f)) +
          Math.sin(a) * len * 0.1 * f
        const z = light + f * 0.4
        const green =
          z < 0.21
            ? '#102926'
            : z < 0.41
              ? '#173931'
              : z < 0.58
                ? '#244734'
                : z < 0.73
                  ? '#385a3c'
                  : z < 0.93
                    ? '#567847'
                    : '#809857'
        const cover = winter && f > 0.15 && rand() > 0.21
        const snow = z < 0.42 ? '#889bac' : z < 0.7 ? '#b6cbda' : '#eff9fb'
        const arm = (10 + 18 * rand()) * (1 - 0.45 * t)
        twig(x, v, x + dir * arm * 0.5, v + arm, 5 + rand() * 7, green)
        for (let k = 0; k < 7; k++) {
          const dx = (dir * 0.64 + rand() - 0.55) * arm
          const dy = (rand() - 0.42) * arm * 1.76
          twig(
            x,
            v,
            x + dx,
            v + dy,
            1 + rand() * 4,
            cover && dy <= 1 ? snow : green,
          )
        }
        if (cover) twig(x, v - 7, x + dir * 12, v - 6, 4 + rand() * 7, snow)
      }
    }
  }
  c.restore()
}
writeFileSync(join(__dirname, 'firs.webp'), canvas.toBuffer('image/webp', 78))
