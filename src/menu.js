import { restoreGarage, specFor, showroom } from './garage.js'
import { workshop, money } from './workshop.js'
import { GameButton, glyph } from './game-button.js'
import { picker, dismiss } from './picker.js'
import { defaultRange } from './controls.js'
import { levels, models, regions, enduranceStart, modes } from './stages.js'
const $ = (id) => document.getElementById(id),
  body = document.body
const defaults = {
  id: 0,
  car: 0,
  paint: models.map(() => null),
  auto: false,
  haptics: true,
  fastDisplay: false,
  career: false,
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
restoreGarage(prefs)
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
  // Stock paint replaces its nearest palette shade, avoiding near duplicates.
  const paints = [
    0xff4412, 0xffc529, 0x2178ee, 0x00af94, 0xb146eb, 0xe5ebff, 0x21283a,
  ]
  const nav = [...document.querySelectorAll('nav button')]
  const reduced = matchMedia('(prefers-reduced-motion:reduce)')
  let oldTab = 0
  const tokens = getComputedStyle(document.documentElement)
  const duration = parseFloat(tokens.getPropertyValue('--transition'))
  const easing = tokens.getPropertyValue('--ease').trim()
  function motion(node, frames) {
    if (!reduced.matches) node.animate(frames, { duration, easing })
  }
  function locked(id) {
    return (
      prefs.career &&
      id % modes.length !== 0 &&
      !prefs.records[id]?.clear &&
      !prefs.records[id - 1]?.clear
    )
  }
  function mount() {
    GameButton.mount(content)
    for (const [i, b] of [
      ...content.querySelectorAll(
        '.events button, .choices button, .options > *, .swatches button',
      ),
    ].entries())
      b.style.setProperty('--order', Math.min(i, 6))
  }
  function refresh() {
    const lvl = levels[prefs.id],
      m = models[prefs.car]
    $('cash').textContent = money(prefs.garage.coins)
    $('event').innerHTML =
      '<span></span>' +
      idLabel(prefs.id) +
      ' / ' +
      levels.length +
      ' &nbsp; • &nbsp; ' +
      lvl.mode.toUpperCase()
    const [first, last] = lvl.name.toUpperCase().split(' ')
    $('location').innerHTML = first + '<br><em>' + last + '</em>'
    $('distance').textContent = lvl.km.toFixed(2) + ' KM'
    $('goal').textContent = lvl.goal.toUpperCase()
    $('routeName').textContent =
      lvl.course.toUpperCase() +
      '   /   ' +
      lvl.sky.toUpperCase() +
      (lvl.danger ? '   •   SHARP BENDS' : '')
    $('costars').textContent =
      '★ ' +
      Object.values(prefs.records).reduce(
        (n, r) => n + (r.stars || (r.clear ? 1 : 0)),
        0,
      ) +
      ' / ' +
      levels.length * 3
    $('currentCar').innerHTML =
      '<small>' +
      m.type.toUpperCase() +
      '</small>' +
      m.name.toUpperCase() +
      ' ›'
    $('sound').setAttribute('aria-pressed', !prefs.mute)
    $('sound').classList.toggle('muted', prefs.mute)
    layout()
    body.dataset.map = prefs.map
    body.classList.toggle('compactMap', prefs.mapDetails !== 'Detailed')
    body.classList.toggle('tiltMode', prefs.steering === 'Tilt')
    actions.tilt.sync()
  }
  function open(name) {
    waiting = null
    const switching = body.dataset.panel !== name
    drawer.hidden = false
    nav.forEach((b) =>
      b.setAttribute('aria-pressed', b.id === name.toLowerCase()),
    )
    if (switching)
      motion(drawer.querySelector('.sheet'), [
        { transform: 'translateX(28px)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ])
    body.dataset.panel = name
    $('panelTitle').textContent = name.toUpperCase()
    content.scrollTop = 0
    content.parentElement.scrollTop = 0
    actions.release()
  }
  function close() {
    if (dismiss()) return
    waiting = null
    if (body.classList.contains('editing')) {
      endEdit()
      return
    }
    drawer.hidden = true
    delete body.dataset.panel
    nav.forEach((b) => b.setAttribute('aria-pressed', 'false'))
    if (body.dataset.mode === 'menu')
      motion(document.querySelector('main'), [
        { opacity: 0, translate: '-18px 0' },
        { opacity: 1, translate: '0 0' },
      ])
    refresh()
    save()
  }
  let preview = prefs.car
  function garage() {
    if (body.dataset.panel !== 'Garage') preview = prefs.car
    open('Garage')
    const m = specFor(preview, prefs.garage, levels[prefs.id])
    const offer = showroom[m.voice],
      owned = prefs.garage.cars[m.voice]
    $('bank').textContent = money(prefs.garage.coins)
    $('upgrade').hidden = !owned
    $('upgrade').onclick = () =>
      workshop($('upgrade'), prefs.garage, preview, () => {
        save()
        garage()
      })
    const selected = prefs.paint[preview] ?? m.color
    const palette = paints.slice()
    function closest(color) {
      const distance = (shade) =>
        [0, 8, 16].reduce(
          (total, shift) =>
            total + (((color >> shift) & 255) - ((shade >> shift) & 255)) ** 2,
          0,
        )
      return palette.reduce(
        (best, shade, i) =>
          distance(shade) < distance(palette[best]) ? i : best,
        0,
      )
    }
    const slot = closest(m.color)
    palette[slot] = m.color
    // Keep the original paint accessible when migrating a v10 custom selection.
    if (!palette.includes(selected))
      palette[
        closest(selected) === slot ? palette.length - 1 : closest(selected)
      ] = selected
    const stats = [
      ['Top speed', Math.round(m.top * 3.6) + ' km/h', m.top / 112],
      ['Acceleration', Math.round(m.drive * 5.2), m.drive / 22],
      ['Grip', Math.round(m.grip * 81), m.grip / 1.52],
    ]
    content.innerHTML = `<div id="showroom" aria-label="Drag to rotate the car"></div>
    <div class="spec"><small>${idLabel(preview)} / ${idLabel(models.length - 1)} &nbsp; • &nbsp; ${m.type.toUpperCase()} &nbsp; / &nbsp; ${m.cyl} CYL</small>
    <h3>${m.name.toUpperCase()}</h3>
    <p class="perk"><b>${offer.name.toUpperCase()}</b> ${offer.effect}</p>
    ${stats.map(([label, value, ratio]) => `<div class="meter"><span>${label}</span><i><b style="--ratio:${ratio}"></b></i><strong>${value}</strong></div>`).join('')}
    <div class="swatches" role="group" aria-label="Paint">${palette.map((c) => `<button aria-label="Paint #${c.toString(16)}" aria-pressed="${selected === c}" data-color="${c}" style="--paint:#${c.toString(16).padStart(6, '0')}">${glyph('check')}</button>`).join('')}</div>
    </div><div class="choices"><button id="prevCar" aria-label="Previous car">${glyph('prev')}</button><button class="primary" id="chooseCar">${owned ? 'DRIVE THIS CAR ' + glyph('check') : glyph('lock') + ' BUY · ' + money(offer.price)}</button><button id="nextCar" aria-label="Next car">${glyph('next')}</button></div>`
    mount()
    $('prevCar').onclick = () => switchCar(-1)
    $('nextCar').onclick = () => switchCar(1)
    $('chooseCar').onclick = () => {
      if (owned) {
        prefs.car = preview
        close()
      } else
        workshop($('chooseCar'), prefs.garage, preview, () => {
          prefs.car = preview
          save()
          garage()
        })
    }
    const colors = content.querySelectorAll('[data-color]')
    colors.forEach(
      (b) =>
        (b.onclick = () => {
          prefs.paint[preview] = +b.dataset.color
          colors.forEach((c) => c.setAttribute('aria-pressed', b === c))
          save()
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
    preview = (preview + models.length + delta) % models.length
    garage()
    motion($('race'), [
      {
        transform: 'scale(1.07) translateX(' + delta * 3 + '%)',
        opacity: 0.42,
      },
      { transform: 'none', opacity: 1 },
    ])
  }
  function events() {
    open('Levels')
    const area = regions[zone]
    const medals = Object.values(prefs.records).filter((r) => r.clear).length
    const long = zone * modes.length >= enduranceStart
    content.innerHTML = `<div class="tourNav"><div class="tourPick" role="group" aria-label="Tour">
    <button id="classic" aria-pressed="${!long}">CLASSIC <small>01–50</small></button>
    <button id="endurance" aria-pressed="${long}">ENDURANCE <small>51–100</small></button>
    </div><div class="region">
    <button id="prev" aria-label="Previous region">${glyph('prev')}</button>
    <button aria-label="Region" aria-haspopup="dialog" id="region" value="${zone}"><span class="regionNumber">${idLabel(zone)}</span>${area.name.toUpperCase()}${glyph('down')}</button>
    <button id="next" aria-label="Next region">${glyph('next')}</button>
   </div></div>
   <div class="events">${levels
     .slice(zone * 5, zone * 5 + 5)
     .map((l) => {
       const record = prefs.records[l.id]
       const done = record?.clear,
         selected = prefs.id === l.id
       const n = done ? record.stars || 1 : 0
       return `<button data-level="${l.id}" data-sky="${l.sky}" aria-pressed="${selected}" class="${selected ? 'selected' : ''}" ${locked(l.id) ? 'disabled aria-label="Level ' + idLabel(l.id) + ' locked"' : ''}>
       <small><b>${idLabel(l.id)}</b><span class="stars"><i>${'★'.repeat(n)}</i>${'★'.repeat(3 - n)}</span></small>
       <span class="courseLine">${trace(l)}</span><strong>${l.danger ? '<span class="hazard" aria-label="Sharp bends">» </span>' : ''}${l.mode.toUpperCase()}</strong>
       <em>${l.course} · ${l.sky}</em>
       <span class="task">${l.goal}</span>
       <span class="courseFacts">${l.km.toFixed(2)} km <b aria-label="${Math.ceil(l.km * 2)} bottles for the third star">${glyph('bottle')} ${Math.ceil(l.km * 2)}</b></span>
       ${record?.time ? `<span class="best">PB ${record.time.toFixed(2)} s</span>` : ''}
     </button>`
     })
     .join('')}</div>
   <div class="details"><span>${medals} / ${levels.length} CLEARED</span><span class="starHelp"><i>★</i> Goal &nbsp; <i>★</i> No wrecks &nbsp; <i>★</i> Bottle target</span></div>
   <div class="careerToggle"><button id="playMode" aria-haspopup="dialog">${prefs.career ? 'CAREER' : 'FREE PLAY'} ${glyph('down')}</button></div>`
    mount()
    $('playMode').onclick = () =>
      picker(
        $('playMode'),
        'Level access',
        [
          [false, 'Free Play · All races open'],
          [true, 'Career · Clear races in order per region'],
        ],
        prefs.career,
        (v) => {
          prefs.career = v
          if (locked(prefs.id))
            actions.select(prefs.id - (prefs.id % modes.length))
          save()
          events()
        },
      )
    function chooseTour(tour) {
      if (long === tour) return
      const current = prefs.id >= enduranceStart
      zone = Math.floor(
        (current === tour ? prefs.id : tour ? enduranceStart : 0) /
          modes.length,
      )
      events()
    }
    $('classic').onclick = () => chooseTour(false)
    $('endurance').onclick = () => chooseTour(true)
    $('prev').onclick = () => {
      zone = (zone + regions.length - 1) % regions.length
      events()
    }
    $('next').onclick = () => {
      zone = (zone + 1) % regions.length
      events()
    }
    $('region').onclick = () =>
      picker(
        $('region'),
        'Choose region',
        regions.map((r, i) => [
          i,
          idLabel(i) +
            '   ' +
            r.name +
            '   ·   ' +
            (i * 5 + 1) +
            '–' +
            (i * 5 + 5),
        ]),
        zone,
        (i) => {
          zone = i
          events()
        },
      )
    const cards = content.querySelector('.events')
    let start
    cards.onpointerdown = (e) => {
      start = { x: e.clientX, y: e.clientY }
    }
    cards.onpointercancel = () => {
      start = null
    }
    cards.onpointerup = (e) => {
      if (!start) return
      const x = e.clientX - start.x,
        y = e.clientY - start.y
      start = null
      if (Math.abs(x) > 46 && Math.abs(x) > 1.4 * Math.abs(y))
        $(x < 0 ? 'next' : 'prev').click()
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
    return `<label class="slider">${label}<span class="rail" style="--fill:${(prefs[key] - min) / (max - min)}"><input aria-label="${label}" type="range" min="${min}" max="${max}" data-opt="${key}" value="${prefs[key]}"></span><output>${prefs[key]}${key === 'range' ? '°' : '%'}</output></label>`
  }
  const choices = new Map()
  function choice(key, label, values) {
    choices.set(key, { label, values })
    const current = values.find(([v]) => v === prefs[key]) || values[0]
    const segment = typeof current[0] === 'boolean' || key === 'side'
    const control = segment
      ? `<div class="segments" role="group" aria-label="${label}" data-opt="${key}">${values.map(([v, text]) => `<button data-value="${v}" aria-pressed="${v === current[0]}">${text}</button>`).join('')}</div>`
      : `<button class="choice" data-opt="${key}" aria-haspopup="dialog" aria-label="${label}" value="${current[0]}"><b>${current[1]}</b>${glyph('down')}</button>`
    return `<div class="setting"><span>${label}</span>${control}</div>`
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
        choice('fastDisplay', 'High FPS · Auto / HD', [
          [false, 'Standard · up to 60 FPS'],
          [true, 'High refresh · up to 120 FPS'],
        ]) +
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
        choice('haptics', 'Tap vibration', [
          [true, 'On'],
          [false, 'Off'],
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
    content.innerHTML = `<div class="tabs" role="group" aria-label="Settings category">${tabs.map((t) => `<button class="${tab === t ? 'chosen' : ''}" aria-pressed="${t === tab}" data-tab="${t}">${t}</button>`).join('')}</div><div class="options">${options[tab]}</div><button id="defaults">RESET SETTINGS</button>`
    mount()
    const index = tabs.indexOf(tab)
    const underline = document.createElement('i')
    underline.className = 'underline'
    content.querySelector('.tabs').append(underline)
    underline.style.transform = 'translateX(' + index * 100 + '%)'
    motion(underline, [
      { transform: 'translateX(' + oldTab * 100 + '%)' },
      { transform: underline.style.transform },
    ])
    oldTab = index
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
    for (const el of content.querySelectorAll('[data-opt]')) {
      const key = el.dataset.opt
      function apply(v) {
        if ((key === 'side' || key === 'auto') && v !== prefs[key])
          prefs.layout = {}
        prefs[key] = v
        refresh()
        save()
        actions.audio()
      }
      if (el.type === 'range') {
        el.oninput = () => {
          el.parentElement.style.setProperty(
            '--fill',
            (el.value - el.min) / (el.max - el.min),
          )
          el.parentElement.nextElementSibling.value =
            el.value + (key === 'range' ? '°' : '%')
          apply(+el.value)
        }
      } else {
        const { label, values } = choices.get(key)
        if (el.matches('button')) {
          el.onclick = () =>
            picker(el, label, values, prefs[key], (v) => {
              el.value = v
              el.querySelector('b').textContent = values.find(
                ([key]) => key === v,
              )[1]
              apply(v)
            })
        } else {
          const buttons = el.querySelectorAll('button')
          buttons.forEach(
            (b, i) =>
              (b.onclick = () => {
                buttons.forEach((c) => c.setAttribute('aria-pressed', b === c))
                apply(values[i][0])
              }),
          )
        }
      }
    }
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
      const { records, paint, car, id, garage } = prefs
      Object.assign(prefs, fresh(), { records, paint, car, id, garage })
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
      if ($('picker').open) return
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
  return { refresh, close, preview: () => preview }
}
