import type { Entity } from './world.ts'
import type { Game } from './game.ts'
import type { Colony } from './ecology.ts'

// Each outcrop uses an existing ore slot and its normal one-time reward.
// The centre of the collision circle sits above the point of attachment.
export function bedrock(den: Colony, ore: Entity[]) {
  den.prism = true
  for (const [i, e] of ore.entries()) {
    const offset = i - (ore.length - 1) / 2
    e.seam = den
    e.x = e.home = den.x + offset * (ore.length === 3 ? 54 : 31)
    e.r = offset === 0 ? 13 : 9
    e.y = e.base = den.y + 10 - e.r
  }
}

export type Fracture = {
  x: number
  y: number
  floor: number
  at: number
  armor: boolean
  energy: number
  drift: number
}
export function fracture(g: Game, e: Entity, armor = false) {
  const direct = Math.hypot(g.m.x - e.x, g.m.y - e.y) < e.r + 36
  const energy = direct ? Math.min(2, 0.8 + g.m.speed / 210) : 1
  const drift = direct ? g.m.vx * 0.2 : 0
  g.fragments.push({ energy, drift, x: e.x, y: e.y, floor: e.y + (armor ? 10 : e.r), at: g.time, armor })
  if (armor || !e.seam) return
  // Follow the same vein, leaving a short, visible crack before each break.
  for (const other of g.world.entities) {
    if (other.dead || other.seam !== e.seam || other === e || other.fractureAt !== undefined) continue
    if (Math.abs(e.x - other.x) <= 55) other.fractureAt = g.time + (direct && g.m.boosting ? 0.14 : 0.38)
  }
}

export function advanceSeams(g: Game) {
  while (g.fragments.length && g.time - g.fragments[0].at > 1.45) g.fragments.shift()
  for (const e of g.world.entities) {
    if (!e.dead && e.fractureAt !== undefined && g.time >= e.fractureAt) {
      e.fractureAt = undefined
      g.consume(e)
    }
  }
}

export function armored(e: Entity) {
  return e.colony?.prism && !e.young && !e.exposed
}
