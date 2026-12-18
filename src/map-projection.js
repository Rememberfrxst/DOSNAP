// Coordinates in a 140 × 146 map. Live mode gives nearby cars more room
// than distant bends, while full mode preserves progress along the course.
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
const aheadScale = 86 / Math.asinh(370 / 25)
const behindScale = 35 / Math.asinh(140 / 19)
function liveY(d) {
  return d < 0
    ? 99 - behindScale * Math.asinh(d / 19)
    : 99 - aheadScale * Math.asinh(d / 25)
}

// Keep longitudinal order and the player's real position. Move packed dots
// only across the road, including groups clamped to the same map boundary.
function separate(nav, index) {
  const b = nav.bots[index]
  const anchor = b.x
  const side = anchor < 70 ? 1 : -1
  for (let k = 0; k < 140; k++) {
    const x = anchor + (k % 2 ? 1 : -1) * side * 2 * Math.ceil(k / 2)
    if (x < 8 || x > 132) continue
    let free = true
    for (let j = -1; j < index; j++) {
      const other = j < 0 ? nav.player : nav.bots[j]
      const dx = other.x - x,
        dy = other.y - b.y
      if (dx * dx + dy * dy < (j < 0 ? 19 * 19 : 14 * 14)) {
        free = false
        break
      }
    }
    if (free) {
      b.x = x
      return
    }
  }
}

export function createProjection() {
  const nav = { curve: [], player: {}, bots: [], revision: 0 }
  let route, full, position, scale, mid
  const y = (s) => (full ? 133 - (s * 120) / route.length : liveY(s - position))
  const mapX = (x) => 70 + (x - mid) * scale
  nav.point = (s, lane = 0, out = {}) => {
    out.x = mapX(route.center(s)) + lane * (full ? 0.36 : 0.76)
    out.y = y(s)
    return out
  }
  function projectRoad() {
    nav.start = full ? 0 : Math.max(0, position - 140)
    nav.end = full ? route.length : Math.min(position + 370, route.length)
    const count = full ? 160 : 64
    let low = Infinity,
      high = -Infinity
    for (let i = 0; i <= count; i++) {
      const p = (nav.curve[i] ??= {})
      p.s = nav.start + ((nav.end - nav.start) * i) / count
      p.x = route.center(p.s)
      p.y = y(p.s)
      low = Math.min(low, p.x)
      high = Math.max(high, p.x)
    }
    nav.curve.length = count + 1
    mid = (low + high) / 2
    scale = Math.min(1.18, 84 / Math.max(1, high - low))
    for (const p of nav.curve) p.mapX = mapX(p.x)
    nav.revision++
  }
  function marker(car, out) {
    const s = clamp(car.s, nav.start, nav.end)
    nav.point(s, car.x, out)
    out.edge = s !== car.s
    out.stun = car.stun
  }
  return (race, showAll) => {
    const redraw =
      route !== race.stage ||
      full !== showAll ||
      (!showAll && position !== race.s)
    route = race.stage
    full = showAll
    position = race.s
    if (redraw) projectRoad()
    marker(race, nav.player)
    const tangent = full
      ? 0
      : Math.atan2(route.slope(position) * scale, aheadScale / 25)
    nav.player.heading = clamp(tangent + race.yaw, -1.18, 1.18)
    nav.ahead = 0
    for (let i = 0; i < race.bots.length; i++) {
      const car = race.bots[i]
      if (car.s > position) nav.ahead++
      marker(car, (nav.bots[i] ??= {}))
      separate(nav, i)
    }
    nav.bots.length = race.bots.length
    nav.behind = nav.bots.length - nav.ahead
    return nav
  }
}

// Standalone snapshot for callers that need to retain two projections.
export const navigation = (race, full = false) => createProjection()(race, full)
