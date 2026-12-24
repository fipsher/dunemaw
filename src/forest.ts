import { roofHeight } from './destruction.ts'
import { galleryFloor, gallerySpan } from './frontier.ts'
import type { Entity } from './world.ts'
import type { Game } from './game.ts'

// Forest pockets span the rodent and lizard galleries on the damp side
// of each chunk. Mirror adjacent rooms, including the toxic cap.
export function grove(x: number, stage: number, depth: number) {
  const local = ((x % 800) + 800) % 800
  if (depth < 285 || depth > 450 || local < 510 || (stage !== 4 && stage !== 5)) return
  const violet = stage === 5
  const east = local >= 665
  return {
    violet,
    direction: east === violet ? 1 : -1,
    release: -Infinity,
    hit: false,
  }
}
export type Grove = NonNullable<ReturnType<typeof grove>>
export const rootX = 79
export const capX = (violet: boolean) => (violet ? 77 : 68)

// Coordinates are in the same 220-unit chamber space as the painting.
// The cloud sinks from the amber gills, drifts inward and disperses.
export function plume(age: number, violet = false) {
  if (age < 0 || age >= 3.6) return
  const spread = 1 - Math.exp(-age * 2.7)
  return {
    x: capX(violet) - age * 24,
    y: -22 + spread * 10,
    rx: 6 + spread * 26,
    ry: 4 + spread * 10,
    intensity: Math.min(1, age * 5, (3.6 - age) * 1.25),
  }
}

export function spores(g: Game) {
  const { m, time } = g
  g.inForest = false
  for (const e of g.world.forests) {
    const den = e.colony!
    const bed = den.grove!
    const span = gallerySpan(e)
    const x = (((m.x - den.x) * 110) / span) * bed.direction
    const y = ((m.y - galleryFloor(e)) * 110) / span
    if (Math.abs(x) > 144 || y < -58 || y > 4) continue
    g.inForest = true
    if (time >= bed.release + 6 && y >= -46 && Math.abs(x) < 114) {
      bed.release = time + 0.78
      bed.hit = false
    }
    const puff = plume(time - bed.release, bed.violet)
    if (!puff || puff.intensity < 0.24 || bed.hit || y > 0 || y < -110 * roofHeight(x / 110)) continue
    if (Math.hypot((x - puff.x) / puff.rx, (y - puff.y) / puff.ry) > 1) continue
    bed.hit = true
    const armor = g.armor
    g.damage(7, 'spores')
    if (g.armor < armor) {
      g.burst(m.x, m.y, '#c6f554', 16)
      g.msg('Toxic spores')
    }
  }
}

export function clearSpores(rooms: Entity[], x: number, y: number, r: number, time: number) {
  for (const e of rooms) {
    const den = e.colony!,
      bed = den.grove!
    const scale = gallerySpan(e) / 110
    const p = plume(time - bed.release, bed.violet)
    if (!p) continue
    if (
      Math.hypot(x - den.x - p.x * scale * bed.direction, y - galleryFloor(e) - p.y * scale) <=
      r + p.ry * scale
    ) {
      bed.release = time - 3.6
    }
  }
}
