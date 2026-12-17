export const models = [
  {
    name: 'Falken R6',
    type: 'Sport coupé',
    color: 0xff4412,
    mass: 1510,
    top: 82,
    drive: 13.5,
    grip: 1.03,
    brakes: 15,
    cyl: 6,
    rpm: 7900,
    tail: 0.803,
  },
  {
    name: 'Strata S8',
    type: 'AWD sportback',
    color: 0x368bff,
    mass: 1720,
    top: 85,
    drive: 14.3,
    grip: 1.1,
    brakes: 14,
    cyl: 8,
    rpm: 7350,
    tail: 0.842,
  },
  {
    name: 'Vela XR',
    type: 'Mid-engine GT',
    color: 0xffb600,
    mass: 1350,
    top: 91,
    drive: 12.7,
    grip: 0.98,
    brakes: 16,
    cyl: 10,
    rpm: 9050,
    tail: 0.688,
  },
  {
    name: 'Voss RS',
    type: 'Sport estate',
    color: 0xc0dae2,
    mass: 1860,
    top: 78,
    drive: 14.6,
    grip: 1.17,
    brakes: 14.5,
    cyl: 5,
    rpm: 7250,
    tail: 0.89,
  },
]
export const regions = [
  // district, landscape, sky, bend scale, elevation, fog color
  ['Redline Coast', 'palm', 'sunset', 1, 1, 0xffb39b],
  ['Granite Pass', 'pine', 'day', 1.13, 1.55, 0xbad3e3],
  ['Neon Harbour', 'city', 'night', 0.81, 0.57, 0x464766],
  ['Amber Mesa', 'desert', 'gold', 1.18, 1.32, 0xefaf75],
  ['Cedar Vale', 'pine', 'rain', 1.08, 1.08, 0x95a6af],
  ['Pearl Bay', 'palm', 'day', 0.92, 1.12, 0xb1d9e7],
  ['Glacier Peak', 'snow', 'day', 1.21, 1.64, 0xdde9f6],
  ['Metro Storm', 'city', 'rain', 0.94, 0.69, 0x707b99],
  ['Ember Ridge', 'desert', 'sunset', 1.25, 1.36, 0xff9583],
  ['Midnight Mile', 'city', 'night', 1.06, 0.95, 0x252e50],
].map(([name, land, sky, turn, hill, fog]) => ({
  name,
  land,
  sky,
  turn,
  hill,
  fog,
}))
export const modes = [
  'Sprint',
  'Time attack',
  'Drift',
  'Charge hunt',
  'Showdown',
]
export function route(id) {
  const zone = Math.floor(id / 5),
    kind = id % 5,
    region = regions[zone]
  const { name, land, sky, turn, hill, fog } = region
  const length =
    id === 0
      ? 3990
      : [2250, 2080, 2520, 2820, 3260][kind] + zone * 117 + ((id * 11) % 187)
  const a = turn * (0.89 + 0.17 * Math.cos(id * 2.19)),
    phase = id * 2.618
  const waves = [
    [a * 62, 182 + 18 * Math.cos(id), phase],
    [a * 26, 103 + 11 * Math.sin(id), phase * 0.63],
    [a * -12, 67 + 8 * Math.cos(phase), phase * 0.33],
  ]
  const center = (s) =>
    waves.reduce((v, [amp, w, p]) => v + amp * Math.sin(s / w + p), 0)
  const slope = (s) =>
    waves.reduce((v, [amp, w, p]) => v + (amp / w) * Math.cos(s / w + p), 0)
  const height = (s) =>
    15 +
    hill *
      (5.7 * Math.sin(s / (157 + kind * 12) + phase) +
        2.15 * Math.sin(s / 79 + phase * 0.77))
  let km = 0
  for (let s = 0; s < length; s += 4)
    km +=
      (Math.min(4, length - s) *
        Math.hypot(1, slope(s), (height(s + 2) - height(s - 2)) / 4)) /
      1000
  const target = [
    zone < 5 ? 3 : 2,
    Math.ceil(5 + (km * 1000) / (61 + zone * 1.55)),
    90 + zone * 25,
    4 + Math.floor(zone * 0.55),
    1,
  ][kind]
  const goal = [
    'Finish top ' + target,
    'Beat ' + target + ' s',
    'Drift ' + target + ' m',
    'Hit ' + target + ' pads',
    'Win the race',
  ][kind]
  const surface =
    sky === 'rain' ? 0.8 : land === 'snow' ? 0.74 : land === 'desert' ? 0.94 : 1
  return {
    id,
    name,
    zone,
    kind,
    land,
    sky,
    fog,
    center,
    slope,
    height,
    length,
    km,
    target,
    goal,
    surface,
    mode: modes[kind],
    solo: kind === 1 || kind === 2,
  }
}
export const levels = Array.from({ length: 50 }, (_, i) => route(i))
export function passed(r) {
  const { target, kind } = r.stage
  return (
    r.s >= r.stage.length &&
    [
      r.rank <= target,
      r.time <= target,
      r.driftMetres >= target,
      r.picked >= target,
      r.rank === 1,
    ][kind]
  )
}
export function objective(r) {
  const { kind, target, goal } = r.stage
  return [
    goal,
    Math.max(0, target - r.time).toFixed(1) + ' S LEFT',
    Math.floor(r.driftMetres) + ' / ' + target + ' M DRIFT',
    r.picked + ' / ' + target + ' PADS',
    goal,
  ][kind].toUpperCase()
}
