import type { Entity } from './world.ts'

const tau = Math.PI * 2
export type Pose = {
  x: number
  y: number
  time: number
  facing: number
  turn: number
  phase: number
  effort: number
  pitch: number
}

// Renderer only. A streamed-out creature doesn't keep a slot in the pose cache.
const poses = new WeakMap<Entity, Pose>()
export function gait(e: Entity, time: number, stride: number, climbing = false) {
  let p = poses.get(e)
  const dt = time - (p?.time ?? 0)
  if (p && !time) return p // freeze in the current pose during stun
  if (!p || dt > 0.25 || dt < 0) {
    p = {
      x: e.x,
      y: e.y,
      time,
      facing: (e.vx ?? 0) < 0 ? -1 : 1,
      turn: 0,
      phase: e.phase ?? 0,
      effort: 0,
      pitch: 0,
    }
    poses.set(e, p)
    return p
  }
  if (!dt) return p
  const dx = e.cliff ? -e.cliff * (e.y - p.y) : e.x - p.x,
    dy = e.y - p.y
  const travel = climbing ? Math.hypot(dx, dy) : Math.abs(dx)
  const cycles = travel / (stride * (e.size ?? 1))
  const blend = 1 - Math.exp(-dt * 17)
  p.effort += (Math.min(1, (cycles / dt) * 0.52) - p.effort) * blend
  p.phase += tau * Math.min(cycles, dt * 4.8)
  // Require sustained travel before reversing. Tiny movements at the end of
  // a flee or a magnet pull shouldn't flip a resting animal every frame.
  p.turn = Math.max(0, p.turn - dx * p.facing)
  if (p.turn > stride * 0.055 * (e.size ?? 1)) {
    p.facing *= -1
    p.turn = 0
  }
  const pitch = climbing && travel > dt * 0.35 ? Math.atan2(dy, Math.abs(dx)) : 0
  p.pitch += (pitch - p.pitch) * blend
  p.x = e.x
  p.y = e.y
  p.time = time
  return p
}

// During stance, world travel cancels the backwards motion of the paw.
// During recovery it clears the floor and arcs forward for the next contact.
export function foot(phase: number, stride: number, clearance: number, stance = 0.56) {
  const u = (phase / tau) % 1
  const swing = Math.max(0, (u - stance) / (1 - stance))
  const half = (stride * stance) / 2
  return {
    x: u < stance ? half - stride * u : -half * Math.cos(Math.PI * swing),
    lift: clearance * Math.sin(Math.PI * swing),
  }
}
