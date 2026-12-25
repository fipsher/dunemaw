import type { Game } from './game.ts'
import { specialize } from './roster.ts'
import type { Entity } from './world.ts'

const dash = 0.39
type Phase = 'retreat' | 'stalk' | 'aim' | 'lunge' | 'recover' | 'prey'

// One mobile hunter joins the ordinary entity list. It keeps its identity,
// size, weak-point progress and loot when the player grows past it.
class Hunter {
  actor?: Entity
  phase: Phase = 'stalk'
  until = 0
  windup = 0
  fromX = 0
  fromY = 0
  toX = 0
  toY = 0
  private teachPulse = false
  private count = 0
  private attacks = 0
  private strike: 'single' | 'first' | 'second' = 'single'
  private side = 1
  bornRank: number
  role: string
  constructor(g: Game, id: number, stage: number, form: number, index: number) {
    this.bornRank = g.rank
    this.count = id
    this.side = id % 2 ? -1 : 1
    this.role =
      stage === 2
        ? 'ambush'
        : stage <= 3
          ? 'charge'
          : stage === 4
            ? 'ambush'
            : stage === 5
              ? 'pounce'
              : stage === 6
                ? 'venom'
                : stage === 7
                  ? 'laser'
                  : 'drill'
    const scale = 23 + (g.rank - 2) * 10
    const kind =
      stage === 2 ? 'grub' : stage <= 3 ? 'bug' : stage <= 6 ? 'scorpion' : stage === 7 ? 'scout' : 'mole'
    this.actor = specialize(
      {
        id: '@hunter' + id,
        kind,
        x: g.m.x + Math.cos(g.m.angle) * scale * (index === 2 ? -1 : 0.8),
        y: Math.max(16, g.m.y + this.side * scale),
        r: stage <= 3 ? 2.5 : 12,
        hp: 1,
        tier: 1,
        dead: false,
        hunter: true,
      },
      (form + 0.5) / 4,
      stage,
    )
    this.until = g.time + 1.7 + index * 0.47
  }
  get ranged() {
    return this.role === 'venom' || this.role === 'laser'
  }
  private clamp(y: number) {
    return Math.max(this.actor?.r ?? 1, y)
  }
  get danger() {
    return this.phase === 'aim' || this.phase === 'lunge'
  }
  get alert() {
    if (!this.actor || this.actor.dead) return ''
    if (this.danger && this.ranged)
      return this.role === 'laser' ? 'Laser · Cross the beam!' : 'Poison · Leave the circle!'
    if (this.danger && this.role === 'ambush') return 'Ambush · Move away!'
    if (this.danger && this.strike === 'second') return 'Second strike · Dodge again!'
    if (this.danger && this.strike === 'first') return 'Iguana · Dodge twice!'
    if (this.danger) return this.teachPulse ? 'Dodge sideways or tap Pulse!' : 'Dodge the red path!'
    if (this.phase === 'stalk')
      return this.teachPulse && !this.attacks
        ? this.actor.variant + ' · Pulse to stun'
        : this.actor.variant + ' is stalking you'
    return ''
  }
  contact() {
    this.strike = 'single'
    this.phase = 'recover'
    this.until += 1.8
  }
  private aim(g: Game, e: Entity, followUp: boolean) {
    this.phase = 'aim'
    // Only the adult iguana can retry its opening pounce.
    const opening = e.kind === 'scorpion' && e.stage === 5 && e.form === 3 && !this.attacks
    this.strike = followUp ? 'second' : opening ? 'first' : 'single'
    this.windup = followUp ? 0.85 : Math.max(0.85, 1.12 - 0.08 * (g.rank - 2))
    this.until = g.time + this.windup
    this.fromX = e.x
    this.fromY = e.y
    const predict = this.windup + dash * 0.72
    this.toX = e.x + (g.m.x + g.m.vx * predict - e.x) / 0.72
    this.toY = this.clamp(e.y + (g.m.y + g.m.vy * predict - e.y) / 0.72)
    if (this.role === 'drill') {
      this.toX = e.x + (this.toX - e.x) * 1.45
      this.toY = this.clamp(e.y + (this.toY - e.y) * 1.45)
    }
    if (this.ranged || this.role === 'ambush') {
      this.toX = g.m.x + g.m.vx * 0.6
      this.toY = this.clamp(g.m.y + g.m.vy * 0.6)
    }
    e.vx = (this.toX - e.x) / dash
  }
  private clear() {
    this.actor = undefined
    this.phase = 'stalk'
  }
  step(g: Game, dt: number) {
    const { m, rank, time, world } = g
    const scale = 23 + (rank - 2) * 10
    if (!this.actor || this.actor.dead) {
      this.clear()
      return
    }
    const e = this.actor
    const dist = Math.hypot(m.x - e.x, m.y - e.y)
    this.teachPulse =
      this.count === 1 &&
      g.build.slots.includes('pulse') &&
      !g.cooldowns.pulse &&
      g.energy >= 10 &&
      dist <= g.pulseRadius + e.r
    if (dist > scale * 3.8) {
      this.clear()
      return
    }
    if (!world.entities.includes(e)) world.entities.push(e)
    if (rank > this.bornRank && rank >= e.stage!) {
      e.hunter = false
      if (this.phase !== 'prey') {
        this.phase = 'prey'
        this.until = time + 12
        e.windupUntil = undefined
        g.msg('Hunt the ' + e.variant + '!')
      }
      e.vx = Math.sign(e.x - m.x) * scale * 0.25
      e.x += e.vx * dt
      if (time > this.until) this.clear()
      return
    }
    if (this.phase === 'retreat') {
      e.x += (Math.sign(e.x - m.x) || this.side) * scale * 1.6 * dt
      e.y = this.clamp(e.y + this.side * scale * dt)
      if (time >= this.until) this.clear()
      return
    }
    if ((e.stunnedUntil ?? 0) > time || (e.windupUntil ?? 0) > time) {
      this.phase = 'recover'
      this.until = time + 1.1
      return
    }
    if (this.phase === 'recover') {
      if (time < this.until) return
      if (this.attacks >= 3 || (e.combat && e.combat.hp <= e.combat.max * 0.2)) {
        this.phase = 'retreat'
        this.until = time + 2
        return
      }
      this.phase = 'stalk'
      this.side *= -1
      this.until = time + 2.4 + (this.attacks % 2) * 0.9
    }
    if (this.phase === 'stalk') {
      // Flank the player without turning the chase into contact damage.
      const flank = this.clamp(m.y + this.side * scale * (this.role === 'ambush' ? 1.3 : 0.78))
      e.vx = (m.x + m.vx * 0.65 - e.x) * 2.4
      e.x += e.vx * dt
      e.y += (flank - e.y) * 2.4 * dt
      if (time < this.until || m.y < 12) return
      this.aim(g, e, false)
    }
    if (this.phase === 'aim' && this.role === 'laser' && time < this.until - 0.45) {
      this.toX = m.x + m.vx * 0.32
      this.toY = m.y + m.vy * 0.32
    }
    if (this.phase === 'aim' && time >= this.until) {
      if (this.ranged) {
        const dx = this.toX - e.x,
          dy = this.toY - e.y
        const u =
          this.role === 'laser'
            ? Math.min(1, Math.max(0, ((m.x - e.x) * dx + (m.y - e.y) * dy) / (dx * dx + dy * dy || 1)))
            : 1
        const r = this.role === 'laser' ? 4 + 15 * g.size : 12 + 15 * g.size
        g.ring = { x: this.toX, y: this.toY, r, t: 0 }
        if (Math.hypot(m.x - e.x - u * dx, m.y - e.y - u * dy) < r) g.damage(1, this.role)
        this.attacks++
        this.phase = 'recover'
        this.until = time + 2.2
        return
      }
      this.phase = 'lunge'
      this.until = time + dash
      this.attacks++
    }
    if (this.phase === 'lunge') {
      const t = Math.min(1, 1 - (this.until - time) / dash)
      e.x = this.fromX + (this.toX - this.fromX) * t
      e.y = this.fromY + (this.toY - this.fromY) * t
      if (time >= this.until) {
        // A boost or a long escape breaks the combo. Lock a fresh lane only
        // after the first strike ends, with its own full warning.
        if (
          this.strike === 'first' &&
          !m.boosting &&
          m.y >= 12 &&
          Math.hypot(m.x - e.x, m.y - e.y) <= scale * 2.5
        ) {
          this.aim(g, e, true)
          return
        }
        this.phase = 'recover'
        this.until = time + 1.8
      }
    }
  }
}

export class Predators {
  pack: Hunter[] = []
  private wait = 4
  private count = 0
  private lastKills = 0
  private noise = 0
  private recent: string[] = []
  private state: number
  constructor(seed: number) {
    this.state = seed
  }
  disturb(n: number) {
    if (!this.pack.length) this.noise = Math.min(8, this.noise + n)
  }
  private roll() {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0
    return this.state / 4294967296
  }
  private get lead() {
    return this.pack.find((h) => h.danger) ?? this.pack[0]
  }
  get actor() {
    return this.lead?.actor
  }
  get phase() {
    return this.lead?.phase ?? 'stalk'
  }
  get danger() {
    return !!this.lead?.danger
  }
  get alert() {
    return this.lead?.alert ?? ''
  }
  get fromX() {
    return this.lead?.fromX ?? 0
  }
  get fromY() {
    return this.lead?.fromY ?? 0
  }
  get toX() {
    return this.lead?.toX ?? 0
  }
  get toY() {
    return this.lead?.toY ?? 0
  }
  get until() {
    return this.lead?.until ?? 0
  }
  get windup() {
    return this.lead?.windup ?? 0
  }
  step(g: Game, dt: number) {
    const { world, m, rank } = g
    const kills = Math.max(0, g.kills - this.lastKills)
    this.lastKills = g.kills
    if (
      !world.entities.length ||
      rank < 2 ||
      rank > 10 ||
      m.y < 12 ||
      world.activeGuardian ||
      g.pursuit ||
      (world.titan && !world.titan.dead) ||
      g.discoveries.wardenHealth !== undefined ||
      g.discoveries.strike?.kind === 'warden' ||
      world.entities.some((e) => e.boss && !e.dead && Math.hypot(e.x - m.x, e.y - m.y) < 260)
    ) {
      if (this.pack.length) this.wait = 20
      this.pack = []
      this.noise = 0
      return
    }
    if (!this.pack.length) {
      this.wait -= dt
      this.noise = Math.min(
        8,
        Math.max(
          0,
          this.noise + kills * 1.6 + dt * (m.boosting ? 2.4 : !g.inTunnel && m.speed > 25 ? 0.32 : -0.7),
        ),
      )
      if (this.wait > 0 || this.noise < 5 || m.y < 24) return
      this.noise = 0
      const size = rank < 3 ? 1 : this.roll() < 0.45 ? 1 : this.roll() < 0.65 ? 2 : 3
      for (let i = 0; i < size; i++) {
        const stage = Math.max(2, rank + (i === 1 ? -1 : i === 2 ? 0 : this.roll() < 0.58 ? 1 : 0))
        let form = Math.floor(this.roll() * 4)
        for (let n = 0; n < 4 && this.recent.includes(stage + ':' + form); n++) form = (form + 1) % 4
        this.recent = [stage + ':' + form, ...this.recent.slice(0, 1)]
        this.pack.push(new Hunter(g, ++this.count, stage, form, i))
      }
    }
    for (const h of this.pack) h.step(g, dt)
    if (this.pack.some((h) => !h.actor)) this.pack = this.pack.filter((h) => h.actor)
    if (!this.pack.length) this.wait = 20 + this.roll() * 10
  }
}
export function drawPredators(c: CanvasRenderingContext2D, g: Game, px: number) {
  for (const p of g.predators.pack) drawHunter(c, g, px, p)
}
function drawHunter(c: CanvasRenderingContext2D, g: Game, px: number, p: Hunter) {
  const e = p.actor
  if (!e || e.dead || p.phase === 'prey' || p.phase === 'recover') return
  c.save()
  const color = p.danger ? '#ff6043' : '#ffae4a'
  c.lineCap = 'round'
  if (p.danger) {
    if (p.role === 'venom' || p.role === 'ambush') {
      c.beginPath()
      c.arc(p.toX, p.toY, 12 + 15 * g.size, 0, Math.PI * 2)
      c.fillStyle = '#ff463951'
      c.fill()
      c.strokeStyle = color
      c.lineWidth = 2 * px
      c.stroke()
    }
    const dx = p.toX - e.x,
      dy = p.toY - e.y
    const progress = p.phase === 'aim' ? 1 - (p.until - g.time) / p.windup : 1
    if (p.role === 'venom') {
      const u = Math.max(0, 2 * progress - 1)
      c.beginPath()
      c.arc(e.x + dx * u, e.y + dy * u, Math.max(4 * px, e.r * 0.3), 0, Math.PI * 2)
      c.fillStyle = '#beff48'
      c.fill()
    }
    c.beginPath()
    c.moveTo(e.x, e.y)
    c.lineTo(p.toX, p.toY)
    c.strokeStyle = '#ff452849'
    c.lineWidth = p.ranged ? 3 * px : 2 * (e.r + 21 * g.size)
    c.stroke()
    c.lineWidth = 2 * px
    c.strokeStyle = color
    c.setLineDash([6 * px, 5 * px])
    c.stroke()
    c.setLineDash([])
    c.beginPath()
    c.moveTo(e.x, e.y)
    c.lineTo(e.x + dx * progress, e.y + dy * progress)
    c.strokeStyle = '#ffedb9'
    c.stroke()
  }
  c.beginPath()
  c.arc(e.x, e.y, e.r + 5 * px, 0, Math.PI * 2)
  c.lineWidth = 3.5 * px
  c.strokeStyle = '#301918'
  c.stroke()
  c.lineWidth = 1.8 * px
  c.strokeStyle = color
  c.stroke()
  c.restore()
}
