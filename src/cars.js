import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { gunzipSync } from 'fflate'
import vela from '../art/vela.glb'
import r6 from '../art/r6.glb'
import s8 from '../art/s8.glb'
import avant from '../art/avant.glb'
import { models } from './stages.js'
import { texture, plane, trackPos } from './world.js'
import { heading, grade } from './race.js'

const reflections = texture(1024, 512, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h)
  for (const [n, col] of [
    [0, '#3567c3'],
    [0.29, '#92b2ff'],
    [0.42, '#ffe4cd'],
    [0.465, '#ff9b54'],
    [0.469, '#3c3451'],
    [0.56, '#080820'],
    [0.58, '#a19bd5'],
    [0.595, '#171323'],
    [1, '#3f3756'],
  ])
    g.addColorStop(n, col)
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 55; i++) {
    const size = 8 + 35 * Math.sin(i * 41) ** 4
    c.fillStyle = '#1d1c3c'
    c.fillRect(i * 20, 247 - size, 14, size)
    c.fillStyle = '#ffe5cb'
    c.fillRect(i * 20, 248, 18, 2)
  }
  c.fillStyle = 'white'
  c.fillRect(0, 151, 400, 6)
  c.fillRect(681, 162, 331, 14)
})
reflections.mapping = T.EquirectangularReflectionMapping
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
const plate = texture(256, 72, (c) => {
  c.fillStyle = '#0c0b16'
  c.fillRect(0, 0, 256, 72)
  c.fillStyle = '#f7f7ff'
  c.font = 'italic 900 52px sans-serif'
  c.textAlign = 'center'
  c.fillText('DOSNAP', 128, 55)
})
const padMap = texture(256, 384, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#00ffff00')
  g.addColorStop(0.45, '#05e9ffa6')
  g.addColorStop(1, '#00ffff00')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  c.shadowBlur = 26
  c.shadowColor = '#00ffff'
  c.lineWidth = 19
  c.strokeStyle = 'white'
  for (let i = 0; i < 3; i++) {
    c.beginPath()
    c.moveTo(22, 130 + i * 94)
    c.lineTo(128, 38 + i * 94)
    c.lineTo(234, 130 + i * 94)
    c.stroke()
  }
})
export function initPads(scene, pads) {
  const group = new T.Group()
  scene.add(group)
  for (const p of pads) {
    let tile = plane(padMap, 4.5, 9, group, 0, 0, 0, true)
    tile.position.copy(trackPos(p.s, p.x, 0.085))
    tile.rotation.set(grade(p.s) - Math.PI / 2, heading(p.s), 0, 'YXZ')
    tile.material.blending = T.AdditiveBlending
  }
  return group
}
export async function cars(scene) {
  const designs = await Promise.all(
    [r6, s8, vela, avant].map((data) =>
      new GLTFLoader().parseAsync(gunzipSync(data).buffer, ''),
    ),
  )
  return [...models, { ...models[0], color: 0x8f41ea }].map(
    ({ color, tail }, id) => {
      const design = designs[id % 4]
      const car = design.scene.clone()
      const wheels = [],
        paints = []

      for (const obj of car.children)
        if (obj.name.includes('wheel')) {
          obj.rotation.set(0, 0, 0, 'YXZ')
          wheels.push(obj)
        }
      car.traverse((o) => {
        if (!o.isMesh) return
        const name = o.material.name
        const [base, shine, reflect] =
          {
            paint: [color, 82, 0.14],
            tint: [0x560715, 115, 0.18],
            brake: [0xff4111, 27, 0.04],
            glass: [0x050620, 175, 0.24],
            carbon: [0x141320, 72, 0.18],
            black: [0x06060c, 35, 0.05],
            rubber: [0x14121d, 11, 0.012],
            alloy: [0x737380, 80, 0.55],
          }[name] || []
        o.material = base
          ? new T.MeshPhongMaterial({
              color: base,
              shininess: shine,
              specular: reflect > 0.2 ? 0xffe7dc : 0x171626,
              envMap: reflections,
              combine: T.MixOperation,
              reflectivity: reflect,
            })
          : new T.MeshBasicMaterial({
              color: name === 'white' ? 0xffffff : 0xff2841,
            })
        if (name === 'paint' || name === 'glass') {
          if (name === 'paint') paints.push(o.material)
          o.material.onBeforeCompile = (shader) => {
            const reflection = T.ShaderChunk.envmap_fragment.replaceAll(
              'specularStrength * reflectivity',
              'specularStrength * (reflectivity + .55 * pow(1. - abs(dot(normal,normalize(vViewPosition))), 3.))',
            )
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <envmap_fragment>',
              reflection,
            )
          }
        }
      })
      // Distant rivals share a small silhouette mesh instead of four detailed wheels.
      const far = distantCar(color)
      if (far) scene.add(far)
      scene.add(car)
      const ground = plane(shadow, 4.45, 7.85, car, 0, 0.059, 0, true)
      ground.renderOrder = -2
      const contact = plane(shadow, 3.65, 6.85, car, 0, 0.09, 0, true)
      contact.renderOrder = -1
      contact.material.polygonOffset = true
      contact.material.polygonOffsetFactor = -1
      plane(plate, 0.532, 0.15, car, 0, 0.54, 2.382)
      const lights = [],
        jets = []
      for (const sign of [-1, 1]) {
        let glow = plane(red, 1.45, 0.44, car, sign * 0.69, tail, 2.376)
        glow.material.blending = T.AdditiveBlending
        lights.push(glow)
        const spill = plane(red, 0.89, 2.9, car, sign * 0.72, 0.072, 2.61, true)
        spill.material.blending = T.AdditiveBlending
        lights.push(spill)
        for (const x of [0.615, 0.822]) {
          const flame = plane(
            blue,
            0.37,
            2.52,
            car,
            sign * x,
            0.305,
            2.75,
            true,
          )
          flame.material.blending = T.AdditiveBlending
          const core = plane(blue, 0.37, 0.37, car, sign * x, 0.305, 2.42)
          core.material.blending = T.AdditiveBlending
          jets.push(flame, core)
        }
      }
      return (
        state,
        dt,
        visible,
        braking,
        distance = 0,
        paintColor = color,
      ) => {
        if (far) {
          far.visible = visible && distance > 32
          if (far.visible) {
            far.position.copy(trackPos(state.s, state.x, 0.02))
            far.rotation.set(grade(state.s), heading(state.s), 0, 'YXZ')
            car.visible = false
            return
          }
        }
        car.visible = visible
        if (!visible) return
        const { s, x, v, vx = 0, drift, boost } = state
        for (const paint of paints) paint.color.set(paintColor)
        car.position.copy(trackPos(s, x, 0.019))
        car.rotation.set(
          grade(s) + (state.pitch || 0),
          heading(s) - (state.yaw ?? vx * 0.007),
          -(state.roll || 0),
          'YXZ',
        )
        for (let wheel of wheels) {
          wheel.rotation.order = 'YXZ'
          wheel.rotation.x -= Math.sign(wheel.position.x) * (v * dt) / 0.392
          wheel.rotation.y =
            (wheel.position.x < 0 ? Math.PI : 0) -
            (wheel.name.endsWith('front') ? (state.steer || 0) * 0.18 : 0)
        }
        for (let lamp of lights) lamp.material.opacity = braking ? 1 : 0.53
        for (let jet of jets) {
          jet.visible = !!boost
          jet.scale.y = 0.87 + Math.random() * 0.53
        }
      }
    },
  )
}

function distantCar(color) {
  const group = new T.Group()
  const box = new T.BoxGeometry()
  function part(w, h, d, y, z, c) {
    const mesh = new T.Mesh(box, new T.MeshBasicMaterial({ color: c }))
    mesh.scale.set(w, h, d)
    mesh.position.set(0, y, z)
    group.add(mesh)
  }
  part(2.09, 0.67, 4.38, 0.61, 0, color)
  part(1.52, 0.41, 2.15, 1.12, 0.25, 0x231f35)
  part(2.13, 0.42, 4.49, 0.26, 0, 0x11101d)
  part(1.9, 0.09, 0.1, 0.75, 2.19, 0xff2746)
  part(2.16, 0.07, 0.22, 1.08, 2, 0x232237)
  return group
}
