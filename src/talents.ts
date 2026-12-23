export type Build = { ranks: Record<string, number>; slots: string[] }
export type Tree = 'D' | 'E' | 'X'
export type Talent = {
  id: string
  tree: Tree
  name: string
  max: number
  row: number
  col: number
  gate: number
  requires?: string
  describe: (rank: number) => string
}
export function newBuild(): Build {
  return { ranks: {}, slots: ['pulse', ''] }
}
export function spent(b: Build): number {
  return Object.values(b.ranks).reduce((s, n) => s + n, 0)
}
const num = (n: number) => Number(n.toFixed(2))
type Entry = [string, number, Talent['describe'], string?] | null
const destruction: Entry[][] = [
  [
    ['Predator Instinct', 5, (n) => `Deal +${n * 6}% damage to moving targets.`],
    ['Heavy Impact', 5, (n) => `Momentum increases crushing power by up to ${n * 8}% at full boost.`],
    ['Bloodlust', 5, (n) => `Kills grant +${num(1.4 * n)}% attack speed for 4s. Stacks 5 times.`],
    null,
  ],
  [
    ['Feeding Frenzy', 3, (n) => `Trigger Frenzy with ${n} fewer ${n === 1 ? 'kill' : 'kills'}.`],
    null,
    ['Steel Crusher', 5, (n) => `Ignore ${n * 7}% of mechanical armor.`],
    [
      'Explosive Appetite',
      3,
      (n) => `Consumed machines have a ${n * 10}% chance to explode for 100% crushing power.`,
    ],
  ],
  [
    ['Devouring Momentum', 5, (n) => `Eating during boost extends it by ${num(0.09 * n)}s, up to 3s total.`],
    [
      'Brutal Landing',
      3,
      (n) => `After a 15m leap, landing sends a ${4 + 4 * n}m shockwave for ${50 + 50 * n}% crushing power.`,
    ],
    ['Scrap Shrapnel', 1, () => 'Destroyed machines fire 6 fragments for 40% crushing power each.', 'D6'],
    null,
  ],
  [
    ['Apex Predator', 3, (n) => `Each boss hit grants +${4 * n}% damage for 6s. Stacks 5 times.`],
    ['Executioner', 2, (n) => `Execute targets below ${15 * n}% health. Boss threshold is ${3 * n}%.`],
    null,
    ['Hydraulic Ram', 1, () => 'Charge for 300% crushing power with 0.8s immunity. Cooldown 18s.'],
  ],
  [
    ['Growing Hunger', 5, (n) => `Every 25 kills, grow intake by ${num(1.2 * n)}%, up to +60%.`],
    ['Siege Machine', 5, (n) => `Deal +${15 * n}% damage to structures.`],
    [
      'Chain Reaction',
      2,
      (n) => `Explosion kills have a ${25 * n}% chance to explode again. Up to 4 generations.`,
    ],
    null,
  ],
  [
    ['Endless Carnage', 1, () => 'Frenzy kills extend Frenzy by 0.5s, up to 15s.'],
    ['Controlled Demolition', 1, () => 'Buildings explode for 400% crushing power within 25m.', 'D14'],
    null,
    null,
  ],
  [
    null,
    null,
    null,
    [
      'World Eater',
      1,
      () =>
        'For 8s, triple crushing power, double intake, boost freely and eat with your whole body. Immune to collisions. Cooldown 120s.',
      'D12',
    ],
  ],
]
const engineering: Entry[][] = [
  [
    ['Efficient Combustion', 5, (n) => `Reduce boost energy cost by ${5 * n}%.`],
    ['Reinforced Systems', 5, (n) => `Take ${5 * n}% less damage while above 50% armor.`],
    null,
    ['Power Recovery', 5, (n) => `Batteries restore ${15 * n}% more energy when below 30% energy.`],
  ],
  [
    ['Recycling Unit', 3, (n) => `Mechanical kills restore ${2 * n} energy.`],
    ['Adaptive Armor', 5, (n) => `Taking damage grants +${3 * n}% resistance for 5s. Stacks 3 times.`],
    ['Turbo Efficiency', 3, (n) => `Eating refunds ${10 * n}% of boost cost.`],
    null,
  ],
  [
    ['Emergency Battery', 1, () => 'Restore 35% energy when empty, once per run.', 'E4'],
    ['Self Repair', 5, (n) => `Above 75% energy, repair ${num(0.6 * n)}% armor every 5s.`],
    null,
    [
      'Kinetic Generator',
      3,
      (n) => `In an uninterrupted dive past 50m, gain ${n} energy every extra 10m, up to 25.`,
    ],
  ],
  [
    null,
    [
      'Energy Shield',
      2,
      (n) => `While above 20% energy, spend 10 energy to block a hit every ${n === 1 ? 20 : 12}s.`,
    ],
    [
      'Overclock',
      1,
      () =>
        'For 6s, gain +50% speed, +75% drilling and +50% crushing power at 6 energy/s or double boost cost. Cooldown 30s.',
    ],
    [
      'Magnetic Field',
      3,
      (n) => `Increase pickup range by ${n * 5}m.${n === 3 ? ' At max rank, also collect batteries.' : ''}`,
    ],
  ],
  [
    ['Coolant Injection', 5, (n) => `Batteries reduce non-ultimate cooldowns by ${9 * n}%.`],
    [
      'Failsafe Protocol',
      2,
      (n) => `Survive lethal damage once per run with ${15 * n}% armor and ${2 * n}s immunity.`,
    ],
    null,
    [
      'Repair Drones',
      5,
      (n) =>
        `Deploy ${n} repair drone${n > 1 ? 's' : ''}. Each collects loot and repairs 1% armor every 10s.`,
    ],
  ],
  [
    null,
    ['Cold Fusion', 1, () => 'Convert every 5 excess energy from active gains into 2 armor. Passive recharge excluded.', 'E8'],
    null,
    ['System Override', 1, () => 'Frenzy resets non-ultimate cooldowns once every 20s.'],
  ],
  [
    null,
    null,
    [
      'Perpetual Engine',
      1,
      () =>
        'Kills pause hunger for 3s. Get 10 kills in 15s for 6s of Perfect Efficiency. Free boost, double recovery, +50% ability cooldown recovery and no pressure damage. Cooldown 30s.',
      'E12',
    ],
    null,
  ],
]
const excavation: Entry[][] = [
  [
    ['Geological Knowledge', 5, (n) => `Gain +${n * 8}% drilling power after 3s in the same material.`],
    null,
    ['Pressure Training', 5, (n) => `Reduce pressure damage below station depth by ${6 * n}%.`],
    ['Mineral Instinct', 5, (n) => `Reveal deposits within ${10 * n}m.`],
  ],
  [
    ['Diamond Coating', 3, (n) => `Gain +${10 * n}% drilling power against hard materials.`],
    ['Deep Reserves', 5, (n) => `Batteries restore ${10 * n}% more energy below 100m.`],
    null,
    ['Ore Refiner', 3, (n) => `Gain a ${5 * n}% chance to double crystal pickups.`],
  ],
  [
    null,
    ['Seismic Scanner', 1, () => 'Reveal terrain and targets within 150m for 10s. Cooldown 30s.'],
    [
      'Tunnel Master',
      5,
      (n) => `Travel through old tunnels ${9 * n}% faster with ${6 * n}% less boost and Overclock cost.`,
    ],
    ['Mineral Yield', 3, (n) => `Every fifth mineral grants +${50 * n}% yield.`],
  ],
  [
    [
      'Excavation Charge',
      1,
      () => 'Trigger a 20m underground blast for up to 150% drilling power. Cooldown 25s.',
      'X4',
    ],
    null,
    [
      'Thermal Adaptation',
      2,
      (n) =>
        `Reduce heat damage by ${n === 1 ? 35 : 65}%.${n === 2 ? ' Gain 2s immunity on entering lava. Cooldown 15s.' : ''}`,
    ],
    ['Treasure Hunter', 3, (n) => `Find caches ${num((50 * n) / 3)}% more often.`],
  ],
  [
    ['Crystal Resonance', 5, (n) => `Crystals grant +${n * 3}% drilling power for 12s. Stacks 3 times.`],
    ['Ancient Knowledge', 5, (n) => `Gain a ${6 * n}% chance to raise ancient cache rarity by 1.`],
    [
      'Deep Dweller',
      2,
      (n) => `Below 1,000m, gain +${15 * n}% worm XP and reduce boost and Overclock cost by ${10 * n}%.`,
    ],
    null,
  ],
  [
    null,
    null,
    ['Geothermal Reactor', 1, () => 'Regain 4% energy per second near a vent.'],
    ['Master Prospector', 1, () => 'Choose from 1 extra equipment item in caches and boss loot.', 'X12'],
  ],
  [
    [
      'Earth Breaker',
      1,
      () =>
        'For 10s, ignore drilling requirements and pressure damage, double underground speed and collect within 100m. Cooldown 120s.',
      'X10',
    ],
    null,
    null,
    null,
  ],
]
export const trees = { D: 'Destruction', E: 'Engineering', X: 'Excavation' }
export const activeIds = ['D12', 'E12', 'X7', 'X10']
export const talents: Talent[] = []
// IDs remain stable across layout changes so stored builds keep their effects.
for (const tree of ['D', 'E', 'X'] as const) {
  const data = { D: destruction, E: engineering, X: excavation }[tree]
  let next = 0
  data.forEach((row, i) =>
    row.forEach((entry, col) => {
      if (!entry) return
      const [name, max, describe, requires] = entry
      const ordinal = ++next
      const id =
        tree === 'E' && ordinal >= 10 && ordinal <= 12
          ? [11, 12, 10][ordinal - 10]
          : tree === 'X' && ordinal >= 14 && ordinal <= 15
            ? 29 - ordinal
            : ordinal
      talents.push({ id: tree + id, name, max, tree, describe, row: i, col, gate: i * 5, requires })
    }),
  )
}
export const talentById = Object.fromEntries(talents.map((t) => [t.id, t]))
export function treeSpent(b: Build, tree: Tree, before = 7) {
  return talents.reduce((total, t) => total + (t.tree === tree && t.row < before ? b.ranks[t.id] || 0 : 0), 0)
}
export function lockReason(b: Build, t: Talent): string {
  const count = treeSpent(b, t.tree, t.row)
  if (count < t.gate) return `Spend ${t.gate - count} more in earlier rows of ${trees[t.tree]}.`
  if (t.requires) {
    const p = talentById[t.requires]
    if ((b.ranks[p.id] || 0) < p.max) return `Requires ${p.name} at rank ${p.max}.`
  }
  return ''
}
export function budget(level: number) {
  return Number.isFinite(level) ? Math.min(50, Math.max(0, Math.floor(level))) : 0
}
export function validateBuild(b: Build, level: number): Build {
  const clean = newBuild()
  let points = budget(level)
  // Entries are in row order, so each prerequisite has already been checked.
  for (const t of talents) {
    const n = b?.ranks?.[t.id]
    if (!points || !Number.isInteger(n) || n <= 0 || lockReason(clean, t)) continue
    const allowed = Math.min(points, n, t.max)
    clean.ranks[t.id] = allowed
    points -= allowed
  }
  if (Array.isArray(b?.slots)) {
    const used = new Set<string>()
    const slots = [0, 1].map((i) => {
      const id = b.slots[i]
      if (used.has(id) || (id !== 'pulse' && !(activeIds.includes(id) && clean.ranks[id]))) return ''
      used.add(id)
      return id
    })
    if (slots.some(Boolean)) clean.slots = slots
  }
  return clean
}
export function refundReason(b: Build, id: string): string {
  if (!b.ranks[id]) return ''
  const candidate = { ...b, ranks: { ...b.ranks, [id]: b.ranks[id] - 1 } }
  const blocked = talents.find((t) => candidate.ranks[t.id] && lockReason(candidate, t))
  return blocked ? `Refund ${blocked.name} first.` : ''
}
