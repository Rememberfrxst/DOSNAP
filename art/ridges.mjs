// Offline horizon normal bake. Each column marches through a rocky heightfield
// from the valley floor. Store the visible slope and distance, not a baked sky.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const width = 3072,
  height = 224,
  depth = 480
let state = 231995
const table = Float32Array.from(
  { length: 65536 },
  () => (state = (state * 16807) % 2147483647) / 2147483647,
)
function noise(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y)
  let u = x - i,
    v = y - j
  u = u * u * (3 - 2 * u)
  v = v * v * (3 - 2 * v)
  const k = (i + j * 256) & 65535
  return (
    (table[k] * (1 - u) + table[(k + 1) & 65535] * u) * (1 - v) +
    (table[(k + 256) & 65535] * (1 - u) + table[(k + 257) & 65535] * u) * v
  )
}
function elevation(x, y) {
  let h = 0,
    gain = 0.63
  const warp = (noise(x * 1.5, y * 1.5) - 0.5) * 0.26
  x += warp
  for (let k = 0; k < 8; k++) {
    const v = 1 - Math.abs(2 * noise(x, y) - 1)
    h += gain * v * v
    const a = 1.69 * x + 1.21 * y
    y = 1.69 * y - 1.21 * x
    x = a
    gain *= 0.49
  }
  return h
}
const data = new Float32Array(width * depth)
const radii = Float32Array.from({ length: depth }, (_, i) => 1 + i * 0.00265)
for (let x = 0; x < width; x++) {
  const angle = (x / width) * 2 * Math.PI
  for (let j = 0; j < depth; j++) {
    const r = radii[j]
    const z = elevation(
      Math.sin(angle) * r * 2.18 + 205,
      Math.cos(angle) * r * 2.18 + 95,
    )
    data[x * depth + j] =
      (0.066 + 0.48 * z) * Math.min(1, (r - 1) * 1.26) - 0.064
  }
}
const pixels = Buffer.alloc(width * height * 4)
for (let x = 0; x < width; x++) {
  const start = x * depth
  let filled = 0
  for (let i = 1; i < depth - 1; i++) {
    const r = radii[i]
    const rise = data[start + i]
    const span = Math.min(
      height,
      Math.round((height * (rise / r + 0.045)) / 0.355),
    )
    if (span <= filled) continue
    const dx =
      (data[((x + 1) % width) * depth + i] -
        data[((x + width - 1) % width) * depth + i]) /
      ((2 * r * 6.283) / width)
    const dz = (data[start + i + 1] - data[start + i - 1]) / 0.0053
    const len = Math.hypot(1, dx, dz)
    while (filled < span) {
      const k = 4 * ((height - 1 - filled) * width + x)
      pixels[k] = Math.round(127 - (126 * dx) / len)
      pixels[k + 1] = Math.round(255 / len)
      pixels[k + 2] = Math.floor((i * 255) / depth)
      pixels[k + 3] = 255
      filled++
    }
  }
}
execFileSync(
  'magick',
  [
    '-size',
    width + 'x' + height,
    '-depth',
    '8',
    'rgba:-',
    '-quality',
    '85',
    fileURLToPath(new URL('./ridges.webp', import.meta.url)),
  ],
  { input: pixels },
)
