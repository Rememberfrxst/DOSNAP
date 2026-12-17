// Synthesise two revolutions per cycle from individual cylinder impulses.
// The four firing patterns have different orders, exhaust resonances and redlines.
export class Sound {
  constructor(settings) {
    this.prefs = settings
    this.layers = []
    this.last = 0
    this.gear = 1
  }
  open() {
    if (!window.AudioContext || this.prefs.mute) return
    if (this.ctx) {
      this.ctx.resume()
      this.levels()
      return
    }
    const c = (this.ctx = new AudioContext())
    const limiter = c.createDynamicsCompressor()
    limiter.threshold.value = -12
    limiter.ratio.value = 5
    limiter.connect(c.destination)
    this.master = this.gain(limiter, 1)
    this.motors = this.gain(this.master, 1)
    this.effects = this.gain(this.master, 1)
    this.bus = this.gain(this.effects, 0)
    this.engine = this.gain(this.motors, 0)
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    this.filter = c.createBiquadFilter()
    this.filter.type = 'lowpass'
    this.filter.Q.value = 1
    this.filter.connect(this.engine)
    for (const cylinders of [5, 6, 8, 10]) {
      const real = new Float32Array(129),
        imag = new Float32Array(129)
      for (let k = 1; k <= 128; k++)
        for (let j = 0; j < cylinders; j++) {
          const pulse =
            j / cylinders +
            (cylinders === 8 ? 0.009 : 0.004) * Math.sin(j * 5.43)
          const strength =
            (1 + 0.28 * Math.cos(j * 4.7)) / (1 + (k / cylinders) ** 1.46)
          real[k] += strength * Math.cos(2 * Math.PI * pulse * k)
          imag[k] += strength * Math.sin(2 * Math.PI * pulse * k)
        }
      const osc = c.createOscillator()
      osc.setPeriodicWave(c.createPeriodicWave(real, imag))
      const amp = this.gain(this.filter, 0)
      osc.connect(amp)
      osc.start()
      this.layers.push({ osc, amp, cylinders })
    }
    this.bass = this.tone('triangle', this.engine)
    this.whine = this.tone('sine', this.engine)
    this.rival = this.tone('sawtooth', this.bus)
    this.road = this.hiss('lowpass', 280, 0.6)
    this.skid = this.hiss('bandpass', 1230, 6)
    this.rush = this.hiss('bandpass', 1700, 1)
    this.rain = this.hiss('highpass', 2300, 0.45)
    this.levels()
  }
  gain(out, value) {
    const g = this.ctx.createGain()
    g.gain.value = value
    g.connect(out)
    return g
  }
  levels() {
    if (!this.ctx) return
    this.set(this.master.gain, this.prefs.mute ? 0 : 0.72)
    this.set(this.effects.gain, this.prefs.effects / 100)
    this.set(this.motors.gain, this.prefs.engine / 100)
  }
  tone(type, out) {
    const osc = this.ctx.createOscillator()
    const amp = this.gain(out, 0)
    osc.type = type
    osc.connect(amp)
    osc.start()
    return { osc, amp }
  }
  hiss(type, freq, q) {
    const src = this.ctx.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    const filter = this.ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = freq
    filter.Q.value = q
    const amp = this.gain(this.bus, 0)
    src.connect(filter).connect(amp)
    src.start(Math.random() * 0.04)
    return { filter, amp }
  }
  set(param, v, s = 0.032) {
    param.setTargetAtTime(v, this.ctx.currentTime, s)
  }
  burst(hz, volume, length, noise = false, end = hz) {
    if (!this.ctx || this.prefs.mute) return
    const c = this.ctx,
      now = c.currentTime
    const amp = this.gain(this.effects, 0.0001)
    const src = noise ? c.createBufferSource() : c.createOscillator()
    if (noise) {
      src.buffer = this.noise
      const filter = c.createBiquadFilter()
      filter.frequency.value = hz
      src.connect(filter).connect(amp)
    } else {
      src.type = 'triangle'
      src.frequency.value = hz
      src.frequency.exponentialRampToValueAtTime(end, now + length)
      src.connect(amp)
    }
    amp.gain.linearRampToValueAtTime(volume, now + 0.008)
    amp.gain.exponentialRampToValueAtTime(0.0001, now + length)
    src.start()
    src.stop(now + length + 0.02)
  }
  beep(hz, len = 0.22) {
    this.burst(hz, 0.23, len)
  }
  play(r, mode, controls = {}) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const run = mode === 'run',
      count = mode === 'count'
    if (!run && !count) {
      this.set(this.engine.gain, 0)
      this.set(this.bus.gain, 0)
      return
    }
    if (t - this.last < 0.021) return
    this.last = t
    const rpm = count ? 1300 + 1800 * Math.max(0, Math.sin(t * 7)) : r.rpm
    const load = controls.gas || r.boost || count
    const speed = r.v / 100
    this.set(this.engine.gain, r.shift ? 0.18 : load ? 0.49 : 0.22)
    this.set(this.bus.gain, run ? 1 : 0)
    this.set(this.filter.frequency, 240 + rpm * (load ? 0.45 : 0.21))
    for (const { osc, amp, cylinders } of this.layers) {
      this.set(amp.gain, cylinders === r.car.cyl ? 0.8 : 0)
      this.set(osc.frequency, (rpm / 120) * (1 + 0.004 * Math.sin(t * 39)))
    }
    this.set(this.bass.osc.frequency, rpm / 60)
    this.set(this.bass.amp.gain, 0.38)
    this.set(this.whine.osc.frequency, 490 + rpm * 0.2)
    this.set(this.whine.amp.gain, r.boost ? 0.1 : 0.016 * speed)
    this.set(this.road.filter.frequency, 240 + speed * 460)
    this.set(this.road.amp.gain, 0.44 * speed)
    this.set(this.rain.amp.gain, r.stage.sky === 'rain' ? 0.057 : 0)
    this.set(
      this.skid.amp.gain,
      r.drift ? 0.51 : controls.brake ? 0.29 * speed : 0,
    )
    this.set(
      this.skid.filter.frequency,
      1110 + 130 * Math.sin(t * 23) + 270 * Math.abs(r.slip),
    )
    this.set(this.rush.amp.gain, r.boost ? 0.38 : speed * speed * 0.09)
    let closest = Infinity,
      other = 0
    for (const b of r.bots)
      if (Math.abs(b.s - r.s) < closest) {
        closest = Math.abs(b.s - r.s)
        other = 94 + b.v * 1.8 + Math.sign(b.s - r.s) * (r.v - b.v) * 0.36
      }
    this.set(this.rival.amp.gain, 0.063 / (1 + closest * 0.18))
    this.set(this.rival.osc.frequency, other)
    if (run && r.gear !== this.gear) {
      this.burst(116, 0.25, 0.145, false, 46)
      this.burst(1400, 0.24, 0.17, true)
    }
    this.gear = r.gear
    if (r.boost && !this.boost) this.burst(330, 0.16, 0.35, false, 1560)
    if (r.hit > this.hit) {
      this.burst(120, 0.69, 0.45, false, 32)
      this.burst(2900, 0.58 + r.force * 0.02, 0.36, true)
    }
    if (r.flash > this.flash) this.burst(540, 0.23, 0.39, false, 1360)
    this.boost = r.boost
    this.hit = r.hit
    this.flash = r.flash
  }
}
