import { layerAt, layers } from './depth.ts'
import type { Entity } from './world.ts'
import type { Point } from './motion.ts'

type Cut = Point & { r: number; age: number; fill: number; cell: string; from: Point }
export type Break = Point & { at: number; r: number; phase: number; angle: number; force: number }

export class Materials {
  sand: Cut[] = []
  private closed = new Set<string>()
  clay: Cut[] = []
  stones: Break[] = []
  scars: Break[] = []
  cracks = new WeakMap<Entity, { angle: number; at: number }>()
  private faults = new Map<string, number>()

  // Repeated head-on blows propagate the crack to the matrix. Never
  // weaken the enclosing stratum or let a shallow rig skip a drill gate.
  strike(e: Entity, speed: number, normal: number) {
    const loss = Math.min(0.2, (this.faults.get(e.id) ?? 0) + 0.105 * Math.min(1.95, speed / 120) * normal)
    this.faults.set(e.id, loss)
    this.restore(e)
  }
  restore(e: Entity) {
    const loss = this.faults.get(e.id)
    if (loss !== undefined) e.power = Math.ceil(layers[layerAt(e.y)].power * (1.2 - loss))
  }
  drag = 0

  cut(from: Point, p: Point, size: number, cell: string, clay: boolean) {
    const cuts = clay ? this.clay : this.sand
    // A tight turn can keep a tunnel supported indefinitely. Replace
    // overlapping cuts on a revisit instead of stacking them every lap.
    if (!clay) {
      const tolerance = Math.min(3, size * 5)
      const i = cuts.findIndex(
        (s) =>
          s.cell === cell &&
          Math.abs(s.x - p.x) < tolerance &&
          Math.abs(s.y - p.y) < tolerance &&
          Math.hypot(s.x - p.x, s.y - p.y) < tolerance &&
          Math.hypot(s.from.x - from.x, s.from.y - from.y) < tolerance,
      )
      if (i >= 0) cuts.splice(i, 1)
    }
    cuts.push({ x: p.x, y: p.y, from, r: 16.5 * size, cell, age: 0, fill: 0 })
  }

  // The worm props up loose overburden. Once it clears, sand rains in
  // from the roof and spills down slopes between adjacent cuts.
  step(dt: number, points: Point[], time: number, tunnels: Map<string, number>) {
    if (this.sand.length) {
      for (const s of this.sand) {
        if (
          !s.age &&
          points.some((p) => Math.abs(p.x - s.x) < s.r * 1.35 && Math.abs(p.y - s.y) < s.r * 1.35)
        )
          continue
        s.age += dt
        const delay = Math.sqrt((4 * s.r) / 325)
        s.fill = Math.min(
          1,
          s.fill + Math.max(0, Math.min(dt, s.age - delay)) * (0.91 + 0.26 * Math.sin(s.x * 2 + s.y)),
        )
      }
      for (let i = 1; i < this.sand.length; i++) {
        const a = this.sand[i - 1],
          b = this.sand[i]
        if (
          !a.fill ||
          !b.fill ||
          a.fill === 1 ||
          b.fill === 1 ||
          a.r !== b.r ||
          b.from.x !== a.x ||
          b.from.y !== a.y
        )
          continue
        const ha = a.y + a.r * (1 - 2 * a.fill),
          hb = b.y + b.r * (1 - 2 * b.fill)
        const [high, low] = ha < hb ? [a, b] : [b, a]
        const excess = Math.abs(ha - hb) - 0.63 * Math.abs(a.x - b.x)
        if (excess > 0) {
          const flow = Math.min(excess / (4 * a.r), high.fill, 1 - low.fill, dt * 1.6)
          high.fill -= flow
          low.fill += flow
        }
      }
      const closed = this.closed
      closed.clear()
      let keep = 0
      for (const s of this.sand) {
        if (s.fill < 1 && s.age < 2.5) this.sand[keep++] = s
        else closed.add(s.cell)
      }
      this.sand.length = keep
      if (closed.size) {
        for (const s of this.sand) closed.delete(s.cell)
        for (const cell of closed) tunnels.delete(cell)
      }
    }
    for (const s of this.clay) s.age += dt
    while (this.clay.length && this.clay[0].age > 1.8) this.clay.shift()
    while (this.stones.length && time - this.stones[0].at > 1.65) this.stones.shift()
  }

  fracture(e: Entity, time: number, angle: number, speed: number) {
    const event = {
      x: e.x,
      y: e.y,
      r: e.r,
      at: time,
      angle,
      phase: e.phase ?? 0,
      force: Math.min(1.6, 0.55 + speed / 250),
    }
    this.stones.push(event)
    // Keep visual history independent of the short-lived ballistic particles.
    this.scars.push(event)
    if (this.scars.length > 24) this.scars.shift()
  }
}
