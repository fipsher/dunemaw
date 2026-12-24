import { landmark } from './depth.ts'
import type { Game } from './game.ts'

// Hall coordinates are relative to the centre of its walkable floor.
export const masonry = [-224, -113, 113, 224]
export const isGate = (i: number) => i === 0 || i === 3
export function templeSite(col: number, row: number, seed: number) {
  return row >= 12 && row <= 20 && landmark(col, row, seed, 4)
}
export type Shot = { start: number; x: number; y: number; target: number; endY?: number; hit: boolean }

export class Temple {
  x: number
  floor: number
  vault: number
  broken: (number | undefined)[] = []
  awake?: number
  looted?: number
  disabled?: number
  gx = 0
  gy = -36
  next = 0
  shot?: Shot
  constructor(col: number, row: number, seed: number) {
    this.x = col * 800 + 400
    this.floor = row * 720 + 354
    this.vault = (row + seed + Math.floor(col / 4)) & 1 ? 1 : 2
  }
  inside(x: number, y: number) {
    return Math.abs(x - this.x) < 261 && y <= this.floor && y >= this.floor - 132
  }
  wake(time: number) {
    if (this.awake !== undefined) return
    this.awake = time
    this.next = time + 1.12
  }
  impact(x: number, y: number, r: number, time: number) {
    let count = 0
    for (const [i, offset] of masonry.entries()) {
      if (this.broken[i] !== undefined) continue
      const dx = Math.max(0, Math.abs(x - this.x - offset) - (isGate(i) ? 29 : 11))
      const dy = Math.max(0, y - this.floor, this.floor - y - (isGate(i) ? 117 : 141))
      if (Math.hypot(dx, dy) > r) continue
      this.broken[i] = time
      this.wake(time)
      count++
    }
    return count
  }
  // Pulse overloads the exposed eye. It can't destroy a sleeping sentinel
  // with the same blast that first breaks the entrance.
  disable(x: number, y: number, r: number, time: number) {
    if (this.awake === undefined || time - this.awake < 0.7 || this.disabled !== undefined) return false
    if (Math.hypot(x - this.x - this.gx, y - this.floor - this.gy) > r + 23) return false
    this.disabled = time
    this.shot = undefined
    return true
  }
  update(g: Game, dt: number) {
    const t = g.time,
      m = g.m,
      x = m.x - this.x,
      y = m.y - this.floor
    if (Math.abs(x) > 330 || Math.abs(y) > 205) {
      this.shot = undefined
      return
    }
    const radius = 16 * g.size
    const asleep = this.awake === undefined
    if (this.impact(m.x, m.y, radius, t)) {
      g.drive.strike(0.65, m.angle)
      g.shake = Math.max(g.shake, 5)
    }
    const inside = this.inside(m.x, m.y)
    if (inside) this.wake(t)
    if (this.awake === undefined) return
    if (asleep) g.msg('Sun guardian awakening')
    const seal = this.broken[this.vault]
    if (
      seal !== undefined &&
      this.looted === undefined &&
      t - seal > 0.26 &&
      Math.abs(x - masonry[this.vault]) < 36 + radius &&
      y >= -59 - radius &&
      y <= radius
    ) {
      this.looted = t
      g.openVault(this.x + masonry[this.vault], this.floor)
    }
    if (this.disabled !== undefined) return
    const age = t - this.awake
    const lift = Math.min(1, age / 1.05)
    if (this.shot && t - this.shot.start > 1.17) this.shot = undefined
    if (!this.shot) {
      this.gy = -36 - (63 + 4 * Math.sin(age * 3)) * lift * lift * (3 - 2 * lift)
      const goal = inside
        ? Math.max(
            this.broken[1] === undefined ? -71 : -147,
            Math.min(this.broken[2] === undefined ? 71 : 147, x * 0.68),
          )
        : 0
      this.gx += Math.max(-88 * dt, Math.min(88 * dt, (goal - this.gx) * dt * 2.6)) * lift
      if (inside && t >= this.next) {
        this.shot = { start: t, x: this.gx, y: this.gy, target: x, hit: false }
        this.next = t + 2.18
      }
    }
    const shot = this.shot
    if (!shot) return
    const elapsed = t - shot.start
    if (elapsed < 0.49 && inside) shot.target = Math.max(-260, Math.min(260, x + 0.29 * m.vx))
    if (elapsed < 0.87 || shot.hit) return
    shot.hit = true
    // Trace the locked beam to the floor. An intact column absorbs the shot.
    const dx = shot.target - shot.x,
      dy = -shot.y
    let stop = 1,
      block = -1
    for (const [i, col] of masonry.entries()) {
      if (this.broken[i] !== undefined || !dx) continue
      const u = (col - shot.x) / dx
      if (u > 0 && u <= stop) {
        stop = u
        block = i
      }
    }
    if (block >= 0) {
      this.broken[block] = t
      g.shake = Math.max(g.shake, 4)
      shot.target = masonry[block]
      shot.endY = shot.y + dy * stop
    }
    const u = Math.min(stop, Math.max(0, ((x - shot.x) * dx + (y - shot.y) * dy) / (dx * dx + dy * dy)))
    if (inside && Math.hypot(x - shot.x - u * dx, y - shot.y - u * dy) < radius + 6) g.damage(1, 'sun beam')
  }
}

// Only visited sites with permanent changes need to outlive their chunks.
export class Ruins {
  active: Temple[] = []
  private history = new Map<string, Temple>()
  load(first: number, last: number, center: number, seed: number) {
    for (const hall of this.active)
      if (hall.awake !== undefined) this.history.set(hall.x + ':' + hall.floor, hall)
    this.active = []
    for (let row = first; row <= last; row++)
      for (let col = center - 1; col <= center + 1; col++) {
        if (!templeSite(col, row, seed)) continue
        const hall = new Temple(col, row, seed)
        this.active.push(this.history.get(hall.x + ':' + hall.floor) ?? hall)
      }
  }
}
