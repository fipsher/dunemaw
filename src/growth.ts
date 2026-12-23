import { species } from './frontier.ts'
import type { Entity, Kind } from './world.ts'

// Mass is local to a run. The same thresholds drive target locks, body scale
// and the HUD, independently of draft XP and permanent worm levels.
export const stages = [
  { mass: 0, scale: 0.048, force: 1, short: 'Bugs', prey: 'Cells, bugs & scouts' },
  { mass: 3, scale: 0.18, force: 1, short: 'Wildlife', prey: 'Wildlife & survey bots' },
  { mass: 12, scale: 0.34, force: 1, short: 'Trucks', prey: 'Boars, trucks & diggers' },
  { mass: 32, scale: 0.56, force: 1.16, short: 'Helis', prey: 'Crabs, helis & hovercraft' },
  { mass: 72, scale: 0.92, force: 1.42, short: 'Armor', prey: 'Rhinos, saws & armor' },
  { mass: 145, scale: 1.75, force: 1.75, short: 'Giants', prey: 'Walkers, factories & titans' },
] as const
const thresholds: Partial<Record<Kind, number>> = {
  bird: 2,
  goat: 2,
  truck: 3,
  heli: 4,
  train: 5,
  tank: 5,
  mole: 5,
  factory: 6,
}
export function requiredSize(o: Entity) {
  return o.guardian ? 5 : o.boss ? 6 : (species(o.kind)?.rank ?? thresholds[o.kind] ?? 1)
}
export function stageAt(mass: number) {
  let rank = 1
  while (rank < stages.length && mass >= stages[rank].mass) rank++
  return rank
}
export function growthProgress(mass: number, rank: number) {
  const next = stages[rank],
    start = stages[rank - 1].mass
  return next ? (mass - start) / (next.mass - start) : 1
}
