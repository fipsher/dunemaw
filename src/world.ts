import { assignChambers, linkFloor, networks, type Chamber, type Link } from './chambers.ts'
import { Chasms, chasmSite, cliffHomes, span } from './chasm.ts'
import { feedingSite } from './feeding.ts'
import { Abyss, lairSite } from './abyss.ts'
import { Ruins, templeSite } from './ruins.ts'
import { seekRim } from './volcano.ts'
import { bedrock } from './minerals.ts'
import { grove } from './forest.ts'
import { care, rebuild, type Young, type Job } from './family.ts'
import { FoodChain, type Activity } from './foodchain.ts'
import { fitRooms, center } from './layout.ts'
import { evacuate, react, runEscape, shelter, type Escape, type Reaction } from './instinct.ts'
import { Destruction, roofHeight } from './destruction.ts'
import { Ecology, type Colony } from './ecology.ts'
import { galleryFloor, gallerySpan, footing, giant, tiny, species, type Frontier } from './frontier.ts'
import { specialize, traitsOf } from './roster.ts'
import { arrivalAt, layerAt, layers } from './depth.ts'
export type Kind =
  | Frontier
  | 'goat'
  | 'bird'
  | 'cell'
  | 'bug'
  | 'crystal'
  | 'truck'
  | 'tank'
  | 'heli'
  | 'mine'
  | 'rock'
  | 'factory'
  | 'barrel'
  | 'mole'
  | 'shot'
  | 'train'
  | 'cache'
  | 'vent'
export type Entity = {
  cliff?: number
  forager?: boolean
  caught?: boolean
  id: string
  kind: Kind
  x: number
  y: number
  r: number
  tier: number
  hp: number
  dead: boolean
  vx?: number
  vy?: number
  warn?: number
  aim?: { x: number; y: number }
  counter?: { x: number; y: number; r: number }
  home?: number
  base?: number
  cooldown?: number
  life?: number
  phase?: number
  guard?: number
  boss?: string
  vent?: boolean
  burrow?: { x: number; y: number }[]
  guardian?: number
  power?: number
  variant?: string
  stage?: number
  form?: number
  latePack?: boolean
  chargeLane?: { x: number; y: number; start: number }
  maturedAt?: number
  young?: Young
  job?: Job
  seam?: Colony
  fractureAt?: number
  exposed?: boolean
  colony?: Colony
  arriving?: boolean
  chamber?: Chamber
  roomSpan?: number
  facing?: number
  activity?: Activity
  impactAt?: number
  reaction?: Reaction
  escape?: Escape
  passage?: Escape
  refuge?: { x: number; y: number; safeAt: number }
  lane?: { id?: string; x: number; y: number; span: number }
  starter?: boolean
  size?: number
  stunnedUntil?: number
  strikes?: number
  heavy?: boolean
  windupUntil?: number
}
const width = 800
const biomes = ['Quarry', 'Farmland', 'Foundry', 'Badlands', 'City', 'Glacier', 'Caldera']
const radii: Record<Kind, number> = {
  grub: 2.6,
  scout: 3,
  scorpion: 12,
  spider: 12,
  boar: 18,
  excavator: 20,
  crab: 26,
  hover: 24,
  rhino: 38,
  saw: 39,
  walker: 59,
  centipede: 76,
  colossus: 143,
  goat: 11,
  bird: 10,
  cell: 1.3,
  bug: 2.5,
  crystal: 9,
  truck: 19,
  tank: 20,
  heli: 19,
  mine: 12,
  rock: 35,
  factory: 38,
  barrel: 12,
  mole: 28,
  shot: 6,
  train: 21,
  cache: 15,
  vent: 16,
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(v, b))
function rng(s: number) {
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let a = Math.imul(s ^ (s >>> 15), 1 | s)
    a ^= a + Math.imul(a ^ (a >>> 7), 61 | a)
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296
  }
}
// Preserve the seeded positions of caves and hazards after retiring pickup slots.
function skipRolls(roll: () => number, count: number) {
  for (let n = 0; n < count; n++) roll()
}
function zone(i: number) {
  const n = biomes.length
  return ((Math.floor((i + 2) / 4) % n) + n) % n
}
function create(id: string, kind: Kind, x: number, y = -radii[kind], tier = 1): Entity {
  return {
    id,
    kind,
    x,
    y,
    r: radii[kind],
    tier,
    power: kind === 'rock' ? Math.ceil(layers[layerAt(y)].power * 1.2) : undefined,
    hp: kind === 'mole' ? 3 : 1,
    dead: false,
    home: x,
    base: y,
    vx: 0,
    vy: 0,
  }
}

function prey(stage: number, roll: number): Kind {
  if (stage === 1) return 'cell'
  if (stage === 2) return 'grub'
  if (stage === 3) return 'bug'
  if (stage >= 11 && roll > 0.72) return 'rhino'
  return stage < 7 || roll < 0.32 ? 'scorpion' : 'crab'
}

export class World {
  entities: Entity[] = []
  rank = 1
  late = false
  alarm = false
  private packStage = 0
  titan?: Entity
  private feeding = false
  private cells = new Map<string, Entity[]>()
  private nextTitan = 8
  calderas: Entity[] = []
  outcrops: Entity[] = []
  forests: Entity[] = []
  galleries: Entity[] = []
  rooms: Entity[] = []
  links: Link[] = []
  pockets: Entity[] = []
  threat = 1
  biome = biomes[0]
  event = ''
  goal: { x: number; y: number } | null = null
  readonly seed: number
  private chunks = new Map<string, Entity[]>()
  activeGuardian?: Entity
  private center = NaN
  private first = NaN
  private last = NaN
  readonly chasms = new Chasms()
  readonly abyss = new Abyss()
  readonly ruins = new Ruins()
  readonly damage = new Destruction()
  private foodChain = new FoodChain()
  private ecology = new Ecology()
  private launchClearance = new Set<string>()
  private stripped = new Set<string>()
  stripArmor(e: Entity) {
    e.exposed = true
    this.stripped.add(e.id)
  }
  private removed = new Set<string>()
  private targets: Entity[] = []
  private actors: Entity[] = []
  // Starter and migrating packs open temporary hunting lanes. Their floors
  // stay behind even once the pack leaves, without renewing bonus meals.
  private layoutDirty = true
  private lanes = new Map<number, Entity[]>()
  private serial = 0
  private wave = 0
  private nextEvent = 30
  private expires = 0
  private nextPatrol = 15
  private nextMetro = 0
  private patrols = 0
  private calmUntil = 0
  private clock = 0
  private lastX = 0
  private dir = 1

  private cacheMultiplier: number
  constructor(seed: number, cacheBonus = 0) {
    this.cacheMultiplier = 1 + clamp(cacheBonus, 0, 0.5)
    this.seed = seed
    this.load(0, 40)
  }

  // Spawn once per run at the chosen launch station, outside streamed chunks.
  nest(y: number) {
    this.feeding = true
    this.layoutDirty = true
    this.load(0, y)
    const spacing = this.rank === 1 ? 15 : this.rank <= 3 ? 32 : this.rank <= 6 ? 65 : 110
    const roll = rng(this.seed ^ Math.imul(this.rank, 0x85ebca6b))
    // Preserve a clear exit in both directions, including after chunk eviction.
    for (const e of this.entities) {
      if (Math.abs(e.x) > spacing * 4 + e.r + 18) continue
      // The starter galleries are fitted on the next load. Clear overhead
      // deposits that would otherwise snap onto the new feeding lane.
      const overhead = e.kind === 'crystal' && !e.seam && e.base! < y && y - e.base! <= spacing * 0.46
      if (!overhead && Math.abs(e.y - y) > e.r + 30) continue
      if (footing[e.kind]) {
        this.launchClearance.add(e.id)
        this.layoutDirty = true
      }
      e.dead = true
      this.removed.add(e.id)
    }
    for (const side of [-1, 1]) {
      let lane: Entity['lane']
      for (let n = 0; n < 4; n++) {
        const e = this.spawn(prey(this.rank, roll()), side * (0.8 + n) * spacing, y, 1, this.rank)
        if (footing[e.kind]) {
          if (n % 2 === 0) lane = { x: e.x + (side * spacing) / 2, y, span: spacing }
          e.lane = lane
        }
        e.starter = true
        e.phase = roll() * Math.PI * 2
      }
    }
    assignChambers(
      this.actors.filter((e) => e.starter),
      this.seed ^ 0x8c73047b,
    )
  }

  // Stream microorganism colonies separately. A phone at stage 1 sees only a
  // few metres of an 800 m chunk. IDs stay stable when the player doubles back.
  private plankton(x: number, y: number) {
    if (!this.feeding || this.rank > 2 || y > 720) {
      this.cells.clear()
      return
    }
    const keep = new Set<string>()
    const row = Math.floor(y / 120),
      col = Math.floor(x / 120)
    for (let j = Math.max(0, row - 1); j <= Math.min(4, row + 1); j++) {
      for (let i = col - 1; i <= col + 1; i++) {
        const key = 'c' + i + ':' + j
        keep.add(key)
        if (!this.cells.has(key)) {
          const roll = rng(this.seed ^ Math.imul(i, 0x85ebca6b) ^ Math.imul(j, 0xc2b2ae35))
          const list: Entity[] = []
          // Each bloom splits into two food trails. A small core rewards
          // coasting while steering through the outer cells feeds faster.
          for (let n = 0; n < 9; n++) {
            const cx = i * 120 + 20 + (n % 3) * 40 + (roll() - 0.5) * 6
            const cy = j * 120 + 40 + Math.floor(n / 3) * 36 + (roll() - 0.5) * (j || n >= 3 ? 15 : 2)
            const side = roll() < 0.5 ? -1 : 1
            for (let k = 0; k < 4; k++) {
              const px = cx + (k % 2 ? 7 : -7)
              const py = Math.min(597, cy + (k < 2 ? roll() * 3 - 1.5 : side * (9 + roll() * 4)))
              const id = key + ':' + n + ':' + k
              const form = roll()
              if ((Math.abs(px) < 60 && py < 56) || this.removed.has(id)) continue
              list.push(specialize(create(id, 'cell', px, py), form))
            }
          }
          this.cells.set(key, list)
        }
        for (const e of this.cells.get(key)!)
          if (!e.dead && Math.abs(e.x - x) <= 68 && Math.abs(e.y - y) <= 96) this.entities.push(e)
      }
    }
    for (const key of this.cells.keys()) if (!keep.has(key)) this.cells.delete(key)
  }

  // Keep the original floor anchors even for empty rooms and spent mines.
  private restoreChunk(list: Entity[]) {
    assignChambers(list, this.seed)
    for (const e of list) {
      e.colony?.slots.push(e.id)
      if (this.removed.has(e.id)) e.dead = true
      else this.ecology.restore(e, this.clock)
      if (this.stripped.has(e.id)) e.exposed = true
    }
    return list
  }

  private generate(i: number) {
    const roll = rng(this.seed ^ Math.imul(i, 0x9e3779b1)),
      left = i * width,
      area = zone(i)
    const list: Entity[] = []
    function put(k: Kind, x: number, y?: number, tier?: number, stage?: number) {
      const e = create(i + ':' + list.length, k, left + x, y, tier)
      specialize(e, roll(), stage)
      if (y === undefined) e.base = e.y = -(footing[k] ?? e.r)
      e.phase = roll() * Math.PI * 2
      list.push(e)
      return e
    }
    const start = i === 0 || i === -1
    // Build 11 had roughly ten surface targets per column. Leave open sky
    // and gaps between herds. Factories and aircraft have distinct habitats.
    if (area === 4 || area === 2) {
      put('factory', 160, undefined, area === 2 ? 4 : 2)
      put('truck', 460)
    } else {
      put(i % 3 === 1 || i % 3 === -1 ? 'boar' : 'goat', 130 + roll() * 60)
      if (area === 1 || roll() < 0.45) put(area === 1 ? 'goat' : 'truck', 560)
    }
    put(area === 4 ? 'hover' : area === 2 ? 'scout' : 'bird', 345, -90 - roll() * 60)
    if (start || i % 3 === 0) skipRolls(roll, start ? 3 : 4)
    // Keep an open rail corridor at y=350.
    const seam: Entity[] = []
    for (let row = 0; row < 3; row++) {
      skipRolls(roll, row && (((i + row) % 4) + 4) % 4 === 1 ? 4 : 1)
      const ore = 45 + roll() * 490
      for (let n = 0; n <= row; n++) {
        const mineral = put('crystal', ore + n * 38, [193, 410, 675][row] + roll() * 10)
        if (row === 2) seam.push(mineral)
      }
    }
    for (let n = 0; n < 3; n++) {
      const r = put('rock', 115 + n * 260 + roll() * 45, 248, 2 + (n % 2))
      r.r = 26 + roll() * 10
      put('rock', 70 + n * 260 + roll() * 90, 495, 3 + Math.floor(roll() * 3)).r = 32 + roll() * 15
    }
    put('mine', 575, 206)
    put('mine', 730, 655)
    if (!start) {
      put('mine', 510, 50)
      // A second shallow mine makes staying in the depleted opening lane risky.
      put('mine', 315, 47)
      if (area === 3) put('mine', 240, 380)
    }
    if (area === 5) {
      // Alternating fuel pockets and mine clusters reward a precise slalom.
      for (let j = 0; j < 4; j++) {
        const cx = 84 + j * 187,
          cy = j % 2 ? 421 : 170
        skipRolls(roll, 2)
        put('mine', cx + 68, cy - 36)
        put('crystal', cx + 36, cy + 21)
      }
    }
    if (area === 6) {
      for (const cx of [180, 535]) {
        const vent = put('vent', cx, 648)
        vent.vent = true
        vent.cooldown = 1.6 + roll() * 2
        for (let j = -1; j < 2; j++) put('crystal', cx + j * 37, 545 - Math.abs(j) * 8)
      }
    }
    if (!start && roll() < 0.075 * this.cacheMultiplier) put('cache', 490, 365 + roll() * 65)
    if (!start) put('crystal', 95 + roll() * 125, 48)
    // Root pockets, insect chambers, rodent galleries and lizard dens.
    // Keep each nest's world position independent of worm growth and kills.
    const strata = rng(this.seed ^ Math.imul(i + 37, 0x3784a97b))
    const damp = i === 0 ? 510 : 45 + strata() * 560
    const band = (stage: number, count: number, top: number, bottom: number) => {
      const wild = i !== 0 && stage >= 4
      if (wild) count -= Math.floor(strata() * 2.7)
      const spacing = width / count
      let forest = false
      const gap = Math.floor(strata() * (count - 1))
      const weight = wild ? 0.3 + strata() * 0.43 : 0
      const spread = [0, 0, 16, 22, 32, 41][stage]
      for (let n = 0; n < count; n++) {
        const cx =
          spacing * (n + 0.5 + (roll() - 0.5) * 0.19 + weight * ((n > gap ? 1 : 0) - (n + 0.5) / count))
        const cy = top + roll() * (bottom - top)
        const colony: Colony = {
          x: left + cx,
          y: cy,
          stage,
          slots: [],
          grove: forest && wild ? undefined : grove(left + cx, stage, cy, damp),
        }
        if (colony.grove) forest = true
        const side = roll() < 0.5 ? -1 : 1
        const members = roll() < 0.6 ? 3 : 2
        for (let k = 0; k < members; k++) {
          const px = cx + (k - (members - 1) / 2) * spread
          const py = cy + (stage < 4 ? side * (k === 1 ? -1 : 1) * (7 + roll() * 4) : 0)
          const e = put(prey(stage, 0), px, py, 1, stage)
          e.colony = colony
        }
      }
    }
    band(2, 10, 74, 94)
    band(3, 8, 131, 167)
    band(4, 6, 297, 328)
    band(5, 5, 398, 434)
    band(5, 5, 556, 587)
    // Shallow burrows sit above the gaps in the first rock shelf. A
    // recently grown worm can feed here before making the crossing.
    for (const x of [30, 277, 506].map((v) => v + (strata() - 0.5) * 38)) {
      const colony: Colony = { x: left + x, y: 212 + roll() * 6, stage: 4, slots: [] }
      for (const offset of [-16, 16]) put('scorpion', x + offset, colony.y).colony = colony
    }
    // Keep matching prey on both sides of the first drilling barrier.
    for (let n = 0; n < 12; n++) {
      const x = 28 + n * 66 + roll() * 12
      put('grub', x, 626 + roll() * 12)
    }
    for (let n = 0; n < 5; n++) put('bug', 65 + n * 156, 388 + roll() * 18)
    put('spider', 260, 174)
    if (!start && area === 2) put('excavator', 630, 490)
    // Stinger burrows bridge the lizard dens and the next stratum.
    // Leave the eastern mine and launch shelter clear.
    for (const x of [105, 320, 536]) {
      const colony: Colony = { x: left + x, y: 680 + roll() * 17, stage: 6, slots: [] }
      if (x === 320) bedrock(colony, seam)
      for (const offset of [-26, 26]) put('scorpion', x + offset, colony.y, 1, 6).colony = colony
    }
    return this.restoreChunk(list)
  }

  // Every deep chunk contains a winding line of ore, food,
  // and a heavier seam hiding more valuable salvage.
  private deepChunk(col: number, row: number) {
    const roll = rng(this.seed ^ Math.imul(col, 0x9e3779b1) ^ Math.imul(row, 0x85ebca6b))
    const list: Entity[] = []
    const put = (kind: Kind, x: number, y: number, stage?: number) => {
      const e = create('d' + row + ':' + col + ':' + list.length, kind, col * width + x, row * 720 + y)
      specialize(e, roll(), stage)
      e.phase = roll() * Math.PI * 2
      list.push(e)
      return e
    }
    if (chasmSite(col, row, this.seed)) {
      for (const side of [-1, 1])
        for (const h of cliffHomes(side)) {
          const e = put('scorpion', 400 + side * span, h, arrivalAt(row * 720 + h) - 1)
          e.cliff = side
          e.variant = 'Cliff stinger'
        }
      return this.restoreChunk(list)
    }
    const temple = templeSite(col, row, this.seed)
    const pocket = layerAt(row * 720 + 360)
    const seam: Entity[] = []
    const geology = rng(this.seed ^ Math.imul(col + 11, 0x85157af5) ^ Math.imul(row, 0x9e3779b1))
    for (let n = 0; n < 3; n++) {
      const offset = 240 * n,
        vein = 60 + roll() * 435,
        h = offset + 42 + roll() * 40
      const grade = geology() * 32 - 16,
        spacing = 24 + geology() * 26
      for (let j = 0; j < (pocket === 5 ? 5 : 3); j++) {
        const mineral = put('crystal', vein + spacing * j, h + grade * (j - 1) + 10 * Math.sin(j + n))
        if (pocket === 5 && n === 1) seam.push(mineral)
      }
      skipRolls(roll, 3)
      const rock = put('rock', n % 2 ? 520 + roll() * 190 : 55 + roll() * 130, offset + 150 + geology() * 55)
      rock.r = 24 + roll() * 20
      const hazard = put(pocket === 6 || roll() < 0.24 ? 'vent' : 'mine', 350 + roll() * 90, offset + 180)
      hazard.cooldown = 2 + roll() * 3
    }
    // Separate stream keeps encounter IDs, loot and species rolls stable.
    const fault = rng(this.seed ^ Math.imul(col + 7, 0x632be5ab) ^ Math.imul(row, 0x27d4eb2d))
    // Break the shelves into pitched runs and isolated pockets. Use each individual's
    // original depth, since a single chunk may straddle a drill boundary.
    for (let lane = 0; lane < 3; lane++) {
      const offset = lane * 240 + 106
      const pitch = fault() * 110 - 55,
        crest = fault() * 6.28
      const spacing = Array.from({ length: 6 }, () => 0.5 + fault())
      // Reserve a stretch of solid rock between clusters without removing meals.
      const shelf = geology()
      spacing[Math.floor(shelf * 6)] += shelf > 0.38 ? 1.65 : 0
      const scale = width / spacing.reduce((a, b) => a + b)
      let edge = 0
      for (let n = 0; n < 6; n++) {
        const step = spacing[n] * scale
        const x = edge + step * (0.39 + roll() * 0.22)
        edge += step
        const drift =
          (shelf < 0.38 ? (n % 2 ? 52 : -52) : 0) +
          pitch * (x / width - 0.5) +
          39 * Math.sin(crest + n * 1.35) +
          38 * (roll() - 0.5)
        // Keep a pair of feeding opportunities near the safe route.
        const route = layerAt(row * 720 + offset + 6)
        const landing = row * 720 + offset + 6 - layers[route].depth < 290
        const limit = (landing && n !== 3 && n !== 5) || n === 1 || n === 4 ? 10 : 55
        const rise = lane === 1 && (pocket === 5 || pocket === 6) ? 0 : -limit
        const ceiling = pocket === 6 && lane === 0 ? Math.min(7, limit) : limit
        const y = offset + 6 + (rise === 0 && x > 370 ? 15 : clamp(drift, rise, ceiling))
        const local = arrivalAt(row * 720 + y)
        const stage = local + [-1, 0, -1, 1, 0, roll() < 0.5 ? 0 : 1][n]
        const entrance = lane === 1 && pocket === 6 && Math.abs(x - 555) < 64
        const resident = put(prey(stage, roll()), entrance ? (x < 555 ? 489 : 621) : x, y, stage)
        const prev = list.at(-2)!
        if (
          (n === 1 || n === 4) &&
          rise !== 0 &&
          fault() < (shelf < 0.38 ? 0.25 : 0.78) &&
          footing[resident.kind] &&
          footing[prev.kind] &&
          arrivalAt(prev.y) === local
        ) {
          const mid = (resident.x + prev.x) / 2
          const gap = Math.min(48, (resident.x - prev.x) * 0.34)
          resident.lane = prev.lane = {
            id: 'den:' + prev.id,
            x: mid,
            y: resident.y,
            span: gap + 85 + fault() * 37,
          }
          prev.y = prev.base = resident.y
          prev.x = prev.home = mid - gap
          resident.x = resident.home = mid + gap
        }
      }
    }
    if (roll() < (pocket === 7 ? 0.24 : 0.12) * this.cacheMultiplier) put('cache', 590 + roll() * 115, 470)
    const floor = row * 720 + 455
    const local = arrivalAt(floor)
    const machine = local < 6 ? 'spider' : local <= 7 ? 'excavator' : local <= 9 ? 'saw' : 'walker'
    put(machine, 310 + geology() * 355, 437 + geology() * 39, local + (col % 2 ? 1 : 0))
    if (layerAt(floor) === 6) put('rhino', 210, 455, local)
    if (layerAt(row * 720 + 250) === 6) {
      const den: Colony = { x: col * width + 555, y: row * 720 + 250, stage: 8, slots: [], caldera: true }
      for (const side of [-1, 1]) {
        const stinger = put('scorpion', 555 + side * 39, 250, 8)
        stinger.colony = den
        stinger.variant = 'Ember stinger'
      }
    }
    if (seam.length) {
      const den: Colony = { x: seam[2].x, y: row * 720 + 266, stage: 7, slots: [] }
      bedrock(den, seam)
      for (const side of [-1, 1]) put('scorpion', den.x - col * width + side * 28, 266, 7).colony = den
    }
    // Reserve the entire middle lane after generating the chunk, so IDs,
    // rolls and the surrounding wildlife are identical outside the hall.
    const feeding = feedingSite(col, row, this.seed)
    if (feeding)
      for (const side of [-1, 1]) {
        const e = put('scorpion', 400 + side * 148, 385, arrivalAt(row * 720 + 385) - 1)
        e.forager = true
        e.variant = 'Abyss stinger'
      }
    if (feeding || lairSite(col, row, this.seed))
      return this.restoreChunk(
        list.filter((e) => {
          const y = e.y - row * 720
          return e.forager || y < 155 || y > 545
        }),
      )
    if (temple)
      return this.restoreChunk(
        list.filter((e) => {
          const y = e.y - row * 720
          return y < 155 || y > 410
        }),
      )
    return this.restoreChunk(list)
  }

  private load(x: number, y: number) {
    const i = Math.floor(x / width)
    this.biome = biomes[zone(i)]
    const first = Math.max(0, Math.floor((y - 680) / 720)),
      last = Math.max(0, Math.floor((y + 680) / 720))
    if (i !== this.center || first !== this.first || last !== this.last) {
      this.chasms.load(first, last, i, this.seed)
      this.abyss.load(first, last, i, this.seed)
      this.ruins.load(first, last, i, this.seed)
      this.layoutDirty = true
      this.center = i
      this.first = first
      this.last = last
      const keep = new Set<string>()
      for (let row = first; row <= last; row++)
        for (let j = i - 1; j <= i + 1; j++) {
          const key = row + ':' + j
          keep.add(key)
          if (!this.chunks.has(key))
            this.chunks.set(key, row === 0 ? this.generate(j) : this.deepChunk(j, row))
        }
      for (const key of this.chunks.keys()) if (!keep.has(key)) this.chunks.delete(key)
    }
    this.entities.length = 0
    this.galleries.length = 0
    this.pockets.length = 0
    for (const chunk of this.chunks.values())
      for (const e of chunk) {
        if (e.young?.birth === Infinity && !e.dead && Math.abs(e.x - x) < 310 && Math.abs(e.y - y) < 190)
          this.ecology.incubate(e, this.clock)
        if (!e.cliff && !e.forager && e.base! > 0 && footing[e.kind] && !this.launchClearance.has(e.id))
          this.galleries.push(e)
        if (e.colony && tiny(e.kind)) this.pockets.push(e)
        if (
          e.dead &&
          !this.alarm &&
          !this.activeGuardian &&
          !(e.colony && this.foodChain.claimed(e.colony))
        ) {
          const wrecked = this.damage.get(e)?.wrecked
          if (wrecked === undefined || this.clock >= wrecked + 70) this.ecology.revisit(e, this.clock, x, y)
        }
        if (
          e.dead ||
          (e.stage !== undefined && e.stage < this.rank - 2) ||
          Math.abs((e.kind === 'crystal' ? e.base! : e.y) - y) > 730 ||
          (e.colony &&
            !this.damage.needsWork(e) &&
            (Math.abs((e.refuge || e.escape || e.activity ? e.x : e.home!) - x) > 280 ||
              Math.abs(e.base! - y) > 340)) ||
          (tiny(e.kind) && Math.abs(e.x - x) > 340)
        )
          continue
        if (e.kind === 'mine' && e.y < 100 && this.clock < 45) continue
        this.entities.push(e)
      }
    this.plankton(x, y)
    if (this.activeGuardian && !this.activeGuardian.dead) this.entities.push(this.activeGuardian)
    for (const e of this.actors) {
      if (e.dead || (e.stage !== undefined && e.stage < this.rank - 2 && !e.boss)) continue
      this.entities.push(e)
    }
    for (let col = i - 1; col <= i + 1; col++) {
      const lanes = this.lanes.get(col)
      if (lanes) for (const e of lanes) this.galleries.push(e)
    }
    if (this.layoutDirty) {
      fitRooms(this.galleries)
      const unique = new Set<Chamber>()
      this.rooms = this.galleries.filter((e) => {
        if (!e.chamber || unique.has(e.chamber)) return false
        unique.add(e.chamber)
        return true
      })
      this.links = networks(this.rooms)
      this.calderas = this.galleries.filter((e) => e.colony?.caldera && e.colony.slots[0] === e.id)
      this.outcrops = []
      for (const chunk of this.chunks.values())
        for (const ore of chunk) {
          if (ore.kind !== 'crystal') continue
          if (ore.seam) {
            this.outcrops.push(ore)
            continue
          }
          // Keep ordinary deposits embedded even where a gallery crosses a vein.
          for (const site of this.galleries) {
            if (Math.abs(ore.x - center(site)) > gallerySpan(site)) continue
            const floor = galleryFloor(site)
            if (
              ore.base! <= floor &&
              ore.base! >= floor - gallerySpan(site) * (site.chamber?.height ?? 1) * 0.46
            ) {
              ore.y = floor - ore.r
              break
            }
          }
        }
      this.forests = this.galleries.filter((e) => e.colony?.grove && e.colony.slots[0] === e.id)
      this.layoutDirty = false
    }
  }

  caveFloor(x: number, y: number, size: number) {
    let floor = Infinity
    for (const link of this.links) {
      const bottom = linkFloor(link, x, y, size)
      if (bottom !== undefined) floor = Math.min(floor, bottom)
    }
    for (const f of this.abyss.feeders) if (f.inside(x, y)) floor = f.floor
    for (const a of this.abyss.active) if (a.inside(x, y)) floor = a.floor
    for (const hall of this.ruins.active) if (hall.inside(x, y)) floor = hall.floor
    for (const e of this.galleries) {
      const bottom = galleryFloor(e)
      if (bottom < y || bottom >= floor) continue
      const span = gallerySpan(e)
      const u = (x - ((e.colony ?? e.lane)?.x ?? e.home!)) / span
      if (Math.abs(u) > 0.94) continue
      // The vault narrows at the entrances. Large rigs still bore through
      // the surrounding rock when the opening cannot fit their diameter.
      const height = span * (e.chamber?.height ?? 1) * (roofHeight(u) + this.damage.breach(e, u, this.clock))
      const rise = this.damage.rise(e, x, this.clock)
      if (height - rise >= 32 * size && bottom - y < height) floor = bottom - rise
    }
    return floor === Infinity ? undefined : floor
  }

  blocked(x: number, y: number, boost: boolean, power: number) {
    // Older callers supplied a 1..6 tier; modern callers already include boost in power.
    const available = power >= 1 && power <= 6 ? layers[power - 1 + Number(boost)].power * 1.2 : power
    return this.entities.some(
      (e) =>
        e.kind === 'rock' &&
        !e.dead &&
        (e.power ?? 0) > available &&
        (e.x - x) ** 2 + (e.y - y) ** 2 < (e.r + 10) ** 2,
    )
  }

  hurt(e: Entity) {
    if (e.dead || (e.guard ?? 0) > this.clock) return false
    if (--e.hp > 0) {
      e.guard = this.clock + 1
      e.vx = -(e.vx || 100)
      if (e.kind === 'mole') e.vy = -((e.vy ?? 0) + 40)
      if (this.targets.includes(e)) this.track()
      return false
    }
    e.dead = true
    e.job = undefined
    this.stripped.delete(e.id)
    if (e.escape) e.escape.end = this.clock
    if (!e.id.startsWith('@')) {
      if (e.colony || ['scorpion', 'grub', 'bug', 'crab', 'rhino'].includes(e.kind))
        this.ecology.vacate(e, this.clock)
      else this.removed.add(e.id)
    }
    if (e.boss) this.calmUntil = this.clock + 25
    if (this.targets.includes(e)) this.track()
    return true
  }

  private spawn(kind: Kind, x: number, y?: number, tier = 1, stage?: number, formRoll?: number) {
    const e = create('@' + this.serial++, kind, x, y, tier)
    specialize(e, formRoll ?? rng(this.seed ^ Math.imul(this.serial, 0x85ebca6b))(), stage)
    if (y === undefined) e.base = e.y = -e.r
    if (footing[kind] && e.base! > 0) {
      const col = Math.floor(x / width)
      const lanes = this.lanes.get(col) ?? []
      lanes.push(e)
      this.lanes.set(col, lanes)
      this.layoutDirty = true
    }
    this.actors.push(e)
    return e
  }
  // A staggered clutch leads from the last cell meal to the resident nests.
  revealLarva(x: number, y: number) {
    if (y < -10 || y > 600) return
    for (const [ahead, drop] of [
      [10, 13],
      [25, 19],
      [38, 11],
      [53, 23],
      [70, 16],
      [90, 22],
      [113, 14],
      [136, 19],
      [158, 16],
      [180, 21],
      [204, 18],
    ]) {
      const px = x + this.dir * ahead,
        py = Math.max(8, y + (y > 555 ? -drop : drop))
      if (this.entities.some((e) => !e.dead && e.kind === 'grub' && Math.hypot(e.x - px, e.y - py) < 8))
        continue
      const larva = this.spawn('grub', px, py)
      larva.life = 25
    }
  }

  // A single group arrives ahead of the second phase. Do not edit the
  // residents or introduce overlevelled prey in an earlier biome.
  private migrate(x: number, y: number) {
    if (!this.late || this.packStage >= this.rank || y < 0) return
    const local = arrivalAt(y)
    if (this.rank < local - 1 || this.rank > local + 1) return
    const roll = rng(this.seed ^ Math.imul(this.rank, 0xc2b2ae35))
    const spacing = this.rank === 1 ? 12 : this.rank <= 3 ? 32 : this.rank <= 6 ? 65 : 115
    const index = layerAt(y)
    const lane = clamp(
      y + spacing * 0.6,
      layers[index].depth + 20,
      (layers[index + 1]?.depth ?? Infinity) - 25,
    )
    const room = { x: x + this.dir * 5 * spacing, y: lane, span: spacing * 1.5 }
    if (this.rank >= 4) {
      // Prefer a free shelf for a migrating pack over painting a second
      // chamber on top of a permanent habitat.
      const nearby = this.galleries.filter(
        (e) => Math.abs(center(e) - room.x) < gallerySpan(e) + room.span + 4,
      )
      let best = -Infinity
      for (let offset = -185; offset <= 185; offset += 5) {
        const floor = lane + offset + 10
        if (layerAt(floor - 10) !== index || floor < 35) continue
        let clearance = 1
        for (const e of nearby) {
          const dy = floor - galleryFloor(e)
          const gap =
            dy > 0 ? 0.58 * room.span + 0.21 * gallerySpan(e) : 0.21 * room.span + 0.58 * gallerySpan(e)
          clearance = Math.min(clearance, (Math.abs(dy) - 3) / gap)
        }
        const score = clearance - Math.abs(offset) * 0.001
        if (score > best) {
          best = score
          room.y = floor - 10
        }
      }
    }
    for (let n = 0; n < 3; n++) {
      const px = x + this.dir * (4 + n) * spacing
      if (this.blocked(px, room.y, false, layers[index].power)) continue
      const e = this.spawn(prey(this.rank, roll()), px, room.y, 1, this.rank, 0.5 + roll() * 0.5)
      e.phase = roll() * Math.PI * 2
      if (footing[e.kind]) e.lane = room
      e.latePack = true
      e.life = 45
      this.packStage = this.rank
    }
    assignChambers(
      this.actors.filter((e) => e.lane === room),
      this.seed ^ this.rank,
    )
  }

  private track() {
    const next = this.targets.find((e) => !e.dead)
    if (!next) {
      this.targets = []
      this.event = ''
      this.goal = null
      return
    }
    this.goal = { x: next.x, y: next.y }
    const labels: Partial<Record<Kind, string>> = {
      crystal: 'Crystal rush',
      truck: 'Fuel convoy',
      train: 'Metro heist',
    }
    this.event =
      (next.boss ?? labels[next.kind]) +
      ' · ' +
      (next.boss ? next.hp + ' HP' : this.targets.filter((e) => e.dead).length + '/' + this.targets.length)
  }
  private encounter(x: number, y: number) {
    const side = this.dir
    const type = this.wave < 4 ? this.wave : Math.floor(this.wave / 2 - 2) % 3
    this.wave++
    const boss =
      this.wave === 4
        ? 'Iron Mole'
        : this.wave > 4 && this.wave % 2 === 0
          ? ['Iron Mole', 'Flying Fortress', 'Armored Express'][(this.wave / 2 - 2) % 3]
          : undefined
    this.nextEvent = this.clock + 65
    this.expires = this.clock + (boss ? 55 : 32)
    const index = layerAt(y)
    const rushDepth =
      index === 0 ? 88 : clamp(y, layers[index].depth + 28, (layers[index + 1]?.depth ?? Infinity) - 28)
    if (y >= 710) {
      if (boss) {
        const e = this.spawn('mole', x + side * 490, y + 48, 1, Math.max(7, arrivalAt(y) + 1))
        e.boss = 'Iron Mole'
        e.hp = 4
        this.targets.push(e)
      } else {
        for (let j = 0; j < 7; j++)
          this.targets.push(
            this.spawn('crystal', x + side * (490 + 34 * j), rushDepth + Math.sin(j) * (index ? 18 : 6)),
          )
      }
      return
    }
    if (boss) {
      const offset = x + side * 490
      const e =
        boss === 'Iron Mole'
          ? this.spawn('mole', offset, 248)
          : boss === 'Flying Fortress'
            ? this.spawn('heli', offset, -110, 2)
            : this.spawn('train', offset, 350, 2)
      e.boss = boss
      e.r = e.kind === 'mole' ? 28 : 34
      e.hp = Math.min(6, 3 + Math.floor((this.wave - 4) / 4))
      e.vx = e.kind === 'train' ? side * 105 : -side * 112
      this.targets.push(e)
      return
    }
    const total = [7, 3, 4][type]
    for (let n = 0; n < total; n++) {
      const a = x + side * (490 + n * [36, 100, 55][type])
      const e =
        type === 0
          ? this.spawn('crystal', a, rushDepth + (index ? 14 : 6) * Math.sin(n))
          : type === 1
            ? this.spawn('truck', a)
            : this.spawn('train', a, 350)
      e.vx = side * [0, 55, 91][type]
      this.targets.push(e)
    }
  }

  private fire(e: Entity, dt: number, x: number, y: number) {
    const dx = x - e.x,
      dy = y - e.y,
      d = Math.hypot(dx, dy)
    // Surface weapons cannot track a microscopic worm through solid ground.
    const ready = d < 465 && (e.base! < 0 ? y < 12 : Math.abs(dy) < 175)
    e.cooldown = ready ? (e.cooldown ?? 2.3) - dt : 1.75
    e.warn = clamp(1 - e.cooldown, 0, 1)
    if (e.cooldown > 0 || d < 55) return
    const shot = this.spawn('shot', e.x, e.y)
    shot.vx = (dx * 235) / d
    shot.vy = (dy * 235) / d
    shot.life = 2
    e.cooldown = e.boss ? 2.1 : 4.3 - this.threat * 0.35
    e.warn = 0
  }
  private crossing(x: number, y: number) {
    const t = this.titan
    const volcanic = layerAt(y) === 6 || (layerAt(y) === 8 && arrivalAt(y) % 2 === 1)
    if (
      t &&
      (t.dead ||
        (t.kind === 'colossus') !== volcanic ||
        y < 1300 ||
        Math.abs(t.y - y) > 650 ||
        Math.abs(t.x - x) > 1600)
    ) {
      t.dead = true
      this.titan = undefined
      this.nextTitan = this.clock + (t.hp <= 0 ? 42 : 16)
    }
    if (this.chasms.near(x, y, 120) || this.abyss.near(x, y) || this.abyss.feeders.some((f) => f.near(x, y)))
      return
    if (this.titan || this.clock < this.nextTitan || y < 1300) return
    const borer = !volcanic
    const e = this.spawn(
      borer ? 'centipede' : 'colossus',
      x + this.dir * 570,
      y,
      1,
      Math.max(borer ? 11 : 12, arrivalAt(y) + 2),
    )
    // The largest crossings span more than a full late-game body.
    if (layerAt(y) === 8) {
      const size = 1 + Math.min(0.95, (arrivalAt(y) - 9) * 0.1)
      e.size = (e.size ?? 1) * size
      e.r *= size
    }
    if (e.stage! < this.rank - 2) {
      e.dead = true
      this.nextTitan = this.clock + 8
      return
    }
    e.vx = -this.dir * (borer ? 104 : 80) * traitsOf(e).pace
    e.hp = 3
    e.cooldown = 2.4
    e.life = 50
    this.titan = e
  }
  step(dt: number, x: number, y: number, time: number, score: number, vibration = 0) {
    this.clock = time
    if (Math.abs(x - this.lastX) > 0.01) this.dir = Math.sign(x - this.lastX)
    this.lastX = x
    this.threat =
      time < this.calmUntil ? 1 : 1 + Math.min(4, Math.floor(time / 75 + Math.min(1, score / 5000)))
    if (time >= this.expires) for (const e of this.targets) e.dead = true
    if (time >= this.nextEvent) {
      this.targets = []
      this.encounter(x, y)
    }
    if (time >= this.nextPatrol && time >= this.calmUntil && y < 710) {
      const kind = this.threat >= 2 && this.patrols % 2 ? 'heli' : 'tank'
      this.patrols++
      const tier = kind === 'heli' ? 1 : Math.max(2, this.threat)
      const e = this.spawn(kind, x + this.dir * 485, kind === 'heli' ? -133 : undefined, tier)
      if (kind === 'tank') {
        e.r += 3 * (tier - 2)
        e.base = e.y = -e.r
      }
      e.life = 25
      this.nextPatrol = time + 29 - 3 * this.threat
    }
    if (y < 710 && zone(Math.floor(x / width)) === 4 && time >= this.nextMetro) {
      for (let i = 0; i < 4; i++) {
        const car = this.spawn('train', x + this.dir * (560 + i * 55), 350)
        car.vx = -this.dir * 125
        car.life = 12
      }
      this.nextMetro = time + 14
    }
    this.crossing(x, y)
    this.migrate(x, y)
    this.actors = this.actors.filter(
      (e) =>
        !e.dead &&
        !(e.stage !== undefined && e.stage < this.rank - 2 && !e.boss) &&
        !(e.kind === 'train' && e.life !== undefined && Math.abs(e.x - x) > 2200),
    )
    this.load(x, y)
    for (const den of this.calderas) {
      const room = this.damage.get(den)
      if (room?.lava) room.lava.advance(room, time)
    }
    care(this.galleries, time)
    this.foodChain.step(this, time, dt, x, y)
    for (const e of this.entities) {
      if (e.dead || e.activity || e === this.activeGuardian) continue
      const dx = x - e.x,
        dy = y - e.y,
        dist = Math.hypot(dx, dy)
      const phase = e.phase ?? 0
      if (e.life !== undefined && (e.life -= dt) <= 0) {
        e.dead = true
        continue
      }
      if (e.young && e.young.age < 0) {
        e.vx = 0
        continue
      }
      if (e.cliff) {
        const side = e.cliff
        const danger = this.chasms
          .near(e.x, e.y, 12)
          ?.shelves.some((s) => s.side === -side && s.y < e.base! && Math.abs(s.breakAt - time) < 1.25)
        const offset = danger
          ? -42
          : dist < 135
            ? y > e.base!
              ? -42
              : 42
            : 32 * Math.sin(time * 1.6 + phase)
        const speed = (e.base! + offset - e.y) * 3
        e.x = e.home!
        e.y += speed * dt
        e.vy = speed
        continue
      }
      if (e.forager) {
        if (!e.caught) {
          if (e.y < e.base!) {
            e.vy = (e.vy ?? 0) + 325 * dt
            e.y = Math.min(e.base!, e.y + e.vy * dt)
          } else {
            e.y = e.base!
            e.vy = 0
            e.vx = (e.home! + 32 * Math.sin(time * 2.1 + phase) - e.x) * 3.2
            e.x += e.vx * dt
          }
        }
        continue
      }
      if (e.colony?.caldera && !e.escape && !e.refuge && seekRim(e, this.damage.get(e), time, dt)) continue
      if (e.refuge) {
        shelter(e, x, y, time, dt)
        continue
      }
      if (e.escape) {
        runEscape(e, time)
        continue
      }
      // Keep magnets and knockback from leaving grounded targets suspended.
      if (
        footing[e.kind] ||
        e.kind === 'goat' ||
        e.kind === 'truck' ||
        e.kind === 'train' ||
        e.kind === 'tank' ||
        e.kind === 'factory'
      )
        e.y += (e.base! - e.y) * dt * 2
      if ((e.stunnedUntil ?? 0) > time) continue
      const traits = traitsOf(e)
      if (giant(e.kind) || e.kind === 'mole') {
        const trail = (e.burrow ??= [])
        const last = trail.at(-1),
          step = e.kind === 'mole' ? 8 : 28
        const d = last ? Math.hypot(last.x - e.x, last.y - e.y) : 0
        if (d > step * 5) trail.length = 0
        if (!last || d >= step) {
          trail.push({ x: e.x, y: e.y })
          if (trail.length > 19) trail.shift()
        }
      }
      if (giant(e.kind)) {
        e.cooldown = Math.max(0, e.cooldown! - dt)
        if (!e.cooldown) {
          e.x += e.vx! * dt
          e.y = e.base! + 12 * Math.sin(time * 1.6)
          if (Math.abs(e.x - x) > 640 * Math.max(1, e.size ?? 1) && (e.x - x) * e.vx! > 0) {
            e.vx = -e.vx!
            e.burrow = []
            e.base = y
            e.y = y
            e.cooldown = 2.4
          }
        }
        continue
      }
      if (e.colony && footing[e.kind] && this.damage.unstable(e, time)) {
        e.job = undefined
        e.arriving = false
        if (evacuate(e, time, dt, this.galleries, this.damage)) continue
      }
      if (e.arriving) {
        const d = e.home! - e.x
        const speed = tiny(e.kind) ? 8 : 19
        e.vx = clamp(d * 3, -speed, speed)
        e.x += e.vx * dt
        if (Math.abs(d) < 1 || this.alarm || this.activeGuardian) e.arriving = false
        continue
      }
      // A disturbed gallery empties towards its outer edges. Stay inside
      // the excavated span so the retreat never leaves feet hanging in rock.
      if (
        (this.alarm || this.activeGuardian) &&
        dist < 320 &&
        (e.kind === 'grub' ||
          e.kind === 'bug' ||
          e.kind === 'scorpion' ||
          e.kind === 'crab' ||
          e.kind === 'rhino')
      ) {
        e.reaction = undefined
        const escape = tiny(e.kind) ? 14 : 38
        const threatX = this.activeGuardian?.x ?? x
        const destination = e.home! + (e.home! >= threatX ? escape : -escape)
        e.vx = (destination - e.x) * 5
        e.x += e.vx * Math.min(dt, 0.2)
        continue
      }
      if (e.colony) {
        if (react(e, x, y, time, dt, this.rank, vibration, this.galleries, this.damage)) {
          e.job = undefined
          continue
        }
        if (
          dt > 0 &&
          !this.alarm &&
          !this.activeGuardian &&
          rebuild(e, time, dt, this.damage, this.galleries)
        )
          continue
        const stage = e.stage!
        const reach = 6 * (stage - 1)
        const t = time * traits.pace + phase
        const target = e.young
          ? e.home! + Math.min(17, e.young.age * 6) * Math.sin(t * 2.35)
          : e.home! + (e.colony.grove ? Math.sign(e.colony.x - e.home!) * 8 : 0) + reach * 0.32 * Math.sin(t)
        const speed = reach * 1.35 * traits.pace
        e.vx = clamp((target - e.x) * 2.8, -speed, speed)
        e.x += e.vx * dt
        if (!footing[e.kind]) {
          const lift = Math.sin(t * 1.6) * 2.5
          e.y += (e.base! + lift - e.y) * Math.min(1, dt * 2)
        }
        continue
      }
      if (tiny(e.kind) && e.id.startsWith('@')) {
        e.y = e.base! + Math.sin(time * 2 * traits.pace + phase) * (e.kind === 'cell' ? 0.65 : 1.8)
        continue
      }
      const spec = species(e.kind)
      if (spec) {
        const air = e.kind === 'scout' || e.kind === 'hover'
        const pace = (air ? 1.8 : spec.power ? 0.54 : 1.04) * traits.pace
        const reach = e.kind === 'grub' ? 6 : air ? 70 : 38
        const offset =
          traits.behavior === 'skittish' && dist < 90
            ? -Math.sign(dx)
            : traits.behavior === 'ambush' && dist < 110
              ? Math.sign(dx)
              : traits.behavior === 'guard'
                ? 0.3 * Math.sin(time * pace + phase)
                : Math.sin(time * pace + phase)
        e.vx = (e.home! + reach * offset - e.x) * 2
        e.x += e.vx * dt
        if (!footing[e.kind])
          e.y +=
            (e.base! + (air ? 17 : e.kind === 'grub' ? 2 : 0) * Math.sin(time * 3 + phase) - e.y) * dt * 2
        if (e.kind === 'hover' || e.kind === 'walker') this.fire(e, dt, x, y)
        continue
      }
      switch (e.kind) {
        case 'goat':
          e.vx =
            dist < (this.rank <= 2 ? 56 : 135)
              ? -Math.sign(dx) * (this.rank <= 2 ? 28 : 46)
              : clamp((e.home! - e.x) * 0.8, -18, 18)
          e.x = clamp(e.x + e.vx * traits.pace * dt, e.home! - 95, e.home! + 95)
          break
        case 'bird':
        case 'bug': {
          // Follow the animation target softly so the intake can pull prey off course.
          const follow = 1 - Math.exp(-3 * dt)
          e.vx =
            (e.home! +
              (e.kind === 'bug' ? 7 : 22) * Math.sin(time * 1.6 * traits.pace + phase * 0.21) -
              e.x) *
            3
          e.x += (e.vx * follow) / 3
          e.y += (e.base! + 8 * Math.sin(time * 2.7 + phase) - e.y) * follow
          break
        }
        case 'mine':
          if (e.y >= 1000 && dist < 235) {
            e.cooldown = (e.cooldown ?? 3) - dt
            e.warn = clamp(1 - e.cooldown, 0, 1)
            if (e.warn > 0 && !e.aim) {
              const length = Math.max(1, dist)
              e.aim = { x: dx / length, y: dy / length }
            }
            if (e.cooldown <= 0 && e.aim) {
              const shot = this.spawn('shot', e.x, e.y)
              shot.vx = e.aim.x * 180
              shot.vy = e.aim.y * 180
              e.warn = 0
              e.aim = undefined
              shot.life = 1.6
              e.cooldown = 4
            }
          } else if (e.aim) {
            e.warn = 0
            e.aim = undefined
            e.cooldown = 3
          }
          break
        case 'vent':
          if (dist > 400) break
          e.cooldown = e.cooldown! - dt
          e.warn = clamp(1 - e.cooldown, 0, 1)
          if (e.cooldown <= 0) {
            for (const vx of [-44, 0, 44]) {
              const ember = this.spawn('shot', e.x, e.y - 16)
              ember.vx = vx
              ember.vy = -210
              ember.life = 3.35
            }
            e.cooldown = 4.6
          }
          break
        case 'tank':
        case 'heli':
          if ((e.guard ?? 0) <= time) e.vx = e.boss ? clamp(dx, -190, 190) : clamp(dx * 0.75, -92, 92)
          e.x += e.vx! * traits.pace * dt
          if (e.kind === 'heli') e.y = e.base! + (e.boss ? 50 : 20) * Math.sin(time)
          this.fire(e, dt, x, y)
          break
        case 'mole':
          // At the first event the worm can still be several sizes smaller.
          // Commit to one pass, then let it get clear before tracking again.
          if (e.boss && this.rank < 7 && (e.guard ?? 0) <= time) {
            if (e.chargeLane) {
              const lane = e.chargeLane
              if (time >= lane.start + 0.85) {
                e.chargeLane = undefined
                e.cooldown = 2.2
              } else if (time >= lane.start) {
                e.x += e.vx! * dt
                e.y = Math.max(28, e.y + e.vy! * dt)
              }
              break
            }
            if ((e.cooldown ?? 0) > 0) {
              e.cooldown! -= dt
              break
            }
            if (dist < 115) {
              const angle = Math.atan2(dy, dx)
              e.vx = 235 * Math.cos(angle)
              e.vy = 235 * Math.sin(angle)
              e.chargeLane = { x: e.x + e.vx * 0.85, y: Math.max(28, e.y + e.vy * 0.85), start: time + 1.15 }
              break
            }
          } else e.chargeLane = undefined
          if ((e.guard ?? 0) <= time) {
            const pursuit = (dist > 430 ? 225 : 120) * traits.pace
            const angle = Math.atan2(Math.max(28, y) - e.y, dx)
            e.vx = (e.vx ?? 0) + (pursuit * Math.cos(angle) - (e.vx ?? 0)) * dt * 3
            e.vy = (e.vy ?? 0) + (pursuit * Math.sin(angle) - (e.vy ?? 0)) * dt * 3
          }
          e.x += e.vx! * dt
          e.y = Math.max(28, e.y + e.vy! * dt)
          break
        case 'shot':
        case 'train':
        case 'truck':
          if (e.kind === 'train' && e.boss) {
            if (Math.abs(dx) > 610) e.vx = Math.sign(dx) * 150
            this.fire(e, dt, x, y)
          }
          e.x += (e.vx ?? 0) * dt * (e.kind === 'truck' ? traits.pace : 1)
          e.y += (e.vy ?? 0) * dt
          // The organism's outer wall intercepts missiles fired through the rock.
          if (
            e.kind === 'shot' &&
            this.abyss.feeders.some(
              (f) =>
                f.near(e.x, e.y) && Math.abs(e.x - f.x) < 360 && e.y >= f.floor - 180 && e.y <= f.floor + 26,
            )
          )
            e.dead = true
          break
      }
    }
    if (this.targets.length) this.track()
  }
}
