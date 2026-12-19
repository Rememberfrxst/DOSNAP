// Mobile budgets limit the back buffer independently of CSS and device DPR.
export const profiles = {
  AUTO: { pixels: 1000000, fps: 60, distance: 480, scale: 2 },
  ECO: { pixels: 490000, fps: 30, distance: 380, scale: 1.35 },
  HD: { pixels: 1850000, fps: 60, distance: 640, scale: 2.6 },
}
// Request one draw per display callback on 90/120 Hz screens. Eco keeps
// its battery limit. The simulation still runs independently of rendering.
export function raceLimit(quality, highRefresh) {
  return highRefresh && quality.fps === 60 ? 120 : quality.fps
}
export const phone = matchMedia('(pointer:coarse),(max-width:810px)')
const reducedAuto = { ...profiles.AUTO, distance: profiles.ECO.distance }
const desktop = { pixels: 2800000, fps: Infinity, distance: 640, scale: 1.65 }

export function display(renderer, cam) {
  let name = 'AUTO',
    quality,
    cap,
    samples = 0,
    elapsed = 0,
    slow = 0,
    good = 0
  try {
    if (Object.hasOwn(profiles, localStorage.graphics))
      name = localStorage.graphics
  } catch {}
  const button = document.getElementById('quality')
  function resize() {
    quality = phone.matches ? profiles[name] : desktop
    button.querySelector('span').textContent = name
    cap = Math.min(
      quality === profiles.HD
        ? Math.max(1.4, devicePixelRatio)
        : devicePixelRatio,
      quality.scale,
      Math.sqrt(quality.pixels / (innerWidth * innerHeight)),
    )
    renderer.setPixelRatio(cap)
    renderer.setSize(innerWidth, innerHeight, false)
    cam.aspect = innerWidth / innerHeight
    samples = elapsed = slow = good = 0
  }
  button.onclick = () => {
    const modes = Object.keys(profiles)
    name = modes[(modes.indexOf(name) + 1) % modes.length]
    try {
      localStorage.graphics = name
    } catch {}
    resize()
  }
  addEventListener('resize', resize)
  phone.addEventListener('change', resize)
  resize()
  return {
    get quality() {
      return quality
    },
    sample(dt) {
      elapsed += dt
      samples++
      if (elapsed < 1.25) return
      const avg = elapsed / samples
      const goal = quality.fps === 30 ? 1 / 30 : 1 / 60
      const ratio = renderer.getPixelRatio()
      const floor = Math.min(cap, Math.max(0.65, cap * 0.5))
      good = avg < goal * 1.09 ? good + 1 : 0
      // If downscaling alone cannot keep up, trim distant scenery in Auto.
      // Two slow windows avoid reacting to a single hitch during a collision.
      slow = avg > goal * 1.38 ? slow + 1 : 0
      if (quality === profiles.AUTO && slow >= 2) quality = reducedAuto
      if (quality === reducedAuto && good >= 4) {
        quality = profiles.AUTO
        good = 0
      }
      if (slow && ratio > floor)
        renderer.setPixelRatio(Math.max(floor, ratio * 0.82))
      else if (quality !== reducedAuto && good >= 3 && ratio < cap) {
        renderer.setPixelRatio(Math.min(cap, ratio * 1.1))
        good = 0
      }
      elapsed = samples = 0
    },
  }
}

// A thumb can slide directly between steering buttons. Other fingers stay held.
export function touchControls() {
  const active = new Map()
  const touch = document.getElementById('touch')
  const buttons = [...touch.querySelectorAll('[data-key]')]
  const byKey = new Map(buttons.map((b) => [b.dataset.key, b]))
  // Pointer changes only repaint the keys that changed state. A second
  // thumb on a key keeps it held when the first thumb moves away.
  function update(id, key) {
    const old = active.get(id)
    if (old === key) return
    if (key === undefined) active.delete(id)
    else active.set(id, key)
    if (key) byKey.get(key).classList.add('active')
    if (old) {
      for (const held of active.values()) if (held === old) return
      byKey.get(old).classList.remove('active')
    }
    touch.classList.toggle('tracking', active.size > 0)
  }
  function drop(e) {
    update(e.pointerId, undefined)
  }
  for (const b of buttons) {
    b.onpointerdown = (e) => {
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      update(e.pointerId, b.dataset.key)
    }
    b.onpointermove = (e) => {
      if (!active.has(e.pointerId)) return
      const next = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest('[data-key]')
      let key =
        next?.parentElement === b.parentElement ? next.dataset.key : null
      // Keep a resting thumb engaged across the seam or just outside a button.
      if (
        !key &&
        b.parentElement.classList.contains('steering') &&
        !b.classList.contains('moved')
      ) {
        const rect = b.parentElement.getBoundingClientRect()
        if (
          e.clientY > rect.top - 14 &&
          e.clientY < rect.bottom + 14 &&
          e.clientX > rect.left - 14 &&
          e.clientX < rect.right + 14
        )
          key = e.clientX < rect.left + rect.width / 2 ? 'left' : 'right'
      }
      update(e.pointerId, key)
    }
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = drop
    b.oncontextmenu = (e) => e.preventDefault()
  }
  return {
    clear() {
      active.clear()
      touch.classList.remove('tracking')
      for (const button of buttons) button.classList.remove('active')
    },
    values: () => active.values(),
  }
}
