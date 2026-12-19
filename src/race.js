import { fields, binary } from './drive.generated.js'
const core = new WebAssembly.Module(
  Uint8Array.from(atob(binary), (c) => c.charCodeAt(0)),
)
// Only keep the latest sampled road for quick restarts.
let cachedStage, cachedRoad
import { specFor } from './garage.js'
import { models, levels } from './stages.js'
const { sin, min, max } = Math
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
// One module instance owns a race. Views point directly into its fixed WASM memory.
function bind(obj, view, names) {
  for (const [i, key] of names.entries())
    Object.defineProperty(obj, key, {
      enumerable: true,
      get() {
        return view[i]
      },
      set(value) {
        view[i] = Number(value)
      },
    })
  return obj
}
function sampleCourse(course) {
  if (cachedStage !== course) {
    // Two 80 m previews plus an interpolation sample past the finish.
    const count = Math.ceil(course.length / 2) + 82
    const road = new Float64Array(count * 3)
    for (let i = 0; i < count; i++) {
      const s = i * 2,
        k = course.slope(s),
        g = (course.height(s + 1) - course.height(s - 1)) * 0.5
      road[i * 3] = -Math.atan(k)
      road[i * 3 + 1] = 1 / Math.hypot(1, k, g)
      road[i * 3 + 2] = g / Math.hypot(1, k, g)
    }
    cachedStage = course
    cachedRoad = road
  }
  return cachedRoad
}
export class Race {
  constructor(car = 0, garage) {
    const wasm = new WebAssembly.Instance(core, { math: Math }).exports
    const array = (ptr, size) => new Float64Array(wasm.memory.buffer, ptr, size)
    const record = (ptr, names, i) =>
      bind({}, array(ptr + i * names.length * 8, names.length), names)
    this.stage = stage
    this.car = specFor(car, garage, stage)
    this.wasm = wasm
    const course = sampleCourse(stage)
    if (course.length > wasm.sampleCapacity() * 3)
      throw new RangeError('Route exceeds road capacity')
    array(wasm.samples(), course.length).set(course)
    if (stage.ramps.length > wasm.rampCapacity())
      throw new RangeError('Too many ramps')
    stage.ramps.forEach((ramp, i) =>
      Object.assign(record(wasm.ramps(), fields.Ramp, i), ramp),
    )
    const specs = {
      rampCount: stage.ramps.length,
      ...this.car,
      finish,
      surface: stage.surface,
      level: stage.id,
    }
    array(wasm.config(), fields.Spec.length).set(
      fields.Spec.map((k) => specs[k]),
    )
    bind(this, array(wasm.state(), fields.Driver.length), fields.Driver)
    this.gear = 1
    this.rank = 5
    this.rpm = 920
    this.integrity = 100
    this.charge = this.car.startCharge
    this.bots = [-6, 3, 6, -3].map((x, i) => {
      const rival = models[(car + 1 + i) % models.length]
      return Object.assign(record(wasm.opponents(), fields.Opponent, i), {
        s: 11 + i * 10,
        x,
        base: x,
        goal: x,
        top: rival.top,
        mass: rival.mass,
        drive: rival.drive,
        grip: rival.grip,
      })
    })
    const gap = stage.kind === 3 ? 96 : 128
    const length = Math.floor((finish - 113) / gap) + 1
    if (length > wasm.itemCapacity())
      throw new RangeError('Route exceeds pickup capacity')
    this.bottles = Array.from({ length }, (_, i) =>
      Object.assign(record(wasm.pickups(), fields.Item, i), {
        s: 48 + i * gap,
        // A visible nitro line rewards holding the centre for the final sprint.
        x:
          i === 0 || (stage.endurance && i >= length - 3)
            ? 0
            : Math.round(5.85 * sin(i * 2.01 + stage.id)),
        kind:
          stage.endurance && i === length - 3
            ? 1
            : i % 6 === 3
              ? 2
              : i % 4 === 1
                ? 1
                : 0,
      }),
    )
  }
  step(dt, input = {}) {
    const axis = clamp(input.axis ?? +!!input.right - +!!input.left, -1, 1)
    this.wasm.tick(
      dt,
      axis,
      +!!input.gas,
      +!!input.brake,
      +!!input.drift,
      +!!input.boost,
      input.sensitivity ?? 1,
      input.assist ?? 0.74,
      this.bots.length,
      this.bottles.length,
      +!!input.tilt,
    )
  }
}
