import { ridge, type Ruin } from './destruction.ts'
import { galleryFloor, gallerySpan } from './frontier.ts'
import type { Entity } from './world.ts'
import type { Game } from './game.ts'

// A cross-section in the chamber's 220-unit local coordinates. Each edge
// transfers the same volume out of one column and into its neighbour.
export const pitch = 4,
  middle = 24
const count = middle * 2 + 1
export const delay = 0.44
export const cooling = (age: number) => Math.min(1, Math.max(0, (age - 4) / 8))
export function pressure(t: number) {
  if (t < 0 || t >= 3.8) return 0
  return (1 - t / 3.8) * (0.48 + 0.52 * Math.cos(3.55 * t) ** 4)
}
export class Magma {
  opened: number
  ticks = 0
  depth = new Float32Array(count)
  private flux = new Float32Array(count + 1)
  constructor(time: number) {
    this.opened = time + delay
  }
  advance(room: Ruin, time: number) {
    const target = Math.floor(Math.min(12, time - this.opened) * 120)
    while (this.ticks < target) {
      const t = ++this.ticks / 120
      const amount = pressure(t) * 1.44
      this.depth[middle] += amount
      this.depth[middle - 1] += amount * 0.6
      this.depth[middle + 1] += amount * 0.6
      const mobility = 0.46 * (1 - cooling(t)) ** 2
      let previous = 0
      for (let i = 0; i < count; i++) {
        const level = this.depth[i] + ridge(room, (i - middle) * pitch, this.opened + t)
        if (i)
          this.flux[i] = mobility * Math.max(-this.depth[i], Math.min(this.depth[i - 1], previous - level))
        previous = level
      }
      for (let i = 0; i < count; i++) this.depth[i] += this.flux[i] - this.flux[i + 1]
    }
  }
  // Raised banks at each exit form a shallow basin.
  height(x: number) {
    return this.at(x) * Math.max(0, Math.min(1, (96 - Math.abs(x)) / 15))
  }
  at(x: number) {
    const n = x / pitch + middle,
      i = Math.floor(n)
    return (this.depth[i] ?? 0) * (1 - (n - i)) + (this.depth[i + 1] ?? 0) * (n - i)
  }
}

export function lavaStep(g: Game, dt: number) {
  const { world: w, m, time } = g
  for (const e of w.calderas) {
    const den = e.colony!,
      scale = gallerySpan(e) / 110
    const x = (m.x - den.x) / scale,
      y = (m.y - galleryFloor(e)) / scale
    const radius = (16 * g.size) / scale

    if (Math.abs(x) > 115 + radius || Math.abs(y) > 65 + radius) continue
    if (!w.damage.get(e)?.lava && Math.hypot(x, y + 6) < 12 + radius) {
      w.damage.rupture(e, time)
      g.drive.strike(0.65, m.angle)
      g.msg('Magma breach')
    }
    const room = w.damage.get(e)
    if (!room?.lava) continue
    const lava = room.lava,
      age = time - lava.opened

    if (age < 0) g.shake = Math.max(g.shake, 2)
    if (age >= 0 && age < dt) g.shake = Math.max(g.shake, 7)
    if (age < 0 || age >= 12 || y > radius + 1) continue
    const height = lava.height(x)
    const jet = Math.abs(x) < 7 + radius && -y <= pressure(age) * 37 + radius && pressure(age) > 0
    if (jet || (height > 0.35 && -y <= height + ridge(room, x, time) + radius))
      g.damage(jet ? 18 : 11 * (1 - cooling(age)), 'lava')
  }
}

// Adults can wade through shallow melt. They avoid the high-pressure jet,
// retreat with the advancing front, then cross back once the crust hardens.
export function seekRim(e: Entity, room: Ruin | undefined, time: number, dt: number) {
  const lava = room?.lava
  if (!lava || time - lava.opened >= 9) return false
  const age = time - lava.opened,
    scale = gallerySpan(e) / 110,
    side = Math.sign(e.home! - e.colony!.x) || 1
  let front = 0
  for (let i = 1; i <= middle; i++)
    if (lava.depth[middle + i * side] > (e.young ? 0.25 : 3)) front = i * pitch
  const distance = Math.min(78, Math.max(52, front + 12)) * (1 - Math.max(0, age - 7) * 0.28)
  const dx = e.colony!.x + side * distance * scale - e.x
  e.vx = Math.max(-74, Math.min(74, dx * 5))
  e.x += e.vx * Math.min(dt, 0.2)
  e.job = undefined
  e.reaction = { mode: Math.abs(dx) > 3 ? 'flee' : 'alert', side, until: time + 0.1, safeAt: time + 0.1 }
  return true
}
