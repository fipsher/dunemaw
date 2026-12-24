import { landmark } from './depth.ts'
import type { Game } from './game.ts'
import type { Entity } from './world.ts'

export function feedingSite(col: number, row: number, seed: number) {
  return row >= 22 && row % 3 === 1 && landmark(col, row, seed, 3)
}

export const ease = (v: number) => {
  const f = Math.min(1, Math.max(0, v))
  return f * f * (3 - 2 * f)
}
export function contraction(x: number, t: number) {
  const pulse = (1 + Math.sin(3.55 * t - x * 0.016)) * 0.5
  return pulse ** 3 * 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(1.7 * t + x * 0.02))
}
type State = 'search' | 'windup' | 'strike' | 'lift' | 'grip' | 'release'
export class Tendril {
  root: number
  floor: number
  x: number
  y: number
  state: State = 'search'
  since = 0
  ready = 0
  prey?: Entity
  private startX = 0
  private startY = 0
  private aimX = 0
  private aimY = 0
  constructor(x: number, y: number) {
    this.root = this.x = x
    this.floor = y
    this.y = y - 122
  }
  private change(state: State, t: number) {
    this.startX = this.x
    this.startY = this.y
    this.since = t
    this.state = state
  }
  private move(x: number, y: number, f: number) {
    this.x = this.startX + (x - this.startX) * f
    this.y = this.startY + (y - this.startY) * f
  }
  release(time: number) {
    if (this.prey) {
      this.prey.caught = false
      this.prey = undefined
    }
    this.ready = time + 3.4
    this.change('release', time)
  }
  update(g: Game, room: Feeder) {
    const t = g.time,
      m = g.m,
      age = t - this.since
    const restX = this.root + 30 * Math.sin(t * 1.65 + this.root),
      restY = this.floor - 93 + 10 * Math.sin(t * 2.7 + this.root)
    const target = this.prey ?? m
    if (this.prey?.dead) {
      this.release(t)
      return
    }
    switch (this.state) {
      case 'search': {
        this.x = restX
        this.y = restY
        if (t < this.ready) return
        const bait = g.world.entities.find(
          (e) =>
            e.forager &&
            !e.dead &&
            !e.caught &&
            Math.abs(e.x - this.root) < 78 &&
            Math.abs(e.y - this.floor) < 30,
        )
        if (bait) {
          this.prey = bait
        } else {
          const dx = this.root - m.x
          if (
            !room.inside(m.x, m.y) ||
            room.gripped ||
            m.boosting ||
            t < room.safeUntil ||
            Math.abs(dx) > 107 ||
            dx * m.vx < -1000
          )
            return
        }
        this.change('windup', t)
        break
      }
      case 'windup': {
        const x = target.x + (this.prey ? (this.prey.vx ?? 0) * 0.63 : m.vx * 0.33)
        this.aimX = Math.max(this.root - 106, Math.min(this.root + 106, x))
        this.aimY = Math.min(this.floor - 9, target.y)
        this.move(this.root + (this.aimX - this.root) * 0.45, this.floor - 122, ease(age / 0.55))
        if (age >= 0.55) this.change('strike', t)
        break
      }
      case 'strike': {
        if (this.prey) {
          this.aimX = this.prey.x
          this.aimY = this.prey.y
        }
        this.move(this.aimX, this.aimY, ease(age / 0.33))
        if (age < 0.33) return
        if (Math.hypot(target.x - this.x, target.y - this.y) > (this.prey ? 12 : 15 + 14 * g.size)) {
          this.release(t)
        } else if (this.prey) {
          this.prey.caught = true
          this.change('lift', t)
        } else if (!room.gripped && t >= room.safeUntil && room.inside(m.x, m.y) && !m.boosting) {
          this.change('grip', t)
          g.drive.strike(0.7, m.angle)
          g.shake = Math.max(g.shake, 3)
        } else this.release(t)
        break
      }
      case 'lift': {
        const e = this.prey!
        const f = ease(age / 1.26)
        this.move(this.root + 13 * Math.sin(age * 5), this.floor - 157, f)
        e.x = this.x
        e.y = this.y
        e.vx = 0
        if (f === 1) {
          g.world.hurt(e)
          room.fed = t
          this.release(t)
        }
        break
      }
      case 'grip': {
        this.x = m.x
        this.y = m.y
        if (m.boosting || age > 1.65 || !room.inside(m.x, m.y)) {
          if (!m.boosting && age > 1.65) g.damage(1, 'tendril')
          room.safeUntil = t + 2.25
          this.release(t)
        }
        break
      }
      case 'release':
        this.move(restX, restY, ease(age / 0.57))
        if (age > 0.57) this.change('search', t)
    }
  }
}
export class Feeder {
  x: number
  floor: number
  arms: Tendril[]
  safeUntil = 0
  fed = -Infinity
  constructor(col: number, row: number) {
    this.x = col * 800 + 400
    this.floor = row * 720 + 395
    this.arms = [-148, 0, 148].map((offset) => new Tendril(this.x + offset, this.floor))
  }
  near(x: number, y: number) {
    return Math.abs(x - this.x) < 410 && Math.abs(y - this.floor + 81) < 173
  }
  inside(x: number, y: number) {
    return Math.abs(x - this.x) < 350 && y <= this.floor && y >= this.floor - 173
  }
  get gripped() {
    return this.arms.some((a) => a.state === 'grip')
  }
  get cue() {
    if (this.gripped) return 'Caught · Boost or Pulse!'
    if (this.arms.some((a) => !a.prey && (a.state === 'windup' || a.state === 'strike')))
      return 'Tendril · Dodge or boost!'
    return ''
  }
  update(g: Game) {
    if (!this.near(g.m.x, g.m.y)) {
      for (const a of this.arms) if (a.state !== 'search' && a.state !== 'release') a.release(g.time)
      return
    }
    for (const a of this.arms) if (a.state !== 'search' || Math.abs(a.root - g.m.x) < 334) a.update(g, this)
  }
  repel(x: number, y: number, r: number, t: number) {
    for (const a of this.arms)
      if (Math.hypot(x - a.x, y - a.y) < r + 15) {
        if (a.state === 'grip') this.safeUntil = t + 2.25
        a.release(t)
      }
  }
}
