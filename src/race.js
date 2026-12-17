import { fields, binary } from './drive.generated.js'
const core = new WebAssembly.Module(
  Uint8Array.from(atob(binary), (c) => c.charCodeAt(0)),
)
const roadCache = new WeakMap()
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
  if (!roadCache.has(course)) {
    const road = new Float64Array(3072 * 3)
    for (let i = 0; i < 3072; i++) {
      const s = i * 2,
        k = course.slope(s),
        g = (course.height(s + 1) - course.height(s - 1)) * 0.5
      road[i * 3] = -Math.atan(k)
      road[i * 3 + 1] = 1 / Math.hypot(1, k, g)
      road[i * 3 + 2] = g / Math.hypot(1, k, g)
    }
    roadCache.set(course, road)
  }
  return roadCache.get(course)
}
export class Race {
  constructor(car = 0) {
    const wasm = new WebAssembly.Instance(core, { math: Math }).exports
    const array = (ptr, size) => new Float64Array(wasm.memory.buffer, ptr, size)
    const record = (ptr, names, i) =>
      bind({}, array(ptr + i * names.length * 8, names.length), names)
    this.stage = stage
    this.car = models[car]
    this.wasm = wasm
    array(wasm.samples(), 3072 * 3).set(sampleCourse(stage))
    const specs = {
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
    this.rank = stage.solo ? 1 : 5
    this.rpm = 920
    this.integrity = 100
    this.charge = 45
    this.bots = stage.solo
      ? []
      : [-6, 3, 6, -3].map((x, i) =>
          Object.assign(record(wasm.opponents(), fields.Opponent, i), {
            s: 11 + i * 10,
            x,
            base: x,
            top:
              (stage.id === 0 ? 35 : 45) +
              i * 3.35 +
              stage.zone * 1.45 +
              (stage.kind === 4 ? 3 : 0),
            mass: models[(car + 1 + i) % models.length].mass,
          }),
        )
    const gap = stage.kind === 3 ? 96 : 128
    this.bottles = Array.from(
      { length: Math.floor((finish - 113) / gap) + 1 },
      (_, i) =>
        Object.assign(record(wasm.pickups(), fields.Item, i), {
          s: 48 + i * gap,
          x: i === 0 ? 0 : Math.round(5.85 * sin(i * 2.01 + stage.id)),
          kind: i % 6 === 3 ? 2 : i % 4 === 1 ? 1 : 0,
        }),
    )
  }
  step(dt, input = {}) {
    const axis = clamp(input.axis ?? +!!input.right - +!!input.left, -1, 1)
    const n = Math.ceil(dt * 120)
    for (let i = 0; i < n; i++)
      this.wasm.tick(
        dt / n,
        axis,
        +!!input.gas,
        +!!input.brake,
        +!!input.drift,
        +!!input.boost,
        input.sensitivity ?? 1,
        input.assist ?? 0.74,
        this.bots.length,
        this.bottles.length,
      )
  }
}
