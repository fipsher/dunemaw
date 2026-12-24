import { arrivalStage, layers } from './depth.ts'
import { encounter } from './growth.ts'
import type { Entity } from './world.ts'
import type { Point } from './motion.ts'

const names = [
  '',
  'Clay Stalker',
  'Shale Maw',
  'Granite Warden',
  'Basalt Horn',
  'Crystal Matriarch',
  'Furnace King',
  'Vault Keeper',
  'Abyss Sovereign',
]

// Local timers pause while the worm is in another layer. Keep a single record
// for each guardian even when the terrain under it streams out of memory.
export class Territory {
  index: number
  level = 0
  recovery = 0
  pursuit = 0
  defeated = false
  private guardian?: Entity
  private nextCharge = 0
  private dashUntil = 0
  private warning = 0
  private charges = 0
  private phase = 0
  interrupt(e: Entity, time: number) {
    if (e !== this.guardian) return
    e.windupUntil = undefined
    e.vx = e.vy = 0
    this.dashUntil = time + 0.62
    this.nextCharge = time + 2.25
  }
  constructor(index: number) {
    this.index = index
  }
  disturb(amount: number) {
    if (this.index && !this.defeated && !this.recovery && !this.guardian)
      this.level = Math.min(100, this.level + amount)
  }
  defeat() {
    this.defeated = true
    this.guardian = undefined
    this.level = this.pursuit = 0
  }
  step(dt: number, time: number, m: Point, rank: number, notify: (message: string) => void) {
    this.recovery = Math.max(0, this.recovery - dt)
    const threshold = this.level >= 90 ? 4 : Math.floor(this.level / 25)
    if (threshold > this.warning) {
      this.warning = threshold
      notify(
        ['', 'Distant tremors', 'The ground is shaking', 'Guardian stirring', 'Guardian approaching!'][
          threshold
        ],
      )
    }
    if (this.level < 100 || this.defeated) return
    const stage = arrivalStage(this.index) + 1
    const r = Math.min(62, stage * 5)
    if (!this.guardian) {
      this.guardian = {
        id: 'guardian:' + this.index,
        guardian: this.index,
        boss: names[this.index],
        kind: 'mole',
        stage,
        r,
        hp: 3,
        tier: stage,
        x: m.x + Math.max(85, r * 5),
        y: m.y,
        dead: false,
        vx: 0,
        vy: 0,
      }
      this.pursuit = rank + 1 < stage ? 30 : 0
      this.nextCharge = time + 1.6
      notify(names[this.index] + (this.pursuit ? ' · Escape!' : ' · Strike the core'))
    }
    const e = this.guardian
    if (encounter(e, rank) !== 'escape') this.pursuit = 0
    if (this.pursuit && (this.pursuit -= dt) <= 0) {
      this.guardian = undefined
      this.warning = this.level = this.pursuit = 0
      this.phase = this.charges = 0
      this.recovery = 30
      notify('Pursuit escaped · Feed and recover')
      return
    }
    const phase = Math.min(2, Math.max(e.strikes ?? 0, 3 - e.hp))
    if (phase > this.phase) {
      this.phase = phase
      this.interrupt(e, time)
      notify(phase === 1 ? 'Core exposed · Watch for shockwaves' : 'Last plate · Faster charges')
    }
    if ((e.stunnedUntil ?? 0) > time) return e
    const trail = (e.burrow ??= [])
    const last = trail.at(-1)
    if (!last || Math.hypot(last.x - e.x, last.y - e.y) > 10) {
      trail.push({ x: e.x, y: e.y })
      if (trail.length > 24) trail.shift()
    }
    const dx = m.x - e.x,
      dy = m.y - e.y,
      d = Math.max(1, Math.hypot(dx, dy))
    // Lock the attack vector during the warning so lateral steering can evade it.
    if (time >= this.nextCharge) {
      e.windupUntil = time + 0.85

      this.nextCharge = time + (this.pursuit && this.pursuit < 5 ? 2.5 : 4 - phase * 0.45)
      // At close range, alternate a directional rush and a stationary pulse.
      const shock = (++this.charges % 2 === 0 || (phase === 1 && d < r * 2)) && d < r * 3.4
      e.heavy = shock && phase === 2
      if (e.heavy) e.windupUntil += 0.55
      this.dashUntil = e.windupUntil + 0.85
      const speed = shock ? 0 : Math.min(420, Math.max(120, d * (1.5 + phase * 0.18)))
      e.vx = (speed * dx) / d
      e.vy = (speed * dy) / d
    }
    if (time >= (e.windupUntil ?? 0)) {
      if (time >= this.dashUntil) {
        e.windupUntil = undefined
        const speed = Math.min(210, 30 + stage * 10 + d * 0.16)
        e.vx = (dx * speed) / d
        e.vy = (dy * speed) / d
      }
      e.x += dt * e.vx!
      e.y = Math.max(
        layers[this.index].depth,
        Math.min((layers[this.index + 1]?.depth ?? Infinity) - 1, e.y + dt * e.vy!),
      )
    }
    return e
  }
}
