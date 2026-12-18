// Bake 2K CC0 Poly Haven RGBE domes into compact upper hemispheres.
// Inputs are the 2K .hdr files named <id>.hdr. Needs ImageMagick 7.
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { FloatType } from 'three'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const domes = {
  day: ['kloofendal_48d_partly_cloudy_puresky', 0.97],
  sunset: ['evening_road_01_puresky', 0.31],
  gold: ['kloppenheim_06_puresky', 0.58],
  rain: ['kloofendal_overcast_puresky', 0.175],
  night: ['qwantani_night_puresky', 0.25],
}
for (const [weather, [name, exposure]] of Object.entries(domes)) {
  const bytes = readFileSync(join(process.argv[2], name + '.hdr'))
  const { width, height, data } = new HDRLoader()
    .setDataType(FloatType)
    .parse(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    )
  const rgb = Buffer.alloc(((width * height) / 2) * 3)
  // Filmic highlight rolloff and a warmer white balance at low elevation.
  for (let i = 0; i < rgb.length; i++) {
    const channel = i % 3,
      pixel = Math.floor(i / 3)
    const horizon = ((Math.floor(pixel / width) * 2) / height) ** 3
    const shift =
      weather === 'sunset'
        ? [1.7, 0.04, -0.68][channel]
        : weather === 'gold'
          ? [0.62, 0.04, -0.38][channel]
          : 0
    const a = data[pixel * 4 + channel] * exposure * (1 + shift * horizon)
    const tone = (a * (2.51 * a + 0.03)) / (a * (2.43 * a + 0.59) + 0.14)
    const filter =
      weather === 'night'
        ? [0.28, 0.38, 0.66][channel]
        : weather === 'rain'
          ? [0.83, 0.95, 1][channel]
          : 1
    rgb[i] = Math.round(255 * filter * Math.pow(Math.min(1, tone), 1 / 2.2))
  }
  const file = fileURLToPath(
    new URL('./sky-' + weather + '.webp', import.meta.url),
  )
  execFileSync(
    'magick',
    [
      '-size',
      width + 'x' + height / 2,
      '-depth',
      '8',
      'rgb:-',
      '-quality',
      '89',
      file,
    ],
    { input: rgb },
  )
}
