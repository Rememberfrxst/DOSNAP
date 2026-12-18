import { createProjection } from './map-projection.js'
export { navigation } from './map-projection.js'

const ink = '#051629'
const gold = '#ffcf38'
const cyan = '#36f4ff'

function newArrow() {
  const path = new Path2D()
  path.moveTo(0, -12)
  path.lineTo(9.5, 9.2)
  path.lineTo(0, 5.8)
  path.lineTo(-9.5, 9.2)
  path.closePath()
  return path
}

function painter(c) {
  const arrow = newArrow()
  let path,
    revision = 0
  c.scale(2, 2)
  c.lineJoin = c.lineCap = 'round'
  function stroke(shape, color, width) {
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke(shape)
  }
  function disc(p, r, color) {
    c.beginPath()
    c.arc(p.x, p.y, r, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  function car(p) {
    const color = p.stun ? '#ff594d' : gold
    // Off-screen rivals are rings on the nearest end of the visible route.
    disc(p, 7, ink)
    disc(p, 5.5, color)
    if (p.edge) disc(p, 2.65, ink)
  }
  function player(p) {
    disc(p, 15, '#11e5ff40')
    c.save()
    c.translate(p.x, p.y)
    c.rotate(p.heading)
    stroke(arrow, ink, 6)
    stroke(arrow, '#f5ffff', 2.2)
    c.fillStyle = cyan
    c.fill(arrow)
    c.restore()
  }
  const tmp = {}
  function landmarks(nav, stage, all) {
    for (const ramp of stage.ramps) {
      if (ramp.s < nav.start || ramp.s > nav.end) continue
      const p = nav.point(ramp.s, ramp.x, tmp)
      if (all) {
        disc(p, 3.8, ink)
        disc(p, 2.8, '#ff59b6')
      } else {
        c.beginPath()
        c.moveTo(p.x - 6, p.y + 4)
        c.lineTo(p.x, p.y - 2)
        c.lineTo(p.x + 6, p.y + 4)
        c.strokeStyle = ink
        c.lineWidth = 8
        c.stroke()
        c.strokeStyle = '#ff59b6'
        c.lineWidth = 4.5
        c.stroke()
      }
    }
    if (nav.end === stage.length) {
      const p = nav.point(nav.end, 0, tmp)
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 2; j++) {
          c.fillStyle = (i + j) % 2 ? 'white' : ink
          c.fillRect(p.x - 12 + i * 4, p.y + j * 4 - 5, 4, 4)
        }
    }
  }
  return (nav, stage, all, style) => {
    c.clearRect(0, 0, 140, 146)
    if (revision !== nav.revision) {
      path = new Path2D()
      for (const p of nav.curve) path.lineTo(p.mapX, p.y)
      revision = nav.revision
    }
    const at = nav.player.y / 146
    const tint = c.createLinearGradient(0, 0, 0, 146)
    tint.addColorStop(0, '#f5fbff')
    tint.addColorStop(at, '#ffffff')
    tint.addColorStop(at, '#48edff')
    tint.addColorStop(1, '#15baff')
    stroke(path, '#061424b8', all ? 8 : 11)
    stroke(path, tint, all ? 4.6 : 6.8)
    if (style === 'Route') return
    if (style === 'Detailed') landmarks(nav, stage, all)
    for (const bot of nav.bots) car(bot)
    player(nav.player)
  }
}

export function createMap(prefs) {
  const el = document.getElementById('routeMap')
  const paint = painter(el.querySelector('canvas').getContext('2d'))
  const project = createProjection()
  const front = document.getElementById('ahead'),
    back = document.getElementById('behind')
  const label = document.getElementById('mapMode'),
    pct = document.getElementById('mapPct')
  let all = false,
    previous,
    lastStyle,
    last = -Infinity,
    lastDistance
  const toggle = () => {
    all = !all
    last = -Infinity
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
  return (race, now) => {
    if (prefs.map === 'Off') return
    const style = prefs.mapDetails
    if (previous === race && lastStyle === style) {
      if (now - last < 48) return
      if ((style === 'Route' || !race.started) && lastDistance === race.s)
        return
    }
    previous = race
    lastStyle = style
    lastDistance = race.s
    last = now
    const nav = project(race, all)
    if (style === 'Detailed') {
      if (front.textContent !== String(nav.ahead)) front.textContent = nav.ahead
      if (back.textContent !== String(nav.behind)) back.textContent = nav.behind
      const percent =
        Math.floor(
          100 * (1 - race.stage.metresLeft(race.s) / (race.stage.km * 1000)),
        ) + '%'
      if (pct.textContent !== percent) pct.textContent = percent
    }
    paint(nav, race.stage, all, style)
  }
}
