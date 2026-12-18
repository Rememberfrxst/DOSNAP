import { defaultRange } from './controls.js'
import { levels, models, regions } from './stages.js'
const $ = (id) => document.getElementById(id),
  body = document.body
const defaults = {
  id: 0,
  car: 0,
  paint: models.map(() => null),
  auto: false,
  steering: 'Buttons',
  range: defaultRange,
  controlsVersion: 9,
  tiltResponse: 'Direct',
  centres: {},
  side: 'Left',
  sensitivity: 100,
  assist: 74,
  size: 100,
  engine: 80,
  effects: 83,
  mute: false,
  camera: 'Chase',
  finishMove: 'Slide',
  slowMo: true,
  map: 'Left',
  mapDetails: 'Racers',
  layout: {},
  records: {},
  keys: {
    gas: 'KeyW',
    brake: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
    boost: 'ShiftLeft',
    drift: 'Space',
  },
}
const fresh = () => JSON.parse(JSON.stringify(defaults))
export const prefs = fresh()
try {
  if (localStorage.redline5) {
    const previous = JSON.parse(localStorage.redline5)
    Object.assign(prefs, previous)
    if (!previous.controlsVersion && previous.range === 15)
      prefs.range = defaultRange
  } else if (localStorage.redline4) {
    const previous = JSON.parse(localStorage.redline4)
    Object.assign(prefs, previous)
    // Adopt the quicker default only for the old stock steering range.
    if (previous.range === 24) prefs.range = defaults.range
  } else if (localStorage.redline3) {
    Object.assign(prefs, JSON.parse(localStorage.redline3))
    // Longer courses get fresh time trials. Keep the previous records intact in redline3.
    for (const rec of Object.values(prefs.records)) delete rec.time
  } else if (localStorage.redline2) {
    const old = JSON.parse(localStorage.redline2)
    // v2 used automatic throttle and a different track length. Keep clears and customization.
    Object.assign(prefs, old, { auto: false, layout: {} })
    for (const rec of Object.values(prefs.records)) delete rec.time
  }
} catch {}
// Preserve the optional detailed panel. Existing plain routes gain markers.
if (typeof prefs.mapDetails === 'boolean')
  prefs.mapDetails = prefs.mapDetails ? 'Detailed' : 'Racers'
export function save() {
  try {
    localStorage.redline5 = JSON.stringify(prefs)
  } catch {}
}
export const idLabel = (n) => String(n + 1).padStart(2, '0')
const keyName = (k) =>
  k
    .replace(/^(Key|Digit)/, '')
    .replace('ShiftLeft', 'Shift')
    .replace('Arrow', '')
const buttons = [...document.querySelectorAll('[data-key]')]
const orientation = () => (innerWidth > innerHeight ? 'wide' : 'tall')
export function layout() {
  body.classList.toggle('manual', !prefs.auto)
  body.classList.toggle('swap', prefs.side === 'Right')
  body.style.setProperty('--scale', prefs.size / 100)
  const positions = prefs.layout[orientation()] || {}
  for (const button of buttons) {
    const p = positions[button.dataset.key]
    button.classList.toggle('moved', !!p)
    if (p) {
      button.style.setProperty('--x', p[0] * 100 + 'vw')
      button.style.setProperty('--y', p[1] * 100 + 'dvh')
    }
  }
}
let waiting = null
// Compact overview sampled from the exact racing line of each event.
function trace(l) {
  const ys = Array.from({ length: 70 }, (_, i) => l.center((l.length * i) / 69))
  const low = Math.min(...ys),
    span = Math.max(...ys) - low
  const points = ys.map((y, i) => [i * 2 + 3, 4 + ((y - low) * 26) / span])
  return `<svg class="trace" viewBox="0 0 144 38"><polyline points="${points.join(' ')}"/><circle cx="3" cy="${points[0][1]}" r="2.5"/><circle cx="141" cy="${points[69][1]}" r="2.5"/></svg>`
}
export function menu(actions) {
  const drawer = $('drawer'),
    content = $('content')
  let zone = 0,
    tab = 'Driving',
    drag = 0
  const paints = [
    0xff4412, 0xffc529, 0x2178ee, 0x00af94, 0xb146eb, 0xe5ebff, 0x21283a,
  ]
  function refresh() {
    const lvl = levels[prefs.id],
      m = models[prefs.car]
    $('event').innerHTML =
      '<span></span>' +
      idLabel(prefs.id) +
      ' / 50 &nbsp; • &nbsp; ' +
      lvl.mode.toUpperCase()
    const [first, last] = lvl.name.toUpperCase().split(' ')
    $('location').innerHTML = first + '<br><em>' + last + '</em>'
    $('distance').textContent = lvl.km.toFixed(2) + ' KM'
    $('goal').textContent = lvl.goal.toUpperCase()
    $('routeName').textContent =
      lvl.course.toUpperCase() + '   /   ' + lvl.sky.toUpperCase()
    $('costars').textContent =
      '★ ' +
      Object.values(prefs.records).reduce(
        (n, r) => n + (r.stars || (r.clear ? 1 : 0)),
        0,
      ) +
      ' / 150'
    $('currentCar').innerHTML =
      '<small>' +
      m.type.toUpperCase() +
      '</small>' +
      m.name.toUpperCase() +
      ' ›'
    $('sound').classList.toggle('muted', prefs.mute)
    layout()
    body.dataset.map = prefs.map
    body.classList.toggle('compactMap', prefs.mapDetails !== 'Detailed')
    body.classList.toggle('tiltMode', prefs.steering === 'Tilt')
    actions.tilt.sync()
  }
  function open(name) {
    drawer.hidden = false
    body.dataset.panel = name
    $('panelTitle').textContent = name.toUpperCase()
    content.scrollTop = 0
    actions.release()
  }
  function close() {
    waiting = null
    if (body.classList.contains('editing')) {
      endEdit()
      return
    }
    drawer.hidden = true
    delete body.dataset.panel
    refresh()
    save()
  }
  function garage() {
    open('Garage')
    const m = models[prefs.car]
    const selected = prefs.paint[prefs.car] ?? m.color
    content.innerHTML = `<div id="showroom" aria-label="Drag to rotate the car"></div>
    <div class="spec"><small>${idLabel(prefs.car)} / ${idLabel(models.length - 1)} &nbsp; • &nbsp; ${m.type.toUpperCase()}</small>
    <h3>${m.name.toUpperCase()}</h3>
    <p>${m.cyl} CYL &nbsp; · &nbsp; ${m.mass} KG &nbsp; · &nbsp; ${Math.round(m.top * 3.6)} KM/H</p>
    ${[
      ['Top speed', m.top * 0.94],
      ['Acceleration', m.drive * 5.2],
      ['Grip', m.grip * 81],
    ]
      .map(
        ([label, value]) =>
          `<div class="meter">${label}<i><b style="width:${value}%"></b></i></div>`,
      )
      .join('')}
    <div class="swatches">${[...new Set([m.color, ...paints])].map((c) => `<button aria-label="Paint #${c.toString(16)}" data-color="${c}" style="--paint:#${c.toString(16).padStart(6, '0')}" class="${selected === c ? 'chosen' : ''}"></button>`).join('')}</div>
    <div class="choices"><button id="prevCar" aria-label="Previous car">‹</button><button id="chooseCar">DRIVE THIS CAR</button><button id="nextCar" aria-label="Next car">›</button></div></div>`
    $('prevCar').onclick = () => switchCar(-1)
    $('nextCar').onclick = () => switchCar(1)
    $('chooseCar').onclick = close
    content.querySelectorAll('[data-color]').forEach(
      (b) =>
        (b.onclick = () => {
          prefs.paint[prefs.car] = +b.dataset.color
          save()
          garage()
        }),
    )
    const room = $('showroom')
    room.onpointerdown = (e) => {
      drag = e.clientX
      room.setPointerCapture(e.pointerId)
    }
    room.onpointermove = (e) => {
      if (room.hasPointerCapture(e.pointerId)) {
        actions.spin((e.clientX - drag) * 0.012)
        drag = e.clientX
      }
    }
  }
  function switchCar(delta) {
    prefs.car = (prefs.car + models.length + delta) % models.length
    save()
    garage()
  }
  function events() {
    open('Levels')
    const area = regions[zone]
    const medals = Object.values(prefs.records).filter((r) => r.clear).length
    content.innerHTML = `<div class="region">
    <button id="prev" aria-label="Previous region">‹</button>
    <select aria-label="Region" id="region">${regions.map((r, i) => `<option value="${i}" ${zone === i ? 'selected' : ''}>${idLabel(i)} &nbsp; ${r.name.toUpperCase()}</option>`).join('')}</select>
    <button id="next" aria-label="Next region">›</button>
   </div>
   <div class="events">${levels
     .slice(zone * 5, zone * 5 + 5)
     .map((l) => {
       const record = prefs.records[l.id]
       return `<button data-level="${l.id}" class="${prefs.id === l.id ? 'selected' : ''}">
       <small>${idLabel(l.id)} ${record?.clear ? '★'.repeat(record.stars || 1) : ''}</small>
       ${trace(l)}<strong>${l.mode.toUpperCase()}</strong>
       <em>${l.course} · ${l.sky}</em>
       <span>${l.goal}</span>
       <span>${l.km.toFixed(2)} km · ★ ${Math.ceil(l.km * 2)}</span>
       <b>${record?.time ? 'PB ' + record.time.toFixed(2) + ' s' : '—'}</b>
      </button>`
     })
     .join('')}</div>
   <div class="details"><span>${area.name.toUpperCase()}  /  REGION ${idLabel(zone)}</span><span>${medals} / 50 CLEARED</span></div><p class="starHelp">★ Clear the goal &nbsp; +★ No wrecks &nbsp; +★ Collect the bottle count beside ★ on each level</p>`
    $('prev').onclick = () => {
      zone = (zone + 9) % 10
      events()
    }
    $('next').onclick = () => {
      zone = (zone + 1) % 10
      events()
    }
    $('region').onchange = (e) => {
      zone = +e.target.value
      events()
    }
    content.querySelectorAll('[data-level]').forEach(
      (b) =>
        (b.onclick = () => {
          close()
          actions.select(+b.dataset.level)
          refresh()
          save()
        }),
    )
  }
  function slider(key, label, min, max) {
    return `<label>${label}<input type="range" min="${min}" max="${max}" data-opt="${key}" value="${prefs[key]}"><output>${prefs[key]}${key === 'range' ? '°' : '%'}</output></label>`
  }
  function choice(key, label, values) {
    return `<label>${label}<select data-opt="${key}">${values.map(([v, title]) => `<option value="${v}" ${v === prefs[key] ? 'selected' : ''}>${title}</option>`).join('')}</select></label>`
  }
  function settings() {
    open('Settings')
    waiting = null
    const tabs = ['Driving', 'Touch', 'Keys', 'Audio']
    const options = {
      Driving:
        `<div class="steerModes" role="group" aria-label="Steering method">
        <button id="buttonsMode" aria-pressed="${prefs.steering === 'Buttons'}" class="${prefs.steering === 'Buttons' ? 'chosen' : ''}">
        <svg viewBox="0 0 36 26"><path d="M12 5l-8 8 8 8M24 5l8 8-8 8"/></svg>Left / Right Buttons</button>
        <button id="tiltMode" aria-pressed="${prefs.steering === 'Tilt'}" class="${prefs.steering === 'Tilt' ? 'chosen' : ''}">
        <svg viewBox="0 0 34 30"><rect x="6" y="8" width="22" height="14" rx="3" transform="rotate(-18 17 15)"/><path d="M3 10Q5 3 14 3M20 27Q29 27 31 20"/></svg>Phone Tilt</button></div>` +
        (prefs.steering === 'Tilt'
          ? `<div class="calibrate"><div>Hold steady, then set center<br><span id="tiltStatus">Listening…</span><div id="tiltMeter" hidden aria-hidden="true"></div></div><button id="zeroTilt">Set center</button></div>` +
            choice('tiltResponse', 'Tilt response', [
              ['Direct', 'Direct · fastest'],
              ['Balanced', 'Balanced'],
              ['Smooth', 'Smooth'],
            ]) +
            slider('range', 'Full tilt at', 6, 42)
          : '') +
        slider('sensitivity', 'Steering sensitivity', 50, 150) +
        slider('assist', 'Steering damping', 0, 100) +
        choice('map', 'Route map', [
          ['Left', 'Left'],
          ['Right', 'Right'],
          ['Off', 'Off'],
        ]) +
        choice('mapDetails', 'Map details', [
          ['Racers', 'Route + cars'],
          ['Route', 'Route only'],
          ['Detailed', 'Cars + stats'],
        ]) +
        choice('finishMove', 'Finish move', [
          ['Slide', 'Drift stop'],
          ['Flip', 'Backflip'],
        ]) +
        choice('slowMo', 'Crash slow motion', [
          [true, 'On'],
          [false, 'Off'],
        ]) +
        choice('camera', 'Camera', [
          ['Chase', 'Chase'],
          ['Far', 'Wide'],
          ['Hood', 'Hood'],
        ]),
      Touch:
        choice('auto', 'Acceleration', [
          [true, 'Auto'],
          [false, 'Manual'],
        ]) +
        choice('side', 'Steering side', [
          ['Left', 'Left'],
          ['Right', 'Right'],
        ]) +
        slider('size', 'Button size', 78, 120) +
        '<button id="editLayout">MOVE BUTTONS</button>',
      Keys:
        '<div class="bindings">' +
        Object.entries(prefs.keys)
          .map(
            ([action, key]) =>
              `<button data-bind="${action}">${action.toUpperCase()} <kbd>${keyName(key)}</kbd></button>`,
          )
          .join('') +
        '</div><p>Choose an action, then press a key. P pauses, R restarts. Arrow keys also work.</p>',
      Audio:
        choice('mute', 'Sound', [
          [false, 'On'],
          [true, 'Off'],
        ]) +
        slider('engine', 'Engine', 0, 100) +
        slider('effects', 'Effects', 0, 100),
    }
    content.innerHTML = `<div class="tabs">${tabs.map((t) => `<button class="${tab === t ? 'chosen' : ''}" data-tab="${t}">${t}</button>`).join('')}</div><div class="options">${options[tab]}</div><button id="defaults">RESET SETTINGS</button>`
    if ($('tiltMode')) {
      $('tiltMode').onclick = () => {
        prefs.steering = 'Tilt'
        actions.tilt.permit()
        save()
        settings()
        refresh()
      }
      $('buttonsMode').onclick = () => {
        prefs.steering = 'Buttons'
        save()
        settings()
        refresh()
      }
      if ($('zeroTilt')) $('zeroTilt').onclick = actions.tilt.zero
    }
    actions.tilt.sync()
    content.querySelectorAll('[data-tab]').forEach(
      (b) =>
        (b.onclick = () => {
          tab = b.dataset.tab
          settings()
        }),
    )
    content.querySelectorAll('[data-opt]').forEach(
      (el) =>
        (el.oninput = () => {
          const key = el.dataset.opt
          if (el.type === 'range') {
            prefs[key] = +el.value
            el.nextElementSibling.value =
              el.value + (key === 'range' ? '°' : '%')
          } else
            prefs[key] =
              typeof prefs[key] === 'boolean' ? el.value === 'true' : el.value
          if (['side', 'auto'].includes(key)) prefs.layout = {}
          refresh()
          save()
          actions.audio()
        }),
    )
    content.querySelectorAll('[data-bind]').forEach(
      (b) =>
        (b.onclick = () => {
          if (waiting)
            waiting.querySelector('kbd').textContent = keyName(
              prefs.keys[waiting.dataset.bind],
            )
          waiting = b
          b.querySelector('kbd').textContent = 'Press key'
        }),
    )
    $('defaults').onclick = () => {
      const { records, paint, car, id } = prefs
      Object.assign(prefs, fresh(), { records, paint, car, id })
      refresh()
      save()
      settings()
      actions.audio()
    }
    if ($('editLayout'))
      $('editLayout').onclick = () => {
        body.classList.add('editing')
        $('editBar').hidden = false
        drawer.hidden = true
        layout()
      }
  }
  function endEdit() {
    body.classList.remove('editing')
    $('editBar').hidden = true
    save()
    settings()
  }
  $('saveLayout').onclick = endEdit
  $('clearLayout').onclick = () => {
    prefs.layout[orientation()] = {}
    layout()
  }
  for (const b of buttons) {
    let editing = false
    b.addEventListener(
      'pointerdown',
      (e) => {
        if (!body.classList.contains('editing')) return
        e.stopImmediatePropagation()
        editing = true
        b.setPointerCapture(e.pointerId)
      },
      true,
    )
    b.addEventListener('pointermove', (e) => {
      if (!editing) return
      const r = b.offsetWidth / 2
      const area = (prefs.layout[orientation()] ??= {})
      area[b.dataset.key] = [
        Math.max(r + 6, Math.min(innerWidth - r - 6, e.clientX)) / innerWidth,
        Math.max(64 + r, Math.min(innerHeight - r - 6, e.clientY)) /
          innerHeight,
      ]
      layout()
    })
    b.addEventListener('lostpointercapture', () => {
      editing = false
    })
  }
  $('garage').onclick = $('currentCar').onclick = garage
  $('levels').onclick = () => {
    zone = Math.floor(prefs.id / 5)
    events()
  }
  $('tune').onclick = $('settings').onclick = () => {
    tab = 'Driving'
    settings()
  }
  $('closePanel').onclick = close
  addEventListener('resize', layout)
  addEventListener(
    'keydown',
    (e) => {
      if (!body.dataset.panel) return
      e.stopImmediatePropagation()
      if (e.code === 'Escape') {
        close()
        return
      }
      if (waiting) {
        e.preventDefault()
        if (
          !/^(Key(?![PR]$)[A-Z]|Digit[0-9]|Space|ShiftLeft|ShiftRight)$/.test(
            e.code,
          )
        )
          return
        const old = prefs.keys[waiting.dataset.bind]
        for (const k in prefs.keys)
          if (prefs.keys[k] === e.code) prefs.keys[k] = old
        prefs.keys[waiting.dataset.bind] = e.code
        save()
        settings()
      } else if (
        body.dataset.panel === 'Garage' &&
        ['ArrowLeft', 'ArrowRight'].includes(e.code)
      )
        switchCar(e.code === 'ArrowLeft' ? -1 : 1)
    },
    true,
  )
  refresh()
  return { refresh, close }
}
