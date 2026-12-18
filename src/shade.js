import * as T from 'three'

// Project roadside occluders once as their cells stream in. Each R8 strip is
// 32 m wide and 1024 m long. Multiple strips fit even 2048px texture limits.
export function roadShadows(stage, sun) {
  const active = !['night', 'rain'].includes(stage.sky)
  const strips = Math.ceil((stage.length + 400) / 1024)
  const width = active ? strips * 64 : 1
  const pixels = new Uint8Array(active ? width * 2048 : 1)
  const map = new T.DataTexture(pixels, width, active ? 2048 : 1, T.RedFormat)
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  const built = new Set()
  let enabled = false
  function begin(start) {
    enabled = active && !built.has(start)
    if (enabled) {
      built.add(start)
      map.needsUpdate = true
    }
  }
  function cast(s, x, h, span, strength = 1, tree = false) {
    if (!enabled) return
    const k = stage.slope(s)
    const inv = 1 / Math.hypot(k, 1)
    const side = ((sun.x + k * sun.z) * inv) / sun.y
    if (side * x <= 0 || Math.abs(side) < 0.05) return
    const along = ((sun.x * k - sun.z) * inv * inv) / sun.y
    const reach = side * h
    const start = Math.max(-23, Math.floor(2 * Math.min(x, x - reach)))
    const end = Math.min(23, Math.ceil(2 * Math.max(x, x - reach)))
    for (let i = start; i <= end; i++) {
      const z = (x - i * 0.5) / side
      if (z < 0 || z > h) continue
      const mid = s + 160 - z * along
      const radius = tree
        ? span *
          Math.max(
            0.12,
            Math.sqrt(Math.max(0, 1 - ((z / h - 0.68) / 0.34) ** 2)),
          )
        : span
      const amount = 255 * strength * Math.min(1, (h - z) * 1.6)
      for (
        let row = Math.floor((mid - radius) * 2);
        row <= (mid + radius) * 2;
        row++
      ) {
        if (row < 0 || row >= strips * 2048) continue
        const index = (row % 2048) * width + (row >> 11) * 64 + 32 + i
        const value = tree
          ? amount * (0.56 + 0.44 * Math.sin(i * 5.4 + row * 4.7) ** 2)
          : amount
        if (pixels[index] < value) pixels[index] = value
      }
    }
  }
  return { map, begin, cast }
}
