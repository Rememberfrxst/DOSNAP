// Distances use the same longitudinal road coordinates as the physics engine.
// Leave a clear run beyond every lip, including the longest boosted flight.
export function planJumps(id, land, length, slope, center, sectors) {
  const urban = ['city', 'nyc', 'town'].includes(land)
  const tube = ['city', 'nyc'].includes(land)
    ? 320
    : ['pine', 'mountain', 'snow'].includes(land)
      ? 480
      : land === 'desert'
        ? 640
        : 800
  const ramps = []
  const gap = id % 5 === 3 ? 96 : 128
  const gates = Array.from(
    { length: sectors },
    (_, i) => (length * (i + 1)) / sectors,
  )
  let target = id === 0 ? 198 : 195 + ((id * 7) % 85)
  // Prefer open stretches with a small heading change across the landing.
  while (target < length - 230) {
    let best = null,
      score = Infinity
    for (let s = target; s < Math.min(target + 400, length - 225); s += 4) {
      if (gates.some((g) => g >= s - 46 && g <= s + 185)) continue
      const nextTube = tube + Math.ceil((s - 192 - tube) / 1280) * 1280
      if (nextTube < s + 188) continue
      // Keep energy bottles clear of the deck.
      const sinceItem = (s - 48) % gap
      if (sinceItem < 29 || sinceItem > gap - 10) continue
      const cost =
        (s - target) * 0.0025 +
        Math.abs(slope(s + 75) - slope(s)) * 2.3 +
        Math.abs(slope(s) - slope(s - 20))
      if (cost < score) {
        best = s
        score = cost
      }
    }
    if (best === null) {
      target += 400
      continue
    }
    const i = ramps.length
    let x = [0, -5.2, 5.2, 0, 5.2, -5.2][(i + id) % 6]
    // Estimate lateral drift for an unsteered takeoff. On a tightening
    // bend launch from the inside, leaving room to land across the lanes.
    const runIn = best - 8
    const drift = center(runIn) + slope(runIn) * 73 - center(best + 65)
    if (Math.abs(x + drift) > 7.8) x = -Math.sign(drift) * 5.2
    ramps.push({
      s: best,
      x,
      width: 6.3,
      run: 23,
      rise: urban ? 1.72 : 2.1,
      launch: urban ? 6.7 : 9.8,
    })
    target = best + 345 + ((id * 39 + i * 53) % 101)
  }
  return ramps
}
