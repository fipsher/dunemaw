import type { Game } from './game.ts'
import { specialize } from './roster.ts'
import type { Entity } from './world.ts'

const dash = 0.39
type Phase = 'stalk' | 'aim' | 'lunge' | 'recover' | 'prey'

// One mobile hunter joins the ordinary entity list. It keeps its identity,
// size, weak-point progress and loot when the player grows past it.
export class Predators {
  actor?: Entity
  track: { x: number; y: number }[] = []
  phase: Phase = 'stalk'
  until = 0
  windup = 0
  fromX = 0
  fromY = 0
  toX = 0
  toY = 0
  private teachPulse = false
  private count = 0
  private wait = 4
  private attacks = 0
  private strike: 'single' | 'first' | 'second' = 'single'
  private side = 1
  constructor(seed: number) {
    this.side = seed % 2 ? 1 : -1
  }
  get danger() {
    return this.phase === 'aim' || this.phase === 'lunge'
  }
  get alert() {
    if (!this.actor || this.actor.dead) return ''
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
    this.windup = followUp ? 0.85 : 1.12 - 0.08 * (g.rank - 2)
    this.until = g.time + this.windup
    this.fromX = e.x
    this.fromY = e.y
    const predict = this.windup + dash * 0.72
    this.toX = e.x + (g.m.x + g.m.vx * predict - e.x) / 0.72
    this.toY = Math.max(e.r, Math.min(599, e.y + (g.m.y + g.m.vy * predict - e.y) / 0.72))
    e.vx = (this.toX - e.x) / dash
  }
  private clear() {
    this.actor = undefined
    this.track.length = 0
    this.phase = 'stalk'
    this.wait = 4 + (this.count % 3)
  }
  step(g: Game, dt: number) {
    const { m, rank, time, world } = g
    const scale = 23 + (rank - 2) * 10
    if (
      !world.entities.length ||
      rank < 2 ||
      rank > 6 ||
      m.y >= 600 ||
      world.activeGuardian ||
      g.pursuit ||
      this.actor?.dead
    ) {
      this.clear()
      return
    }
    if (!this.actor) {
      if (rank > 5 || m.y < 24 || (this.wait -= dt) > 0) return
      this.side *= -1
      const x = m.x + Math.cos(m.angle) * scale * 0.8
      const y = Math.max(16, Math.min(584, m.y + this.side * scale))
      this.actor = specialize(
        {
          id: '@hunter' + this.count++,
          kind: rank === 2 ? 'bug' : 'scorpion',
          x,
          y,
          r: rank === 2 ? 2.5 : 12,
          hp: 1,
          tier: 1,
          dead: false,
        },
        0.9,
        rank + 1,
      )
      this.attacks = 0
      this.until = time + 1.7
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
    const last = this.track.at(-1)
    if (!last || Math.hypot(last.x - e.x, last.y - e.y) > e.r * 0.4) {
      this.track.push({ x: e.x, y: e.y })
      if (this.track.length > 14) this.track.shift()
    }
    if (!world.entities.includes(e)) world.entities.push(e)
    if (rank >= e.stage!) {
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
    if ((e.stunnedUntil ?? 0) > time || (e.windupUntil ?? 0) > time) {
      this.phase = 'recover'
      this.until = time + 1.1
      return
    }
    if (this.phase === 'recover') {
      if (time < this.until) return
      if (this.attacks >= 3) {
        this.clear()
        return
      }
      this.phase = 'stalk'
      this.side *= -1
      this.until = time + 2.4 + (this.attacks % 2) * 0.9
    }
    if (this.phase === 'stalk') {
      // Flank the player without turning the chase into contact damage.
      const flank = Math.max(15, Math.min(585, m.y + this.side * scale * 0.78))
      e.vx = (m.x + m.vx * 0.65 - e.x) * 2.4
      e.x += e.vx * dt
      e.y += (flank - e.y) * 2.4 * dt
      if (time < this.until || m.boosting || m.y < 12 || m.y > 598) return
      this.aim(g, e, false)
    }
    if (this.phase === 'aim' && time >= this.until) {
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
          m.y <= 598 &&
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

export function drawPredators(c: CanvasRenderingContext2D, g: Game, px: number) {
  const p = g.predators,
    e = p.actor
  if (!e || e.dead || p.phase === 'prey' || p.phase === 'recover') return
  c.save()
  const color = p.danger ? '#ff6043' : '#ffae4a'
  c.lineCap = 'round'
  if (p.danger) {
    const dx = p.toX - e.x,
      dy = p.toY - e.y
    const progress = p.phase === 'aim' ? 1 - (p.until - g.time) / p.windup : 1
    c.beginPath()
    c.moveTo(e.x, e.y)
    c.lineTo(p.toX, p.toY)
    c.strokeStyle = '#ff452849'
    c.lineWidth = 2 * (e.r + 21 * g.size)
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
