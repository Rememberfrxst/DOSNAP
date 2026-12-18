import * as T from 'three'
import { trackPos } from './world.js'
import { clamp, finish, heading } from './race.js'

export const duration = 2.85
const smooth = (u) => u * u * (3 - 2 * u)
// Animate a standalone pose after the line. Never advance the scored simulation.
const emptyField = []
export function finishPose(r, t, move = 'Slide') {
  const pose = move === 'Flip' ? flipPose(r, t) : slidePose(r, t)
  pose.finale = true
  pose.stage = r.stage
  pose.car = r.car
  pose.gear = r.gear
  pose.bots = emptyField
  pose.rpm = 940 + (r.rpm - 940) * clamp(pose.v / Math.max(1, r.v), 0, 1)
  return pose
}

function slidePose(r, t) {
  const side = r.x > 0 ? -1 : 1
  const u = clamp(t / 2.5, 0, 1)
  // Integrate the braking curve. The run-out fits inside the scenery past the line.
  const power = Math.max(1.6, (r.v * 2.5) / 74 - 1)
  const v = r.v * (1 - u) ** power
  const range = (r.v * 2.5) / (power + 1)
  const travel = range * (1 - (1 - u) ** (power + 1))
  const slide = smooth(clamp((t - 0.08) / 1.72, 0, 1))
  const swing = Math.sin(slide * Math.PI)
  const grip = clamp(range / 22, 0, 1)
  const yaw = r.yaw * (1 - slide) + side * grip * (slide * 1.38 + swing * 0.29)
  const drift = t > 0.12 && v > 1
  const target = side * 2.25
  const x = r.x + (target - r.x) * grip * smooth(1 - (1 - u) ** 1.6)
  return {
    s: finish + travel,
    x,
    v,
    yaw,
    lift: 0,
    spin: 0,
    braking: true,
    drift,
    slide: true,
    steer: -side * swing,
    roll: side * swing * 0.068,
    pitch: -0.042 * Math.sin(Math.PI * (1 - (1 - u) ** 3)),
    slip: drift ? Math.sin(yaw) : 0,
    time: r.time + t,
    travel: r.travel + travel,
  }
}
function flipPose(r, t) {
  const f = clamp((t - 0.24) / 1.87, 0, 1)
  const turn = smooth(f)
  const coast = clamp(t / duration, 0, 1)
  const range = clamp(r.v * 0.92, 41, 74)
  return {
    s: finish + range * (1.35 * coast - 0.35 * coast * coast),
    x: r.x * (1 - 0.84 * smooth(coast)),
    v: (range * (1.35 - 0.7 * coast)) / duration,
    yaw: r.yaw * (1 - smooth(Math.min(1, t * 2.8))),
    lift: 4 * f * (1 - f) * 5.15,
    incline: turn * Math.PI * 2,
    corkscrew: Math.sin(Math.PI * turn) * 0.23,
    landing: clamp(duration - t, 0, 0.74) * (t >= 2.11 ? 1 : 0),
    spin: 0,
    time: r.time + t,
    boostTime: t,
    boost: t < 1.35,
    flying: f > 0 && f < 1,
    travel: r.travel + range * coast,
    steer: 0,
  }
}
export function finishCamera(camera, r, pose, t, portrait) {
  const side = r.x > 0 ? -1 : 1
  const f = smooth(clamp(t / duration, 0, 1))
  const angle = pose.slide ? 0.04 + 1.16 * f : 0.12 + f * 2.41
  const radius = (portrait ? 12.2 : 8.45) - 1.22 * f
  const yaw = heading(pose.s)
  const view = trackPos(pose.s, pose.x, 1.88 + 0.42 * pose.lift)
  const arc = yaw + side * angle
  view.x += radius * Math.sin(arc)
  view.z += radius * Math.cos(arc)
  camera.position.copy(view)
  camera.clearViewOffset()
  camera.fov = (portrait ? 66 : 52) - f * 11 + pose.lift * 0.64
  camera.lookAt(
    trackPos(pose.s, pose.x, (pose.slide ? 1.04 : 1.42) + pose.lift),
  )
  camera.rotateZ(side * 0.075 * Math.sin(Math.PI * f))
}

// Two trackside celebration cannons. One instanced draw call, no per-frame
// scene additions. Motion is a function of elapsed seconds, not frame rate.
export function confetti(scene) {
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    172,
  )
  const transform = new T.Object3D()
  const pieces = []
  mesh.visible = false
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  let seed = 271
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < mesh.count; i++) {
    mesh.setColorAt(
      i,
      new T.Color([0xffbd3c, 0xff5646, 0xfff6c4, 0x56f3ff][i % 4]),
    )
    pieces.push({
      side: i % 2 ? 1 : -1,
      start: rand() * 0.35 + (i % 3 === 0 ? 1.1 : 0.16),
      speed: 4 + rand() * 8,
      rise: 7 + rand() * 8,
      spin: 3 + rand() * 11,
      scatter: rand() * 20 - 10,
    })
  }
  return (r, t) => {
    mesh.visible = t > 0
    if (!mesh.visible) return
    const range = clamp(r.v * 0.92, 41, 74)
    for (const [i, p] of pieces.entries()) {
      const dt = t - p.start
      const y = dt * (p.rise - 7 * dt)
      if (dt < 0 || y < 0) transform.scale.setScalar(0)
      else {
        const s =
          finish + range * (p.start < 1 ? 0.43 : 0.85) + p.scatter + dt * 4
        transform.position.copy(trackPos(s, p.side * (9.3 - dt * p.speed), y))
        transform.rotation.set(t * p.spin, i + t * 7, p.scatter - t * p.spin)
        transform.scale.set(0.085, 0.21, 1)
      }
      transform.updateMatrix()
      mesh.setMatrixAt(i, transform.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}
