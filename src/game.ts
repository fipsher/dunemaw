import { Motion } from './motion.ts'
import { World, type Entity, type Kind } from './world.ts'

export const parts = [
  ['Reactor', 'Reduce energy drain by 6%', 'bolt'],
  ['Cutter', 'Increase bite radius by 5%', 'gear'],
  ['Intake', 'Extend pickup range by 15', 'magnet'],
  ['Plating', 'Add 8 starting armor', 'shield'],
  ['Turbine', 'Increase speed by 3%', 'boost'],
  ['Hydraulics', 'Improve steering by 5%', 'turn'],
] as const
export const blueprints = ['Quarry Crusher', 'Iron Mole', 'Flying Fortress', 'Armored Express']
const meta = {
  blueprints: 1,
  rig: 0,
  best: 0,
  gems: 0,
  levels: [0, 0, 0, 0, 0, 0],
  sound: true,
  reduce: false,
  runs: 0,
  bosses: 0,
  record: 0,
}
export function load() {
  const out = { ...meta, levels: meta.levels.slice() }
  try {
    const raw = JSON.parse(localStorage.getItem('dunemaw.v2') || localStorage.getItem('dunemaw') || '{}')
    for (const key of ['best', 'gems', 'record', 'bosses', 'runs'] as const)
      if (key === 'record' ? Number.isFinite(raw[key]) : Number.isSafeInteger(raw[key]))
        out[key] = Math.max(0, raw[key])
    out.blueprints = 1 | (raw.blueprints & 15)
    out.rig = raw.rig >= 0 && raw.rig < 4 && out.blueprints & (1 << raw.rig) ? raw.rig : 0
    out.sound = raw.sound !== false
    out.reduce = raw.reduce ?? globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false
    out.levels = parts.map((_, i) => Math.min(5, Math.max(0, Number(raw.levels?.[i]) || 0)))
  } catch {}
  return out
}
export const save = load()
export function persist() {
  try {
    localStorage.setItem('dunemaw.v2', JSON.stringify(save))
  } catch {}
}
export function buy(i: number) {
  const cost = 5 * (1 + save.levels[i])
  if (save.gems >= cost && save.levels[i] < 5) {
    save.levels[i]++
    save.gems -= cost
    persist()
  }
}
export const cards = [
  ['Overdrive', '+12% cruising speed', 'boost'],
  ['Pivot joints', '+20% turning speed', 'turn'],
  ['Wide bore', '+15% cutter reach', 'gear'],
  ['Magnetic coils', '+35 pickup range', 'magnet'],
  ['Fuel cells', '+30% energy from prey', 'bolt'],
  ['Steel shell', 'Repair 40 and add 15 max armor', 'shield'],
  ['Recycler', 'Recover 8 energy per machine', 'tool'],
  ['Aftershock', '+40 pulse radius', 'blast'],
  ['Ram', 'Smash through a higher tier while cruising', 'shield'],
  ['Vortex', 'Pull in targets from 100 units away', 'magnet'],
  ['Quake', 'Crush targets as you land', 'blast'],
  ['Predator', '+20% speed and tighter turns', 'boost'],
  ['Excavator', 'Double crystal yield below 300 m', 'tool'],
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
const food = new Set<Kind>(['goat', 'bird', 'bug'])
const hazards = new Set<Kind>(['shot', 'mine'])
export class Game {
  m = new Motion()
  world: World
  time = 0
  energy = 100
  maxArmor = 100 + 8 * save.levels[3] + (save.rig === 1 ? 25 : 0)
  armor = this.maxArmor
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
  shake = 0
  message = ''
  messageFor = 0
  draft: number[] = []
  mods = cards.map(() => 0)
  skill = 0
  charge = 0
  particles: Particle[] = []
  trails = new Map<number, Float32Array[]>()
  private lastX = 0
  private lastY = 40
  popups: { x: number; y: number; msg: string; life: number }[] = []
  explosions: { x: number; y: number; life: number }[] = []
  private end = false
  private random: number
  constructor(seed: number) {
    this.world = new World(seed)
    this.random = seed
  }
  get goal() {
    return Math.min(60, 12 + (this.level - 1) * 6)
  }
  get tier() {
    return Math.min(6, 1 + Math.floor((this.level - 1) / 5))
  }
  get size() {
    return 1 + 0.08 * (this.tier - 1) + 0.035 * save.levels[1] + 0.045 * this.mods[2]
  }
  get evolution() {
    return ['Ram', 'Vortex', 'Quake', 'Predator', 'Excavator'].filter((_, i) => this.mods[8 + i]).join(' ')
  }
  private roll() {
    this.random = (Math.imul(this.random, 1664525) + 1013904223) >>> 0
    return this.random / 4294967296
  }
  msg(text: string) {
    this.message = text
    this.messageFor = 1.65
  }
  grant(n: number) {
    this.gems += n
    save.gems += n
    persist()
  }
  offer() {
    const major = this.level % 5 === 0
    let pool = major
      ? this.level === 5
        ? [8, 9, 10]
        : [8, 9, 10, 11, 12]
      : [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => this.mods[i] < [3, 4, 4, 4, 4, 10000, 3, 3][i])
    for (const i of [8, 9, 10]) if (pool.length < 3) pool.push(i)
    for (let i = 0; i < 3; i++) this.draft.push(pool.splice(Math.floor(this.roll() * pool.length), 1)[0])
  }
  choose(i: number) {
    if (!this.draft.includes(i)) return
    this.mods[i]++
    this.scrap -= this.goal
    this.level++
    this.draft = []
    if (i === 5 || i === 8) {
      this.maxArmor += 15
      this.armor = Math.min(this.maxArmor, this.armor + 40)
    }
    if (i === 9) this.energy = 100
    if (i === 10) this.charge = 100
    this.msg(cards[i][0] + ' fitted')
  }
  burst(x: number, y: number, color: string, count = 12) {
    for (let i = 0; i < count && this.particles.length < 150; i++) {
      const a = Math.random() * 6.28,
        s = 30 + Math.random() * 165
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
  damage(n: number) {
    if (this.immune > 0 || this.frenzy > 0) return
    this.armor = Math.max(0, this.armor - n)
    this.combo = 0
    this.immune = 1
    this.flash = 0.35
    this.shake = 8
    this.burst(this.m.x, this.m.y, '#ff4532')
  }
  consume(o: Entity) {
    if (o.dead) return
    this.burst(o.x, o.y, o.kind === 'crystal' ? '#22fff5' : food.has(o.kind) ? '#fff6de' : '#ffb527')
    const wasEvent = this.world.event
    const destroyed = this.world.hurt(o)
    if (!destroyed) {
      this.msg('Direct hit  ·  ' + o.hp + ' left')
      return
    }
    if (wasEvent && !this.world.event && !o.boss) {
      this.grant(4)
      this.msg('Event complete  +4 ◆')
    }
    if (o.kind === 'shot') return
    if (o.kind === 'crystal') {
      const n = o.y > 300 ? 1 + this.mods[12] : 1
      this.grant(n)
      this.score += 25
      this.popups.push({ x: o.x, y: o.y, msg: '+' + n + ' ◆', life: 0.8 })
      return
    }
    if (o.kind === 'battery') {
      this.energy = Math.min(100, this.energy + 30)
      this.msg('+30 energy')
      return
    }
    this.kills++
    this.combo++
    this.window = 3
    const eat = food.has(o.kind),
      big = ['truck', 'tank', 'train', 'heli', 'factory'].includes(o.kind)
    const reward = eat ? 2 : big ? 12 : 5
    const pts = reward * 5 * Math.min(10, this.combo) * (this.frenzy > 0 ? 2 : 1)
    this.scrap += reward
    this.score += pts
    this.popups.push({ x: o.x, y: o.y, msg: '+' + pts, life: 0.7 })
    if (big || o.kind === 'barrel' || o.kind === 'mine') {
      this.explosions.push({ x: o.x, y: o.y, life: 0.42 })
      this.burst(o.x, o.y, '#ff6921', 20)
      if (o.kind === 'barrel') {
        for (const nearby of this.world.entities)
          if (
            !nearby.dead &&
            nearby.tier <= this.tier + 1 &&
            Math.hypot(nearby.x - o.x, nearby.y - o.y) < 116
          )
            this.consume(nearby)
      }
    }
    this.energy = Math.min(100, this.energy + (eat ? 7 * (1 + this.mods[4] * 0.3) : this.mods[6] * 8))
    this.charge = Math.min(100, this.charge + reward * 1.6)
    this.shake = Math.max(this.shake, big ? 5 : 1.5)
    if (o.boss) {
      const unlock = 1 << blueprints.indexOf(o.boss)
      const fresh = !(save.blueprints & unlock)
      save.blueprints |= unlock
      save.bosses++
      this.grant(15)
      this.msg(fresh ? 'Blueprint unlocked' : o.boss + '  +15 ◆')
      this.armor = this.maxArmor
    }
    if (this.kills % 12 === 0) this.grant(2)
    if (this.combo >= 9 && this.frenzy <= 0) this.rage()
  }
  rage() {
    this.frenzy = 5
    this.combo = 0
    this.energy = Math.min(100, this.energy + 20)
    this.msg('Frenzy')
  }
  pulse(ultimate = false) {
    if (ultimate) {
      if (this.charge < 100) return
      this.charge = 0
      this.rage()
    } else {
      if (this.skill > 0) return
      this.skill = save.rig === 3 ? 6 : 10
    }
    this.blast(ultimate ? 175 : 92 + this.mods[7] * 40)
  }
  blast(r: number) {
    this.shake = 6
    this.ring = { x: this.m.x, y: this.m.y, r, t: 0 }
    for (const o of this.world.entities)
      if (!o.dead && o.tier <= this.tier + 1 && Math.hypot(o.x - this.m.x, o.y - this.m.y) < r)
        this.consume(o)
  }
  ring = { x: 0, y: 0, r: 0, t: 1 }
  private carve() {
    const { x, y } = this.m
    if (Math.hypot(x - this.lastX, y - this.lastY) < 5) return
    if (y > -24 * this.size) {
      const key = Math.floor(x / 512)
      let list = this.trails.get(key)
      if (!list) {
        list = []
        this.trails.set(key, list)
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
    this.lastX = x
    this.lastY = y
  }
  step(dt: number, input: Control) {
    if (this.end || this.draft.length) return
    const m = this.m,
      old = m.y
    this.time += dt
    this.immune -= dt
    this.window -= dt
    this.frenzy -= dt
    this.skill -= dt
    this.messageFor -= dt
    this.ring.t += dt
    this.flash = Math.max(0, this.flash - dt)
    this.shake = Math.max(0, this.shake - dt * 28)
    if (this.window <= 0) this.combo = 0
    this.world.step(dt, m.x, m.y, this.time, this.score)
    const tier = this.tier + this.mods[8]
    m.step(
      dt,
      input,
      {
        size: this.size,
        segments: 9 + this.tier,
        turn:
          1 + (save.rig === 2 ? 0.3 : 0) + this.mods[1] * 0.2 + this.mods[11] * 0.2 + save.levels[5] * 0.05,
        speed: 1 + 0.03 * save.levels[4] + this.mods[0] * 0.12 + this.mods[11] * 0.2,
        free: this.frenzy > 0,
        energy: this.energy,
      },
      (x, y, b) => this.world.blocked(x, y, b, tier),
    )
    this.carve()
    if (old < 0 !== m.y < 0) {
      this.burst(m.x, 0, '#ffb548', 26)
      this.shake = 3
      if (m.y > 0 && this.mods[10]) this.blast(80 + this.mods[10] * 20)
    }
    this.energy = Math.max(
      0,
      this.energy - dt * (1.5 * (1 - save.levels[0] * 0.06) + (m.boosting && this.frenzy <= 0 ? 3 : 0)),
    )
    if (!this.energy) this.armor = Math.max(0, this.armor - 4 * dt)
    const reach = 18 * this.size + this.mods[2] * 1.89 + save.levels[1] * 0.27
    for (const o of this.world.entities) {
      if (o.dead || (o.guard ?? 0) > this.time || Math.abs(o.x - m.x) > 400) continue
      const dist = Math.hypot(o.x - m.x, o.y - m.y)
      const hit = o.r + (o.kind === 'rock' && o.tier > tier + Number(m.boosting) ? 11 : reach)
      const pickup = o.kind === 'crystal' || o.kind === 'battery'
      if (
        (pickup || food.has(o.kind)) &&
        dist < hit + (pickup ? 15 * save.levels[2] + this.mods[3] * 35 : 0) + this.mods[9] * 100
      ) {
        o.x += (m.x - o.x) * dt * 11
        o.y += (m.y - o.y) * dt * 11
      }
      if (dist > hit) continue
      if (hazards.has(o.kind) && this.frenzy <= 0) {
        this.damage(o.kind === 'mine' ? 18 : 10)
        this.world.hurt(o)
        continue
      }
      if (o.tier > tier + (m.boosting ? 1 : 0) && this.frenzy <= 0) {
        if (this.immune <= 0) {
          this.msg('Requires tier ' + o.tier)
          this.damage(6)
        }
        continue
      }
      if (o.kind === 'mole' && !m.boosting) {
        this.damage(15)
        continue
      }
      this.consume(o)
    }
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
    if (this.armor <= 0) {
      this.end = true
      save.best = Math.max(save.best, this.score)
      save.record = Math.max(save.record, this.time)
      save.runs++
      persist()
    } else if (this.scrap >= this.goal) this.offer()
  }
}
