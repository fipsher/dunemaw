import { species } from './frontier.ts'
import type { Entity, Kind } from './world.ts'

// Columns share movement traits across families. The same index selects the
// silhouette in the renderer. Large adults move more slowly and stand their ground.
const forms = [
  { scale: 0.84, pace: 1.35, behavior: 'skittish' },
  { scale: 0.94, pace: 1.12, behavior: 'patrol' },
  { scale: 1.04, pace: 0.86, behavior: 'ambush' },
  { scale: 1.16, pace: 0.68, behavior: 'guard' },
] as const

export const families = {
  cell: ['Spindle cell', 'Diatom', 'Ciliate', 'Amoeba'],
  grub: ['Root larva', 'Silk grub', 'Sand termite', 'Stone mite'],
  bug: ['Runner ant', 'Tiger beetle', 'Trapdoor beetle', 'Stag beetle'],
  scorpion: ['Kangaroo rat', 'Desert mouse', 'Jerboa', 'Rock rat'],
  crab: ['Ghost crab', 'Tunnel crab', 'Shield crab', 'Magma crab'],
  goat: ['Gazelle', 'Mountain goat', 'Ibex', 'Bighorn ram'],
  bird: ['Sand martin', 'Kestrel', 'Desert hawk', 'Vulture'],
  boar: ['Peccary', 'Wild boar', 'Warthog', 'Razorback'],
  rhino: ['Cinder grazer', 'Hornback', 'Basalt ram', 'Furnace bull'],
  scout: ['Survey dart', 'Relay drone', 'Sentry wasp', 'Watchtower drone'],
  hover: ['Skimmer', 'Air ferry', 'Gun skiff', 'Hover barge'],
  spider: ['Scanner spider', 'Cable runner', 'Trap sentry', 'Spider miner'],
  truck: ['Utility truck', 'Cargo truck', 'Fuel tanker', 'Ore hauler'],
  tank: ['Light tank', 'Patrol tank', 'Siege tank', 'Command tank'],
  heli: ['Scout helicopter', 'Transport helicopter', 'Attack helicopter', 'Heavy gunship'],
  train: ['Rail shuttle', 'Ore train', 'Armored locomotive', 'Heavy freight train'],
  factory: ['Pump station', 'Refinery', 'Smelter', 'Steel mill'],
  excavator: ['Trencher', 'Tunnel shovel', 'Rock breaker', 'Bucket excavator'],
  saw: ['Seam cutter', 'Disc miner', 'Diamond saw', 'Rotary crusher'],
  walker: ['Ridge strider', 'Mining walker', 'Assault walker', 'Mobile foundry'],
  mole: ['Probe drill', 'Iron mole', 'Bunker buster', 'Tunnel boring machine'],
  centipede: ['Rift runner', 'Stonebreaker', 'Fault serpent', 'Obsidian centipede'],
  colossus: ['Ash titan', 'Magma colossus', 'Mantle devourer', 'Caldera king'],
} satisfies Partial<Record<Kind, string[]>>
const lizards = ['Gecko', 'Sand skink', 'Horned lizard', 'Spiny iguana']
const deepStingers = ['Crystal stinger', 'Blind claw', 'Lava scorpion', 'Cave emperor']
const stage: Partial<Record<Kind, number>> = {
  cell: 1,
  bug: 3,
  bird: 5,
  goat: 6,
  mole: 7,
  truck: 8,
  tank: 9,
  heli: 9,
  train: 10,
  factory: 10,
}

export function defaultStage(kind: Kind) {
  return species(kind)?.rank ?? stage[kind]
}

export function specialize(e: Entity, roll: number, level?: number) {
  const base = defaultStage(e.kind)
  if (base === undefined) return e
  const form = Math.floor(roll * forms.length)
  const traits = forms[form]
  e.stage = level ?? base
  e.form = form
  e.variant = (
    e.kind === 'scorpion' && e.stage === 5
      ? lizards
      : e.kind === 'scorpion' && e.stage >= 6
        ? deepStingers
        : families[e.kind as keyof typeof families]
  )[form]
  const relative =
    e.kind === 'scorpion'
      ? 0.5 + 0.18 * Math.min(7, e.stage - 4)
      : e.kind === 'crab'
        ? 0.78 + 0.14 * Math.min(6, e.stage - 7)
        : 1
  e.size = relative * traits.scale
  e.r *= e.size
  return e
}

export function traitsOf(e: Entity) {
  return forms[e.form ?? 1]
}
