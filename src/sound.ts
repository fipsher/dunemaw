import { save, type Game } from './game.ts'

// A continuous motor and filtered grit share a mixer with short, pitched impacts.
// All voices are synthesized locally, including when launched offline.
function createMixer() {
  const ctx = new AudioContext(),
    master = ctx.createGain(),
    drive = ctx.createGain()
  master.gain.value = 0.38
  master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
  drive.gain.value = 0
  drive.connect(master)
  const motor = ctx.createOscillator(),
    filter = ctx.createBiquadFilter()
  motor.type = 'sawtooth'
  motor.frequency.value = 50
  filter.frequency.value = 200
  motor.connect(filter).connect(drive)
  motor.start()
  // Separate low shaft drone and gear mesh. The upper partial carries on phone speakers.
  const shaft = ctx.createOscillator(),
    gear = ctx.createOscillator(),
    mesh = ctx.createGain()
  shaft.type = 'triangle'
  shaft.connect(drive)
  shaft.start()
  gear.type = 'sine'
  mesh.gain.value = 0.12
  gear.connect(mesh).connect(drive)
  gear.start()
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
    samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const grit = ctx.createBufferSource(),
    earth = ctx.createBiquadFilter()
  grit.buffer = buffer
  grit.loop = true
  earth.type = 'bandpass'
  grit.connect(earth).connect(drive)
  grit.start()
  function note(start: number, end: number, volume: number, duration: number, noise = false, delay = 0) {
    const t = ctx.currentTime + delay,
      env = ctx.createGain()
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(volume, t + 0.008)
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    env.connect(master)
    if (noise) {
      const src = ctx.createBufferSource(),
        band = ctx.createBiquadFilter()
      src.buffer = buffer
      band.type = 'lowpass'
      band.frequency.setValueAtTime(start, t)
      band.frequency.exponentialRampToValueAtTime(end, t + duration)
      src.connect(band).connect(env)
      src.start(t)
      src.stop(t + duration)
    } else {
      const src = ctx.createOscillator()
      src.frequency.setValueAtTime(start, t)
      src.frequency.exponentialRampToValueAtTime(end, t + duration)
      src.connect(env)
      src.start(t)
      src.stop(t + duration)
    }
  }
  let impact = 0,
    last: Game | undefined,
    boost = false,
    air = false,
    kills = 0,
    gems = 0,
    flash = 0,
    ring = 1,
    level = 1,
    heavy = 0,
    unrest = 0,
    hunted = false,
    energy = 0
  function tick(g: Game) {
    const m = g.m,
      t = ctx.currentTime
    if (last !== g) {
      last = g
      impact = 0
      boost = false
      air = false
      kills = gems = flash = heavy = 0
      ring = 1
      level = 1
      unrest = 0
      hunted = false
      energy = g.stats.energy
    }
    const warning = g.disturbance >= 90 ? 4 : Math.floor(g.disturbance / 25)
    if (warning > unrest || (!hunted && g.pursuit > 0)) {
      note(190, 55, 0.23, 0.42)
      note(1400, 115, 0.32, 0.5, true)
      if (warning >= 3) note(305, 112, 0.16, 0.34, false, 0.17)
      if (!save.reduce && g.pursuit > 0 && !hunted) navigator.vibrate?.([36, 66, 50])
    }
    unrest = warning
    hunted = g.pursuit > 0
    const flying = m.y < 0
    drive.gain.setTargetAtTime(flying ? 0.038 : m.boosting ? 0.16 : 0.092, t, 0.055)
    const { rpm, pressure, load } = g.drive
    const base = 34 + 0.235 * rpm
    shaft.frequency.setTargetAtTime(base, t, 0.06)
    motor.frequency.setTargetAtTime(base * 1.52, t, 0.07)
    gear.frequency.setTargetAtTime(base * 3.03, t, 0.045)
    mesh.gain.setTargetAtTime(0.08 + 0.13 * pressure + 0.15 * load, t, 0.035)
    filter.frequency.setTargetAtTime(155 + rpm * 1.2 + load * 130, t, 0.06)
    if (impact !== g.drive.impact) {
      impact = g.drive.impact
      const power = g.drive.strength
      note(102, 37, 0.4 * power, 0.32)
      note(1500, 110, 0.37 * power, 0.21, true)
      note(286, 124, 0.085 * power, 0.14, false, 0.056)
      note(208, 102, 0.044 * power, 0.11, false, 0.114)
    }
    earth.frequency.setTargetAtTime(flying ? 1400 : m.boosting ? 780 : 330, t, 0.05)
    if (m.boosting && !boost) {
      note(78, 265, 0.19, 0.38)
      note(420, 3600, 0.29, 0.45, true)
    }
    if (air !== flying) {
      note(flying ? 820 : 2400, 160, 0.55, 0.44, true)
      note(138, 40, 0.35, 0.27)
    }
    if (g.flash > flash) {
      note(180, 45, 0.4, 0.29)
      note(3900, 310, 0.34, 0.22, true)
    }
    if (g.ring.t < ring) {
      note(490, 54, 0.24, 0.46)
      note(2100, 180, 0.34, 0.46, true)
    }
    if (g.explosions.length > heavy) {
      note(113, 28, 0.58, 0.47)
      note(4100, 130, 0.62, 0.65, true)
      note(790, 220, 0.1, 0.17, false, 0.035)
    } else if (g.kills > kills) {
      note(230 + Math.min(12, g.combo) * 14, 74, 0.22, 0.11)
      note(2300, 510, 0.24, 0.14, true)
    }
    if (g.gems > gems || g.energy > energy + 6) {
      note(785, 800, 0.105, 0.17)
      note(1176, 1188, 0.076, 0.24, false, 0.055)
    }
    if (g.level > level) [392, 494, 587, 784].forEach((n, i) => note(n, n, 0.12, 0.34, false, 0.068 * i))
    boost = m.boosting
    air = flying
    kills = g.kills
    gems = g.gems
    flash = g.flash
    ring = g.ring.t
    level = g.level
    heavy = g.explosions.length
    energy = g.energy
  }
  return { ctx, drive, tick }
}
let mixer: ReturnType<typeof createMixer> | undefined
let standby = 0
export function unlockSound() {
  clearTimeout(standby)
  if (!save.sound || typeof AudioContext === 'undefined') return
  try {
    mixer ??= createMixer()
    if (mixer.ctx.state !== 'running') void mixer.ctx.resume().catch(() => {})
  } catch {
    /* Audio may be disabled in an embedded browser. */
  }
}
export function silence() {
  if (!mixer) return
  mixer.drive.gain.setTargetAtTime(0, mixer.ctx.currentTime, 0.025)
  clearTimeout(standby)
  standby = window.setTimeout(() => {
    void mixer?.ctx.suspend().catch(() => {})
  }, 700)
}
export function soundFrame(g: Game) {
  if (save.sound) mixer?.tick(g)
}
