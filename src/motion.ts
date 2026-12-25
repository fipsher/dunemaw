import { Body } from './body.ts'
import { covers, span, halfDepth, type Shelf, type Chasm } from './chasm.ts'
export type Point = { x: number; y: number }
type Input = Point & { boost: boolean }
type Tuning = {
  size: number
  segments: number
  turn: number
  speed: number
  free: boolean
  energy: number
  boostPower?: number
  drag?: number
  accel?: number
  cooling?: number
  deep?: boolean
  restrained?: boolean
  gap?: Chasm
  time?: number
  shelves?: Shelf[]
  caveFloor?: number
}
type Blocked = (x: number, y: number, boosting: boolean) => boolean

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
const follow = (x: number, goal: number, rate: number, dt: number) => goal + (x - goal) * Math.exp(-rate * dt)
const angleTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

export class Motion {
  x = 0
  y = 40
  angle = 0
  speed = 155
  vx = 155
  vy = 0
  support?: Shelf
  landed = false
  collided = false
  boosting = false
  exhausted = false
  cooldown = 0
  camera = { x: 0, y: 0, zoom: 1 }
  points: Point[] = [{ x: 0, y: 40 }]

  private body = new Body()
  private guide: Point[] = [{ x: 0, y: 40 }]
  private freeImpulse = false
  private thrust = 0
  private recovery = 0
  private ascent = 0
  // Newest sample first. Store a longer path than the visible body so upgrades
  // can extend the tail without abruptly straightening the last few segments.
  private path: Point[] = [{ x: 0, y: 40 }]

  teleport(x: number, y: number) {
    this.freeImpulse = false
    this.x = this.camera.x = x
    this.y = this.camera.y = y
    this.angle = this.vy = this.thrust = this.cooldown = this.ascent = this.recovery = 0
    this.speed = this.vx = 155
    this.support = undefined
    this.landed = false
    this.collided = false
    this.exhausted = false
    this.boosting = false
    this.path = [{ x, y }]
    this.body.reset()
    this.points = [{ x, y }]
  }

  extendBoost(seconds: number) {
    this.thrust += Math.max(0, seconds)
    if (this.thrust > 0) this.cooldown = 0
  }

  step(dt: number, input: Input, opts: Tuning, blocked: Blocked): void {
    this.support = undefined
    this.landed = false
    this.collided = false
    // Limit repeated launch impulses independently of held thrust.
    this.cooldown = Math.max(0, this.cooldown - dt)
    if (!input.boost) this.exhausted = false
    const manual = input.boost && !this.exhausted && opts.energy >= (this.boosting ? 0.000001 : 10)
    const active = opts.free || this.thrust > 1e-8 || manual
    const ignition = !this.boosting && active && !this.cooldown
    if (ignition) this.cooldown = 0.7
    this.boosting = active
    this.thrust = Math.max(0, this.thrust - dt)
    const stick = Math.min(1, Math.hypot(input.x, input.y))
    const steering = stick > 0.08 && !this.recovery
    const heading = steering ? Math.atan2(input.y, input.x) : this.angle
    const floor = opts.caveFloor
    const contact = floor === undefined ? Infinity : floor - 15 * opts.size
    const grounded = this.y >= contact - 0.04 && this.vy >= 0
    const dive = steering && input.y > stick * 0.25
    const jump = steering && input.y < -stick * 0.25
    const inCave = floor !== undefined && this.y >= 0
    if (!opts.shelves || !opts.free) this.freeImpulse = false
    if (opts.shelves) {
      // A single vector impulse preserves entry momentum. Air steering has
      // limited lateral authority and cannot arrest a fall.
      if (opts.free ? input.boost && !this.freeImpulse : ignition) {
        this.freeImpulse = opts.free
        const impulse = 305 * (opts.boostPower ?? 1)
        this.vx = clamp(this.vx + impulse * Math.cos(heading), -400, 400)
        this.vy = Math.max(-345, this.vy + impulse * Math.sin(heading))
      }
      if (steering) this.vx = follow(this.vx, input.x * 155 * opts.speed, 0.68, dt)
      this.vy = Math.min(420, this.vy + 340 * dt)
      this.speed = Math.hypot(this.vx, this.vy)
      this.angle = Math.atan2(this.vy, this.vx)
    } else if (inCave && !dive && (!grounded || jump)) {
      // Carry momentum from the bore. Steering can bias the arc, but only
      // pushing off a floor or igniting the booster supplies upward thrust.
      if (grounded || ignition) {
        const impulse = (this.boosting ? 245 : 165) * Math.sqrt(opts.size)
        this.vy = Math.min(this.vy, impulse * Math.sin(heading))
      }
      if (steering) this.vx = follow(this.vx, Math.cos(heading) * 155 * opts.speed, 2, dt)
      this.vy = Math.min(420, this.vy + 340 * dt)
      this.speed = Math.hypot(this.vx, this.vy)
      this.angle = Math.atan2(this.vy, this.vx)
    } else if (this.y >= 0) {
      if (grounded && !dive) this.angle = Math.cos(steering ? heading : this.angle) < 0 ? Math.PI : 0
      // Limit angular velocity rather than interpolating unit vectors, which
      // would stall on an exact 180-degree reversal.
      const turn = ((this.boosting ? 2.85 : 4.65) * opts.turn * dt) / Math.sqrt(opts.size)
      if (!grounded || dive) this.angle += clamp(angleTo(this.angle, heading), -turn, turn)
      // Bleed speed on tight reversals so a small rig can turn back for a
      // missed insect without orbiting it. Boost deliberately overrides braking.
      const bend = steering ? 1 - Math.cos(heading - this.angle) : 0
      const brake = 1 - Math.min(0.5, bend * 0.42) * clamp((0.2 - opts.size) / 0.09, 0, 1)
      const cruise = 155 * (steering ? 0.55 + 0.45 * stick : 1) * brake
      const drag = (opts.drag ?? 0) * (this.boosting ? 0.24 : 1)
      const target = (this.boosting ? 275 * (opts.boostPower ?? 1) : cruise) * opts.speed * (1 - drag)
      this.speed = follow(this.speed, target, (this.boosting ? 14 : 7) * (opts.accel ?? 1), dt)
      this.vx = this.speed * Math.cos(this.angle)
      this.vy = this.speed * Math.sin(this.angle)
      if (grounded && !dive) this.vy = 0
    } else {
      // A single impulse on ignition permits midair corrections, never hovering.
      if (ignition) {
        const force = 105 * (opts.boostPower ?? 1)
        this.vx += force * Math.cos(heading)
        this.vy = Math.max(-345, this.vy + force * Math.sin(heading))
      }
      if (steering) {
        this.vx = follow(this.vx, input.x * 195 * opts.speed, 1.65, dt)
        this.vy += input.y * 115 * dt
      }
      this.vy = Math.min(420, this.vy + 340 * dt)
      this.speed = Math.hypot(this.vx, this.vy)
      this.angle = Math.atan2(this.vy, this.vx)
    }

    if (opts.restrained && !this.boosting) {
      this.speed = this.vx = this.vy = 0
    }
    // Sweep in short steps so a fast re-entry cannot skip thin obstacles.
    let impact = 0
    const limit = opts.deep ? Infinity : 720
    const n = Math.max(1, Math.ceil((this.speed * dt) / 2))
    for (let i = 0; i < n; i++) {
      const x = this.x + (this.vx * dt) / n
      let y = this.y + (this.vy * dt) / n
      if (opts.shelves && this.vy >= 0) {
        this.support = opts.shelves.find(
          (s) => covers(s, x) && this.y <= s.y - 15 * opts.size + 0.1 && y >= s.y - 15 * opts.size,
        )
      }
      if (this.support || (inCave && !dive && this.vy >= 0 && y >= contact)) {
        if (this.vy > 30) {
          this.landed = true
          impact = this.vy
        }
        y = this.support ? this.support.y - 15 * opts.size : contact
        this.vy = 0
        this.speed = Math.abs(this.vx)
        this.angle = this.vx < 0 ? Math.PI : 0
      }
      if (y >= limit || (y >= 0 && blocked(x, y, this.boosting))) {
        impact = this.speed
        this.collided = true
        const wall = y < limit && blocked(x, this.y, this.boosting)
        const floor = y >= limit || blocked(this.x, y, this.boosting)
        if (wall || !floor) this.vx *= -1
        if (floor || !wall) this.vy *= -1
        this.angle = Math.atan2(this.vy, this.vx)
        this.speed = clamp(this.speed * 0.52, 86, 155)
        this.vx = this.speed * Math.cos(this.angle)
        this.vy = this.speed * Math.sin(this.angle)
        this.recovery = 0.13
        this.ascent = 0
        break
      }
      if (this.y >= 0) {
        this.ascent = clamp(this.ascent + this.y - y, 0, 60)
        if (y < 0) {
          this.vy = Math.max(-330, this.vy - this.ascent)
          this.ascent = 0
          this.speed = Math.hypot(this.vx, this.vy)
          this.angle = Math.atan2(this.vy, this.vx)
        }
      }
      if (this.y < 0 && y >= 0) impact = this.vy
      if (
        opts.gap &&
        this.y < opts.gap.y + halfDepth &&
        y >= opts.gap.y + halfDepth &&
        Math.abs(x - opts.gap.x) < span
      )
        impact = this.vy
      this.x = x
      this.y = y
    }
    this.spine(opts.segments, 13 * opts.size)
    this.body.solve(
      dt,
      this.guide,
      this.points,
      opts.size,
      impact,
      dive ? undefined : floor,
      opts.gap,
      opts.time,
    )
    const cam = this.camera
    cam.x = follow(cam.x, this.x + clamp(this.vx * 0.56, -145, 145), 8, dt)
    const depth = this.y + clamp(this.vy * 0.28, -120, 120)
    const center = opts.deep ? depth - clamp(depth, -180, 180) * 0.13 : clamp(depth, -360, 613) * 0.87
    cam.y = follow(cam.y, center, 7, dt)
    const wide = clamp((this.speed - 155) / 120, 0, 1)
    cam.zoom = follow(cam.zoom, (1 - 0.16 * wide) / Math.sqrt(Math.max(0.86, opts.size)), 4, dt)
  }

  private spine(count: number, spacing: number): void {
    const path = this.path
    if (Math.hypot(this.x - path[0].x, this.y - path[0].y) >= 2) {
      path.unshift({ x: this.x, y: this.y })
      if (path.length > Math.max(512, (count * spacing) / 2 + 2)) path.pop()
    }
    this.guide.length = count + 1
    let a = this.guide[0]
    a.x = this.x
    a.y = this.y
    let along = 0,
      index = 1
    for (const b of path) {
      const length = Math.hypot(b.x - a.x, b.y - a.y)
      while (index <= count && along + length >= index * spacing) {
        const f = (index * spacing - along) / length
        const p = (this.guide[index] ??= { x: 0, y: 0 })
        p.x = a.x + f * (b.x - a.x)
        p.y = a.y + f * (b.y - a.y)
        index++
      }
      if (index > count) return
      along += length
      a = b
    }
    for (; index <= count; index++) {
      const p = (this.guide[index] ??= { x: 0, y: 0 })
      p.x = a.x - (index * spacing - along)
      p.y = a.y
    }
  }
}
