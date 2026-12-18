import r6 from '../art/audio/r6.wav'
import s8 from '../art/audio/s8.wav'
import vela from '../art/audio/vela.wav'
import avant from '../art/audio/avant.wav'
import rossa from '../art/audio/rossa.wav'
import iron from '../art/audio/iron.wav'
import nova from '../art/audio/nova.wav'
import air from '../art/audio/air.wav'
import snow from '../art/audio/snow.wav'
import valve from '../art/audio/valve.wav'
import panel from '../art/audio/panel.wav'
import debris from '../art/audio/debris.wav'
import suspension from '../art/audio/suspension.wav'
import bump from '../art/audio/bump.wav'
import skid from '../art/audio/skid.wav'
import idle from '../art/audio/idle.wav'
import mid from '../art/audio/mid.wav'
import high from '../art/audio/high.wav'
import ignition from '../art/audio/ignition.wav'
import impact from '../art/audio/slam.wav'
import boost from '../art/audio/turbo.wav'
import crowd from '../art/audio/crowd.wav'
import glass from '../art/audio/breakage.wav'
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
  const overlap = loop ? 1440 : 0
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

// Individual exhaust recordings, playback tuning and level trims.
// Only the active car needs a decoded buffer.
const recordings = {
  r6: [r6, 1.2, 0.83],
  s8: [s8, 1.02, 0.92],
  vela: [vela, 0.88, 0.79],
  avant: [avant, 0.96, 0.91],
  rossa: [rossa, 1.09, 0.86],
  iron: [iron, 1, 0.75],
  nova: [nova, 1.16, 0.87],
}

export class Sound {
  constructor(settings) {
    this.prefs = settings
    this.voices = new Map()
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
    this.tires = this.gain(this.bus, 0)
    this.engine = this.gain(this.motors, 0)
    this.clips = {}
    for (const [name, bytes] of Object.entries({
      ignition,
      valve,
      panel,
      debris,
      suspension,
      bump,
      skid,
      impact,
      boost,
      crowd,
      glass,
      gravel,
      pass,
      rev,
      shift,
    }))
      this.clips[name] = decode(c, bytes)
    for (const [name, bytes] of Object.entries({
      air,
      snow,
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
  oneShot(name, level, rate = 1, output = this.bus, pan = 0, delay = 0) {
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
    src.start(this.ctx.currentTime + delay)
  }
  startCar() {
    this.oneShot('ignition', 1.12, 0.97, this.engine)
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
      return
    }
    if (!entering && t - this.last < 0.021) return
    this.last = t
    if (entering && count) {
      this.launched = false
      this.skidTime = -1
      this.vertical = 0
      this.passTime = -1
      this.gear = 1
    }
    const load = controls.gas || r.boost || count
    const speed = Math.min(r.v / 100, 1.15)
    const rpm = count
      ? 1300 + 1800 * Math.max(0, Math.sin(t * 7))
      : (r.rpm +
          (r.flying && load ? Math.max(0, r.car.rpm - r.rpm) * 0.6 : 0)) *
        (1 - 0.42 * slowdown)
    this.set(this.engine.gain, r.shift ? 0.18 : load ? 0.54 : 0.29)
    this.set(this.bus.gain, count ? 0 : 1)
    this.set(this.tires.gain, r.flying || !r.drift ? 0 : 1, 0.012)
    this.set(this.filter.frequency, 520 + rpm * (load ? 0.96 : 0.47))
    const rev = Math.min(1, Math.max(0, (rpm - 940) / (r.car.rpm - 940)))
    const pitch = 1.08 - 0.012 * r.car.cyl
    const key = r.car.voice
    const [bytes, tuning, trim] = recordings[key]
    if (this.motor !== key) {
      if (this.motor) {
        this.loop(this.motor, 0)
        delete this.clips[this.motor]
      }
      this.clips[key] = decode(this.ctx, bytes, true)
      this.motor = key
    }
    this.loop(
      key,
      trim * (0.58 + rev * 0.42),
      tuning * (0.61 + rev * 0.92),
      0,
      this.filter,
    )
    for (let i = 0; i < engineLayers.length; i++) {
      const mix = Math.max(0, 1 - Math.abs(rev * 2 - i))
      this.loop(
        engineLayers[i],
        mix * (load ? 0.74 : 0.59),
        (0.89 + rev * 0.78) * pitch,
        0,
        this.engine,
      )
    }
    if (!count) {
      this.ambience(r, speed, controls.brake)
      if (entering && finale) this.oneShot('crowd', 0.59)
      if (!finale && !this.launched && r.v > 1 && load) {
        this.launched = true
        this.oneShot('rev', 0.17, pitch, this.engine)
      }
      if (r.flying && !this.flying) this.oneShot('suspension', 0.32, 1.16)
      if (r.jumps > this.jumps || (this.flying && !r.flying && r.landing)) {
        const compression = Math.min(
          1,
          Math.max(0.35, -(this.vertical || -8) / 13),
        )
        this.oneShot('panel', 0.48 * compression, 0.61)
        this.oneShot('bump', 0.28 + 0.28 * compression, 1.36)
        this.oneShot('suspension', 0.46 * compression, 0.88, this.bus, 0, 0.066)
        if (r.stage.land === 'desert') this.oneShot('gravel', 0.39, 1.28)
      }
      if (r.boost && !this.boost) this.oneShot('boost', 0.94, 1.02)
      if (this.boost && !r.boost)
        this.oneShot('valve', 0.49, 0.92 + speed * 0.21)
      if (
        r.drift &&
        !this.drift &&
        !r.flying &&
        r.v > 10 &&
        t - (this.skidTime ?? -1) > 0.78
      ) {
        this.oneShot(
          'skid',
          r.stage.land === 'snow' ? 0.08 : 0.27,
          0.91 + speed * 0.13,
          this.tires,
        )
        this.skidTime = t
      }
      if (!finale) this.events(r, speed, t, slowdown)
    }
    this.gear = r.gear
    this.drift = r.drift
    this.vertical = r.vertical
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
    this.loop('road', r.flying || snow ? 0 : 0.31 * speed, 0.71 + speed * 0.72)
    this.loop('snow', r.flying || !snow ? 0 : 0.31 * speed, 0.86 + speed * 0.65)
    const height = Math.min(1, (r.lift || 0) / 5)
    this.loop(
      'air',
      r.flying ? 0.24 + 0.26 * height : 0,
      0.83 + speed * 0.31 - height * 0.23,
    )
    this.loop(
      'wind',
      r.flying ? 0.29 : r.boost ? 0.42 : 0.32 * speed * speed,
      0.77 + speed * 0.59,
    )
    this.loop('rain', wet ? 0.21 + speed * 0.12 : 0, 0.98 + 0.1 * speed)
    this.loop(
      'scrape',
      r.wall && !r.flying ? Math.min(0.71, speed * 1.4) : 0,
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
  events(r, speed, t, slowdown) {
    if (r.gear !== this.gear) {
      this.oneShot('shift', 0.38, r.gear > this.gear ? 1.33 : 1.03)
    }
    const knockout = r.takedowns > this.takedowns
    if (knockout || r.impacts > this.impacts) {
      const target = knockout && r.bots[r.victim]
      const side = target ? (target.x - r.x) * 0.4 : r.impactSide
      const pan = Math.max(-0.8, Math.min(0.8, side))
      const force = knockout ? 1 : Math.min(1, r.force / 20)
      const rate = (1.16 - force * 0.3) * (1 - 0.26 * slowdown)
      this.oneShot('panel', 0.28 + 0.6 * force, rate, this.bus, pan)
      if (force > 0.4 || r.crash)
        this.oneShot(
          'impact',
          0.57 + 0.48 * force,
          rate * 0.93,
          this.bus,
          pan,
          0.015,
        )
      if (knockout || r.crash) {
        this.oneShot('glass', 0.86, rate * 1.14, this.bus, pan, 0.064)
        this.oneShot('debris', 0.54, rate, this.bus, pan * 0.65, 0.115)
      }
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
