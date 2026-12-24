import { anatomy, giant } from './frontier.ts'
import { defaultStage } from './roster.ts'
import type { Entity } from './world.ts'

// Mass advances only on a meal. Each interval has two phases and 100 units.
// Keep local body geometry bounded as the depth scale grows in the Abyss.
const sizes = [0.048, 0.063, 0.084, 0.11, 0.14, 0.18, 0.25, 0.34, 0.56, 0.92, 1.28, 1.75]
const forces = [1, 1, 1, 1, 1, 1, 1, 1, 1.26, 1.6, 1.85, 2]
const targets = [
  'Cells',
  'Larvae',
  'Insects',
  'Rodents',
  'Lizards',
  'Goats',
  'Drones',
  'Trucks',
  'Tanks',
  'Drills',
  'Giants',
  'Titans',
]
const prey = [
  'Cells & microbes',
  'Grubs & termites',
  'Ants & beetles',
  'Mice & jerboas',
  'Lizards & skinks',
  'Stingers & wildlife',
  'Crabs & drones',
  'Crabs & trucks',
  'Stingers & tanks',
  'Borers & drills',
  'Giants & ancient machines',
  'Titans & walkers',
]
export const stages = sizes.map((scale, i) => ({
  mass: i * 100,
  scale,
  force: forces[i],
  short: targets[i],
  prey: prey[i],
}))
export function stageFor(rank: number) {
  return (
    stages[rank - 1] ?? {
      mass: (rank - 1) * 100,
      scale: 2.55 - 0.8 / (1 + 0.12 * (rank - 12)),
      force: 2 + Math.log2(rank / 12) * 0.25,
      short: 'Abyss ' + rank,
      prey: 'Abyssal generation ' + (rank - 12),
    }
  )
}
export function requiredSize(o: Entity) {
  return o.stage ?? (o.guardian ? o.guardian + 3 : (defaultStage(o.kind) ?? 1))
}
export function visibleAt(o: Entity, rank: number) {
  return !!o.boss || defaultStage(o.kind) === undefined || requiredSize(o) >= rank - 2
}
export function encounter(o: Entity, rank: number) {
  const gap = requiredSize(o) - rank
  return gap > 1 ? 'escape' : gap === 1 ? 'duel' : 'hunt'
}
export function weakPoint(o: Entity) {
  if (giant(o.kind)) {
    const a = anatomy(o)
    return { x: a.x, y: a.y, r: 29 }
  }
  const side = (o.strikes ?? 0) % 2 === 0 ? 1 : -1
  return { x: o.x + side * o.r * 0.53, y: o.y - o.r * 0.24, r: Math.max(1.7, o.r * 0.38) }
}
export function stageAt(mass: number) {
  return 1 + Math.floor(mass / 100)
}
export function growthProgress(mass: number, rank: number) {
  return (mass - (rank - 1) * 100) / 100
}

// Add a second segment per molt from the juvenile stage until rank 11.
// Keep the original upper bound on physics and rendering work in the Abyss.
export function segmentCount(rank: number) {
  return Math.min(26, 6 + rank + Math.max(0, rank - 3))
}

export function maturity(rank: number) {
  return rank >= 9 ? 'adult' : rank >= 4 ? 'juvenile' : 'larva'
}
