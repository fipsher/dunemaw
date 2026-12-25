import { arrivalAt, layerAt } from './depth.ts'
import { giant } from './frontier.ts'
import { isOrganic, type Game } from './game.ts'
import { requiredSize, visibleAt } from './growth.ts'
import type { Entity } from './world.ts'

// Prefer a meal that advances growth. Keep tracking the same individual
// through turns unless a much better target becomes available.
export function huntTarget(g: Game, previous?: Entity) {
  const { m, rank } = g
  let best: Entity | undefined,
    score = Infinity
  for (const e of g.world.entities) {
    if (
      e.dead ||
      e.hunter ||
      e.boss ||
      giant(e.kind) ||
      !isOrganic(e) ||
      !visibleAt(e, rank) ||
      !g.canReach(e.y)
    )
      continue
    const gap = rank - requiredSize(e)
    if (gap < 0 || gap > 1 || (gap && g.hunger >= 25)) continue
    const dx = e.x - m.x,
      dy = e.y - m.y,
      d = Math.hypot(dx, dy)
    const forward = (dx * m.vx + dy * m.vy) / Math.max(1, m.speed * d)
    const cost =
      (d + Math.max(0, -forward) * Math.min(90, m.speed * 1.35)) * (gap ? 4 : 1) * (e === previous ? 0.68 : 1)
    if (cost < score) {
      best = e
      score = cost
    }
  }
  return best
}

export function foodName(e: Entity) {
  if (e.kind === 'cell') return 'Cells'
  if (e.kind === 'grub') return 'Larvae'
  if (e.kind === 'bug') return 'Insects'
  return e.variant ?? e.kind
}
export function searchHint(g: Game) {
  const arrival = arrivalAt(g.m.y)
  if (g.rank < arrival - 1) return 'Ascend ↑ · Smaller prey'
  if (g.rank > arrival + 1) return 'Dig deeper ↓ · Larger prey'
  if (layerAt(g.m.y) === 0 && g.rank === 2) return 'Find larvae · 60–95 m deep'
  return 'Explore ↔ · Find another nest'
}
