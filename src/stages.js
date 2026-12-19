import { planJumps } from './jumps.js'
export const models = [
  {
    name: 'Falken R6',
    voice: 'r6',
    type: 'Sport coupé',
    color: 0xff4412,
    mass: 1510,
    top: 93.5,
    drive: 16.5,
    grip: 1.03,
    brakes: 17.2,
    cyl: 6,
    rpm: 7900,
    tail: 0.803,
  },
  {
    name: 'Strata S8',
    voice: 's8',
    type: 'AWD sportback',
    color: 0x368bff,
    mass: 1720,
    top: 96.9,
    drive: 17.4,
    grip: 1.1,
    brakes: 16.1,
    cyl: 8,
    rpm: 7350,
    tail: 0.842,
  },
  {
    name: 'Vela XR',
    voice: 'vela',
    type: 'Mid-engine GT',
    color: 0xffb600,
    mass: 1350,
    top: 103.7,
    drive: 15.5,
    grip: 0.98,
    brakes: 18.4,
    cyl: 10,
    rpm: 9050,
    tail: 0.688,
  },
  {
    name: 'Voss RS',
    voice: 'avant',
    type: 'Sport estate',
    color: 0xc0dae2,
    mass: 1860,
    top: 88.9,
    drive: 17.8,
    grip: 1.17,
    brakes: 16.7,
    cyl: 5,
    rpm: 7250,
    tail: 0.89,
  },
  {
    name: 'Rossa T6',
    voice: 'rossa',
    type: 'Open speedster',
    color: 0x00c7a2,
    mass: 1235,
    top: 98.0,
    drive: 17.2,
    grip: 1.07,
    brakes: 18.6,
    cyl: 6,
    rpm: 8650,
    tail: 0.702,
  },
  {
    name: 'Iron V8',
    voice: 'iron',
    type: 'Muscle fastback',
    color: 0x9948de,
    mass: 1835,
    top: 101.5,
    drive: 18.9,
    grip: 0.93,
    brakes: 16.4,
    cyl: 8,
    rpm: 6850,
    tail: 0.847,
  },
  {
    name: 'Nova R5',
    voice: 'nova',
    type: 'Rally hatch',
    color: 0xf1f3ff,
    mass: 1285,
    top: 87.8,
    drive: 17.6,
    grip: 1.2,
    brakes: 18.1,
    cyl: 5,
    rpm: 8250,
    tail: 0.845,
  },
]
export const enduranceStart = 50
export const regions = [
  // district, landscape, sky, bend scale, elevation, fog color
  ['Redline Coast', 'palm', 'sunset', 1, 1, 0xffb39b],
  ['Granite Pass', 'pine', 'day', 1.13, 1.55, 0xbad3e3],
  ['Neon Harbour', 'city', 'night', 0.81, 0.57, 0x464766],
  ['Amber Mesa', 'desert', 'gold', 1.18, 1.32, 0xefaf75],
  ['Cedar Vale', 'village', 'day', 1.08, 1.08, 0xbcd5cf],
  ['Port Haven', 'town', 'gold', 0.92, 1.12, 0xb1d9e7],
  ['Glacier Peak', 'snow', 'day', 1.21, 1.64, 0xdde9f6],
  ['Metro Storm', 'city', 'rain', 0.94, 0.69, 0x707b99],
  ['Alpine Ridge', 'mountain', 'sunset', 1.25, 1.36, 0xff9583],
  ['New York', 'nyc', 'day', 1.06, 0.38, 0xb3d1e6],
  ['Coral Keys', 'palm', 'day', 0.87, 0.69, 0xc3e4fa],
  ['Black Pines', 'pine', 'gold', 1.06, 1.4, 0xffce98],
  ['Copper Dunes', 'desert', 'sunset', 0.94, 1.53, 0xffa17c],
  ['Steel Bay', 'city', 'day', 0.92, 0.65, 0xb3d1e6],
  ['River Glen', 'village', 'gold', 1.02, 1.12, 0xffd5a6],
  ['Old Verona', 'town', 'sunset', 0.89, 1.2, 0xffaa96],
  ['Arctic Pass', 'snow', 'gold', 1, 1.64, 0xffdabb],
  ['Pacific Way', 'palm', 'sunset', 0.98, 1.18, 0xffab90],
  ['Crown Range', 'mountain', 'day', 1.14, 1.6, 0xbad3e3],
  ['Empire City', 'nyc', 'night', 0.98, 0.53, 0x23294b],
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
const courses = [
  ['Bay Bridge', 'High Tide', 'Sunset Run', 'Palm Pier', 'Breakwater'],
  ['Old Quarry', 'Timberline', 'Devil’s Elbow', 'North Face', 'Stone Arch'],
  ['Docklands', 'After Hours', 'The Marina', 'East Pier', 'Port Lights'],
  ['Dust Valley', 'Canyon Road', 'Salt Flats', 'Red Rocks', 'Echo Pass'],
  ['Orchard Lane', 'Mill Creek', 'Hill Farm', 'Cedar Green', 'Harvest Road'],
  ['High Street', 'Market Row', 'Old Quarter', 'Clock Tower', 'Town Square'],
  ['Frost Line', 'Ice Shelf', 'White Valley', 'Summit Road', 'Avalanche'],
  ['Cloudburst', 'Rain District', 'Overpass', 'Wet Circuit', 'Skyway'],
  ['Eagle Peak', 'The Ravine', 'Alpine Lake', 'Cliff Road', 'High Divide'],
  ['Midtown', 'Fifth Avenue', 'Broadway', 'West Side', 'Empire Mile'],
  ['Sea Glass', 'South Jetty', 'Lagoon Drive', 'Island Hop', 'Blue Horizon'],
  ['Pine Hollow', 'Bear Creek', 'Ridge Turn', 'Fern Valley', 'Forest Run'],
  ['Sand River', 'Dune Line', 'Dry Wash', 'Sun Temple', 'Painted Sky'],
  ['Canal Street', 'Bay Tunnel', 'Terminal Nine', 'East Docks', 'Iron Bridge'],
  ['Grain Mill', 'Farm Road', 'Brook Bend', 'Vineyards', 'Long Meadow'],
  ['South Wall', 'Bell Tower', 'Piazza Run', 'Old Stone', 'Grand Canal'],
  ['Ice Road', 'Polar Light', 'Snow Drift', 'North Wind', 'Frozen Lake'],
  ['Ocean View', 'Cape Sunset', 'Rocky Shore', 'Surf Line', 'Last Light'],
  ['Sky Pass', 'Wolf Trail', 'Cloud Nine', 'Pinnacle', 'High Country'],
  ['Cross Town', 'Uptown', 'East River', 'Neon Mile', 'Grand Finale'],
]
export function route(id) {
  const zone = Math.floor(id / 5),
    kind = id % 5,
    region = regions[zone]
  const { name, land, turn, hill } = region
  const endurance = id >= enduranceStart
  const sectors = endurance ? 10 : 4
  const sky = endurance
    ? land === 'snow'
      ? ['day', 'gold', 'day', 'sunset', 'gold'][kind]
      : land === 'nyc' || land === 'city'
        ? ['gold', 'day', 'rain', 'sunset', 'night'][kind]
        : ['day', 'gold', 'sunset', 'rain', region.sky][kind]
    : land === 'nyc'
      ? ['day', 'gold', 'night', 'rain', 'sunset'][kind]
      : land === 'town' || land === 'village'
        ? ['day', 'gold', 'sunset', 'rain', region.sky][kind]
        : region.sky
  const fog =
    sky === region.sky
      ? region.fog
      : {
          day: 0xb3d1e6,
          gold: 0xffc38d,
          night: 0x252e50,
          rain: 0x8292a6,
          sunset: 0xffab90,
        }[sky]
  // Preserve the original 50 courses. The endurance tour adds 400 m per event.
  const km = endurance
    ? (10400 + 400 * (id - enduranceStart)) / 1000
    : (2600 + 150 * id) / 1000
  const a =
      (id === 0
        ? 0.34
        : endurance
          ? 0.65 + 0.016 * (zone - 10)
          : 0.49 + zone * 0.038) *
      turn *
      (0.89 + 0.17 * Math.cos(id * 2.19)),
    phase = id * 2.618
  const waves = [
    [a * 62, 182 + 18 * Math.cos(id), phase],
    [a * 26, 103 + 11 * Math.sin(id), phase * 0.63],
    [a * -12, 67 + 8 * Math.cos(phase), phase * 0.33],
  ]
  // Longer sweeps across the valley alternate with tighter groups of bends.
  if (endurance) waves.push([48 * turn, 325 + 18 * kind, phase * 0.83])
  // Linked S-bends with a gradual run-in after the launch grid. Keep the
  // analytic derivative in sync for the road mesh, jump planner and physics.
  const radius = (endurance ? 53 : 46) + 6 * Math.cos(phase * 0.73)
  const strength =
    radius *
    (0.105 + 0.027 * turn + 0.009 * kind) *
    (land === 'snow' ? 0.69 : sky === 'rain' ? 0.8 : 1)
  // Tightening bends on the second half of each switchback. A smooth
  // entry and exact derivative keep roadside objects, AI and tyres aligned.
  const danger =
    kind === 4 || (kind === 0 && zone >= 3) || (kind === 1 && endurance)
  const switchback =
    (danger ? 1.74 : 1.26) *
    (land === 'snow' ? 0.76 : sky === 'rain' ? 0.82 : 1)
  const start = id === 0 ? 315 : 92
  function bends(s, derivative) {
    if (s <= start) return 0
    const u = Math.min(1, (s - start) / 180)
    const entry = u * u * (3 - 2 * u)
    const cycle = s / (223 + 13 * kind) + phase
    const density = endurance ? 0.71 + 0.39 * Math.sin(cycle) : 1
    const envelope = entry * density
    const a = s / radius + phase * 0.57,
      b = s / 31 + phase * 0.29
    const tight = s / (36 + kind) + phase * 0.81
    const width = 3.38 * switchback
    const u2 = Math.min(1, Math.max(0, (s - (id === 0 ? 710 : 205)) / 180))
    const fade = u2 ** 3 * (10 - 15 * u2 + 6 * u2 * u2)
    const weave = width * Math.sin(tight)
    const shift = strength * Math.sin(a) + 0.76 * Math.sin(b) + fade * weave
    if (!derivative) return envelope * shift
    return (
      (((u * (1 - u)) / 30) * density +
        (endurance
          ? (entry * 0.39 * Math.cos(cycle)) / (223 + 13 * kind)
          : 0)) *
        shift +
      envelope *
        ((strength * Math.cos(a)) / radius +
          (0.76 * Math.cos(b)) / 31 +
          (fade * width * Math.cos(tight)) / (36 + kind) +
          ((u2 * u2 * (1 - u2) ** 2) / 6) * weave)
    )
  }
  const center = (s) =>
    waves.reduce(
      (v, [amp, w, p]) => v + amp * Math.sin(s / w + p),
      bends(s, false),
    )
  const slope = (s) =>
    waves.reduce(
      (v, [amp, w, p]) => v + (amp / w) * Math.cos(s / w + p),
      bends(s, true),
    )
  const height = (s) =>
    15 +
    hill *
      (5.7 * Math.sin(s / (157 + kind * 12) + phase) +
        2.15 * Math.sin(s / 79 + phase * 0.77))
  // Keep sparse distance markers for the HUD, including the hills and bends.
  const markers = new Float32Array(Math.ceil((km * 1000) / 32) + 1)
  let length = 0
  for (let remaining = km * 1000; remaining > 0; ) {
    if (length % 32 === 0) markers[length / 32] = remaining
    const rate = Math.hypot(
      1,
      slope(length + 2),
      (height(length + 4) - height(length)) / 4,
    )
    const advance = Math.min(4, remaining / rate)
    length += advance
    if (advance < 4) break
    remaining -= advance * rate
  }
  function metresLeft(s) {
    if (s <= 0) return km * 1000
    if (s >= length) return 0
    const i = Math.floor(s / 32)
    const fraction = (s - i * 32) / Math.min(32, length - i * 32)
    return markers[i] + fraction * (markers[i + 1] - markers[i])
  }
  const target = [
    zone < 5 ? 3 : 2,
    Math.ceil(
      8 +
        (km * 1000) / (endurance ? 63 + (zone - 10) * 0.66 : 52 + zone * 1.65),
    ),
    Math.round(km * (32 + zone * 2)),
    Math.ceil(km * 1.85),
    1,
  ][kind]
  const goal = [
    'Finish top ' + target,
    'Beat ' + target + ' s',
    'Drift ' + target + ' m',
    'Collect ' + target + ' bottles',
    'Win the race',
  ][kind]
  const surface =
    sky === 'rain' ? 0.8 : land === 'snow' ? 0.74 : land === 'desert' ? 0.94 : 1
  return {
    id,
    danger,
    sectors,
    endurance,
    course: courses[zone][kind],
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
    metresLeft,
    ramps: planJumps(id, land, length, slope, center, sectors),
    km,
    target,
    goal,
    surface,
    mode: modes[kind],
  }
}
// Build only the selected region's routes on mobile, keeping route identities
// stable between the level picker, restarts and the live map.
export const levels = new Array(regions.length * modes.length)
for (let i = 0; i < levels.length; i++) {
  let course
  Object.defineProperty(levels, i, {
    enumerable: true,
    get: () => (course ??= route(i)),
  })
}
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
    r.picked + ' / ' + target + ' BOTTLES',
    goal,
  ][kind].toUpperCase()
}

export function stars(r) {
  return passed(r)
    ? 1 + Number(!r.crashes) + Number(r.picked >= Math.ceil(r.stage.km * 2))
    : 0
}
