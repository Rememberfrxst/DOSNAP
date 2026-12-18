import assert from 'node:assert/strict'
import { roadShadows } from '../src/shade.js'
import { levels } from '../src/stages.js'

const sun = { x: 0.7, y: 0.5, z: -0.45 }
for (const stage of levels) {
  const shadows = roadShadows(stage, sun)
  const { image } = shadows.map
  const daylight = !['night', 'rain'].includes(stage.sky)
  assert.ok(image.height <= 2048 && image.width <= 2048)
  const version = shadows.map.version
  shadows.begin(0)
  shadows.cast(80, 14, 15, 4)
  shadows.cast(60, 12, 9, 3, 0.8, true)
  assert.equal(
    image.data.some((v) => v > 0),
    daylight,
  )
  const projected = shadows.map.version
  assert.equal(projected, version + Number(daylight))
  shadows.begin(0)
  shadows.cast(140, 16, 42, 9)
  assert.equal(shadows.map.version, projected)
  const end = Math.floor(stage.length / 160) * 160
  shadows.begin(end)
  shadows.cast(stage.length, 14, 29, 8)
  if (daylight) {
    const strip = Math.floor((stage.length + 160) / 1024)
    const y = Math.floor(2 * (stage.length + 160)) % 2048
    const col = strip * 64 + 32 + 22
    assert.ok(
      image.data[y * image.width + col] > 0,
      'lit edge at finish ' + stage.id,
    )
  }
  shadows.map.dispose()
}
console.log(
  'All 100 shadow maps passed projection, bounds, rain/night and retry checks',
)
