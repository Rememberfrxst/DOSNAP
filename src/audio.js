import idle from '../art/audio/idle.wav'
import mid from '../art/audio/mid.wav'
import high from '../art/audio/high.wav'
import ignition from '../art/audio/ignition.wav'
import impact from '../art/audio/impact.wav'

import boost from '../art/audio/boost.wav'
import button from '../art/audio/button.wav'
import crowd from '../art/audio/crowd.wav'
import glass from '../art/audio/glass.wav'
import gravel from '../art/audio/gravel.wav'
import pass from '../art/audio/pass.wav'
import rain from '../art/audio/rain.wav'
import rev from '../art/audio/rev.wav'
import road from '../art/audio/road.wav'
import scrape from '../art/audio/scrape.wav'
import shift from '../art/audio/shift.wav'
import tyre from '../art/audio/tyre.wav'
import wind from '../art/audio/wind.wav'

// The embedded CC0 samples are mono 24 kHz 16-bit PCM with 44-byte headers.
// Copy them directly so audio starts in the input gesture, including offline.
function decode(ctx, bytes, loop = false) {
  const pcm = new Int16Array(
    bytes.buffer,
    bytes.byteOffset + 44,
    (bytes.length - 44) / 2,
  )
  const overlap = loop ? 360 : 0
  const buffer = ctx.createBuffer(1, pcm.length - overlap, 24000)
  const a = buffer.getChannelData(0)
  let peak = 0.1
  for (let i = 0; i < a.length; i++) {
    a[i] = pcm[i + overlap] / 32768
    if (i >= a.length - overlap) {
      const n = i - a.length + overlap
      a[i] += ((pcm[n] / 32768 - a[i]) * n) / overlap
    }
    peak = Math.max(peak, Math.abs(a[i]))
  }
  for (let i = 0; i < a.length; i++) a[i] /= peak
  return buffer
}
const engineLayers = ['idle', 'mid', 'high']

// Synthesise two revolutions per cycle from individual cylinder impulses.
// The four firing patterns have different orders, exhaust resonances and redlines.
export class Sound {
  constructor(settings) {
    this.prefs = settings
    this.voices = new Map()
    this.waves = {}
    this.targets = new WeakMap()
    this.passTime = -1
    this.last = 0
    this.gear = 1
  }
  open() {
    if (!window.AudioContext || this.prefs.mute) return
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume()
      this.levels()
      return
    }
    const c = (this.ctx = new AudioContext())
    const limiter = c.createDynamicsCompressor()
    limiter.threshold.value = -12
    limiter.ratio.value = 5
    const output = c.createGain()
    output.gain.value = 0.64
    limiter.attack.value = 0.002
    limiter.connect(output).connect(c.destination)
    this.master = this.gain(limiter, 1)
    this.motors = this.gain(this.master, 1)
    this.effects = this.gain(this.master, 1)
    this.bus = this.gain(this.effects, 0)
    this.engine = this.gain(this.motors, 0)
    this.clips = {}
    for (const [name, bytes] of Object.entries({
      ignition,
      impact,
      boost,
      button,
      crowd,
      glass,
      gravel,
      pass,
      rev,
      shift,
    }))
      this.clips[name] = decode(c, bytes)
    for (const [name, bytes] of Object.entries({
      idle,
      mid,
      high,
      rain,
      road,
      scrape,
      tyre,
      wind,
    }))
      this.clips[name] = decode(c, bytes, true)
    this.clips.rival = this.clips.mid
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
      this.waves[cylinders] = c.createPeriodicWave(real, imag)
    }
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
  // Start a source on demand. Silent layers release the source after a short ramp.
  loop(name, level, rate, pan = 0, output = this.bus) {
    let voice = this.voices.get(name)
    if (level < 0.004) {
      if (!voice) return
      this.set(voice.amp.gain, 0, 0.014)
      voice.src.stop(this.ctx.currentTime + 0.09)
      this.voices.delete(name)
      return
    }
    if (!voice) {
      const src = this.ctx.createBufferSource()
      const amp = this.gain(output, 0)
      src.buffer = this.clips[name]
      src.loop = true
      src.playbackRate.value = rate
      const panner =
        (name === 'rival' || name === 'scrape') &&
        this.ctx.createStereoPanner?.()
      if (panner) src.connect(panner).connect(amp)
      else src.connect(amp)
      src.start()
      voice = { src, amp, panner }
      this.voices.set(name, voice)
    }
    this.set(voice.amp.gain, level)
    this.set(voice.src.playbackRate, rate)
    if (voice.panner) this.set(voice.panner.pan, pan)
  }
  set(param, v, s = 0.032) {
    if (this.targets.get(param) === v) return
    this.targets.set(param, v)
    param.setTargetAtTime(v, this.ctx.currentTime, s)
  }
  burst(hz, volume, length, end = hz, output = this.bus) {
    if (!this.ctx || this.prefs.mute) return
    const c = this.ctx,
      now = c.currentTime
    const amp = this.gain(output, 0.0001)
    const src = c.createOscillator()
    src.type = 'triangle'
    src.frequency.value = hz
    src.frequency.exponentialRampToValueAtTime(end, now + length)
    src.connect(amp)
    amp.gain.linearRampToValueAtTime(volume, now + 0.008)
    amp.gain.exponentialRampToValueAtTime(0.0001, now + length)
    src.start()
    src.stop(now + length + 0.02)
  }
  oneShot(name, level, rate = 1, output = this.bus, pan = 0) {
    if (!this.ctx || this.prefs.mute) return
    const src = this.ctx.createBufferSource()
    src.buffer = this.clips[name]
    src.playbackRate.value = rate
    const amp = this.gain(output, level)
    if (pan && this.ctx.createStereoPanner) {
      const stereo = this.ctx.createStereoPanner()
      stereo.pan.value = pan
      src.connect(stereo).connect(amp)
    } else src.connect(amp)
    src.start()
  }
  startCar() {
    this.oneShot('ignition', 1.12, 0.97, this.engine)
  }
  click() {
    this.oneShot('button', 0.69, 1.03, this.effects)
  }
  beep(hz, len = 0.22) {
    this.burst(hz, 0.21, len, hz, this.effects)
  }
  play(r, mode, controls = {}, slowdown = 0) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const count = mode === 'count',
      finale = mode === 'celebrate'
    const entering = mode !== this.mode
    this.mode = mode
    if (this.prefs.mute || (!finale && !count && mode !== 'run')) {
      this.set(this.engine.gain, 0)
      this.set(this.bus.gain, 0)
      for (const name of this.voices.keys()) this.loop(name, 0)
      if (this.exhaust) {
        for (const voice of [this.exhaust, this.bass]) {
          this.set(voice.amp.gain, 0, 0.014)
          voice.osc.stop(t + 0.09)
        }
        this.exhaust = this.bass = null
      }
      return
    }
    if (!entering && t - this.last < 0.021) return
    this.last = t
    if (entering && count) {
      this.launched = false
      this.passTime = -1
      this.gear = 1
    }
    const rpm = count
      ? 1300 + 1800 * Math.max(0, Math.sin(t * 7))
      : r.rpm * (1 - 0.42 * slowdown)
    const load = controls.gas || r.boost || count
    const speed = Math.min(r.v / 100, 1.15)
    this.set(this.engine.gain, r.shift ? 0.18 : load ? 0.49 : 0.245)
    this.set(this.bus.gain, count ? 0 : 1)
    this.set(this.filter.frequency, 240 + rpm * (load ? 0.45 : 0.21))
    if (!this.exhaust) {
      this.exhaust = this.tone('sine', this.filter)
      this.exhaust.amp.gain.value = 0.33
      this.bass = this.tone('triangle', this.engine)
      this.bass.amp.gain.value = 0.29
      this.cylinders = null
      this.exhaust.osc.frequency.value = rpm / 120
      this.bass.osc.frequency.value = rpm / 60
    }
    if (this.cylinders !== r.car.cyl) {
      this.cylinders = r.car.cyl
      this.exhaust.osc.setPeriodicWave(this.waves[this.cylinders])
    }
    this.set(
      this.exhaust.osc.frequency,
      (rpm / 120) * (1 + 0.004 * Math.sin(t * 39)),
    )
    const rev = Math.min(1, Math.max(0, (rpm - 940) / (r.car.rpm - 940)))
    const pitch = 1.08 - 0.012 * r.car.cyl
    for (let i = 0; i < engineLayers.length; i++) {
      const mix = Math.max(0, 1 - Math.abs(rev * 2 - i))
      this.loop(
        engineLayers[i],
        mix * (load ? 1.32 : 0.97),
        (0.89 + rev * 0.78) * pitch,
        0,
        this.engine,
      )
    }
    this.set(this.bass.osc.frequency, rpm / 60)
    if (!count) {
      this.ambience(r, speed, controls.brake)
      if (entering && finale) this.oneShot('crowd', 0.59)
      if (!finale && !this.launched && r.v > 1 && load) {
        this.launched = true
        this.oneShot('rev', 0.26, pitch, this.engine)
      }
      if (r.flying && !this.flying) this.oneShot('boost', 0.48, 0.77)
      if (
        r.jumps > this.jumps ||
        (finale && this.flying && !r.flying && r.landing)
      ) {
        this.burst(132, 0.59, 0.32, 39)
        this.oneShot('gravel', 0.54, 1.52)
      }
      if (r.boost && !this.boost) {
        this.oneShot('boost', 0.86, 1.09)
        this.burst(196, 0.13, 0.45, 865)
      }
      if (!finale) this.events(r, speed, pitch, t)
    }
    this.gear = r.gear
    this.jumps = r.jumps
    this.flying = r.flying
    this.nearMiss = r.nearMiss
    this.impacts = r.impacts
    this.takedowns = r.takedowns
    this.picked = r.picked
    this.boost = r.boost
  }
  ambience(r, speed, brake) {
    const wet = r.stage.sky === 'rain'
    const snow = r.stage.land === 'snow'
    this.loop('road', r.flying ? 0 : 0.33 * speed, 0.71 + speed * 0.72)
    this.loop(
      'wind',
      r.flying ? 0.47 : r.boost ? 0.42 : 0.32 * speed * speed,
      0.77 + speed * 0.59,
    )
    this.loop('rain', wet ? 0.21 + speed * 0.12 : 0, 0.98 + 0.1 * speed)
    this.loop(
      'scrape',
      r.wall ? Math.min(0.71, speed * 1.4) : 0,
      0.74 + speed * 0.55,
      Math.sign(r.wall || 0) * 0.67,
    )
    const slip = Math.min(1, Math.abs(r.slip || 0))
    const lock = r.slide
      ? 0.51
      : r.crash
        ? 0.38
        : r.drift
          ? 0.28 + slip * 0.16
          : r.wall
            ? 0.21
            : brake
              ? 0.18 * speed
              : 0
    const grip = snow ? 0.38 : wet ? 0.74 : 1
    this.loop(
      'tyre',
      r.flying ? 0 : lock * grip * Math.min(1, r.v / 9),
      0.76 + speed * 0.32 + slip * 0.16,
    )
    let closest = 33,
      other
    for (const b of r.bots) {
      const distance = Math.abs(b.s - r.s) + 0.55 * Math.abs(b.x - r.x)
      if (!b.stun && distance < closest) {
        closest = distance
        other = b
      }
    }
    if (!other) {
      this.loop('rival', 0)
      this.pan = 0
      return
    }
    this.pan = Math.max(-1, Math.min(1, (other.x - r.x) * 0.27))
    const doppler = Math.sign(other.s - r.s) * (r.v - other.v) * 0.003
    this.loop(
      'rival',
      (0.29 - closest * 0.008) / (1 + closest * 0.12),
      Math.max(0.55, 0.81 + other.v * 0.008 + doppler),
      this.pan,
    )
  }
  events(r, speed, pitch, t) {
    if (r.gear !== this.gear) {
      this.oneShot('shift', 0.34, r.gear > this.gear ? 1.33 : 1.03)
      this.burst(116, 0.21, 0.145, 46)
    }
    if (r.takedowns > this.takedowns) {
      this.oneShot('impact', 0.74, 0.74)
      this.oneShot('glass', 0.69, pitch, this.bus, this.pan)
      this.burst(173, 0.47, 0.58, 38)
    } else if (r.impacts > this.impacts) {
      this.oneShot('impact', r.crash ? 0.93 : 0.38, r.crash ? 0.81 : 1.17)
      if (r.crash) {
        this.oneShot('glass', 0.79, 0.93)
        this.burst(93, 0.61, 0.96, 23)
      }
      this.burst(120, Math.min(0.62, 0.23 + r.force * 0.01), 0.45, 32)
    }
    if (r.picked > this.picked) {
      const tone = [540, 820, 430][r.lastKind]
      this.burst(tone, 0.19, 0.37, tone * 2)
      this.burst(tone * 1.5, 0.11, 0.52, tone * 3)
    }
    if (r.nearMiss > this.nearMiss && t - this.passTime > 0.48) {
      this.passTime = t
      this.oneShot('pass', 0.76, 1 + speed * 0.36, this.bus, this.pan)
    }
  }
}
