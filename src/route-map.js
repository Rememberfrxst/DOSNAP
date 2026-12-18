// Same track and lane coordinates as the race. A compressed distance scale
// keeps nearby opponents readable while showing the next few bends.
export function navigation(race, full) {
  const route = race.stage
  const start = full ? 0 : Math.max(0, race.s - 140)
  const end = full ? route.length : Math.min(race.s + 370, route.length)
  const curve = []
  let min = Infinity,
    max = -Infinity
  const samples = full ? 140 : 60
  for (let j = 0; j <= samples; j++) {
    const s = start + ((end - start) * j) / samples
    const x = route.center(s)
    min = Math.min(min, x)
    max = Math.max(max, x)
    curve.push({ s, x })
  }
  const factor = Math.min(1.28, 82 / Math.max(1, max - min))
  function point(s, lane = 0) {
    const d = s - race.s
    const y = full
      ? 135 - (123 * s) / route.length
      : 94 -
        ((d < 0 ? 43 : 83) * Math.asinh(d / 24)) /
          Math.asinh((d < 0 ? 140 : 370) / 24)
    return {
      x:
        70 +
        (route.center(s) - (max + min) * 0.5) * factor +
        lane * (full ? 0.46 : 1.16),
      y,
    }
  }
  function marker(vehicle) {
    const v = Math.min(end, Math.max(start, vehicle.s))
    return {
      ...point(v, vehicle.x),
      edge: vehicle.s < start || vehicle.s > end,
      stun: vehicle.stun,
    }
  }
  const ahead = race.bots.filter((b) => b.s > race.s).length
  return {
    start,
    end,
    point,
    curve,
    player: marker(race),
    bots: race.bots.map(marker),
    ahead,
    behind: race.bots.length - ahead,
  }
}
// The default view needs just one stroke. The boundary between the two
// colours is the current position. Reuse the full route when it is open.
function routePainter(c) {
  const points = new Float32Array(161)
  let cached, path
  return (race, full) => {
    const { stage, s } = race
    const start = full ? 0 : Math.max(0, s - 108)
    const end = full ? stage.length : Math.min(stage.length, s + 370)
    const steps = full ? 160 : 56
    const y = (v) =>
      full
        ? 138 - (v / stage.length) * 130
        : 103 - (v - s) * (v < s ? 35 / 108 : 95 / 370)
    if (!full || cached !== stage) {
      let low = Infinity,
        high = -Infinity
      for (let i = 0; i <= steps; i++) {
        const x = stage.center(start + ((end - start) * i) / steps)
        low = Math.min(low, x)
        high = Math.max(high, x)
        points[i] = x
      }
      const scale = Math.min(1.15, 94 / Math.max(1, high - low))
      const offset = 70 - (low + high) * 0.5 * scale
      path = new Path2D()
      for (let i = 0; i <= steps; i++)
        path.lineTo(
          offset + points[i] * scale,
          y(start + ((end - start) * i) / steps),
        )
      cached = full ? stage : null
    }
    const travelled = y(s) / 146
    const tint = c.createLinearGradient(0, 0, 0, 146)
    tint.addColorStop(0, '#f5fbff')
    tint.addColorStop(travelled, '#ffffff')
    tint.addColorStop(travelled, '#44efff')
    tint.addColorStop(1, '#1cc5ff')
    c.clearRect(0, 0, 140, 146)
    c.lineWidth = full ? 8 : 11
    c.strokeStyle = '#041129ad'
    c.stroke(path)
    c.lineWidth = full ? 4.6 : 6.8
    c.strokeStyle = tint
    c.stroke(path)
  }
}
export function createMap(prefs) {
  const el = document.getElementById('routeMap')
  const canvas = el.querySelector('canvas'),
    c = canvas.getContext('2d')
  const front = document.getElementById('ahead'),
    back = document.getElementById('behind')
  const label = document.getElementById('mapMode')
  const drawRoute = routePainter(c)
  let lastDistance, details
  let all = false,
    last = -1000,
    previous
  const toggle = () => {
    all = !all
    last = -1000
    lastDistance = undefined
    el.setAttribute('aria-pressed', String(all))
    label.textContent = all ? 'FULL ROUTE' : 'LIVE'
  }
  el.onclick = toggle
  addEventListener('keydown', (e) => {
    if (
      e.code === 'KeyM' &&
      !e.repeat &&
      !Object.values(prefs.keys).includes(e.code) &&
      document.body.dataset.mode === 'run'
    )
      toggle()
  })
  const line = (color, width) => {
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  }
  const dot = (p, r, color) => {
    c.beginPath()
    c.arc(p.x, p.y, r, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
    line('#071627', 1.8)
  }
  c.scale(2, 2)
  c.lineJoin = c.lineCap = 'round'
  return (race, now) => {
    if (prefs.map === 'Off') return
    if (previous === race && details === prefs.mapDetails) {
      if (!details && lastDistance === race.s) return
      if (now - last < 66) return
    }
    details = prefs.mapDetails
    lastDistance = race.s
    previous = race
    last = now
    if (!details) return drawRoute(race, all)
    const nav = navigation(race, all)
    if (front.textContent !== String(nav.ahead)) front.textContent = nav.ahead
    if (back.textContent !== String(nav.behind)) back.textContent = nav.behind
    const percent = Math.floor(
      100 * (1 - race.stage.metresLeft(race.s) / (race.stage.km * 1000)),
    )
    const pct = document.getElementById('mapPct')
    if (pct.textContent !== percent + '%') pct.textContent = percent + '%'
    c.clearRect(0, 0, 140, 146)
    c.beginPath()
    for (const { s } of nav.curve) {
      const p = nav.point(s)
      c.lineTo(p.x, p.y)
    }
    line('#040b19c9', all ? 8 : 16)
    line('#eef8ff', all ? 4.2 : 11)
    if (!all) line('#52627c', 7)
    for (const ramp of race.stage.ramps) {
      if (ramp.s < nav.start || ramp.s > nav.end) continue
      const p = nav.point(ramp.s, ramp.x)
      if (all) {
        dot(p, 2.9, '#fa5dad')
        continue
      }
      c.beginPath()
      c.moveTo(p.x - 6, p.y + 4)
      c.lineTo(p.x, p.y - 2)
      c.lineTo(p.x + 6, p.y + 4)
      line('#2a143b', 8)
      line('#ff59b6', 4.5)
    }
    if (nav.end === race.stage.length) {
      const p = nav.point(nav.end)
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 2; j++) {
          c.fillStyle = (i + j) % 2 ? 'white' : '#121727'
          c.fillRect(p.x - 12 + i * 4, p.y + j * 4 - 5, 4, 4)
        }
    }
    // Spread only markers which would obscure one another at this scale.
    const occupied = [nav.player]
    for (const b of nav.bots) {
      const origin = b.x
      for (
        let j = 0;
        j < 10 &&
        occupied.some(
          (p) => Math.hypot(p.x - b.x, p.y - b.y) < (p === nav.player ? 13 : 9),
        );
        j++
      )
        b.x = origin + (j % 2 ? -1 : 1) * (1 + (j >> 1)) * 10
      b.x = Math.min(134, Math.max(6, b.x))
      occupied.push(b)
      dot(b, b.edge ? 4.5 : 5.4, b.stun ? '#ff7263' : '#ffc749')
    }
    c.save()
    c.translate(nav.player.x, nav.player.y)
    c.rotate(race.angle)
    c.beginPath()
    c.moveTo(0, -10)
    c.lineTo(8, 8)
    c.lineTo(0, 5)
    c.lineTo(-8, 8)
    c.closePath()
    line('#031424', 4)
    c.fillStyle = '#50f6ff'
    c.fill()
    c.restore()
  }
}
