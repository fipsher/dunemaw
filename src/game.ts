import { DigTracks } from './tracks.ts'
import { Discoveries } from './discoveries.ts'
import { Materials } from './materials.ts'
import { lavaStep } from './volcano.ts'
import { advanceSeams, armored, fracture, type Fracture } from './minerals.ts'
import { spores, clearSpores } from './forest.ts'
import { giant, tiny, species, anatomy } from './frontier.ts'
import { Predators } from './predators.ts'
import { meal, portion } from './metabolism.ts'
import { Territory } from './territory.ts'
import {
  stages,
  segmentCount,
  stageFor,
  requiredSize,
  stageAt,
  growthProgress,
  encounter,
  visibleAt,
  weakPoint,
} from './growth.ts'
import { Drive } from './drive.ts'
import { Motion } from './motion.ts'
import { World, type Entity, type Kind } from './world.ts'
import { awardXP, blueprints, machineStats, persist, runGoal, save, syncSalvage } from './profile.ts'
import { layers, layerAt } from './depth.ts'
import { drop, lootOptions, type Item } from './gear.ts'
export { save, load, persist, buy, parts, blueprints } from './profile.ts'
export const cards = [
  ['Overdrive', '+15% cruising speed', 'boost'],
  ['Pivot joints', '+20% turning speed', 'turn'],
  ['Wide bore', '+30% intake and bite range', 'gear'],
  ['Magnetic coils', '+35 m pickup range', 'magnet'],
  ['Fuel cells', '+30% energy from living prey', 'bolt'],
  ['Steel shell', 'Add and fill one plate (max 3)', 'shield'],
  ['Recycler', 'Recover 8 energy per machine', 'tool'],
  ['Aftershock', '+40 m pulse radius', 'blast'],
  ['Ram', 'Double crushing power while cruising', 'shield'],
  ['Vortex', 'Pull in targets from 100 m away', 'magnet'],
  ['Quake', 'Blast a crater when you land', 'blast'],
  ['Predator', '+20% speed and tighter turns', 'boost'],
  ['Excavator', 'Double crystal yield below 300 m', 'tool'],
  ['Diamond bit', '+50% drilling power', 'gear'],
  ['Jaw pistons', '+40% crushing power', 'tool'],
  ['Detonator', 'Every fifth kill triggers a blast', 'blast'],
  ['Vacuum bomb', 'Exploding meals pull prey inward', 'magnet'],
  ['Thermal loop', 'Recover 18 energy/s near vents', 'bolt'],
  ['Afterburn', 'Boost leaves a trail of fire', 'boost'],
] as const
export type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  color: string
  life: number
  s: number
}
export type Control = { x: number; y: number; boost: boolean }
const food = new Set<Kind>([
  'goat',
  'bird',
  'bug',
  'grub',
  'boar',
  'crab',
  'rhino',
  'centipede',
  'colossus',
  'scorpion',
])
export function isOrganic(o: Entity) {
  return o.kind === 'cell' || food.has(o.kind)
}
// Stable across chunk eviction, independent of the loot and world RNG.
export function isRemedy(o: Entity) {
  if (!food.has(o.kind) || o.starter || o.boss || o.id.startsWith('@') || giant(o.kind)) return false
  let h = 17
  for (let i = 0; i < o.id.length; i++) h = (Math.imul(h, 31) + o.id.charCodeAt(i)) >>> 0
  return h % 41 === 0
}
const hazards = new Set<Kind>(['shot', 'mine'])
const machines = new Set<Kind>([
  'scout',
  'truck',
  'heli',
  'train',
  'tank',
  'factory',
  'mole',
  'spider',
  'hover',
  'walker',
  'saw',
  'excavator',
])
const pickups = new Set<Kind>(['cache', 'crystal'])
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y)
export const abilities: Record<string, string> = {
  pulse: 'Pulse',
  D12: 'Ram',
  E12: 'Overclock',
  X7: 'Scan',
  X10: 'Charge',
  D18: 'Eater',
  X18: 'Breaker',
}
const cds: Record<string, number> = { pulse: 10, D12: 18, E12: 30, X7: 30, X10: 25, D18: 120, X18: 120 }
export class Game {
  m = new Motion()
  world: World
  readonly discoveries = new Discoveries()
  predators: Predators
  stats = machineStats()
  gear = this.stats.gear
  build = save.builds[save.active]
  t = (id: string) => this.build.ranks[id] ?? 0
  time = 0
  energy = this.stats.energy
  hunger = 100
  tremor?: { x: number; y: number; r: number; until: number; angle: number; length: number; lead: number }
  private nextTremor = 0
  readonly territories = layers.map((_, i) => new Territory(i))
  private readonly startLayer = save.station
  get territory() {
    return this.territories[this.layerIndex]
  }
  get disturbance() {
    return this.territory.level
  }
  get pursuit() {
    return this.territory.pursuit
  }
  maxHealth = this.stats.health
  health = this.maxHealth
  maxArmor = this.stats.armor
  armor = this.maxArmor
  fragments: Fracture[] = []
  inForest = false
  score = 0
  kills = 0
  gems = 0
  level = 1
  scrap = 0
  combo = 0
  window = 0
  frenzy = 0
  immune = 0
  flash = 0
  readonly drive = new Drive()
  shake = 0
  moltAt = -Infinity
  message = ''
  messageFor = 0
  draft: number[] = []
  mods: number[] = cards.map(() => 0)
  nextDraft = 60
  charge = 0
  particles: Particle[] = []
  readonly materials = new Materials()
  tracks = new DigTracks()
  trails = new Map<number, Float32Array[]>()
  private lastX = 0
  private lastY = 40
  popups: { x: number; y: number; msg: string; life: number }[] = []
  explosions: { x: number; y: number; life: number }[] = []
  shards: Particle[] = []
  private end = false
  private random: number
  private damageByTarget = new WeakMap<Entity, number>()
  private attackClock = new WeakMap<Entity, number>()
  private oldTunnels = new Map<string, number>()
  inTunnel = false
  private jumpHeight = 0
  private dive = 0
  private diveFuel = 0
  private nextDive = 60
  private shield = 0
  repairScrap = 0
  private exposure = 0
  private serviced = (1 << (this.startLayer + 1)) - 1
  lastHarm = ''
  private recentHit = 0
  private lastDamage = ''
  private resistUntil = 0
  private usedReserve = false
  private usedFailsafe = false
  private rechargeAt = 0
  private boostCredit = 0
  private boostExtra = 0
  private stackUntil = 0
  private blood = 0
  private chainUntil = 0
  private chainCount = 0
  private boss = ''
  private frenzyUntil = 0
  private resetAt = 0
  private spentBoost = 0
  private lastHeat = false
  private heatCD = 0
  private heatShield = 0
  private excess = 0
  private layerTime = 0
  private resonance = 0
  private resonanceUntil = 0
  private recent: number[] = []
  private perfectCooldown = 0
  perfect = 0
  private noDrain = 0
  private singularity = 30
  private pull = 0
  private minerals = 0
  private nextArmor = 5
  private nextDrone = 10
  private breach = new Set<string>()
  private lastBlock = 0
  private layerIndex = 0
  deep = 0
  wormXP = 0
  credits = 0
  startLevel = save.level
  rewards: Item[] = []
  salvaged = 0
  cooldowns: Record<string, number> = {}
  timer: Record<string, number> = {}
  drones: { x: number; y: number; returns: number }[] = []
  ring = { x: 0, y: 0, r: 0, t: 1 }
  constructor(seed: number) {
    this.predators = new Predators(seed)
    this.random = seed
    this.world = new World(seed, this.t('X12') / 6)
    this.layerIndex = save.station
    this.lastY = layers[save.station].depth + (save.station ? 28 : 40)
    this.m.teleport(0, this.lastY)
    this.m.speed = this.m.vx = 15
    this.deep = this.lastY
    this.drones = Array.from({ length: this.t('E15') }, () => ({ x: 0, y: this.lastY, returns: 0 }))
    this.mass = stageFor(this.startLayer + 1).mass
    this.bodyScale = this.naturalSize
    this.world.rank = this.rank
    this.world.nest(this.lastY)
    this.world.step(0, 0, this.lastY, 0, 0)
  }
  get goal() {
    return runGoal(this.level)
  }
  abyssFocus = 0
  encounterView = 0
  mass = 0
  private bodyScale: number = stages[0].scale
  get rank() {
    return stageAt(this.mass)
  }
  get segments() {
    return segmentCount(this.rank)
  }
  get progress() {
    return growthProgress(this.mass, this.rank)
  }
  private feed(o: Entity, machine: boolean) {
    const rank = this.rank,
      late = this.progress >= 0.5
    const reward = meal(rank, requiredSize(o), machine)
    // Cells remain edible during the transition. Hunting larvae is still
    // the fastest route through the second size.
    if (rank === 2 && o.kind === 'cell') {
      reward.food *= 0.34
      reward.mass *= 0.15
    }
    if (o.colony) {
      const share = portion(requiredSize(o), o.form)
      reward.food *= share * (rank === 3 ? 1 : 0.8)
      reward.mass *= share * (rank === 5 ? 0.48 : 0.6)
      reward.energy *= share
    }
    this.hunger = Math.min(100, this.hunger + reward.food * (o.latePack ? 1.5 : 1))
    if (!machine && reward.energy > 0) {
      // Scale cooldown recovery with meal size so a swarm of tiny prey
      // cannot refresh abilities faster than an equivalent large meal.
      const coolant = this.t('E13')
      if (coolant) this.resetCD(1 - 0.005 * coolant * reward.energy)
      if (this.energy < this.stats.energy * 0.3) reward.energy *= 1 + 0.15 * this.t('E3')
      if (o.y > 100) reward.energy *= 1 + 0.1 * this.t('X5')
      reward.energy *= 1 + this.mods[4] * 0.3
    }
    this.fuel(reward.energy)
    // A matched hunt offsets about six seconds of pressure at this depth.
    if (!machine && this.layerIndex >= 2 && requiredSize(o) >= rank) this.repair(0.25 * (this.layerIndex - 1))
    this.mass += reward.mass * 100
    if (Math.abs(this.mass - Math.round(this.mass)) < 1e-8) this.mass = Math.round(this.mass)
    if (this.rank > rank) {
      this.moltAt = this.time
      if (this.rank === 2) this.world.revealLarva(this.m.x, this.m.y)
      this.msg(
        this.rank === 2 ? 'Size 2 · Hunt the larvae' : 'Size ' + this.rank + ' · ' + stageFor(this.rank).prey,
      )
      this.burst(this.m.x, this.m.y, '#78ffc9', 12)
    } else if (!late && this.progress >= 0.5) this.msg('Size ' + rank + ' · Late phase')
  }
  get naturalSize() {
    const base = stageFor(this.rank).scale
    return base + (stageFor(this.rank + 1).scale - base) * this.progress
  }
  get micro() {
    return this.rank === 1
  }
  private get forceScale() {
    const base = stageFor(this.rank).force
    return base + (stageFor(this.rank + 1).force - base) * this.progress
  }
  get intake() {
    return this.forceScale * this.intakeBonus
  }

  private get intakeBonus() {
    return (
      this.stats.intake *
      (1 +
        this.mods[2] * 0.3 +
        Math.min(0.6, Math.floor(this.kills / 25) * this.t('D13') * 0.012) +
        Math.min(1, this.gear.maw * Math.floor(this.kills / 10) * 0.02)) *
      (this.on('D18') ? 2 : 1)
    )
  }
  get size() {
    return Math.min(2.8, this.bodyScale * (1 + (this.intakeBonus - 1) * 0.34))
  }
  get evolution() {
    return ['Ram', 'Vortex', 'Quake', 'Predator', 'Excavator'].filter((_, i) => this.mods[8 + i]).join(' ')
  }
  get ultimate() {
    return this.t('D18') ? 'D18' : this.t('X18') ? 'X18' : ''
  }
  canReach(y: number) {
    const layer = layerAt(y)
    return (
      layer <= Math.max(this.startLayer, this.layerIndex) ||
      this.on('X18') ||
      this.drillAt(layers[layer].power) >= layers[layer].power
    )
  }
  get drill() {
    return (
      (this.stats.drill / 10) *
      (this.rank === 2 ? 14 : layers[Math.max(0, Math.min(layers.length - 1, this.rank - 2))].power) *
      (1 +
        0.5 * this.mods[13] +
        (this.on('E12') ? 0.75 : 0) +
        (this.layerTime >= 3 ? 0.08 * this.t('X1') : 0) +
        this.resonance * 0.03 * this.t('X13'))
    )
  }
  get crush() {
    return (
      this.stats.crush *
      this.forceScale ** 2 *
      (1 + 0.4 * this.mods[14] + (this.on('E12') ? 0.5 : 0)) *
      (this.on('D18') || this.on('D12') ? 3 : 1)
    )
  }
  power(boost = this.m.boosting) {
    return (
      this.crush *
      (this.frenzy > 0 ? 1.5 : 1) *
      (boost ? 1.6 : 1 + this.mods[8]) *
      (1 + this.t('D2') * 0.08 * (boost ? 1 : Math.min(1, this.m.speed / 275)))
    )
  }
  drillAt(needed: number, boost = this.m.boosting) {
    return this.drill * (needed > this.stats.drill ? 1 + this.t('X4') * 0.1 : 1) * (boost ? 1.35 : 1)
  }
  get heat() {
    return this.on('D18') || this.frenzy > 0 || this.on('E12')
  }
  on(id: string) {
    return (this.timer[id] ?? 0) > this.time
  }
  private roll = () => {
    this.random = (Math.imul(this.random, 1664525) + 1013904223) >>> 0
    return this.random / 4294967296
  }
  msg(text: string) {
    this.message = text
    this.messageFor = 1.6
  }
  grant(n: number) {
    this.gems += n
    save.gems += n
    persist()
  }
  private earn(xp: number, credits: number) {
    const reward = layers[this.layerIndex].reward
    this.wormXP +=
      xp * this.stats.xp * (1 + Math.log2(reward)) * (this.m.y >= 1000 ? 1 + 0.15 * this.t('X14') : 1)
    this.credits += credits * this.stats.credits * Math.sqrt(reward)
  }
  openVault(x: number, y: number) {
    this.crate(y, 4)
    this.scrap += 12
    this.earn(40, 16)
    this.popups.push({ x, y: y - 78, msg: 'ANCIENT CACHE', life: 1.35 })
    this.msg('Vault recovered · +12 scrap')
    persist()
  }
  private crate(depth: number, quality: number) {
    save.crates.push(
      lootOptions(
        save.gear,
        depth,
        quality,
        this.stats.luck,
        this.roll,
        3 + this.t('X17'),
        depth >= 8000 ? this.t('X15') * 0.06 : 0,
      ),
    )
    this.msg('Equipment cache recovered')
  }
  finish() {
    if (this.end) return
    this.end = true
    // Starting at depth must not multiply idle time or pay for repeated exits.
    if (this.kills > 0 || (!this.startLayer && this.rank >= 2)) {
      this.wormXP += Math.floor(this.time / 60) * 30 * this.stats.xp
      this.credits += Math.floor(this.time / 3) * this.stats.credits
    }
    this.credits = Math.floor(this.credits)
    this.wormXP = Math.floor(this.wormXP)
    save.credits += this.credits
    save.best = Math.max(save.best, this.score)
    save.record = Math.max(save.record, this.time)
    save.runs++
    awardXP(this.wormXP, () => this.crate(this.deep, 3))
    this.salvaged = save.gear.salvage
    syncSalvage()
    persist()
  }
  offer() {
    const major = this.level % 5 === 0
    let pool = major
      ? [8, 9, 10, 11, 12]
      : [0, 1, 2, 3, 4, 5, 6, 7, 13, 14].filter(
          (i) =>
            !(i === 5 && this.armor === 3) && this.mods[i] < ([3, 4, 5, 4, 5, Infinity, 3, 3][i] ?? Infinity),
        )
    if (!major && this.level >= 3) {
      if (!this.mods[15]) pool.push(15)
      if (this.mods[15] && (this.mods[3] || this.mods[9]) && !this.mods[16]) pool.push(16)
      if (this.deep >= 250 && !this.mods[17]) pool.push(17)
      if (!this.mods[18] && this.roll() < 0.25) pool.push(18)
    }
    for (let i = 0; i < 3; i++) this.draft.push(pool.splice(Math.floor(this.roll() * pool.length), 1)[0])
  }
  choose(i: number) {
    if (!this.draft.includes(i)) return
    this.mods[i]++
    this.scrap -= this.goal
    this.level++
    this.draft = []
    this.nextDraft = this.time + Math.min(180, 75 + 15 * (this.level - 2))
    if (i === 5) {
      this.maxArmor = Math.min(3, this.maxArmor + 1)
      this.repair(100)
    }
    if (i === 9) this.energy = this.stats.energy
    if (i === 10) this.charge = 100
    this.msg(cards[i][0] + ' fitted')
  }
  burst(x: number, y: number, color: string, count = 12) {
    for (let i = 0; i < count && this.particles.length < 150; i++) {
      const a = Math.random() * 6.28,
        s = (30 + Math.random() * 165) * Math.min(1, this.size * 2)
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 50,
        color,
        life: 0.2 + Math.random() * 0.42,
        s: 1 + 4 * Math.random(),
      })
    }
  }
  fuel(n: number) {
    if (this.t('E16')) {
      this.excess += Math.max(0, this.energy + n - this.stats.energy)
      this.repair(Math.floor(this.excess / 5) * 2)
      this.excess %= 5
    }
    this.energy = Math.min(this.stats.energy, this.energy + n)
  }
  repair(n: number) {
    if (this.health <= 0 || this.armor >= this.maxArmor || !n) return
    this.repairScrap += n * (this.perfect > this.time ? 2 : 1)
    const restored = Math.floor(this.repairScrap / 50) / 2
    this.armor = Math.min(this.maxArmor, this.armor + restored)
    this.repairScrap = this.armor === this.maxArmor ? 0 : this.repairScrap % 50
  }
  heal() {
    if (this.health <= 0 || this.health >= this.maxHealth) return
    this.health = Math.min(this.maxHealth, this.health + 1)
    this.msg('Heart restored')
    this.burst(this.m.x, this.m.y, '#ff7892')
  }
  private lose(amount: number) {
    const absorbed = Math.min(this.armor, amount)
    this.armor -= absorbed
    this.health = Math.max(0, this.health - (amount - absorbed))
  }
  private wear(amount: number, cause: string) {
    this.exposure += amount
    if (this.exposure < 0.5) return
    this.exposure -= 0.5
    if (this.health <= 0) return
    this.lastHarm = cause
    this.lose(0.5)
    this.flash = 0.25
  }
  damage(n: 0.5 | 1 | 2, kind = 'impact') {
    if (this.on('D12') || this.on('D18') || this.health <= 0) return false
    // Within a damage window charge only the largest hit. A rock can't
    // cancel an incoming lunge, and overlapping attacks never add together.
    const delta = n - (this.immune > 0 ? this.recentHit : 0)
    if (delta <= 0) return false
    if (this.t('E11') && this.shield <= this.time && this.energy > this.stats.energy * 0.2) {
      this.energy -= 10
      this.shield = this.time + (this.t('E11') === 1 ? 20 : 12)
      this.immune = 0.5
      this.recentHit = Infinity
      this.msg('Shield')
      return false
    }
    this.lastHarm = kind
    this.lose(delta)
    if (this.lastDamage === kind && this.resistUntil >= this.time) this.repair(5 * this.t('E5'))
    this.lastDamage = kind
    this.resistUntil = this.time + 5
    this.combo = 0
    this.recentHit = n
    this.immune = 0.75
    this.flash = 0.35
    this.drive.strike(1, this.m.angle)
    this.shake = 8
    this.burst(this.m.x, this.m.y, '#ff4532')
    return true
  }
  private resetCD(factor: number) {
    for (const key of Object.keys(this.cooldowns)) if (key !== this.ultimate) this.cooldowns[key] *= factor
  }
  private killBuffs() {
    this.blood = Math.min(5, this.blood + 1)
    this.stackUntil = this.time + 4
    if (this.m.boosting) {
      const extension = Math.min(3 - this.boostExtra, this.t('D7') * 0.09)
      this.boostCredit += extension
      this.boostExtra += extension
      const refund = this.spentBoost * 0.1 * this.t('E6')
      this.fuel(refund)
      this.spentBoost -= refund
    }
    if (this.frenzy > 0 && this.t('D16'))
      this.frenzy = Math.min(this.frenzy + 0.5, this.frenzyUntil - this.time)
    if (this.t('E18')) {
      this.noDrain = this.time + 3
      this.recent = this.recent.filter((n) => n > this.time - 15)
      this.recent.push(this.time)
      if (this.recent.length >= 10 && this.time >= this.perfectCooldown) {
        this.perfect = this.time + 6
        this.perfectCooldown = this.time + 30
        this.msg('Perfect efficiency')
      }
    }
  }
  consume(o: Entity, generation = 0) {
    if (o.dead || !visibleAt(o, this.rank) || (o.guardian && this.territories[o.guardian].defeated)) return
    const mode = encounter(o, this.rank)
    if (
      mode === 'escape' ||
      ((mode === 'duel' || o.guardian || giant(o.kind) || o.hunter) && o.combat?.hp !== 0)
    )
      return
    if (!o.combat && armored(o) && (o.guard ?? 0) <= this.time) {
      this.world.stripArmor(o)
      fracture(this, o, true)
      this.drive.strike(0.65, this.m.angle)
      if (!this.m.boosting && !this.on('X18')) {
        o.guard = this.time + 0.38
        o.stunnedUntil = this.time + 1.4
        this.msg('Armor shattered')
        return
      }
    }
    const wasEvent = this.world.event
    const destroyed = this.world.hurt(o)
    this.burst(o.x, o.y, o.kind === 'crystal' ? '#22fff5' : food.has(o.kind) ? '#fff6de' : '#ffb527')
    if (!destroyed) {
      this.msg('Direct hit · ' + o.hp + ' left')
      return
    }
    if (wasEvent && !this.world.event && !o.boss) {
      this.grant(4)
      this.earn(150, 25)
      this.msg('Event complete  +4 ◆')
    }
    if (o.kind === 'rock') {
      this.predators.disturb(0.65)
      this.materials.fracture(o, this.time, this.m.angle, this.m.speed)
      if (!generation && distance(o, this.m) <= o.r + 12) {
        const carry = this.m.boosting ? 0.83 : 0.55
        this.m.speed *= carry
        this.m.vx *= carry
        this.m.vy *= carry
      }
    }
    if (o.kind === 'cell') {
      this.feed(o, false)
      this.scrap += 1
      this.score += 1
      return
    }
    if (o.kind === 'shot' || o.kind === 'vent') return
    if (o.kind === 'crystal') {
      fracture(this, o)
      this.scrap += 2
      this.minerals++
      this.resonanceUntil = this.time + 12
      this.resonance = Math.min(3, this.resonance + 1)
      const yieldMod =
        (this.roll() < 0.05 * this.t('X6') ? 2 : 1) * (this.minerals % 5 === 0 ? 1 + 0.5 * this.t('X9') : 1)
      const n = Math.max(
        1,
        Math.round(layers[layerAt(o.y)].reward * (o.y > 300 ? 1 + this.mods[12] : 1) * yieldMod),
      )
      this.grant(n)
      this.score += 25
      this.earn(3, 2)
      this.popups.push({ x: o.x, y: o.y, msg: '+' + n + ' ◆', life: 0.8 })
      return
    }
    if (o.kind === 'cache') {
      this.scrap += 6
      this.crate(o.y, o.y >= 15000 ? 5 : o.y >= 8000 ? 4 : layerAt(o.y) === 0 ? 1 : 2)
      this.earn(20, 8)
      return
    }
    // Free meals in the station shelter support growth but restarting for them
    // must not produce permanent credits, XP or equipment.
    if (o.starter) {
      this.feed(o, false)
      this.scrap += 2
      return
    }
    this.kills++
    this.combo++
    this.window = o.colony ? 1.65 : 3
    this.killBuffs()
    const eat = food.has(o.kind),
      big = machines.has(o.kind)
    if (eat || big) {
      this.feed(o, big)
      this.territories[layerAt(o.y)].disturb(big ? 9 : 4)
    }
    if (isRemedy(o) && requiredSize(o) <= this.rank) this.heal()
    if (this.predators.pack.some((h) => h.actor === o)) {
      const before = this.armor
      this.repair(100)
      this.msg(this.armor > before ? 'Hunter eaten · Plate repaired' : 'Hunter eaten')
    }
    if (giant(o.kind)) {
      this.grant(15)
      this.earn(750, 75)
      this.repair(100)
      this.crate(o.y, 3)
      this.msg(anatomy(o).name + ' down · +15 ◆')
    }
    const reward = giant(o.kind) ? 50 : o.colony ? 1 : eat ? 2 : big ? 10 : 4
    const pts = reward * 5 * Math.min(10, this.combo) * (this.frenzy > 0 ? 2 : 1)
    this.scrap += reward * (1 + this.gear.yield) * (1 + Math.log2(layers[this.layerIndex].reward) * 0.6)
    this.score += pts
    this.popups.push({ x: o.x, y: o.y, msg: '+' + pts, life: 0.7 })
    this.earn(
      o.boss
        ? 750
        : o.kind === 'factory'
          ? 75
          : o.kind === 'tank'
            ? 40
            : big
              ? 15
              : o.kind === 'goat'
                ? 5
                : o.colony
                  ? 1
                  : 2,
      reward,
    )
    if (big) {
      this.fuel(this.mods[6] * 8 + this.t('E4') * 2)
      this.repair(this.gear.repair + (o.kind === 'tank' || o.kind === 'walker' ? 25 : 0))
      if (o.kind !== 'factory' && ++save.vehicles >= 100) save.blueprints |= 32
      if (
        !o.boss &&
        this.roll() <
          (['heli', 'tank', 'train', 'factory'].includes(o.kind) ? 0.08 : 0.04) *
            (1 + Math.min(1, this.stats.luck))
      ) {
        const item = drop(
          save.gear,
          o.y,
          ['heli', 'tank', 'train'].includes(o.kind) ? 1 : 0,
          this.stats.luck,
          this.roll,
        )
        this.rewards.push(item)
        this.msg(item.name)
      }
    }

    this.charge = Math.min(100, this.charge + reward * 1.6)
    this.shake = Math.max(this.shake, big ? 5 : 1.5)
    if (o.boss) {
      const unlocked = o.guardian && !(save.stations & (1 << o.guardian))
      if (o.guardian) {
        this.territories[o.guardian].defeat()
        save.stations |= 1 << o.guardian
        this.msg('Station unlocked · ' + layers[o.guardian].name)
      } else {
        const unlock = 1 << blueprints.indexOf(o.boss)
        save.blueprints |= unlock
      }
      save.bosses++
      this.grant(15)
      this.heal()
      if (this.health > 0) this.armor = this.maxArmor
      this.repairScrap = 0
      this.crate(o.y, o.y >= 15000 ? 5 : 3)
      this.msg(o.guardian && unlocked ? 'Station unlocked · ' + layers[o.guardian].name : o.boss + '  +15 ◆')
    }
    if (this.kills % 12 === 0) this.grant(2)
    if (this.combo >= 9 - this.t('D4') && this.frenzy <= 0) this.rage()
    if (big || o.kind === 'barrel' || o.kind === 'mine') {
      this.explosions.push({ x: o.x, y: o.y, life: 0.42 })
      this.burst(o.x, o.y, '#ff6921', 20)
    }
    if (generation >= 4) return
    if (big && this.t('D9')) {
      for (let i = 0; i < 6; i++)
        this.shards.push({
          x: o.x,
          y: o.y,
          vx: 330 * Math.cos(i * 1.047),
          vy: 330 * Math.sin(i * 1.047),
          color: '#fff',
          life: 0.44,
          s: 4,
        })
    }
    const building = o.kind === 'factory' && this.t('D17')
    if (
      building ||
      o.kind === 'barrel' ||
      (big && this.roll() < this.t('D6') * 0.1) ||
      (generation > 0 && this.roll() < this.t('D15') * 0.25) ||
      (this.mods[15] && this.kills % 5 === 0)
    ) {
      this.area(o.x, o.y, building ? 25 : 105, this.power() * (building ? 4 : 1), generation + 1)
      if (this.mods[16]) this.pull = this.time + 2
    }
  }
  rage() {
    this.frenzy = Math.min(15, 5 + this.gear.frenzy)
    this.frenzyUntil = this.time + 15
    this.combo = 0
    this.msg('Frenzy')
    if (this.t('E17') && this.time >= this.resetAt) {
      this.resetCD(0)
      this.resetAt = this.time + 20
    }
  }
  pulse(ultimate = false) {
    if (ultimate) {
      if (this.charge < 100) return
      this.charge = 0
      this.rage()
      this.blast(175)
    } else this.activate('pulse')
  }
  skillDuration(id: string) {
    return (id === 'pulse' && save.rig === 3 ? 6 : cds[id]) * (id === this.ultimate ? 1 : this.stats.cooling)
  }
  get pulseRadius() {
    return 92 * (this.micro ? 1 : Math.min(1, this.rank / 6)) + this.mods[7] * 40 + this.gear.pulse
  }
  activate(id: string) {
    if (!id || !(id === this.ultimate || this.build.slots.includes(id)) || this.cooldowns[id] > 0 || !cds[id])
      return
    if (id === 'X10' && this.m.y < 0) {
      this.msg('Use charge underground')
      return
    }
    if (this.energy < 10) {
      this.msg('Need 10 energy')
      return
    }
    this.energy -= 10
    this.rechargeAt = this.time + 1.5
    this.cooldowns[id] = this.skillDuration(id)
    this.msg(abilities[id])
    if (id === 'pulse') {
      this.blast(this.pulseRadius)
      return
    }
    if (id === 'D12') this.m.extendBoost(0.8)
    if (id === 'X10') {
      const { x, y } = this.m
      for (let i = -20; i <= 20; i += 4)
        for (let j = -20; j <= 20; j += 4) {
          if (i * i + j * j <= 400 && layers[layerAt(y + j)].power <= this.drill * 1.5)
            this.breach.add(this.cell(x + i, y + j))
        }
      this.area(x, y, 20, this.drill * 1.5, 1, true)
      return
    }
    this.timer[id] = this.time + ({ D12: 0.8, E12: 6, X7: 10, D18: 8, X18: 10 }[id] ?? 0)
  }
  blast(r: number) {
    this.area(this.m.x, this.m.y, this.rank === 1 ? r * 0.25 : r, this.power() * 1.3, 1, false, true)
  }
  private area(x: number, y: number, r: number, power: number, gen: number, drilling = false, pulse = false) {
    this.shake = 6
    this.world.damage.impact(this.world.galleries, x, y, r, this.time)
    if (pulse) this.discoveries.pulse(this, r)
    for (const hall of this.world.ruins.active) {
      if (hall.disable(x, y, r, this.time)) {
        this.msg('Guardian disabled')
        this.burst(hall.x + hall.gx, hall.floor + hall.gy, '#ffc460', 18)
      }
      hall.impact(x, y, r, this.time)
    }
    this.world.chasms.pulse(x, y, r, this.time)
    for (const a of this.world.abyss.active) if (a.repel(x, y, r, this.time)) this.msg('Leviathan stunned')
    for (const f of this.world.abyss.feeders) f.repel(x, y, r, this.time)
    clearSpores(this.world.forests, x, y, r, this.time)
    this.ring = { x, y, r, t: 0 }
    for (const o of this.world.entities)
      if (!o.dead && distance(o, { x, y }) <= r + o.r && o.kind !== 'vent') {
        const layer = layers[layerAt(o.y)]
        if (
          layerAt(o.y) > Math.max(this.startLayer, this.layerIndex) &&
          layer.power > this.drillAt(layer.power) &&
          !this.on('X18')
        )
          continue
        if (pulse && o.hunter) {
          this.repel(o)
          continue
        }
        if (pulse && o.counter && (o.windupUntil ?? 0) > this.time) {
          this.repel(o)
          continue
        }
        if (pulse && o.guardian && (o.windupUntil ?? 0) > this.time && encounter(o, this.rank) !== 'escape') {
          this.territories[o.guardian].interrupt(o, this.time)
          this.burst(o.x, o.y, '#72faff', 12)
          this.msg('Interrupted · Boost at the core')
          continue
        }
        if (o.kind === 'rock') {
          if (this.drillAt(o.power ?? 0) * (drilling ? 1.5 : 1) >= (o.power ?? 0)) this.consume(o, gen)
        } else if (!pickups.has(o.kind) || layerAt(o.y) <= this.layerIndex || drilling)
          this.hit(o, power, gen)
      }
  }
  requirements(o: Entity) {
    const k = o.kind
    const spec = species(k)
    if (spec) return { power: spec.power * (1 - this.t('D5') * 0.07), intake: 0 }
    const crunch =
      k === 'truck'
        ? 14
        : k === 'tank'
          ? 28 + Math.max(0, o.r - 20) * 3
          : k === 'factory'
            ? 38 + Math.max(0, o.r - 38) * 1.5
            : k === 'train'
              ? 24
              : k === 'heli'
                ? 18
                : k === 'mole'
                  ? 16
                  : 0
    const diameter =
      k === 'truck'
        ? 0.98
        : k === 'tank'
          ? 1.25
          : k === 'factory'
            ? 1.6
            : k === 'train'
              ? 1.15
              : k === 'heli'
                ? 1.1
                : 0
    return { power: crunch * (1 - this.t('D5') * 0.07), intake: diameter }
  }
  private repel(o: Entity) {
    if ((o.stunnedUntil ?? 0) > this.time) return
    o.stunnedUntil = this.time + 1.6
    o.windupUntil = undefined
    o.counter = undefined
    if (distance(o, this.m) <= o.r + 21 * this.size) this.drive.strike(0.85, this.m.angle)
    this.burst(o.x, o.y, '#8bdceb', 8)
    this.msg('Stunned · Escape!')
  }
  bitePower(core: boolean) {
    const base = this.m.boosting ? (core ? 40 : 25) : core ? 15 : 10
    return Math.max(1, Math.round((base * this.power()) / (this.m.boosting ? 16 : 10)))
  }
  private strikePoint(o: Entity, reach: number, coreOnly = false) {
    const p = weakPoint(o)
    const core = distance(p, this.m) <= p.r + reach
    if (coreOnly && !core) return false
    const gap = requiredSize(o) - this.rank
    const max = giant(o.kind)
      ? 400
      : o.guardian
        ? 300
        : o.boss
          ? 150
          : gap < 0
            ? 30
            : gap === 0
              ? 50
              : 80 + 5 * (o.form ?? 0)
    const bar = (o.combat ??= { hp: max, max })
    this.attackClock.set(o, this.time + 0.4)
    const guarded =
      (o.kind === 'bug' && Math.sign(this.m.x - o.x) === Math.sign(o.vx ?? 0)) ||
      (o.kind === 'crab' && (o.reaction?.mode === 'brace' || o.reaction?.mode === 'guard'))
    const damage = Math.max(1, Math.round(this.bitePower(core) * (guarded ? 0.35 : 1)))
    bar.hp = Math.max(0, bar.hp - damage)
    o.strikes = Math.floor(3 * (1 - bar.hp / bar.max) + 1e-8)
    this.burst(this.m.x, this.m.y, core ? '#ffb34e' : '#ffe6b4', 5)
    this.popups.push({ x: o.x, y: o.y, msg: '−' + damage, life: 0.42 })
    if (!bar.hp) {
      o.hp = 1
      this.consume(o)
      return true
    }
    if (
      !o.guardian &&
      !o.hunter &&
      !giant(o.kind) &&
      !o.chargeLane &&
      !o.windupUntil &&
      o !== this.predators.actor
    ) {
      o.counter = { ...p, r: Math.max(6, o.r * 1.6) }
      o.windupUntil = this.time + 0.85
    }
    return true
  }
  private hit(o: Entity, power: number, gen = 0) {
    if (
      o.dead ||
      !visibleAt(o, this.rank) ||
      (o.guard ?? 0) > this.time ||
      (this.attackClock.get(o) ?? 0) > this.time
    )
      return
    const mode = encounter(o, this.rank)
    if (
      o.kind === 'mole' &&
      o.boss &&
      !o.guardian &&
      this.rank < 7 &&
      !gen &&
      !this.m.boosting &&
      (!o.chargeLane || this.time < o.chargeLane.start)
    )
      return
    if (!gen && (o.chargeLane || (o.guardian && o.windupUntil && (o.vx || o.vy)))) {
      const start = o.chargeLane?.start ?? o.windupUntil!
      if (this.time < start || (o.stunnedUntil ?? 0) > this.time) return
      if (mode !== 'escape' && this.strikePoint(o, Math.min(o.r * 0.35, 10 * this.size), true)) return
      this.damage(1, 'charge')
      this.attackClock.set(o, start + 0.85)
      return
    }
    if (mode === 'escape') {
      if (o.guardian && o.windupUntil) return
      if (gen || this.m.boosting) this.repel(o)
      else if ((o.stunnedUntil ?? 0) <= this.time) {
        if (this.damage(1, 'predator')) this.msg('Too large · Boost to escape')
      }
      return
    }
    if (giant(o.kind)) return
    if (mode === 'duel' || o.guardian || o.hunter) {
      if (gen) {
        if (o.hunter) this.repel(o)
        return
      }
      const reach = Math.min(o.r * 0.35, 10 * this.size)
      const hunter = this.predators.pack.find((h) => h.actor === o)
      if (hunter?.phase === 'lunge') {
        hunter.contact()
        if (!this.m.boosting || distance(weakPoint(o), this.m) > weakPoint(o).r + reach)
          this.damage(1, 'ambush')
      }
      this.strikePoint(o, reach)
      return
    }
    if (!gen && (o.kind === 'rock' || machines.has(o.kind))) {
      const mass = o.boss ? 1.35 : o.kind === 'rock' ? 0.7 : o.kind === 'factory' ? 1.2 : 0.88
      this.drive.strike(mass * Math.min(1.3, this.m.speed / 155), this.m.angle)
    }
    if (!machines.has(o.kind)) {
      this.consume(o, gen)
      return
    }
    const req = this.requirements(o)
    if (o.kind === 'factory') power *= 1 + this.t('D14') * 0.15
    if (Math.abs(o.vx ?? 0) > 0) power *= 1 + this.t('D1') * 0.06
    if (o.boss && this.boss === o.id && this.chainUntil > this.time)
      power *= 1 + this.chainCount * this.t('D10') * 0.04
    if (this.roll() < Math.min(0.8, this.gear.crit)) power *= 2
    if (this.intake < req.intake && gen === 0) {
      this.msg('Intake ' + this.intake.toFixed(2) + ' / ' + req.intake + ' m')
      this.damage(0.5)
      return
    }
    if (gen === 0 && power < req.power * 0.65) {
      this.msg('Crush ' + Math.floor(power) + ' / ' + Math.ceil(req.power))
      this.damage(0.5)
      return
    }
    const health = (this.damageByTarget.get(o) ?? 1) - power / Math.max(1, req.power)
    const execute = this.t('D11') * (o.boss ? 0.03 : 0.15)
    this.attackClock.set(o, this.time + 0.52 / (1 + 0.014 * this.t('D3') * this.blood))
    if (o.boss) {
      this.chainCount =
        this.boss === o.id && this.chainUntil > this.time ? Math.min(5, this.chainCount + 1) : 1
      this.boss = o.id
      this.chainUntil = this.time + 6
    }
    if (health > execute) {
      this.damageByTarget.set(o, health)
      this.burst(o.x, o.y, '#ffb300', 5)
      if (!gen) this.msg('Crush ' + Math.floor(power) + ' / ' + Math.ceil(req.power))
      return
    }
    this.damageByTarget.delete(o)
    if (o.boss) {
      if (o.hp > 1 && power > req.power * 1.9) o.hp = Math.max(1, o.hp - 1)
    }
    this.consume(o, gen)
  }
  private cell(x: number, y: number) {
    return Math.floor(x / 12) + ':' + Math.floor(y / 12)
  }
  private carve() {
    const { x, y } = this.m
    if (Math.hypot(x - this.lastX, y - this.lastY) < Math.min(5, 8 * this.size)) return
    if (y > -24 * this.size && !this.world.chasms.near(x, y)) {
      const cell = this.cell(x, y)
      const sand = y >= 0 && layerAt(y) === 0
      if (sand || this.materials.drag > 0) {
        this.materials.cut({ x: this.lastX, y: this.lastY }, this.m, this.size, cell, !sand)
      }
      if (!sand) {
        const key = Math.floor(x / 512)
        let list = this.trails.get(key)
        if (!list) {
          list = []
          this.trails.set(key, list)
          // The renderer only visits nearby columns. Limit old drawing buffers
          // separately from the tunnel history used by movement and disturbance.
          if (this.trails.size > 32) this.trails.delete(this.trails.keys().next().value!)
        }
        if (list.length >= 100) list.shift()
        let path = list.at(-1)
        if (!path || path[0] >= 252) {
          path = new Float32Array(257)
          list.push(path)
        }
        const i = path[0] + 1
        path.set([this.lastX, this.lastY, x, y, this.size], i)
        path[0] += 5
      }
      if (!this.oldTunnels.has(cell)) {
        this.oldTunnels.set(cell, this.time)
        this.territories[layerAt(y)].disturb(0.18)
      }
      if (this.on('X18')) this.breach.add(cell)
    }
    this.lastX = x
    this.lastY = y
  }
  private move(dt: number, input: Control) {
    const m = this.m,
      old = m.y,
      wasBoost = m.boosting
    this.inTunnel = m.y > 0 && (this.oldTunnels.get(this.cell(m.x, m.y)) ?? Infinity) < this.time - 1
    const tunneling = this.inTunnel ? 1 + 0.09 * this.t('X8') : 1
    const blocked = (x: number, y: number, b: boolean) => {
      if (this.on('X18')) return false
      const index = layerAt(y),
        l = layers[index],
        power = this.drillAt(l.power, b)
      if (
        y > m.y &&
        index > Math.max(this.startLayer, this.layerIndex) &&
        l.power > power &&
        !this.breach.has(this.cell(x, y))
      ) {
        if (this.lastBlock <= this.time) {
          this.msg(l.name + ' · Drill ' + Math.floor(power) + ' / ' + l.power)
          this.burst(x, y, '#ffe081', 12)
          this.lastBlock = this.time + 0.5
        }
        return true
      }
      return this.world.blocked(x, y, b, this.drillAt(l.power * 1.2, b))
    }
    const speed =
      (this.stats.speed + 0.15 * this.mods[0] + 0.2 * this.mods[11]) *
      (this.on('E12') ? 1.5 : 1) *
      (this.frenzy > 0 ? 1.15 : 1) *
      tunneling
    const resistance =
      this.layerIndex > this.startLayer && !this.inTunnel && this.drill < layers[this.layerIndex].power
        ? 0.75
        : 1
    const gap = this.world.chasms.near(m.x, m.y)
    const caveFloor = gap ? undefined : this.world.caveFloor(m.x, m.y, this.size)
    const clay = layerAt(m.y) === 1 && !this.inTunnel && caveFloor === undefined && !this.on('X18')
    this.materials.drag = clay ? Math.max(0.15, 0.43 - Math.log2(Math.max(1, this.drill / 20)) * 0.055) : 0
    const beforeAngle = m.angle,
      beforeSpeed = m.speed
    m.step(
      dt,
      input,
      {
        size: this.size,
        restrained: this.world.abyss.feeders.some((f) => f.gripped),
        gap: gap ?? this.world.chasms.near(m.x, m.y, 13 * this.size * this.segments),
        time: this.time,
        shelves: gap?.shelves.filter((s) => s.breakAt > this.time),
        caveFloor,
        drag: this.materials.drag,
        segments: this.segments,
        turn:
          (this.stats.turn + 0.2 * (this.mods[1] + this.mods[11])) * Math.min(1, Math.sqrt(this.size) * 1.6),
        speed:
          (this.on('X18')
            ? 1
            : Math.min(
                1,
                this.rank === 1
                  ? 0.018 + this.bodyScale * 1.65
                  : this.rank === 2
                    ? 0.125 + 0.115 * this.progress
                    : 0.05 + this.bodyScale * 2.65,
              )) *
          Math.min(3, speed) *
          resistance *
          (this.on('X18') && old >= 0 ? 2 : 1),
        free: this.frenzy > 0 || this.on('D18'),
        energy: this.perfect > this.time ? Infinity : this.energy,
        deep: true,
        boostPower: this.stats.boost,
        accel: this.stats.accel,
        cooling: this.stats.cooling,
      },
      blocked,
    )
    if (m.collided) {
      for (const o of this.world.entities) {
        if (o.dead || o.kind !== 'rock' || distance(o, m) > o.r + 12 || this.drillAt(o.power!) >= o.power!)
          continue
        const angle = Math.atan2(o.y - m.y, o.x - m.x)
        this.materials.strike(o, beforeSpeed, Math.max(0, Math.cos(beforeAngle - angle)))
        this.materials.cracks.set(o, { angle: angle + Math.PI, at: this.time })
        break
      }
    }
    if (m.boosting && m.y > 0) {
      const reach = 20 * this.size
      const broken = this.world.damage.impact(
        this.world.galleries,
        m.x + reach * Math.cos(m.angle),
        m.y + reach * Math.sin(m.angle),
        reach,
        this.time,
        true,
      )
      if (broken) {
        this.drive.strike(0.7, m.angle)
        this.shake = Math.max(3, this.shake)
      }
    }
    if (gap && !this.world.chasms.near(m.x, m.y) && beforeSpeed > 190) {
      this.drive.strike(Math.min(1.7, beforeSpeed / 210), beforeAngle)
      this.shake = Math.max(this.shake, beforeSpeed * 0.016)
      if (!save.reduce) this.burst(m.x, m.y, '#77c5cb', 22)
    }
    if (gap && m.support) {
      this.world.chasms.crack(
        gap,
        m.support,
        this.time + (m.boosting ? 0.06 : Math.max(0.15, 0.55 - beforeSpeed * 0.0008)),
      )
      if (m.landed) this.shake = Math.max(this.shake, Math.min(6, beforeSpeed * 0.016))
    }
    if (m.landed && !save.reduce) this.burst(m.x, m.y + 15 * this.size, '#ce9051', 5)
    if (m.collided) this.drive.strike(beforeSpeed / 185, beforeAngle)
    this.drive.step(dt, m.speed, m.boosting || this.heat, m.y >= 0)
    if (!wasBoost && m.boosting) {
      this.boostCredit = 0
      this.boostExtra = 0
      this.spentBoost = 0
    }
    this.materials.step(dt, m.points, this.time, this.oldTunnels)
    this.carve()
    if (m.y < 0) this.jumpHeight = Math.max(this.jumpHeight, -m.y)
    if (old < 0 !== m.y < 0) {
      this.burst(m.x, 0, '#ffb548', 12)
      if (!save.reduce) {
        // Eject earth in two fans. Carry horizontal momentum through the breach.
        const impulse = Math.min(1.5, Math.abs(m.vy) / 180)
        for (let i = 0; i < 32 && this.particles.length < 150; i++) {
          const side = i % 2 ? 1 : -1
          this.particles.push({
            x: m.x + side * Math.random() * 15,
            y: 1,
            vx: m.vx * 0.26 + side * (30 + Math.random() * 106),
            vy: -(60 + Math.random() * 138) * (0.55 + impulse * 0.5),
            life: 0.42 + Math.random() * 0.43,
            s: 1 + Math.random() * 6,
            color: ['#73311a', '#ffcd73', '#b55420', '#e08032'][i % 4],
          })
        }
      }
      this.drive.strike(Math.abs(m.vy) / (m.y >= 0 ? 205 : 385), m.angle)
      this.shake = 3
      if (m.y >= 0) {
        const landing = this.t('D8')
        if (this.jumpHeight >= 15 && landing)
          this.area(m.x, 0, 4 + 4 * landing, this.power() * (0.5 + 0.5 * landing), 1)
        if (this.mods[10]) this.blast(80 + this.mods[10] * 20)
        this.jumpHeight = 0
      }
    }
    if (m.y > old && m.y > 0) {
      this.dive += m.y - Math.max(old, 0)
      if (this.dive >= this.nextDive && this.diveFuel < 25) {
        const n = Math.min(25 - this.diveFuel, this.t('E9'))
        this.fuel(n)
        this.diveFuel += n
        this.nextDive += 10
      }
    } else if (m.y < old) {
      this.dive = this.diveFuel = 0
      this.nextDive = 60
    }
    const next = layerAt(m.y)
    if (next !== this.layerIndex) {
      this.layerTime = 0
      this.layerIndex = next
      this.msg(layers[next].name)
      const station = 1 << next
      if (save.stations & station && !(this.serviced & station)) {
        this.serviced |= station
        if (this.armor < this.maxArmor) {
          this.repair(100)
          this.msg(layers[next].name + ' · Station repair')
        }
      }
      if (save.deepest < layers[next].depth) {
        this.wormXP += 500
        this.credits += 50 * next
        this.msg(layers[next].name + ' · +500 XP')
        if (next >= 4) save.blueprints |= 16
        if (next >= 6) save.blueprints |= 64
        if (next >= 7) save.blueprints |= 128
      }
    } else this.layerTime += dt
    this.deep = Math.max(this.deep, Math.floor(m.y))
    save.deepest = Math.max(save.deepest, this.deep)
  }
  // A fault opens along the current heading. Its position locks at the
  // warning, so steering across its path or boosting past it avoids damage.
  private faults() {
    const m = this.m
    if (this.tremor) {
      if (this.time >= this.tremor.until) {
        const fault = this.tremor
        this.tremor = undefined
        this.burst(fault.x, fault.y, '#ff9348', 18)
        const dx = m.x - fault.x,
          dy = m.y - fault.y
        const c = Math.cos(fault.angle),
          s = Math.sin(fault.angle)
        if (Math.hypot((dx * c + dy * s) / fault.length, (dy * c - dx * s) / fault.r) < 1)
          this.damage(1, 'fault')
      }
      return
    }
    if (
      this.rank < 2 ||
      this.discoveries.strike ||
      m.y < 12 ||
      this.pursuit ||
      this.world.abyss.feeders.some((f) => f.near(m.x, m.y)) ||
      this.world.chasms.near(m.x, m.y, 90) ||
      this.world.abyss.near(m.x, m.y) ||
      this.world.activeGuardian ||
      this.world.entities.some((e) => e.chargeLane && !e.dead)
    ) {
      this.nextTremor = this.time + 7
      return
    }
    if (!this.nextTremor) this.nextTremor = this.time + 7
    if (this.time < this.nextTremor || m.boosting || this.world.titan?.cooldown) return
    // Deep fissures split along the travel direction. A sideways
    // turn still clears the short axis, even as the long axis grows.
    const split = this.layerIndex >= 2 || this.rank >= 7
    const lead = split ? 1.3 : this.rank === 2 ? 1.15 : 1
    const y = m.y + m.vy * lead
    if (y < 8 || !this.canReach(y)) return
    const r = Math.max(9, m.speed * 0.29)
    this.tremor = {
      x: m.x + m.vx * lead,
      y,
      r,
      until: this.time + lead,
      angle: Math.atan2(m.vy, m.vx),
      length: split ? 2.4 * r : r,
      lead,
    }
    this.nextTremor = this.time + Math.max(6, 12 - this.rank * 0.65)
  }
  private survival(dt: number) {
    const m = this.m,
      perfect = this.perfect > this.time
    // A full rig starves in 20 seconds, regardless of shell upgrades.
    if (this.noDrain <= this.time)
      this.hunger = Math.max(0, this.hunger - (this.rank === 1 ? 1.5 : 2.25) * dt)
    if (this.hunger === 0) this.wear((this.maxHealth + this.maxArmor) * 0.05 * dt, 'starvation')
    const overclock = this.on('E12')
    const boost = m.boosting && !perfect && this.frenzy <= 0 && !this.on('D18') && !this.on('D12')
    const rate = Math.max(
      0.6,
      (1 - this.stats.efficiency) *
        (this.inTunnel ? 1 - 0.06 * this.t('X8') : 1) *
        (m.y >= 1000 ? 1 - 0.1 * this.t('X14') : 1) *
        (boost ? 1 - 0.05 * this.t('E1') : 1),
    )
    const drain = boost ? 34 * (overclock ? 2 : 1) : overclock && !perfect ? 6 : 0
    const saved = boost ? Math.min(this.boostCredit, dt) : 0
    this.boostCredit -= saved
    const cost = Math.min(this.energy, (dt - saved) * rate * drain)
    if (boost) this.spentBoost += cost
    if (drain) this.rechargeAt = this.time + 1.5
    this.energy -= cost
    if (boost && this.energy <= 1e-8) {
      this.energy = 0
      m.exhausted = true
      m.boosting = false
    }
    if (this.energy === 0 && this.t('E7') && !this.usedReserve) {
      this.fuel(0.35 * this.stats.energy)
      this.usedReserve = true
      this.msg('Emergency reserve')
    } else if (!drain && (perfect || this.time >= this.rechargeAt)) {
      // Passive recharge cannot trigger Cold Fusion's excess fuel repair.
      this.energy = Math.min(this.stats.energy, this.energy + dt * (perfect ? 10 : 5))
    }
    const pressure = Math.max(0, this.layerIndex - Math.max(1, this.startLayer))
    if (pressure && !perfect && !this.on('X18'))
      this.wear(dt * 0.0012 * pressure * (1 - 0.06 * this.t('X2')), 'pressure')
    if (this.time >= this.nextArmor) {
      this.nextArmor += 5
      if (this.energy > 0.75 * this.stats.energy) this.repair(2 * this.t('E8'))
    }
    if (this.time >= this.nextDrone) {
      this.nextDrone += 10
      this.repair(3 * this.drones.filter((d) => d.returns <= this.time).length)
    }
    if (this.gear.singularity && this.time >= this.singularity) {
      this.singularity += 30
      this.pull = this.time + 4
      this.msg('Singularity')
    }
  }
  private titanContact(o: Entity, reach: number) {
    if (
      o.cooldown ||
      (o.guard ?? 0) > this.time ||
      (o.stunnedUntil ?? 0) > this.time ||
      (this.attackClock.get(o) ?? 0) > this.time
    )
      return
    const m = this.m,
      a = anatomy(o)
    const shell = ((m.x - o.x) / (a.width * 0.46)) ** 2 + ((m.y - o.y) / (a.height * 0.4)) ** 2 < 1
    if (encounter(o, this.rank) === 'escape') {
      if (shell) this.hit(o, 0)
      return
    }
    const core = distance(a, m) <= reach + 29
    if (shell || core) {
      if (!core) this.damage(1, 'titan')
      this.strikePoint(o, reach)
    }
  }
  private contacts(dt: number) {
    const m = this.m
    const reach = 21 * this.size + this.mods[2] * 2 + this.gear.reach
    let hot = false
    for (const [i, d] of this.drones.entries()) {
      const a = this.time * 2 + (i * 6.28) / this.drones.length
      d.x = m.x + 58 * Math.cos(a)
      d.y = m.y + 50 * Math.sin(a)
    }
    for (const o of this.world.entities) {
      if (
        o.dead ||
        (o.guard ?? 0) > this.time ||
        (!giant(o.kind) && Math.abs(o.x - m.x) > 480) ||
        !visibleAt(o, this.rank)
      )
        continue
      if (o.guardian && o.windupUntil && o.windupUntil <= this.time && !o.vx && !o.vy) {
        o.windupUntil = undefined
        this.ring = { x: o.x, y: o.y, r: o.r * 2.7, t: 0 }
        if (distance(o, m) < this.ring.r) this.damage(o.heavy ? 2 : 1, 'shockwave')
      }
      if (!o.guardian && o.windupUntil && o.windupUntil <= this.time) {
        o.windupUntil = undefined
        const point = o.counter ?? weakPoint(o)
        const radius = o.counter?.r ?? Math.max(16, o.r * 1.6)
        o.counter = undefined
        this.ring = { x: point.x, y: point.y, r: radius, t: 0 }
        if (distance(point, m) < radius) this.damage(0.5, 'counter')
      }
      if (giant(o.kind)) {
        this.titanContact(o, reach)
        continue
      }
      let dist = distance(m, o)
      if (o.kind === 'vent') {
        if (dist < 15 + o.r) {
          hot = true
          if (this.t('X16')) this.fuel(0.04 * this.stats.energy * dt)
        }
        continue
      }
      const pickup = pickups.has(o.kind)
      if (!this.canReach(o.y)) continue
      if ((pickup || hazards.has(o.kind)) && dist < 100) {
        const drone = this.drones.find((d) => d.returns <= this.time && distance(d, o) < o.r + 12)
        if (drone) {
          if (pickup) this.consume(o)
          else {
            this.world.hurt(o)
            drone.returns = this.time + 30
          }
          continue
        }
      }
      const hit =
        o.r +
        (o.kind === 'rock' ? 11 : o.chargeLane || o.guardian || hazards.has(o.kind) ? 21 * this.size : reach)
      if (o.kind === 'rock' && dist < hit + Math.max(3, 14 * this.size) && !this.materials.cracks.has(o)) {
        this.materials.cracks.set(o, { angle: Math.atan2(m.y - o.y, m.x - o.x), at: this.time })
      }

      const range =
        this.pull > this.time
          ? 300
          : Math.max(
              this.on('X18') ? 100 : 0,
              this.mods[9] * 100,
              tiny(o.kind) ? (this.micro ? 2 : this.rank === 3 ? 5.5 : 4) : 0,
            )
      const magnet = this.stats.pickup + 35 * this.mods[3] + 5 * this.t('E10')
      if (o.kind === 'cache' && dist < hit + magnet && this.world.caveFloor(o.x, o.y, 0) !== undefined) {
        this.consume(o)
        continue
      }
      if (o.kind === 'crystal') {
        // Extract in place. Magnetic upgrades extend reach without sliding the rock.
        if (dist < hit + magnet + range) this.consume(o)
        continue
      }
      if (
        !o.cliff &&
        !o.hunter &&
        this.rank >= requiredSize(o) &&
        (pickup || isOrganic(o) || (this.pull > this.time && machines.has(o.kind) && !o.boss)) &&
        dist < hit + (pickup ? magnet : 0) + range
      ) {
        const pull = range > 0 ? Math.min(32, 11 / this.size) : 11
        o.x += (m.x - o.x) * dt * pull
        o.y += (m.y - o.y) * dt * pull
        dist = distance(m, o)
      }
      // Small rodents stand below their nominal gallery position. Include
      // the lower half of their sprite when the jaws skim the floor.
      if (dist > hit && o.kind === 'scorpion' && o.stage === 4 && o.home !== undefined && m.y > o.y) {
        const belly = o.y + Math.max(0, 10 - o.r)
        dist = Math.hypot(m.x - o.x, Math.max(0, m.y - belly))
      }
      if (dist > hit) {
        if (
          o.kind !== 'rock' &&
          (this.on('D18') || (this.mods[18] && m.boosting)) &&
          m.points.some((p) => distance(p, o) < o.r + 12)
        )
          this.hit(o, this.power(), 1)
        continue
      }
      if (
        o.reaction?.mode === 'charge' &&
        !m.boosting &&
        !this.immune &&
        this.pull <= this.time &&
        (o.stunnedUntil ?? 0) <= this.time &&
        this.world.damage.get(o)?.wrecked === undefined
      ) {
        this.damage(0.5, 'nest')
        o.reaction.mode = 'recover'
        o.reaction.until = this.time + 1.55
        o.vx = -o.reaction.side * 64
        o.guard = this.time + 0.32
        continue
      }
      if (hazards.has(o.kind)) {
        this.damage(o.kind === 'mine' ? 1 : 0.5, o.kind)
        this.world.hurt(o)
        continue
      }
      if (
        o.kind === 'mole' &&
        !o.hunter &&
        !o.guardian &&
        encounter(o, this.rank) === 'hunt' &&
        !m.boosting
      ) {
        this.damage(1, 'mole')
        continue
      }
      if (o.kind === 'rock' && !this.on('X18') && this.drillAt(o.power!) < o.power!) {
        if (!this.immune) {
          this.msg('Drill ' + Math.floor(this.drillAt(o.power!)) + ' / ' + o.power)
          this.damage(0.5, 'rock')
        }
        continue
      }
      this.hit(o, this.power())
    }
    if (hot) {
      if (!this.lastHeat && this.time >= this.heatCD && this.t('X11') === 2) {
        this.heatShield = this.time + 2
        this.heatCD = this.time + 15
      }
      if (this.time > this.heatShield)
        this.wear(dt * 0.5 * (1 - [0, 0.35, 0.65][this.t('X11')]) * (save.rig === 6 ? 0.5 : 1), 'vent heat')
      if (this.mods[17]) this.fuel(18 * dt)
    }
    this.lastHeat = hot
    for (const p of this.shards) {
      p.x += dt * p.vx
      p.y += dt * p.vy
      p.life -= dt
      const target = this.world.entities.find(
        (o) =>
          !o.dead &&
          !giant(o.kind) &&
          visibleAt(o, this.rank) &&
          o.kind !== 'vent' &&
          !pickups.has(o.kind) &&
          o.kind !== 'rock' &&
          distance(o, p) < o.r,
      )
      if (target) {
        this.hit(target, this.crush * 0.4, 4)
        p.life = 0
      }
    }
    if (this.shards.length) this.shards = this.shards.filter((p) => p.life > 0)
  }
  step(dt: number, input: Control) {
    if (this.end || this.draft.length) return
    if (this.time === 0 && Math.hypot(input.x, input.y) > 0.08) this.m.angle = Math.atan2(input.y, input.x)
    this.time += dt
    this.immune = Math.max(0, this.immune - dt)
    this.window -= dt
    this.frenzy -= dt
    this.messageFor -= dt
    this.ring.t += dt
    this.flash = Math.max(0, this.flash - dt)
    this.shake = Math.max(0, this.shake - dt * 28)
    if (this.window <= 0) this.combo = 0
    if (this.stackUntil < this.time) this.blood = 0
    if (this.resonanceUntil < this.time) this.resonance = 0
    for (const k of Object.keys(this.cooldowns))
      this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt * (this.perfect > this.time ? 1.5 : 1))

    this.bodyScale += (this.naturalSize - this.bodyScale) * (1 - Math.exp(-6 * dt))
    const atTemple = this.world.ruins.active.some(
      (h) => Math.abs(h.x - this.m.x) < 312 && Math.abs(h.floor - 55 - this.m.y) < 105,
    )
    const lair = this.world.abyss.near(this.m.x, this.m.y)
    const focus = lair && lair.phase !== 'retreat' && lair.phase !== 'stunned' ? lair.side : 0
    this.abyssFocus += (focus - this.abyssFocus) * (1 - Math.exp(-3.7 * dt))
    this.encounterView +=
      ((this.world.titan ||
      this.world.chasms.near(this.m.x, this.m.y, 90) ||
      atTemple ||
      lair ||
      this.world.abyss.feeders.some((f) => f.near(this.m.x, this.m.y))
        ? 1
        : 0) -
        this.encounterView) *
      (1 - Math.exp(-3 * dt))
    this.world.rank = this.rank
    this.world.late = this.progress >= 0.5
    this.world.alarm = this.disturbance >= 75
    this.world.activeGuardian = this.territory.step(dt, this.time, this.m, this.rank, (text) =>
      this.msg(text),
    )
    this.world.step(
      dt,
      this.m.x,
      this.m.y,
      this.time,
      this.score,
      this.m.boosting ? 1 : Math.min(0.7, this.m.speed / 200),
    )
    for (const o of this.world.entities) if (o.kind === 'rock') this.materials.restore(o)
    this.move(dt, input)
    for (const hall of this.world.ruins.active) hall.update(this, dt)
    for (const a of this.world.abyss.active) a.update(this, dt)
    for (const f of this.world.abyss.feeders) f.update(this)
    lavaStep(this, dt)
    spores(this)
    this.predators.step(this, dt)
    if (this.rank >= 2 && this.rank <= 5 && this.m.y < 600 && this.world.entities.length) {
      this.tremor = undefined
      this.nextTremor = this.time + 7
    } else this.faults()
    this.tracks.step(this)
    this.survival(dt)
    advanceSeams(this)
    this.contacts(dt)
    if (this.health > 0) this.discoveries.step(this)
    for (const p of this.popups) {
      p.life -= dt
      p.y -= dt * 45
    }
    while (this.popups[0]?.life <= 0) this.popups.shift()
    for (const p of this.explosions) p.life -= dt
    while (this.explosions[0]?.life <= 0) this.explosions.shift()
    for (const p of this.particles) {
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += 400 * dt
    }
    if (this.particles.length) this.particles = this.particles.filter((p) => p.life > 0)
    if (this.health <= 0) {
      if (this.t('E14') && !this.usedFailsafe) {
        this.usedFailsafe = true
        this.health = 1
        this.recentHit = Infinity
        this.immune = 2 * this.t('E14')
        this.msg('Failsafe engaged')
      } else {
        this.finish()
      }
    } else if (this.scrap >= this.goal && this.time >= this.nextDraft) this.offer()
  }
}
