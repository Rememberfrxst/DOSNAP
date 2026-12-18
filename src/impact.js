// Integrate the slowdown in wall time so low and high refresh rates lose
// exactly the same amount of simulation time. Hold, then ease out smoothly.
const hold = 0.32,
  release = 0.48,
  duration = hold + release
function simulated(t) {
  const u = Math.max(0, Math.min(1, (t - hold) / release))
  return (
    0.32 * t +
    0.68 * (release * u ** 3 * (1 - u * 0.5) + Math.max(0, t - duration))
  )
}
export class ImpactClock {
  elapsed = Infinity
  strength = 0
  reset() {
    this.elapsed = Infinity
    this.strength = 0
  }
  start() {
    if (this.elapsed >= 1.6) this.elapsed = 0
  }
  step(seconds) {
    const t = this.elapsed
    this.elapsed += seconds
    if (t >= duration) return seconds
    const u = Math.min(1, this.elapsed / duration)
    this.strength = u >= 1 ? 0 : Math.sin(Math.PI * u) ** 2
    return simulated(this.elapsed) - simulated(t)
  }
}
