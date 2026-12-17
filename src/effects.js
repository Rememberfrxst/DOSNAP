import * as T from 'three'
import { texture, trackPos } from './world.js'
import { heading } from './race.js'

export function effects(scene, camera) {
  // Perspective streaks only in peripheral vision during boost.
  const vert = [],
    colors = []
  for (let i = 0; i < 74; i++) {
    const angle = i * 2.4,
      radius = 3 + 1.6 * Math.random()
    const x = Math.cos(angle) * radius,
      y = Math.sin(angle) * radius
    const z = Math.random() * -4
    vert.push(x, y, z, x, y, z - 1.3)
    colors.push(0.42, 0.86, 1, 0, 0, 0)
  }
  const lines = new T.BufferGeometry()
  lines.setAttribute('position', new T.Float32BufferAttribute(vert, 3))
  lines.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const streaks = new T.LineSegments(
    lines,
    new T.LineBasicMaterial({
      vertexColors: true,
      blending: T.AdditiveBlending,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  )
  camera.add(streaks)
  scene.add(camera)
  const smoke = texture(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, '#f0eaff')
    g.addColorStop(0.4, '#e7deffc1')
    g.addColorStop(1, '#b5b6de00')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
  const puffs = Array.from({ length: 48 }, () => {
    const p = new T.Sprite(
      new T.SpriteMaterial({
        map: smoke,
        transparent: true,
        depthWrite: false,
      }),
    )
    scene.add(p)
    p.visible = false
    return p
  })
  let cursor = 0,
    lastS = -1
  return (race, dt, active) => {
    streaks.visible = active && race.boost
    streaks.position.z = -2.2 + Math.random() * 1.7
    streaks.rotation.z = race.time * 0.47
    streaks.material.opacity = 0.22 + 0.09 * Math.sin(race.time * 61)
    for (const p of puffs)
      if (p.visible) {
        p.material.opacity -= dt * 1.55
        p.scale.multiplyScalar(1 + dt * 5.4)
        p.position.y += dt * 1.45
        if (!active || p.material.opacity < 0) p.visible = false
      }
    if (!active || !race.drift || Math.abs(lastS - race.s) < 0.48) return
    lastS = race.s
    for (const side of [-1, 1]) {
      const p = puffs[cursor++ % puffs.length]
      const offset = new T.Vector3(side * 1.03, 0.19, 1.43)
      offset.applyAxisAngle(new T.Vector3(0, 1, 0), heading(race.s) - race.yaw)
      p.position.copy(trackPos(race.s, race.x)).add(offset)
      p.visible = true
      p.scale.setScalar(0.72 + Math.random() * 0.55)
      p.material.opacity = 0.65
    }
  }
}

// Short-lived rubber tracks projected onto the same curved road surface as the tyres.
export function trails(scene) {
  const length = 144
  const geometry = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array(length * 6 * 3), 3)
  position.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', position)
  const marks = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      color: 0x090911,
      opacity: 0.54,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  marks.frustumCulled = false
  scene.add(marks)
  let prev = null,
    cursor = 0
  return (r, enabled) => {
    if (!enabled) {
      marks.visible = false
      cursor = 0
      prev = null
      return
    }
    if (!cursor) geometry.setDrawRange(0, 0)
    marks.visible = true
    if (!r.drift || r.hit) {
      prev = null
      return
    }
    if (prev && r.s - prev.s < 0.42) return
    const tyre = (side, edge) =>
      trackPos(
        r.s - 1.4,
        r.x - 1.4 * Math.sin(r.yaw) + side * 0.904 + edge * 0.104,
        0.046,
      )
    const sample = {
      s: r.s,
      points: [tyre(-1, -1), tyre(-1, 1), tyre(1, -1), tyre(1, 1)],
    }
    if (prev && r.s - prev.s < 5) {
      for (let i of [0, 2]) {
        const a = prev.points[i],
          b = prev.points[i + 1],
          c = sample.points[i],
          d = sample.points[i + 1]
        let j = (cursor++ % length) * 6
        for (const p of [a, b, c, c, b, d]) position.setXYZ(j++, p.x, p.y, p.z)
      }
      position.needsUpdate = true
      geometry.setDrawRange(0, Math.min(length, cursor) * 6)
    }
    prev = sample
  }
}
