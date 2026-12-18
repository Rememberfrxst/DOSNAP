import * as T from 'three'
import { texture, trackPos } from './world.js'
import { tones } from './bottles.js'
import { heading } from './race.js'

export function effects(scene, camera) {
  const particles = spray(scene)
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
  // Billboards in view space share one mesh and two small streaming buffers.
  const capacity = 48
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  const stream = () =>
    new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(
      T.DynamicDrawUsage,
    )
  const cloud = stream(),
    tint = stream()
  geometry.setAttribute('cloud', cloud)
  geometry.setAttribute('tint', tint)
  const haze = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: { smoke: { value: smoke } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      attribute vec4 cloud;
      attribute vec4 tint;
      varying vec2 tex;
      varying vec4 color;
      void main(){
        vec4 p = modelViewMatrix * vec4(cloud.xyz,1.);
        p.xy += position.xy * cloud.w;
        gl_Position = projectionMatrix * p;
        tex = uv;
        color = tint;
      }`,
      fragmentShader: `
      uniform sampler2D smoke;
      varying vec2 tex;
      varying vec4 color;
      void main(){
        gl_FragColor = texture2D(smoke, tex) * color;
        #include <colorspace_fragment>
      }`,
    }),
  )
  haze.frustumCulled = haze.visible = false
  scene.add(haze)
  const puffs = Array.from({ length: capacity }, () => ({
    position: new T.Vector3(),
    alpha: 0,
  }))
  const grey = new T.Color(0x645d65),
    white = new T.Color(0xffffff)
  const up = new T.Vector3(0, 1, 0)
  let cursor = 0,
    lastS = -1
  function puff(origin, size, color, alpha) {
    const p = puffs[cursor++ % capacity]
    p.size = size
    p.color = color
    p.alpha = alpha
    return p.position.copy(origin)
  }
  return (race, dt, active, nozzles) => {
    particles(race, dt, active && !race.finale, nozzles)
    streaks.visible = active && !!(race.boost || race.flying)
    if (streaks.visible) {
      streaks.position.z = -2.2 + Math.random() * 1.7
      streaks.rotation.z = race.time * 0.47
      streaks.material.opacity = 0.22 + 0.09 * Math.sin(race.time * 61)
    }
    if (!active) {
      if (haze.visible) for (const p of puffs) p.alpha = 0
      lastS = -1
      haze.visible = false
      return
    }
    for (const b of race.bots) {
      if (b.stun && Math.abs(b.s - race.s) < 20)
        puff(trackPos(b.s, b.x, 0.55), 1.16 + Math.random() * 0.74, grey, 0.77)
    }
    const smoky =
      !race.flying &&
      (race.landing > 0.53 ||
        race.wall ||
        race.drift ||
        race.crash ||
        (race.braking && race.v > 28) ||
        (race.integrity < 27 && race.v > 5))
    if (
      smoky &&
      (race.crash ||
        Math.abs(lastS - race.s) > (race.slide || race.slideTime ? 0.32 : 1.06))
    ) {
      lastS = race.s
      const origin = trackPos(race.s, race.x)
      const yaw = heading(race.s) - race.yaw
      for (let side = -1; side <= 1; side += 2) {
        const p = puff(
          origin,
          0.75 + Math.random() * 0.52,
          race.crash || race.integrity < 27 ? grey : white,
          race.crash ? 0.92 : race.slide || race.slideTime ? 0.76 : 0.56,
        )
        p.set(side * 1.03, 0.19, 1.43)
          .applyAxisAngle(up, yaw)
          .add(origin)
      }
    } else if (!haze.visible && !race.bots.some((b) => b.stun)) return
    let count = 0
    for (const p of puffs) {
      if (p.alpha <= 0) continue
      const { x, y, z } = p.position
      cloud.setXYZW(count, x, y, z, p.size)
      tint.setXYZW(count++, p.color.r, p.color.g, p.color.b, p.alpha)
      p.alpha -= dt * (race.slide ? 1.16 : 1.55)
      p.position.y += dt * 1.45
      p.size += dt * 5.8
    }
    geometry.instanceCount = count
    haze.visible = count > 0
    if (count) cloud.needsUpdate = tint.needsUpdate = true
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
    marks.visible = cursor > 0
    if (r.lift > 0.05 || !(r.drift || r.crash || (r.braking && r.v > 28))) {
      prev = null
      return
    }
    if (prev && r.s - prev.s < 0.42) return
    const sin = Math.sin(r.yaw),
      cos = Math.cos(r.yaw)
    const tyre = (side, edge) =>
      trackPos(
        r.s - 1.4 * cos - side * 0.904 * sin,
        r.x - 1.4 * sin + side * 0.904 * cos + edge * (r.slide ? 0.15 : 0.104),
        0.046,
      )
    const sample = {
      s: r.s,
      points: [tyre(-1, -1), tyre(-1, 1), tyre(1, -1), tyre(1, 1)],
    }
    if (prev && r.s - prev.s < (r.finale ? 12 : 5)) {
      for (let i of [0, 2]) {
        const a = prev.points[i],
          b = prev.points[i + 1],
          c = sample.points[i],
          d = sample.points[i + 1]
        let j = (cursor++ % length) * 6
        for (const p of [a, b, c, c, b, d]) position.setXYZ(j++, p.x, p.y, p.z)
      }
      marks.visible = true
      position.needsUpdate = true
      geometry.setDrawRange(0, Math.min(length, cursor) * 6)
    }
    prev = sample
  }
}
// All shards, sparks, exhaust and pickup particles share a single draw call.
function spray(scene) {
  const count = 136,
    mesh = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.MeshBasicMaterial({ vertexColors: false }),
      count,
    )
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count = 0
  mesh.visible = false
  scene.add(mesh)
  const temp = new T.Object3D(),
    tint = new T.Color()
  const particles = Array.from({ length: count }, () => ({
    age: 0,
    life: 0,
    p: new T.Vector3(),
    v: new T.Vector3(),
    color: new T.Color(),
  }))
  let cursor = 0,
    current,
    impacts,
    takedowns,
    picked
  let emitted = false
  function emit(origin, number, colors, jet = false, carry = 0, yaw = 0) {
    emitted = true
    for (let i = 0; i < number; i++) {
      const p = particles[cursor++ % count],
        a = Math.random() * 2 * Math.PI,
        speed = 2 + Math.random() * 9
      p.p.copy(origin)
      p.v.set(Math.sin(a) * speed, Math.random() * 9, Math.cos(a) * speed + 2)
      if (jet) p.v.multiplyScalar(0.15)
      if (carry) {
        // Wreck debris inherits part of the car's velocity before drag.
        const speed = carry * (0.38 + Math.random() * 0.58)
        p.v.x -= Math.sin(yaw) * speed
        p.v.z -= Math.cos(yaw) * speed
      }
      p.color.set(colors[i % colors.length])
      p.age = 0
      p.life = jet ? 0.17 + 0.08 * Math.random() : 0.35 + 0.7 * Math.random()
      p.size = jet || i % 4 === 0 ? 0.067 : 0.024
      p.jet = jet
    }
  }
  const outlet = new T.Vector3()
  const plume = [0x22d5ff, 0x83fbff, 0xffffff]
  return (r, dt, active, nozzles) => {
    if (current !== r || !active) {
      current = r
      impacts = 0
      takedowns = 0
      picked = 0
      mesh.visible = false
      if (mesh.count) {
        mesh.count = 0
        for (const p of particles) p.life = 0
      }
      if (!active) return
    }
    if (r.landing > 0.62 && r.landing <= 0.62 + dt)
      emit(trackPos(r.s, r.x, 0.23), 28, [0xffbe76, 0xfed78a, 0xff8b40])
    if (r.takedowns !== takedowns) {
      takedowns = r.takedowns
      const b = r.bots[r.victim]
      emit(
        trackPos(b.s, b.x, 1.1),
        90,
        [0xffd57a, 0xff5718, 0xffffff, 0x38323c, 0x454656],
        false,
        b.v,
        heading(b.s),
      )
    }
    for (const bot of r.bots)
      if (bot.stun > 1.34 && Math.abs(bot.s - r.s) < 16) {
        emit(trackPos(bot.s, bot.x, 0.65), 5, [0xff822a, 0xffef97, 0xffcd50])
      }
    if (r.impacts !== impacts) {
      impacts = r.impacts
      const origin = trackPos(
        r.s + r.impactFront * 1.7,
        r.x + r.impactSide * 0.89,
        0.65,
      )
      emit(
        origin,
        r.crash ? 104 : 38,
        [0x222432, 0xff8237, 0xfffbb2, 0xffb40c, 0x898994],
      )
    }
    if (r.picked !== picked) {
      picked = r.picked
      emit(trackPos(r.s, r.x, 1.46), 48, [
        tones[r.lastKind],
        0xffffff,
        tones[r.lastKind],
      ])
    }
    if (r.wall) {
      emit(trackPos(r.s, r.x + r.wall, 0.46), 2, [0xff7d1e, 0xffde6c])
    }
    if (r.boost && nozzles?.length) {
      const hull = nozzles[0].parent
      hull.updateWorldMatrix(true, false)
      for (const nozzle of nozzles) {
        outlet.copy(nozzle.position).applyMatrix4(hull.matrixWorld)
        emit(outlet, nozzles.length === 2 ? 3 : 2, plume, true)
      }
    }
    if (!mesh.count && !emitted) return
    emitted = false
    let index = 0
    for (const p of particles) {
      if (p.age >= p.life) continue
      p.age += dt
      p.v.y -= dt * (p.jet ? 1.9 : 21)
      p.p.addScaledVector(p.v, dt)
      temp.position.copy(p.p)
      const life = Math.max(0, 1 - p.age / p.life)
      const size = p.size * Math.sqrt(life)
      temp.scale.set(
        size,
        size * (p.jet ? 1.2 : 2),
        p.jet ? size * 16 : size * 3.7,
      )
      temp.rotation.set(
        p.jet ? 0 : p.age * 12,
        p.jet ? heading(r.s) : index + p.age * 17,
        p.jet ? 0 : p.age * 4,
      )
      temp.updateMatrix()
      mesh.setMatrixAt(index, temp.matrix)
      mesh.setColorAt(index++, tint.copy(p.color).multiplyScalar(life + 0.35))
    }
    mesh.count = index
    mesh.visible = !!index
    if (index) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor.needsUpdate = true
    }
  }
}
