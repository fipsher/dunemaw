import type { Entity, Kind } from './world.ts'

// Widths are in world metres. Keep the burrowing giants' collision silhouettes
// separate from round target radii so their flanks can be dodged vertically.
export const roster = {
  grub: { rank: 1, width: 6, power: 0 },
  scout: { rank: 1, width: 7, power: 0 },
  scorpion: { rank: 2, width: 31, power: 0 },
  spider: { rank: 2, width: 32, power: 9 },
  boar: { rank: 3, width: 47, power: 0 },
  excavator: { rank: 3, width: 54, power: 14 },
  crab: { rank: 4, width: 70, power: 0 },
  hover: { rank: 4, width: 72, power: 18 },
  rhino: { rank: 5, width: 104, power: 0 },
  saw: { rank: 5, width: 104, power: 26 },
  walker: { rank: 6, width: 150, power: 40 },
  leviathan: { rank: 6, width: 640, power: 0 },
  colossus: { rank: 6, width: 580, power: 0 },
} as const
export type Frontier = keyof typeof roster
export function species(k: Kind) {
  return k in roster ? roster[k as Frontier] : undefined
}
export function tiny(k: Kind) {
  return k === 'cell' || k === 'bug' || k === 'grub' || k === 'scout'
}
export function giant(k: Kind) {
  return k === 'leviathan' || k === 'colossus'
}
export function anatomy(e: Entity) {
  const fish = e.kind === 'leviathan'
  const width = fish ? roster.leviathan.width : roster.colossus.width
  const side = (e.vx ?? 0) < 0 ? -1 : 1
  return {
    width,
    height: fish ? 282 : 316,
    x: e.x + side * width * (fish ? 0.25 : 0.14),
    y: e.y - (fish ? 19 : 45),
    name: fish ? 'Abyss angler' : 'Magma colossus',
  }
}
