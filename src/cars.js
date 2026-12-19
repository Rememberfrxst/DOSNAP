import { simplified } from './lod.generated.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { gunzipSync } from 'fflate'
import rossa from '../art/rossa.glb'
import iron from '../art/iron.glb'
import nova from '../art/nova.glb'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import vela from '../art/vela.glb'
import r6 from '../art/r6.glb'
import s8 from '../art/s8.glb'
import avant from '../art/avant.glb'
import { models } from './stages.js'
import { texture, plane, trackPos } from './world.js'
import { heading, grade, stage } from './race.js'

// Bake the track's actual sky into a shared environment once per load.
// Three caches the cube conversion, so retire the previous map as a unit.
function environment(image, stage, offset = 0) {
  const city = ['city', 'nyc', 'town'].includes(stage?.land)
  const night = stage?.sky === 'night'
  const map = texture(1024, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h)
    for (const [n, color] of [
      [0, '#284487'],
      [0.45, '#ffe8d8'],
      [0.5, '#a59992'],
      [0.52, '#141925'],
      [0.61, '#484455'],
      [0.63, '#15151c'],
      [1, '#09090c'],
    ])
      g.addColorStop(n, color)
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    if (image) {
      const shift = (offset - 0.25) * w
      for (const tile of [-1, 0, 1])
        c.drawImage(image, tile * w - shift, 0, w, h / 2)
    }
    for (let i = 0; i < 64; i++) {
      const size = 9 + (city ? 95 : 32) * Math.sin(i * 41) ** 4
      c.fillStyle = night ? '#070c1b' : '#1d2031'
      c.fillRect(i * 16, 260 - size, 13, size)
      c.fillStyle = night ? '#38b4ff' : '#ffe4bb'
      c.fillRect(i * 16, 260, 14, 2)
      if (city)
        for (let k = 9; k < size; k += 11) c.fillRect(i * 16 + 3, 257 - k, 8, 2)
    }
    c.fillStyle = night ? '#7f94ff' : '#e1edff99'
    c.fillRect(0, 159, 398, 5)
    c.fillRect(692, 171, 316, 10)
    c.fillRect(0, 283, w, 1)
    c.fillStyle = night ? '#fe338b' : '#ffc88769'
    c.fillRect(0, 273, w, 3)
  })
  map.mapping = T.EquirectangularReflectionMapping
  return map
}
let reflections = environment()
export function reflectSky(scene, image, stage, offset) {
  const old = reflections
  reflections = environment(image, stage, offset)
  scene.traverse((o) => {
    if (o.material?.envMap === old) o.material.envMap = reflections
  })
  old.dispose()
}
function radial(inner, outer) {
  return texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, inner)
    g.addColorStop(0.37, outer)
    g.addColorStop(1, 'transparent')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}
const shadow = radial('#03010eff', '#070418ef'),
  red = radial('#ff2305ef', '#ff001262'),
  blue = radial('#ccffff', '#05a6ffbd')
// A small optical falloff over each physical projector. Faces forward only.
const projector = texture(256, 128, (ctx, w, h) => {
  ctx.translate(w / 2, h / 2)
  for (const [width, height, opacity] of [
    [95, 58, 0.33],
    [124, 3, 0.45],
    [31, 21, 0.85],
  ]) {
    ctx.save()
    ctx.scale(width, height)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, 'white')
    g.addColorStop(0.3, '#adddff99')
    g.addColorStop(1, '#638cff00')
    ctx.globalAlpha = opacity
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
})
const plate = texture(256, 72, (c) => {
  c.fillStyle = '#0c0b16'
  c.fillRect(0, 0, 256, 72)
  c.fillStyle = '#f7f7ff'
  c.font = 'italic 900 52px sans-serif'
  c.textAlign = 'center'
  c.fillText('DOSNAP', 128, 55)
  c.fillStyle = '#8997ab'
  for (const x of [8, 248]) {
    c.beginPath()
    c.arc(x, 36, 3, 0, Math.PI * 2)
    c.fill()
  }
})
export async function cars(scene) {
  const designs = await Promise.all(
    [r6, s8, vela, avant, rossa, iron, nova].map((data) =>
      new GLTFLoader().parseAsync(gunzipSync(data).buffer, ''),
    ),
  )
  return models.map(({ color, tail }, id) => {
    const design = designs[id]
    const car = new T.Group(),
      frame = design.scene
    car.add(frame)
    const { outlets, plateZ, bulb } =
      frame.getObjectByName('part_body').userData
    const rear = plateZ - 2.377
    const roadPhase = { value: 0 }
    let tailLens
    const wheels = [],
      paints = []

    for (const obj of frame.children)
      if (obj.name.includes('wheel')) {
        obj.rotation.set(0, 0, 0, 'YXZ')
        wheels.push(obj)
      }
    car.traverse((o) => {
      if (!o.isMesh) return
      const name = o.material.name
      const [base, shine, reflect] =
        {
          paint: [color, 212, 0.143],
          tint: [0x560715, 115, 0.18],
          brake: [0xfc3d0b, 42, 0.04],
          glass: [0x06162b, 228, 0.24],
          carbon: [0x181a23, 80, 0.062],
          black: [0x06060c, 35, 0.05],
          rubber: [0x14121d, 11, 0.012],
          rotor: [0x4f5157, 26, 0.07],
          alloy: [0x9399a3, 116, 0.38],
        }[name] || []
      o.material = base
        ? new T.MeshPhongMaterial({
            color: base,
            shininess: shine,
            specular:
              name === 'paint' ? 0x787477 : reflect > 0.2 ? 0xffe7dc : 0x171626,
            envMap: reflections,
            combine: T.MixOperation,
            reflectivity: reflect,
          })
        : new T.MeshBasicMaterial({
            color: name === 'white' ? 0xffffff : 0xff2538,
          })
      o.material.name = name
      if (name === 'led') tailLens = o.material
      if (name === 'paint' || name === 'glass') {
        if (name === 'glass')
          Object.assign(o.material, {
            transparent: true,
            opacity: 0.87,
            depthWrite: false,
          })
        if (name === 'paint') paints.push(o.material)
        o.material.onBeforeCompile = (shader) => {
          // Reflect the sky per fragment on large curved panels. Shading
          // the sill and glass at grazing angles uses the same sky texture.
          shader.uniforms.roadPhase = roadPhase
          const reflection = T.ShaderChunk.envmap_fragment
            .replace(
              'vec3 reflectVec = vReflect;',
              `vec3 reflectVec = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
               // Roadside highlights scroll across curved panels. Keep the
               // upper sky registered to the sun as the car moves.
               reflectVec.x+=.14 * (1.-smoothstep(.0,.48,abs(reflectVec.y))) * sin(roadPhase+reflectVec.z*4.);`,
            )
            .replaceAll(
              'specularStrength * reflectivity',
              'specularStrength * (reflectivity + .46 * pow(1. - clamp(dot(normal,normalize(vViewPosition)),0.,1.), 4.))',
            )
          shader.vertexShader =
            'varying float panelHeight;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\n panelHeight = position.y;',
            )
          shader.fragmentShader =
            'varying float panelHeight; uniform float roadPhase;\n' +
            shader.fragmentShader.replace(
              '#include <envmap_fragment>',
              reflection +
                `
                float rim = 1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
                float band = max(0.,1.-abs(reflectVec.y-.18)*9.);
                outgoingLight += vec3(.63,.79,1.) * (.05+.13*rim) * band*band;
                outgoingLight *= .4 + .6 * smoothstep(.09,1.03,panelHeight);`,
            )
        }
      }
    })
    // Distant rivals share a small silhouette mesh instead of four detailed wheels.
    const driver = cockpit(frame, tail + 0.2, id === 4)
    const packed = batch(
      wheels[0].children,
      new T.MeshPhongMaterial({
        vertexColors: true,
        shininess: 65,
        envMap: reflections,
        combine: T.AddOperation,
        reflectivity: 0.061,
        specular: 0x464651,
      }),
    )
    for (const wheel of wheels) {
      car.add(wheel)
      wheel.clear()
      wheel.add(packed.clone())
    }
    const middle = reducedCar(frame, wheels, id)
    scene.add(middle)
    const far = distantCar(color, id, tail)
    if (far) scene.add(far)
    scene.add(car)
    const ground = plane(shadow, 4.45, 7.85, car, 0, 0.059, 0, true)
    ground.renderOrder = -2
    const contact = plane(shadow, 3.65, 6.85, car, 0, 0.09, 0, true)
    contact.renderOrder = -1
    contact.material.polygonOffset = true
    contact.material.polygonOffsetFactor = -1
    plane(plate, 0.532, 0.15, frame, 0, 0.54, plateZ)
    // Keep tyre contact shadows on the tarmac as the whole rival chassis rolls.
    const rig = new T.Group()
    rig.position.y = 0.61
    car.add(rig)
    const hull = new T.Group()
    hull.position.y = -0.61
    rig.add(hull)
    hull.add(frame, ...wheels)
    const lights = [],
      jets = [],
      nozzles = []
    for (const sign of [-1, 1]) {
      const beam = plane(
        projector,
        1.51,
        0.66,
        frame,
        sign * bulb[0],
        bulb[1],
        bulb[2],
      )
      beam.rotation.y = Math.PI - sign * 0.22
      beam.material.side = T.FrontSide
      beam.material.blending = T.AdditiveBlending
      beam.userData.front = true
      lights.push(beam)
      let glow = plane(red, 1.45, 0.44, frame, sign * 0.69, tail, 2.376 + rear)
      glow.material.blending = T.AdditiveBlending
      lights.push(glow)
      const spill = plane(
        red,
        0.89,
        2.9,
        car,
        sign * 0.72,
        0.072,
        2.61 + rear,
        true,
      )
      spill.material.blending = T.AdditiveBlending
      lights.push(spill)
      for (let i = 0; i < outlets.length; i += 3) {
        const x = sign * outlets[i],
          y = outlets[i + 1],
          z = outlets[i + 2]
        const flame = plane(blue, 0.37, 2.52, hull, x, y, z + 0.54, true)
        flame.material.blending = T.AdditiveBlending
        const core = plane(blue, 0.37, 0.37, hull, x, y, z + 0.015)
        nozzles.push(core)
        core.material.blending = T.AdditiveBlending
        jets.push(flame, core)
      }
    }
    let appliedColor
    function drive(
      state,
      dt,
      visible,
      braking,
      distance = 0,
      paintColor = color,
    ) {
      const reduced = visible && distance > 17 && !state.stun
      middle.visible = reduced && distance <= 78
      far.visible = reduced && !middle.visible
      if (reduced) {
        const model = middle.visible ? middle : far
        model.position.copy(trackPos(state.s, state.x, 0.02 + state.lift))
        model.rotation.set(
          grade(state.s) + state.incline,
          heading(state.s) - state.yaw,
          0,
          'YXZ',
        )
        car.visible = false
        return
      }
      car.visible = visible
      if (!visible) return
      const { s, x, v, vx = 0, drift, boost } = state
      roadPhase.value = s * 0.34
      if (appliedColor !== paintColor) {
        for (const paint of paints) paint.color.set(paintColor)
        appliedColor = paintColor
      }
      car.position.copy(trackPos(s, x, 0.019))
      const altitude = state.lift || 0
      ground.material.opacity = 1 / (1 + 0.48 * altitude)
      ground.scale.set(1 + altitude * 0.09, 1 + altitude * 0.05, 1)
      contact.visible = altitude < 0.22
      const compression =
        state.landing > 0
          ? Math.sin((0.74 - state.landing) * 32) *
            Math.exp(-(0.74 - state.landing) * 10) *
            0.11
          : 0
      const since = state.stun ? 2.1 - state.stun : 0
      const flight = Math.min(1, since / 0.81)
      const arc = 4 * flight * (1 - flight)
      const roll = state.tumble
        ? Math.PI * 2 * flight
        : Math.sin(Math.PI * flight) * 0.56
      rig.position.y =
        0.61 +
        altitude -
        compression +
        arc * (state.tumble ? 1.72 : 0.7) +
        Math.abs(Math.sin(since * 18)) * Math.max(0, 1 - since) * 0.12
      rig.rotation.set(
        (state.incline || 0) + arc * 0.3,
        0,
        (state.corkscrew || 0) - state.spin * roll,
        'YXZ',
      )
      const wreck = state.crash || 0
      const progress = wreck ? 1 - wreck / 1.62 : Math.min(1, since / 1.07)
      const jump = wreck ? Math.sin(Math.PI * progress) : 0
      const turn = state.spin * progress * (2 - progress) * Math.PI * 2
      car.rotation.set(grade(s), heading(s) - state.yaw + turn, 0, 'YXZ')
      frame.rotation.set(
        (state.pitch || 0) + 0.18 * jump,
        0,
        -(state.roll || 0) + jump * state.spin * 0.54,
      )
      const bounce = 0.013 * Math.sin(s * 1.76) * Math.min(1, v / 50)
      frame.position.y = jump * 0.82 + bounce
      const alpha = state.shield ? 0.37 + 0.28 * Math.sin(state.shield * 24) : 1
      for (const paint of paints) {
        if (paint.transparent !== !!state.shield) {
          paint.transparent = !!state.shield
          paint.needsUpdate = true
        }
        paint.opacity = alpha
      }
      driver(state, distance)
      for (let wheel of wheels) {
        wheel.position.y = 0.392 + jump * 0.82
        wheel.rotation.order = 'YXZ'
        const front = wheel.name.endsWith('front')
        const rolling =
          (state.slide || state.slideTime) && state.drift
            ? front
              ? Math.cos(state.yaw)
              : 0
            : 1
        wheel.rotation.x -=
          (Math.sign(wheel.position.x) * (v * dt * rolling)) / 0.392
        wheel.rotation.y =
          (wheel.position.x < 0 ? Math.PI : 0) -
          (front
            ? (state.steer || 0) * 0.18 -
              (state.slideTime ? state.slip * 0.81 : 0)
            : 0)
      }
      tailLens.color.setHex(braking ? 0xff7963 : 0xff1824)
      for (let lamp of lights)
        lamp.material.opacity = lamp.userData.front
          ? stage.sky === 'night' || stage.sky === 'rain'
            ? 1
            : 0.57
          : lamp.parent === car && altitude > 0.24
            ? 0
            : state.stun
              ? 0.2
              : braking
                ? 1
                : 0.24
      for (let jet of jets) {
        jet.visible = !!boost
        if (!boost) continue
        jet.scale.y =
          1.03 +
          Math.sin((state.time ?? state.boostTime) * 67) * 0.18 +
          Math.min(state.boostTime, 1) * 0.64
      }
    }
    // Local positions include the output offset of each actual exhaust tip.
    // The effect pass transforms them after suspension, yaw and jump motion.
    drive.nozzles = nozzles
    return drive
  })
}

// Driver, face shield, steering wheel and gloved hands sit inside the glass.
function cockpit(parent, shoulder, open) {
  const cabin = new T.Group()
  parent.add(cabin)
  cabin.position.set(-0.392, shoulder, 0.21)
  const helmet = new T.Group(),
    wheel = new T.Group()
  cabin.add(helmet, wheel)
  helmet.position.set(0, open ? 0.277 : 0.19, 0.044)
  wheel.position.set(0, 0.12, -0.394)
  wheel.rotation.x = -0.36
  const ball = new T.SphereGeometry(1, 16, 10)
  function part(root, color, x, y, z, w, h, d, geo = ball) {
    const m = new T.Mesh(geo, new T.MeshPhongMaterial({ color, shininess: 64 }))
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    root.add(m)
    return m
  }
  part(cabin, 0x28273d, 0, 0.071, 0.02, 0.224, 0.113, 0.12)
  part(helmet, 0xf7eed6, 0, 0, 0, 0.153, 0.157, 0.163)
  part(helmet, 0x0d2446, 0, 0.01, -0.049, 0.158, 0.084, 0.144)
  part(helmet, 0xff4307, 0, 0, 0, 0.039, 0.16, 0.166)
  part(
    wheel,
    0x121422,
    0,
    0,
    0,
    1,
    1,
    1,
    new T.TorusGeometry(0.151, 0.018, 6, 18),
  )
  for (const sign of [-1, 1]) {
    part(wheel, 0xcbe131, sign * 0.15, 0.012, 0, 0.044, 0.056, 0.047)
    part(cabin, 0x28273d, sign * 0.171, 0.081, -0.177, 0.055, 0.055, 0.191)
  }
  return (state, distance) => {
    cabin.visible = distance < 10 || open
    wheel.rotation.z = -(state.steer || 0) * 0.96
    helmet.rotation.set(
      (state.pitch || 0) * -2,
      -(state.steer || 0) * 0.31,
      (state.roll || 0) * 1.65,
    )
  }
}
// Merge parts which can share one vertex-coloured draw call.
function batch(parts, mat) {
  const arrays = parts.map((o) => {
    o.updateMatrix()
    const g = (
      o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    ).applyMatrix4(o.matrix)
    const n = g.attributes.position.count
    const colors = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) o.material.color.toArray(colors, 3 * i)
    for (const k of Object.keys(g.attributes))
      if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    return g
  })
  return new T.Mesh(mergeGeometries(arrays), mat)
}
// The original body silhouette, simplified offline, with 12-sided tyres.
// Bake the colours together so the whole mid-distance car draws once.
function reducedCar(frame, wheels, id) {
  const parts = []
  for (const mesh of frame.getObjectByName('part_body').children) {
    const key = mesh.material.name
    const indices = simplified[id][key]
    const bytes = Uint8Array.from(atob(indices), (ch) => ch.charCodeAt(0))
    const g = new T.BufferGeometry()
    g.setAttribute('position', mesh.geometry.attributes.position)
    g.setAttribute('normal', mesh.geometry.attributes.normal)
    g.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer), 1))
    parts.push(new T.Mesh(g, mesh.material))
  }
  for (const wheel of wheels) {
    const tire = new T.Mesh(
      new T.CylinderGeometry(0.388, 0.388, 0.326, 12),
      new T.MeshBasicMaterial({ color: 0x171622 }),
    )
    tire.rotation.z = Math.PI / 2
    tire.position.copy(wheel.position)
    parts.push(tire)
  }
  return batch(
    parts,
    new T.MeshPhongMaterial({
      vertexColors: true,
      shininess: 44,
      specular: 0x282432,
    }),
  )
}
function distantCar(color, id, tail) {
  const parts = []
  function part(w, h, d, y, z, c, taper = 1) {
    const g = new T.BoxGeometry(w, h, d)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) > 0) {
        p.setX(i, p.getX(i) * taper)
        p.setZ(i, p.getZ(i) * taper)
      }
    g.computeVertexNormals()
    const mesh = new T.Mesh(g, new T.MeshBasicMaterial({ color: c }))
    mesh.position.set(0, y, z)
    parts.push(mesh)
  }
  const end = id === 6 ? 2.1 : 2.34
  part(
    2.09,
    tail - 0.03,
    end + 2.3,
    tail * 0.5 + 0.15,
    (end - 2.3) * 0.5,
    color,
    0.976,
  )
  part(
    1.77,
    id === 4 ? 0.19 : 0.44,
    id === 3 || id === 6 ? 3.05 : 2.55,
    tail + 0.34,
    0.27,
    0x231f35,
    0.64,
  )
  part(2.1, 0.35, end + 2.28, 0.208, (end - 2.3) * 0.5, 0x11101d)
  part(1.91, 0.085, 0.12, tail, end, 0xff1742)
  part(2, 0.07, 0.28, tail + 0.23, end - 0.11, 0x232237)
  return batch(parts, new T.MeshBasicMaterial({ vertexColors: true }))
}
