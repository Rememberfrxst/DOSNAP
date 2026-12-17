import * as T from 'three'
import { texture, plane, trackPos } from './world.js'
import { heading, grade } from './race.js'

export const tones = [0x14d9ff, 0xff9a09, 0x35ff89]
function glowMap() {
  return texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 5, 64, 64, 64)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.45, '#ffffff9a')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}
export function initBottles(scene) {
  const glow = glowMap()
  const label = tones.map((tone, i) =>
    texture(256, 128, (c) => {
      c.fillStyle = '#081435'
      c.fillRect(0, 0, 256, 128)
      c.fillStyle = '#' + tone.toString(16).padStart(6, '0')
      for (let x = 0; x < 256; x += 128) {
        c.fillRect(x, 0, 128, 6)
        c.fillRect(x, 122, 128, 6)
        if (i === 2) {
          c.fillRect(x + 51, 20, 26, 88)
          c.fillRect(x + 20, 51, 88, 26)
        } else {
          c.fill(
            new Path2D('M' + (x + 72) + ' 9l-48 63h31l-12 47 59-71h-34l23-39Z'),
          )
        }
      }
    }),
  )
  const bottle = new T.LatheGeometry(
    [
      [0, -0.82],
      [0.32, -0.82],
      [0.435, -0.71],
      [0.435, 0.37],
      [0.39, 0.46],
      [0.23, 0.56],
      [0.23, 0.68],
      [0, 0.68],
    ].map(([x, y]) => new T.Vector2(x, y)),
    12,
  )
  const lid = new T.CylinderGeometry(0.27, 0.27, 0.18, 12)
  const wrap = new T.CylinderGeometry(0.443, 0.443, 0.63, 16, 1, true)
  const cap = new T.MeshPhongMaterial({ color: 0xe6faff, shininess: 70 })
  const pool = Array.from({ length: 3 }, () => {
    const root = new T.Group(),
      can = new T.Group()
    root.add(can)
    scene.add(root)
    const fluid = new T.Mesh(
      bottle,
      new T.MeshPhongMaterial({ shininess: 50, emissiveIntensity: 0.57 }),
    )
    const top = new T.Mesh(lid, cap)
    top.position.y = 0.735
    const brand = new T.Mesh(wrap, new T.MeshBasicMaterial())
    brand.position.y = -0.1
    can.add(fluid, top, brand)
    const halo = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        depthWrite: false,
        blending: T.AdditiveBlending,
        opacity: 0.8,
      }),
    )
    halo.scale.set(3.3, 4.8, 1)
    root.add(halo)
    halo.position.z = -0.48
    const pool = plane(glow, 4.35, 5, root, 0, 0.07, 0, true)
    pool.material.blending = T.AdditiveBlending
    return { root, can, fluid, brand, halo, pool }
  })
  return (r, t, enabled) => {
    let i = 0
    if (enabled)
      for (let n = r.nextItem; n < r.bottles.length; n++) {
        const p = r.bottles[n]
        if (p.used || p.s <= r.s) continue
        if (p.s > r.s + 245 || i === pool.length) break
        const { root, can, fluid, brand, halo, pool: light } = pool[i++]
        const color = tones[p.kind]
        root.visible = true
        root.position.copy(trackPos(p.s, p.x))
        root.rotation.set(grade(p.s), heading(p.s), 0, 'YXZ')
        can.rotation.y = t * 1.75
        can.position.y = 1.24 + Math.sin(t * 3.7 + p.s) * 0.16
        halo.position.y = can.position.y
        if (brand.material.map !== label[p.kind]) {
          brand.material.map = label[p.kind]
          for (const m of [fluid, halo, light]) m.material.color.set(color)
          fluid.material.emissive.set(color)
        }
        light.material.opacity = 0.65 + 0.2 * Math.sin(t * 6)
      }
    while (i < pool.length) pool[i++].root.visible = false
  }
}
