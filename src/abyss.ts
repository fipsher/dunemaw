import { landmark } from './depth.ts'
import { Feeder, feedingSite } from './feeding.ts'
import type { Game } from './game.ts'

// A lair replaces the middle shelf in one of every three columns per depth band.
export function lairSite(col: number, row: number, seed: number) {
  return row >= 21 && row % 3 === 0 && landmark(col, row, seed, 3)
}
export const echoRange = 2.15
export const hinge = 270
const clamp = (n: number) => Math.max(0, Math.min(1, n))
const ease = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v))
type Phase = 'sleep' | 'listen' | 'stalk' | 'coil' | 'snap' | 'retreat' | 'stunned'
export class Leviathan {
  x: number
  floor: number
  side = 1
  phase: Phase = 'sleep'
  since = 0
  noise = 0
  light = 0
  // Coordinates from the centre of the chamber, mirrored for a right-side approach.
  nose = 123
  jawY = -54
  gape = 0
  target = 0
  private from = 0
  private startY = 0
  private targetY = 0
  private struck = false
  constructor(col: number, row: number) {
    this.x = 800 * col + 400
    this.floor = 720 * row + 395
  }
  inside(x: number, y: number) {
    return Math.abs(x - this.x) < 354 && y <= this.floor && y >= this.floor - 190
  }
  near(x: number, y: number) {
    return Math.abs(x - this.x) < 409 && y <= this.floor + 70 && y >= this.floor - 239
  }
  private change(phase: Phase, t: number) {
    this.phase = phase
    this.since = t
    this.from = this.nose
    this.startY = this.jawY
  }
  get cue() {
    switch (this.phase) {
      case 'listen':
        return 'Something heard you'
      case 'stalk':
        return 'Leviathan · Tracking vibrations'
      case 'coil':
      case 'snap':
        return 'Dive below the floor or Pulse!'
      case 'stunned':
        return 'Leviathan stunned'
      default:
        return ''
    }
  }
  repel(x: number, y: number, r: number, t: number) {
    // The vibration-sensitive jaw reacts beyond the physical blast radius.
    const u = (x - this.x) * this.side - this.nose
    if (
      this.phase === 'sleep' ||
      this.phase === 'stunned' ||
      this.phase === 'retreat' ||
      Math.hypot(Math.max(0, -u, u - hinge), y - this.floor - this.jawY) > r * echoRange + 22
    )
      return false
    this.change('stunned', t)
    return true
  }
  update(g: Game, dt: number) {
    const { m, time: t } = g
    if (!this.near(m.x, m.y)) {
      this.phase = 'sleep'
      this.noise = this.light = this.gape = 0
      this.nose = 123
      this.jawY = -54
      return
    }
    const age = t - this.since
    const y = m.y - this.floor
    const vibration = m.boosting ? 3 : Math.min(1.6, m.speed / 95)
    const coupling = clamp(1 - Math.max(0, Math.abs(y + 26) - 42) / 173)
    this.noise = clamp(this.noise + dt * (vibration * coupling - 0.21))
    if (this.phase === 'sleep') {
      this.side = m.x < this.x ? 1 : -1
      if (this.noise >= 0.39) this.change('listen', t)
      return
    }
    const x = (m.x - this.x) * this.side
    const move = (goal: number, speed: number) =>
      (this.nose += Math.max(-speed * dt, Math.min(speed * dt, goal - this.nose)))
    switch (this.phase) {
      case 'listen':
        this.light = ease(age / 0.8) * 0.46
        if (age > 0.63) this.change('stalk', t)
        break
      case 'stalk': {
        this.light = Math.min(1, this.light + dt * 0.68)
        this.gape = 0.035 + 0.021 * Math.sin(t * 4)
        move(Math.max(-92, Math.min(142, x + 133)), 42 + 59 * this.noise)
        this.jawY += (Math.min(-41, Math.max(-86, y)) - this.jawY) * Math.min(1, dt * 3)
        if (
          this.noise > 0.48 &&
          age > 0.72 &&
          x > this.nose - 195 &&
          x < this.nose + 116 &&
          this.inside(m.x, m.y)
        ) {
          this.change('coil', t)
        } else if (x > this.nose + 116 || this.noise === 0) this.change('retreat', t)
        break
      }
      case 'coil':
        this.nose = this.from + ease(age / 0.81) * 37
        this.gape = 0.04 + ease(age / 0.79) * 0.29
        if (age < 0.56) {
          this.target = Math.max(-274, Math.min(this.from - 24, x + 0.39 * m.vx * this.side - 88))
          this.targetY = Math.max(-82, Math.min(-39, y))
        }
        if (age >= 0.9) {
          this.struck = false
          this.change('snap', t)
        }
        break
      case 'snap': {
        this.nose = this.from + (this.target - this.from) * ease(age / 0.39)
        this.jawY = this.startY + (this.targetY - this.startY) * ease(age / 0.39)
        this.gape = 0.33 * (1 - ease((age - 0.23) / 0.17))
        if (age >= 0.35 && !this.struck) {
          this.struck = true
          const bite = x - this.nose
          const reach = 14 * g.size
          if (bite >= -reach && bite < 199 + reach && y <= 0 && Math.abs(y - this.jawY) < 36 + reach) {
            g.damage(1, 'leviathan')
          }
          g.shake = Math.max(g.shake, 5)
        }
        if (age >= 0.59) this.change('retreat', t)
        break
      }
      case 'retreat':
      case 'stunned': {
        const stunned = this.phase === 'stunned'
        this.gape = Math.max(0, this.gape - dt * 0.7)
        this.nose = this.from + (126 - this.from) * ease(age / (stunned ? 0.98 : 1.55))
        this.jawY = this.startY + (-61 - this.startY) * ease(age / 1.1)
        this.light = Math.max(0, this.light - dt * (stunned ? 1.7 : 0.66))
        if (age > (stunned ? 3.7 : 2.1) && x < -100) {
          this.noise = 0
          this.phase = 'sleep'
          this.nose = 123
        }
      }
    }
  }
}

export class Abyss {
  feeders: Feeder[] = []
  active: Leviathan[] = []
  load(first: number, last: number, center: number, seed: number) {
    const rooms: Feeder[] = []
    const next: Leviathan[] = []
    for (let row = first; row <= last; row++)
      for (let col = center - 1; col <= center + 1; col++) {
        if (feedingSite(col, row, seed))
          rooms.push(
            this.feeders.find((f) => f.x === col * 800 + 400 && f.floor === row * 720 + 395) ??
              new Feeder(col, row),
          )
        if (!lairSite(col, row, seed)) continue
        next.push(
          this.active.find((a) => a.x === col * 800 + 400 && a.floor === row * 720 + 395) ??
            new Leviathan(col, row),
        )
      }
    this.feeders = rooms
    this.active = next
  }
  near(x: number, y: number) {
    return this.active.find((a) => a.near(x, y))
  }
}
