import { covers, span, halfDepth, type Chasm } from './chasm.ts'
import type { Point } from './motion.ts'

type Joint = { angle: number; spin: number; strain: number; rate: number }
const delta = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const limit = (v: number, cap: number) => Math.max(-cap, Math.min(cap, v))

// The drilled route guides the chain in rock. In a void the couplings
// carry its weight, and each drum retains its own velocity.
export class Body {
  private load = 0
  private joints: Joint[] = []
  reset() {
    this.load = 0
    this.joints.length = 0
  }

  solve(
    dt: number,
    guide: Point[],
    points: Point[],
    size: number,
    impact: number,
    floor?: number,
    gap?: Chasm,
    time = 0,
  ) {
    const spacing = 13 * size
    const head = guide[0]
    points[0].x = head.x
    points[0].y = head.y
    points.length = guide.length
    this.joints.length = guide.length
    let previous = 0
    const h = Math.min(dt, 1 / 30)
    if (!h) {
      for (let i = 1; i < guide.length; i++) points[i] ??= { ...guide[i] }
      return
    }
    const mass = Math.sqrt(Math.max(0.45, size))
    const steps = Math.ceil(h * 120)
    this.load = Math.max(this.load * Math.exp((-h * 12) / mass), Math.min(0.24, (impact * mass) / 1400))
    for (let i = 1; i < guide.length; i++) {
      const g = guide[i],
        a = points[i - 1]
      const p = (points[i] ??= { ...g })
      const tangent = Math.atan2(g.y - guide[i - 1].y, g.x - guide[i - 1].x)
      const j = (this.joints[i] ??= { angle: tangent, spin: 0, strain: 0, rate: 0 })
      const x = p.x,
        y = p.y
      const free = y < 0 || (gap && Math.abs(x - gap.x) < span && Math.abs(y - gap.y) < halfDepth)
      const loose = free || floor !== undefined
      const omega = (loose ? 14 + 20 / i : 38) / mass
      // A torsion spring follows the tunnel tangent. Correct transverse drift
      // gradually so a compressed joint never chases a point behind it.
      const lateral = ((g.y - a.y) * Math.cos(tangent) - (g.x - a.x) * Math.sin(tangent)) / spacing
      const goal = tangent + limit(lateral * (loose ? 0.15 : 0.45), 0.28)
      const torque = loose ? (340 * Math.cos(j.angle)) / Math.max(6, spacing) : 0
      for (let k = 0; k < steps; k++) {
        j.spin += ((delta(j.angle, goal) * omega * omega + torque - 1.55 * omega * j.spin) * h) / steps
        j.angle += (j.spin * h) / steps
      }
      // Axial shock travels from one coupling to the next. Substep these
      // short stiff springs independently of the rendering frame rate.
      const target = i === 1 ? this.load : this.joints[i - 1].strain * 0.93
      for (let k = 0; k < steps; k++) {
        j.rate += (((target - j.strain) * 2450 - 56 * j.rate) * h) / steps
        j.strain = limit(j.strain + (j.rate * h) / steps, 0.145)
      }
      const length = spacing * (1 - j.strain)
      // Mechanical stops prevent the armor from folding into adjacent drums.
      if (i > 1 && Math.abs(delta(previous, j.angle)) > 0.38) {
        j.angle = previous + limit(delta(previous, j.angle), 0.38)
        j.spin = 0
      }
      let dx = Math.cos(j.angle),
        dy = Math.sin(j.angle)
      p.x = a.x + dx * length
      p.y = a.y + dy * length
      let support = floor ?? Infinity
      if (gap)
        for (const s of gap.shelves) {
          if (s.breakAt > time && covers(s, p.x) && y <= s.y - 15 * size + 0.1)
            support = Math.min(support, s.y)
        }
      const contact = support - 15 * size
      if (p.y > contact && Math.abs(a.y - contact) <= length) {
        p.y = contact
        dy = (contact - a.y) / length
        dx = (Math.sign(dx) || 1) * Math.sqrt(Math.max(0, 1 - dy * dy))
        p.x = a.x + dx * length
        j.spin = 0
      }
      j.angle = Math.atan2(dy, dx)
      previous = j.angle
    }
  }
}
