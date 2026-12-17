// 3990 longitudinal metres correspond to 4.2 km along the curved road.
export const finish = 3990
const { sin, cos, abs, min, max, exp } = Math
export const clamp = (x, a, b) => max(a, min(x, b))
export const center = (s) =>
  68 * sin(s / 204) + 29 * sin(s / 107) - 14 * sin(s / 68)
export const slope = (s) =>
  (68 / 204) * cos(s / 204) +
  (29 / 107) * cos(s / 107) -
  (14 / 68) * cos(s / 68)
export const height = (s) => 11 + 6 * sin(s / 178) + 2 * sin(s / 79)
export const heading = (s) => -Math.atan(slope(s))
export const grade = (s) => Math.atan((height(s + 1) - height(s - 1)) * 0.5)
export const bend = (s) => (heading(s + 10) - heading(s - 10)) / 20

export class Race {
  constructor() {
    Object.assign(this, {
      s: 0,
      x: 0,
      v: 0,
      vx: 0,
      charge: 64,
      time: 0,
      rank: 5,
      boost: false,
      drift: false,
      hit: 0,
      flash: 0,
      boostLocked: false,
    })
    this.bots = [-6, 3, 6, -3].map((x, i) => ({
      s: 9 + i * 9,
      x,
      base: x,
      top: 66 + i * 3.7,
      v: 0,
      contact: 0,
    }))
    this.pads = Array.from({ length: 18 }, (_, i) => ({
      s: 155 + i * 215,
      x: [0, -5, 5, -2, 3][i % 5],
      used: false,
    }))
  }
  step(dt, input) {
    if (this.s >= finish) return
    this.time += dt
    this.hit = max(0, this.hit - dt)
    this.flash = max(0, this.flash - dt)
    const turn = Number(input.right) - Number(input.left)
    const curve = bend(this.s + 4)
    this.drift = input.drift && this.v > 22 && (turn !== 0 || abs(this.vx) > 2)
    if (this.charge >= 10) this.boostLocked = false
    this.boost =
      input.boost && !this.boostLocked && this.charge > 0 && !input.brake
    const limit = this.boost ? 103 : 76
    this.v = clamp(
      this.v +
        dt *
          (input.brake
            ? -42
            : this.boost
              ? 36
              : this.v > limit
                ? -17
                : input.gas
                  ? 21 - 0.19 * this.v
                  : -6),
      0,
      104,
    )
    if (this.drift) this.v = max(0, this.v - 8 * dt)
    this.charge = clamp(
      this.charge + dt * (this.boost ? -27 : this.drift ? 18 : 1.35),
      0,
      100,
    )
    if (!this.charge) this.boostLocked = true
    const grip = this.drift ? 2.95 : 6.7
    const lateral =
      turn * (this.drift ? 16 : 12) * min(1, this.v / 25) +
      curve * this.v * this.v * 0.13
    this.vx += (lateral - this.vx) * (1 - exp(-dt * grip))
    this.x += this.vx * dt
    if (abs(this.x) > 9.2) {
      this.x = Math.sign(this.x) * 9.18
      this.vx *= -0.43
      if (!this.hit) {
        this.hit = 0.45
        this.v *= 0.72
      }
    }
    const prev = this.s
    this.s += (this.v * dt) / Math.hypot(1, slope(this.s))
    for (const p of this.pads) {
      if (!p.used && prev <= p.s && this.s >= p.s && abs(this.x - p.x) < 2.55) {
        p.used = true
        this.charge = min(100, this.charge + 36)
        this.flash = 0.8
        this.v = min(104, this.v + 9)
      }
    }
    this.rank = 1
    for (const [i, b] of this.bots.entries()) {
      // Rivals chase on straights but ease off when well ahead.
      const catchUp = clamp((this.s - b.s) * 0.26, -7, 17)
      const pace = b.top + sin(this.time * 0.75 + i) * 3 + catchUp
      b.v += clamp(pace - b.v, -13 * dt, (17 + i * 0.85) * dt)
      b.s += (b.v * dt) / Math.hypot(1, slope(b.s))
      b.contact = max(0, b.contact - dt)
      b.x = b.base + sin(b.s / 68 + i) * 1.14
      const dx = this.x - b.x
      if (
        abs(b.s - this.s) < 4.35 &&
        abs(dx) < 2.21 &&
        !b.contact &&
        b.s < finish
      ) {
        const side = dx < 0 ? -1 : 1
        this.vx = side * 10
        this.x = clamp(b.x + side * 2.28, -9.17, 9.17)
        this.v *= 0.87
        this.hit = 0.28
        b.contact = 0.8
      }
      if (b.s > this.s) this.rank++
    }
  }
}
