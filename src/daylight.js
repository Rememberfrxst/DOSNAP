import * as T from 'three'
import day from '../art/sky-day.webp'
import sunset from '../art/sky-sunset.webp'
import gold from '../art/sky-gold.webp'
import night from '../art/sky-night.webp'
import rain from '../art/sky-rain.webp'

// Source sun longitude in a 2048px panorama, elevation, key colour and strength,
// upper hemisphere, ground bounce, sky strength and low fill.
const lighting = {
  day: [
    day,
    1218,
    48,
    0xfff1d6,
    2.75,
    0xd9ebff,
    0xb6a39a,
    1.49,
    0xbfd9ff,
    1.04,
  ],
  sunset: [
    sunset,
    1220,
    10,
    0xffb273,
    3.25,
    0xffdbca,
    0xa084a3,
    1.37,
    0xbad3ff,
    1.13,
  ],
  gold: [
    gold,
    1255,
    5,
    0xffc274,
    3.17,
    0xffe6ca,
    0xa29ca9,
    1.54,
    0xb8d7ff,
    1.03,
  ],
  rain: [
    rain,
    1191,
    23,
    0xdde9ff,
    0.65,
    0xcedeef,
    0x7c8493,
    1.72,
    0x9bcaef,
    0.74,
  ],
  night: [
    night,
    1228,
    26,
    0x819eff,
    0.5,
    0xbcd0fd,
    0xad83ab,
    0.87,
    0x87cefd,
    1.08,
  ],
}
export function daylight(stage) {
  const [url, lon, alt, key, power, sky, bounce, ambient, fill, rim] =
    lighting[stage.sky]
  const azimuth =
    (stage.land === 'palm'
      ? 32
      : stage.land === 'mountain'
        ? 17
        : stage.sky === 'day'
          ? 52
          : 38) + [0, -14, 6, -11, 9][stage.kind]
  const theta = (azimuth * Math.PI) / 180
  const phi = (alt * Math.PI) / 180
  const direction = new T.Vector3(
    Math.sin(theta) * Math.cos(phi),
    Math.sin(phi),
    -Math.cos(theta) * Math.cos(phi),
  )
  return {
    direction,
    offset: lon / 2048 - azimuth / 360,
    url,
    illuminate(sun, hemi, back) {
      sun.position.copy(direction)
      sun.color.set(key)
      sun.intensity = power
      hemi.color.set(sky)
      hemi.groundColor.set(bounce)
      hemi.intensity = ambient
      back.color.set(fill)
      back.intensity = rim
    },
  }
}
