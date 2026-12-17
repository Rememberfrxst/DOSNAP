import { models, levels } from './stages.js'
const { sin, abs, min, max, exp, sign } = Math
export const clamp = (x, a, b) => max(a, min(x, b))
// The active road is shared by scenery, camera, effects and the simulation.
export let stage, finish, center, slope, height
export function setStage(index) {
  stage = levels[index]
  ;({ length: finish, center, slope, height } = stage)
}
setStage(0)
export const heading = (s) => -Math.atan(slope(s))
export const grade = (s) => Math.atan((height(s + 1) - height(s - 1)) * 0.5)
export const bend = (s) => (heading(s + 7) - heading(s - 7)) / 14
const gearing = [0.207, 0.339, 0.488, 0.648, 0.81, 1.028]
export class Race {
  constructor(car = 0) {
    Object.assign(this, {
      stage,
      car: models[car],
      s: 0,
      x: 0,
      v: 0,
      vx: 0,
      steer: 0,
      yaw: 0,
      roll: 0,
      pitch: 0,
      accel: 0,
      gear: 1,
      rpm: 920,
      shift: 0,
      charge: 64,
      time: 0,
      rank: stage.solo ? 1 : 5,
      boost: false,
      drift: false,
      driftMetres: 0,
      picked: 0,
      hit: 0,
      flash: 0,
      boostLocked: false,
      slip: 0,
      force: 0,
    })
    this.bots = stage.solo
      ? []
      : [-6, 3, 6, -3].map((x, i) => ({
          s: 9 + i * 9,
          x,
          base: x,
          top: 62 + i * 3.75 + stage.zone * 1.35 + (stage.kind === 4 ? 3 : 0),
          v: 0,
          contact: 0,
          offset: 0,
          avoid: 0,
        }))
    const gap = stage.kind === 3 ? 177 : 215
    this.pads = Array.from(
      { length: Math.floor((finish - 180) / gap) + 1 },
      (_, i) => ({
        s: 155 + i * gap,
        x:
          stage.id === 0
            ? [0, -5, 5, -2, 3][i % 5]
            : Math.round(6 * sin((i + 1) * 2.01 + stage.id)),
        used: false,
      }),
    )
  }
  step(dt, input) {
    if (this.s >= finish) return
    const { car, stage: course } = this
    this.time += dt
    this.hit = max(0, this.hit - dt)
    this.flash = max(0, this.flash - dt)
    this.shift = max(0, this.shift - dt)
    const curve = bend(this.s + 4),
      gradeAngle = grade(this.s)
    const grip = course.surface * car.grip
    const turn = clamp(input.axis ?? +!!input.right - +!!input.left, -1, 1)
    const steeringRate = ((turn === 0 ? 16 : 10) * 1500) / car.mass
    this.steer += (turn - this.steer) * (1 - exp(-dt * steeringRate))
    this.drift =
      !!input.drift &&
      this.v > 17 &&
      (abs(this.steer) > 0.085 || abs(this.vx) > 2.1) &&
      !input.brake
    if (this.charge >= 10) this.boostLocked = false
    this.boost =
      !!input.boost && !this.boostLocked && this.charge > 0 && !input.brake
    // Six-speed automatic with shift hysteresis and short torque cuts.
    const fraction = this.v / car.top
    if (!this.shift) {
      if (this.gear < 6 && fraction > gearing[this.gear - 1] * 0.97) {
        this.gear++
        this.shift = 0.14
      } else if (this.gear > 1 && fraction < gearing[this.gear - 2] * 0.81) {
        this.gear--
        this.shift = 0.095
      }
    }
    const rpm = clamp(
      (fraction / gearing[this.gear - 1]) * car.rpm,
      940 + (input.gas ? 860 : 0),
      car.rpm,
    )
    this.rpm += (rpm - this.rpm) * (1 - exp(-dt * 19))
    const throttle = !input.brake && (input.gas || this.boost)
    const drive = throttle
      ? car.drive *
        (1 - 0.37 * fraction) *
        (0.93 + 0.07 * sin((Math.PI * this.rpm) / car.rpm)) *
        (this.shift ? 0.34 : 1)
      : 0
    const traction = min(drive, 15.1 * grip)
    const drag = (car.drive * 0.59 - 0.26) * fraction * fraction
    const brake = input.brake ? car.brakes * grip : throttle ? 0 : 2.3
    this.accel =
      traction +
      (this.boost ? 19 : 0) -
      drag -
      0.26 -
      brake -
      9.81 * sin(gradeAngle) -
      (this.drift ? 4.8 : 0)
    this.v = clamp(this.v + this.accel * dt, 0, car.top + 23)
    this.charge = clamp(
      this.charge + dt * (this.boost ? -26 : this.drift ? 18 : 1.45),
      0,
      100,
    )
    if (!this.charge) this.boostLocked = true
    // Road-relative lateral motion. Outside force rises with speed squared.
    const sideForce = (curve * this.v * this.v) / Math.hypot(1, slope(this.s))
    const assist = input.assist ?? 0.74
    const desired =
      (this.steer *
        min(1, this.v / 21) *
        (input.sensitivity ?? 1) *
        (this.drift ? 15.8 : 12.4)) /
      (1 + this.v * 0.002)
    const response = (this.drift ? 2.6 : 7.8) * grip
    const force =
      (desired - this.vx) * response +
      sideForce * (1 - assist) * (this.drift ? 0.98 : 0.76)
    const maxForce = (this.drift ? 27 : 42) * grip * (input.brake ? 0.77 : 1)
    this.vx += clamp(force, -maxForce, maxForce) * dt
    this.vx = clamp(this.vx, -min(this.v * 0.51, 17), min(this.v * 0.51, 17))
    this.x += this.vx * dt
    this.slip = Math.atan2(this.vx, max(8, this.v))
    this.yaw +=
      ((this.drift ? this.slip * 1.4 + this.steer * 0.2 : this.slip * 0.66) -
        this.yaw) *
      (1 - exp(-dt * 7))
    this.pitch +=
      (clamp(this.accel * 0.0016, -0.039, 0.024) - this.pitch) *
      (1 - exp(-dt * 6))
    this.roll +=
      (clamp((force - sideForce) * 0.0015, -0.061, 0.061) - this.roll) *
      (1 - exp(-dt * 8))
    if (abs(this.x) > 9.2) {
      this.x = sign(this.x) * 9.195
      this.force = abs(this.vx)
      this.vx *= -0.34
      if (!this.hit) {
        this.hit = 0.42
        this.v *= 0.92 - min(0.23, this.force * 0.017)
      }
      this.v = max(0, this.v - 18 * dt)
    }
    const prev = this.s
    this.s +=
      (Math.sqrt(max(0, this.v * this.v - this.vx * this.vx)) * dt) /
      Math.hypot(1, slope(this.s), Math.tan(gradeAngle))
    if (this.drift && abs(this.slip) > 0.045 && !this.hit)
      this.driftMetres += this.v * dt
    for (const p of this.pads) {
      if (!p.used && prev <= p.s && this.s >= p.s && abs(this.x - p.x) < 2.55) {
        p.used = true
        this.picked++
        this.charge = min(100, this.charge + 36)
        this.flash = 0.8
        this.v = min(car.top + 23, this.v + 7)
      }
    }
    this.rank = 1
    for (const [i, b] of this.bots.entries()) {
      const catchUp = clamp((this.s - b.s) * 0.18, -8, 13)
      const corner = (abs(bend(b.s + 38)) * 680) / grip
      const pace = b.top + sin(this.time * 0.75 + i) * 3 + catchUp - corner
      b.v += clamp(pace - b.v, -12 * dt, (10.4 + i * 0.48) * dt)
      b.s += (b.v * dt) / Math.hypot(1, slope(b.s))
      b.contact = max(0, b.contact - dt)
      b.offset *= exp(-dt * 1.7)
      const lane = b.base + sin(b.s / 68 + i) * 1.14
      const closing = b.v - this.v
      let desired = 0
      if (
        closing > 0 &&
        this.s - b.s > 0 &&
        this.s - b.s < 7 + closing * 1.1 &&
        abs(this.x - lane) < 2.5
      ) {
        const side = sign(lane - this.x) || 1
        desired = clamp(this.x + side * 2.98, -8.55, 8.55) - lane
        if (abs(this.x - lane - desired) < 2.4) desired = -side * 3
      }
      b.avoid += clamp(desired - b.avoid, -dt * 6, dt * 6)
      b.x = clamp(lane + b.offset + b.avoid, -8.7, 8.7)
      const dx = this.x - b.x,
        dz = b.s - this.s
      if (abs(dz) < 4.42 && abs(dx) < 2.13 && !b.contact && b.s < finish) {
        // Resolve on the least penetrating axis. Exchange longitudinal momentum on rear impacts.
        const side = dx < 0 ? -1 : 1
        const penetration = 2.14 - abs(dx)
        const share = 1500 / (car.mass + 1500)
        if (
          4.43 - abs(dz) < penetration &&
          abs(dz) > 3.2 &&
          (this.v - b.v) * dz > 0
        ) {
          const impulse = (this.v - b.v) * 1.29
          this.v = max(0, this.v - impulse * share)
          b.v = max(0, b.v + impulse * (1 - share))
          b.s = this.s + sign(dz) * 4.44
          this.force = abs(impulse)
        } else {
          this.force = abs(this.vx) + 3
          this.x = clamp(this.x + side * penetration * share, -9.17, 9.17)
          b.offset -= side * penetration * (1 - share)
          this.vx = side * (3 + this.force * 0.32)
          this.v *= 0.95
        }
        this.hit = 0.28
        b.contact = 0.43
      }
      if (b.s > this.s) this.rank++
    }
  }
}
