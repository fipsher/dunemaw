import { newBuild, validateBuild } from './talents.ts'
import { newGear, loadGear, bonuses, keep, type Item } from './gear.ts'

export const blueprints = [
  'Quarry Crusher',
  'Iron Mole',
  'Flying Fortress',
  'Armored Express',
  'Deepcore',
  'Leviathan',
  'Inferno',
  'Singularity',
]
export const rigInfo = [
  'Balanced starting machine',
  '+12 shell rating',
  '+30% steering',
  'Pulse costs 20 energy',
  '+35% drilling',
  '+25% intake',
  '50% heat resistance',
  '+30 m intake field',
]
export const locks = [
  '',
  'Defeat Iron Mole',
  'Defeat Flying Fortress',
  'Defeat Armored Express',
  'Reach 3,000 m',
  'Destroy 100 vehicles',
  'Reach 5,500 m',
  'Discover ancient machinery',
]
export const parts = [
  ['Shell', '+3 shell rating', 'shield'],
  ['Energy', '+3 ability energy capacity', 'bolt'],
  ['Crushing power', '+0.5 power', 'gear'],
  ['Drilling power', '+0.5 power', 'tool'],
  ['Intake diameter', '+0.02 m', 'magnet'],
  ['Engine', '+1 engine power', 'boost'],
  ['Acceleration', '+1 response', 'boost'],
  ['Steering', '+1 handling', 'turn'],
  ['Boost', '+1 thrust', 'boost'],
  ['Efficiency', '+0.5 boost & Overclock efficiency', 'bolt'],
  ['Pickup radius', '+0.2 m', 'magnet'],
  ['Worm XP', '+0.5% experience', 'blast'],
  ['Extraction', '+0.5% credits', 'tool'],
  ['Equipment luck', '+0.25% luck', 'gem'],
  ['Recharge', '+0.5 energy recovery rating', 'gear'],
] as const
function curve(level: number, anchors: number[][]) {
  for (let i = 1; i < anchors.length; i++) {
    const [a, x] = anchors[i - 1],
      [b, y] = anchors[i]
    if (level <= b) return Math.round(x + ((y - x) * (level - a)) / (b - a))
  }
  return anchors.at(-1)![1]
}
export const wormGoal = (level: number) =>
  curve(level, [
    [1, 700],
    [2, 1200],
    [3, 1800],
    [5, 3000],
    [10, 6000],
    [15, 10000],
    [20, 16000],
    [25, 24000],
    [30, 35000],
    [35, 48000],
    [40, 64000],
    [45, 85000],
    [49, 105000],
    [50, 105000],
  ])
export const runGoal = (level: number) =>
  level > 20
    ? 20000 + Math.round(2800 * (level - 20) ** 1.25)
    : curve(level, [
        [1, 50],
        [2, 120],
        [3, 225],
        [4, 375],
        [5, 600],
        [6, 900],
        [7, 1300],
        [8, 1800],
        [9, 2400],
        [10, 3200],
        [15, 9000],
        [20, 20000],
      ])
function blank() {
  return {
    best: 0,
    gems: 0,
    levels: parts.map(() => 0),
    sound: true,
    reduce: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false,
    runs: 0,
    bosses: 0,
    record: 0,
    blueprints: 1,
    rig: 0,
    level: 1,
    xp: 0,
    credits: 0,
    salvage: 0,
    deepest: 0,
    stations: 1,
    station: 0,
    vehicles: 0,
    builds: [newBuild(), newBuild(), newBuild()],
    active: 0,
    gear: newGear(),
    crates: [] as Item[][],
  }
}
function natural(x: unknown, max = Number.MAX_SAFE_INTEGER) {
  return typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(max, Math.floor(x))) : 0
}
export function load() {
  const out = blank()
  try {
    const read = (key: string) => {
      try {
        return JSON.parse(localStorage.getItem(key) || 'null')
      } catch {
        return null
      }
    }
    const current = read('dunemaw.v3')
    const raw = current ?? read('dunemaw.v2') ?? read('dunemaw') ?? {}
    for (const key of [
      'best',
      'gems',
      'runs',
      'bosses',
      'credits',
      'salvage',
      'deepest',
      'vehicles',
    ] as const)
      out[key] = natural(raw[key])
    out.record = Number.isFinite(raw.record) ? Math.max(0, raw.record) : 0
    out.blueprints = 1 | (raw.blueprints & 255)
    const rig = natural(raw.rig, 7)
    out.rig = out.blueprints & (1 << rig) ? rig : 0
    out.sound = raw.sound !== false
    out.reduce = raw.reduce ?? out.reduce
    if (current) {
      out.levels = parts.map((_, i) => natural(raw.levels?.[i]))
      out.level = Math.max(1, natural(raw.level, 50))
      out.xp = natural(raw.xp, wormGoal(out.level) - 1)
      out.stations = 1 | (raw.stations & 511)
      const start = natural(raw.station, 8)
      out.station = out.stations & (1 << start) ? start : 0
      out.active = natural(raw.active, 2)
      out.builds = out.builds.map((b, i) => validateBuild(raw.builds?.[i] ?? b, out.level))
      out.gear = loadGear(raw.gear)
      if (Array.isArray(raw.crates))
        out.crates = raw.crates
          .filter(Array.isArray)
          .map((items: Item[]) =>
            loadGear({ inventory: items.map((item, i) => ({ ...item, id: i + 1 })) }).inventory.map(
              (item) => ({ ...item, id: 0 }),
            ),
          )
          .filter((items: Item[]) => items.length)
    } else {
      // Preserve the six paid upgrades, never overwrite either previous save.
      ;[9, 4, 10, 0, 5, 7].forEach((to, i) => {
        out.levels[to] = natural(raw.levels?.[i], 5)
      })
    }
  } catch {}
  return out
}
export const save = load()
export let saveFailed = false
export function persist() {
  try {
    localStorage.setItem('dunemaw.v3', JSON.stringify(save))
    saveFailed = false
  } catch {
    saveFailed = true
  }
}
export function claim(index: number) {
  const item = save.crates[0]?.[index]
  if (!item) return
  keep(save.gear, item)
  save.crates.shift()
  syncSalvage()
  persist()
}
export function syncSalvage() {
  save.salvage += save.gear.salvage
  save.gear.salvage = 0
}
export function awardXP(earned: number, crate: () => void) {
  save.xp += Math.floor(earned)
  while (save.xp >= wormGoal(save.level)) {
    save.xp -= wormGoal(save.level)
    if (save.level < 50) save.level++
    else crate()
  }
}
export function quote(i: number, qty: number) {
  let cost = 0,
    n = 0
  if (!Number.isInteger(save.levels[i])) return { cost, n }
  while (n < qty && (i !== 0 || save.levels[i] + n < 16)) {
    const rank = save.levels[i] + n
    const next = Math.round(10 + 3 * rank + 0.6 * rank ** 2)
    if (qty === Infinity && cost + next > save.credits) break
    cost += next
    n++
  }
  return { cost, n }
}
export function buy(i: number, qty = 1) {
  const { cost, n } = quote(i, qty)
  if (n && save.credits >= cost) {
    save.credits -= cost
    save.levels[i] += n
    persist()
    return true
  }
  return false
}
export function machineStats() {
  const u = save.levels,
    rig = save.rig,
    b = bonuses(save.gear)
  const gear = new Proxy(b, { get: (obj, key: string) => obj[key] ?? 0 })
  const diminish = (n: number) => n / (100 + n)
  const rating = 3 * u[0] + gear.armor + (rig === 1 ? 12 : 0) + 3 * (save.builds[save.active].ranks.E2 ?? 0)
  return {
    gear,
    rating,
    health: 3 + Number(rating >= 24) + Number(rating >= 48),
    armor: Number(rating >= 3) + Number(rating >= 12) + Number(rating >= 36),
    stamina: 50,
    energy: 100 + u[1] * 3 + gear.energy,
    crush: 10 + u[2] * 0.5 + gear.crush,
    drill: (10 + u[3] * 0.5 + gear.drill) * (rig === 4 ? 1.35 : 1),
    intake: (1 + u[4] * 0.02) * (1 + gear.intake) * (rig === 5 ? 1.25 : 1),
    speed: 1 + diminish(u[5]) + gear.speed,
    accel: 1 + diminish(u[6]),
    turn: 1 + diminish(u[7]) + gear.turn + (rig === 2 ? 0.3 : 0),
    boost: 1 + diminish(u[8]),
    efficiency: Math.min(0.75, diminish(u[9] * 0.5) + gear.efficiency),
    pickup: 10 + 0.2 * u[10] + gear.magnet + (rig === 7 ? 30 : 0),
    xp: 1 + 0.005 * u[11],
    credits: 1 + 0.005 * u[12],
    luck: gear.luck + 0.0025 * u[13],
    energyRate: 1 + Math.min(0.6, diminish(u[14] * 0.5) + gear.cooldown),
  }
}
