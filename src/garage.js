import { models } from './stages.js'

// NC is an offline currency. Keys are stable model IDs, independent of garage order.
export const showroom = {
  r6: {
    price: 0,
    name: 'Slide charge',
    effect: 'Drifts build 35% more nitro.',
    driftCharge: 23,
  },
  s8: {
    price: 850,
    name: 'Regen',
    effect: 'Braking above 90 km/h regenerates 7 nitro/s.',
    brakeCharge: 7,
  },
  vela: {
    price: 2200,
    name: 'Overdrive',
    effect: '20% stronger nitro acceleration on the ground.',
    boostPower: 27.6,
  },
  avant: {
    price: 1100,
    name: 'Reinforced',
    effect: 'Take 30% less damage on impact.',
    damageScale: 0.7,
  },
  rossa: {
    price: 1850,
    name: 'Long burn',
    effect: 'Nitro drains 20% more slowly.',
    boostBurn: 20.8,
  },
  iron: {
    price: 1450,
    name: 'Knockout',
    effect: 'Rival takedowns grant 18 extra nitro.',
    koCharge: 40,
  },
  nova: {
    price: 0,
    name: 'All weather',
    effect: '15% more grip on snow and in rain.',
    wetGrip: 1.15,
  },
}

export const packages = [
  { key: 'engine', name: 'Engine', effect: '+2% top speed, +4% acceleration' },
  { key: 'tyres', name: 'Tyres', effect: '+3% grip, +4% braking' },
  { key: 'tank', name: 'Nitro', effect: '6% less drain, +5 starting charge' },
]
export const prices = [200, 400, 750]
const positive = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0)

export function restoreGarage(prefs) {
  const old = prefs.garage
  const cars = {}
  for (const [i, m] of models.entries()) {
    const id = m.voice
    // Existing drivers retain their equipped and custom-painted cars.
    const row = old?.cars?.[id]
    if (
      !showroom[id].price ||
      row ||
      (!old && (i === prefs.car || prefs.paint?.[i] != null))
    ) {
      cars[id] = Object.fromEntries(
        packages.map(({ key }) => [
          key,
          Math.min(prices.length, positive(row?.[key])),
        ]),
      )
    }
  }
  const cleared = Object.values(prefs.records).filter((r) => r?.clear).length
  prefs.garage = { coins: old ? positive(old.coins) : cleared * 150, cars }
  if (!cars[models[prefs.car]?.voice]) prefs.car = 0
}

export function specFor(i, garage, stage) {
  const base = models[i],
    ability = showroom[base.voice]
  const { engine = 0, tyres = 0, tank = 0 } = garage?.cars[base.voice] || {}
  const wet = stage?.sky === 'rain' || stage?.land === 'snow'
  return {
    ...base,
    top: base.top * (1 + 0.02 * engine),
    drive: base.drive * (1 + 0.04 * engine),
    grip: base.grip * (1 + 0.03 * tyres) * (wet ? (ability.wetGrip ?? 1) : 1),
    brakes: base.brakes * (1 + 0.04 * tyres),
    startCharge: 45 + 5 * tank,
    boostBurn: (ability.boostBurn ?? 26) * (1 - 0.06 * tank),
    boostPower: ability.boostPower ?? 23,
    driftCharge: ability.driftCharge ?? 17,
    brakeCharge: ability.brakeCharge ?? 0,
    damageScale: ability.damageScale ?? 1,
    koCharge: ability.koCharge ?? 22,
  }
}

export function purchase(garage, i, key, price) {
  const id = models[i]?.voice
  if (!id) return false
  const car = garage.cars[id]
  if (key === 'car' ? !!car : !car || !packages.some((p) => p.key === key))
    return false
  const cost = key === 'car' ? showroom[id].price : prices[car[key]]
  // Reject stale confirmation taps, including a tap on the next tier.
  if (!cost || cost !== price || garage.coins < cost) return false
  if (key === 'car') garage.cars[id] = { engine: 0, tyres: 0, tank: 0 }
  else car[key]++
  garage.coins -= cost
  return true
}

// Only clearing the objective pays out. PTS never directly buy upgrades.
export function award(garage, race, stars, previous) {
  if (race.settled || !stars) return 0
  race.settled = true
  const award =
    60 +
    Math.floor(race.stage.km) * 6 +
    (race.stage.danger ? 40 : 0) +
    (!previous?.clear ? 180 : 0) +
    Math.max(0, stars - (previous?.stars || 0)) * 35 +
    Math.min(85, Math.floor(race.coins / 50) * 5)
  garage.coins += award
  return award
}
