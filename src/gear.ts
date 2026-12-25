import { layerAt, layers } from './depth.ts'
// Gear is stored as compact rolls. Names and effective stats are always derived.
export const slots = [
  'Cutterhead',
  'Chassis',
  'Engine',
  'Reactor',
  'Armor',
  'Scanner',
  'Module 1',
  'Module 2',
]
export const rarities = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic']
export const colors = ['#c5ceda', '#83ee94', '#6fc6ff', '#c690ff', '#ffbf41', '#ff798c']
const base = {
  drill: 5,
  crush: 5,
  speed: 0.033,
  energy: 10,
  armor: 9,
  luck: 0.047,
  intake: 0.06,
  crit: 0.03,
  reach: 2,
  efficiency: 0.055,
  magnet: 20,
  turn: 0.075,
  pulse: 16,
}
type Primary = keyof typeof base
type Stat = Primary | 'cooldown' | 'yield' | 'repair' | 'frenzy'
const order = Object.keys(base) as Primary[]
export const labels: Record<Stat, string> = {
  drill: 'Drill',
  crush: 'Crush',
  energy: 'Energy capacity',
  intake: 'Intake',
  crit: 'Critical chance',
  armor: 'Shell rating',
  reach: 'Bite radius',
  magnet: 'Pickup range',
  pulse: 'Pulse radius',
  speed: 'Speed',
  turn: 'Steering',
  efficiency: 'Boost & Overclock savings',
  luck: 'Loot luck',
  cooldown: 'Energy recovery',
  yield: 'Scrap gain',
  repair: 'Repair scrap per machine',
  frenzy: 'Frenzy duration',
}
export const sets: {
  name: string
  two: Record<string, number>
  four: Record<string, number>
  six: Record<string, number>
}[] = [
  { name: 'Titan’s Legacy', two: { armor: 18 }, four: { reach: 4 }, six: { crush: 12, drill: 12 } },
  { name: 'Children of the Core', two: { luck: 0.12 }, four: { yield: 0.18 }, six: { repair: 4 } },
  { name: 'Stormbreaker', two: { turn: 0.12 }, four: { speed: 0.09 }, six: { frenzy: 3 } },
]
const unique = [
  { name: 'Maw of the Devourer', slot: 0, bonus: { maw: 1 } },
  { name: 'Heart of the Abyss', slot: 3, bonus: { singularity: 1 } },
  { name: 'Echo Chamber', slot: 7, bonus: { cooldown: 0.25 } },
]
export const uniqueText = [
  '+2% intake per 10 kills, up to double',
  'Creates a singularity every 30s',
  '25% faster energy recovery',
]
const series = ['Standard', 'Tuned', 'Precision', 'Prototype', 'Vanguard', 'Apex']
export type Item = {
  id: number
  name: string
  slot: number
  rarity: number
  level: number
  enhance: number
  set: number
  unique: number
  affixes: Primary[]
  tune: number
  favorite: boolean
  locked: boolean
  salvaged?: boolean
}
export type Gear = {
  inventory: Item[]
  equipped: number[]
  loadouts: number[][]
  next: number
  auto: number
  salvage: number
}
export type Wallet = { gear: Gear; gems: number; salvage: number }
const empty = () => slots.map(() => 0)
export function newGear(): Gear {
  return { inventory: [], equipped: empty(), loadouts: [[], [], []], next: 1, auto: -1, salvage: 0 }
}
function nameOf(item: Item) {
  return unique[item.unique]?.name ?? (sets[item.set]?.name ?? series[item.rarity]) + ' ' + slots[item.slot]
}
const int = (n: unknown, min: number, max: number) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.trunc(n))) : min
export function loadGear(raw: unknown): Gear {
  const g = newGear(),
    data = raw as Partial<Gear> | null
  if (!data || !Array.isArray(data.inventory)) return g
  g.auto = int(data.auto, -1, 2)
  g.salvage = int(data.salvage, 0, 1e9)
  const ids = new Map<number, number>()
  for (const src of data.inventory) {
    if (
      !src ||
      !Number.isSafeInteger(src.id) ||
      src.id < 1 ||
      src.id > 1e12 ||
      ids.has(src.id) ||
      !Number.isInteger(src.slot) ||
      !slots[src.slot]
    )
      continue
    const slot = src.slot,
      rarity = int(src.rarity, 0, 5)
    let special = int(src.unique, -1, 2)
    if (rarity < 4 || unique[special]?.slot !== slot) special = -1
    const item: Item = {
      slot,
      id: src.id,
      name: '',
      rarity,
      level: int(src.level, 1, 1e6),
      enhance: int(src.enhance, 0, 10),
      tune: int(src.tune, 85, 115),
      set: rarity < 2 || special >= 0 ? -1 : int(src.set, -1, 2),
      unique: special,
      locked: src.locked === true,
      favorite: src.favorite === true,
      affixes: Array.isArray(src.affixes)
        ? [...new Set(src.affixes)]
            .filter((s) => order.includes(s) && s !== order[slot])
            .slice(0, affixCount(rarity))
        : [],
    }
    item.name = nameOf(item)
    g.inventory.push(item)
    ids.set(src.id, slot)
    g.next = Math.max(g.next, src.id + 1)
  }
  const clean = (list?: number[]) => slots.map((_, i) => (list && ids.get(list[i]) === i ? list[i] : 0))
  g.equipped = clean(data.equipped)
  g.loadouts = g.loadouts.map((_, i) => {
    const refs = data.loadouts?.[i]
    return Array.isArray(refs) && refs.length ? clean(refs) : []
  })
  return g
}

const affixCount = (rarity: number) => rarity
const choose = (roll: () => number, n: number) => int(roll() * n, 0, n - 1)
function extras(item: Item, roll: () => number) {
  const pool = order.filter((s) => s !== order[item.slot])
  return Array.from({ length: affixCount(item.rarity) }, () => pool.splice(choose(roll, pool.length), 1)[0])
}
// Percent weights for salvage, military, caches, bosses, ancient ruins and abyssal vaults.
const odds = [
  [56, 29, 11, 3.5, 0.48, 0.02],
  [23, 40, 26, 9, 1.8, 0.2],
  [0, 23, 43, 26, 7, 1],
  [0, 0, 0, 64, 31, 5],
  [0, 0, 12, 43, 35, 10],
  [0, 0, 0, 32, 49, 19],
]
export function lootOptions(
  _gear: Gear,
  depth: number,
  quality: number,
  luck: number,
  roll: () => number,
  count: number,
  rarityBoost = 0,
): Item[] {
  const q = int(quality, 0, 5),
    deep = int(depth, 0, 1e9)
  const strata = layerAt(deep)
  const beyond = Math.max(0, Math.floor((deep - layers[8].depth) / 1000))
  const lo = [1, 5, 10, 20, 35, 50, 70, 100, 150 + beyond][strata]
  const hi = [10, 15, 25, 40, 60, 80, 110, 150, 200 + beyond][strata]
  const boost = 1 + Math.min(1, Math.max(0, luck)) + 0.03 * strata
  const weights = odds[q].map((w, i) => w * boost ** (i * 0.72))
  const free: number[] = []
  return Array.from({ length: count }, () => {
    if (!free.length) free.push(...slots.map((_, i) => i))
    let point = roll() * weights.reduce((a, b) => a + b)
    let rarity = weights.findIndex((w) => (point -= w) < 0)
    if (rarity < 0) rarity = 5
    if (rarityBoost > 0 && roll() < rarityBoost) rarity = Math.min(5, rarity + 1)
    const slot = free.splice(choose(roll, free.length), 1)[0]
    const special = rarity >= 4 && roll() < 0.45 ? unique.findIndex((u) => u.slot === slot) : -1
    const set = special < 0 && rarity >= 2 && roll() < 0.57 ? choose(roll, sets.length) : -1
    const item: Item = {
      id: 0,
      name: '',
      slot,
      rarity,
      level: lo + choose(roll, hi - lo + 1),
      enhance: 0,
      set,
      unique: special,
      tune: 85 + choose(roll, 31),
      affixes: [],
      favorite: false,
      locked: false,
    }
    item.name = nameOf(item)
    item.affixes = extras(item, roll)
    return item
  })
}
export function keep(gear: Gear, item: Item) {
  if (item.id || item.salvaged) return
  item.id = gear.next++
  gear.inventory.push(item)
}
export function value(item: Item) {
  return [5, 15, 40, 100, 300, 1000][item.rarity]
}
export function drop(
  gear: Gear,
  depth: number,
  quality: number,
  luck: number,
  roll: () => number,
  rarityBoost = 0,
) {
  const [item] = lootOptions(gear, depth, quality, luck, roll, 1, rarityBoost)
  if (item.rarity <= gear.auto && item.set < 0 && item.unique < 0) {
    gear.salvage += value(item)
    item.salvaged = true
  } else keep(gear, item)
  return item
}
export function rating(i: Item) {
  return Math.round(
    (((100 + 18 * i.rarity + 14 * Math.sqrt(i.level)) * i.tune) / 100) * (1 + 0.05 * i.enhance),
  )
}
export function stats(i: Item): Record<string, number> {
  const scale = (((100 + 18 * i.rarity + 14 * Math.sqrt(i.level)) * i.tune) / 10000) * (1 + 0.05 * i.enhance)
  const k = order[i.slot]
  const extra = (s: Primary) =>
    s === 'drill' || s === 'crush'
      ? 150 * (i.level / 150) ** 2.4 * (i.tune / 100) * (0.75 + 0.06 * i.rarity) * (1 + 0.05 * i.enhance)
      : 0
  const out: Record<string, number> = { [k]: base[k] * scale + extra(k) }
  for (const s of i.affixes) out[s] = (base[s] * scale + extra(s)) * 0.28
  return Object.assign(out, unique[i.unique]?.bonus)
}
export function format(s: string, n: number) {
  const pct = ['intake', 'crit', 'speed', 'turn', 'efficiency', 'luck', 'cooldown', 'yield'].includes(s)
  return (
    (n >= 0 ? '+' : '−') +
    Number((Math.abs(n) * (pct ? 100 : 1)).toFixed(1)) +
    (pct ? '%' : s === 'frenzy' ? 's' : '')
  )
}
export function equipped(g: Gear) {
  return g.equipped.map((id) => g.inventory.find((i) => i.id === id)).filter((i): i is Item => !!i)
}
export function bonuses(g: Gear): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(
    [...Object.keys(labels), 'maw', 'singularity'].map((k) => [k, 0]),
  )
  const items = equipped(g)
  const add = (bonuses: Record<string, number>) => {
    for (const [key, value] of Object.entries(bonuses)) out[key] += value
  }
  for (const item of items) add(stats(item))
  sets.forEach((s, index) => {
    const n = items.filter((i) => i.set === index).length
    if (n >= 2) add(s.two)
    if (n >= 4) add(s.four)
    if (n >= 6) add(s.six)
  })
  return out
}
export function equip(g: Gear, i: Item) {
  if (g.inventory.includes(i)) g.equipped[i.slot] = g.equipped[i.slot] === i.id ? 0 : i.id
}
export function protect(g: Gear, i: Item) {
  return i.favorite || i.locked || g.equipped.includes(i.id) || g.loadouts.some((ids) => ids.includes(i.id))
}
export function dismantle(w: Wallet, i: Item) {
  const n = w.gear.inventory.indexOf(i)
  if (n < 0 || protect(w.gear, i)) return false
  w.gear.inventory.splice(n, 1)
  w.salvage += value(i)
  return true
}
export const cost = (i: Item) => (i.enhance + 1) * (i.rarity + 3)
export function enhance(w: Wallet, i: Item) {
  if (!w.gear.inventory.includes(i) || i.locked || i.enhance >= 10 || w.salvage < cost(i)) return false
  w.salvage -= cost(i)
  i.enhance++
  return true
}
export const rerollCost = (i: Item) => 2 + i.rarity
export function reroll(w: Wallet, i: Item, index: number, roll: () => number) {
  if (!w.gear.inventory.includes(i) || i.locked || !i.affixes[index] || w.gems < rerollCost(i)) return false
  const pool = order.filter((s) => s !== order[i.slot] && !i.affixes.includes(s))
  i.affixes[index] = pool[choose(roll, pool.length)]
  w.gems -= rerollCost(i)
  return true
}
