import type { Game } from './game.ts'
import type { Entity } from './world.ts'
import type { Site } from './chambers.ts'
import { galleryFloor, gallerySpan } from './frontier.ts'
import { center } from './layout.ts'

export function anchor(e: Entity) {
  const span = gallerySpan(e)
  return { x: center(e), y: galleryFloor(e) - span * e.chamber!.height * 0.17, span }
}
const hints: Record<Site, string> = {
  spring: 'Healing spring · Touch the cross',
  vein: 'Crystal seam · Boost to mine',
  vault: 'Buried cache · Pulse or boost',
  rig: 'Abandoned rig · Recover parts',
  fault: 'Loose ceiling · Move clear',
  brood: 'Brood nest · Boost to break',
  warden: 'Vault Warden · Boost at the eye',
}

type Strike = { id: string; kind: Site; x: number; y: number; r: number; until: number; duration: number }
export class Discoveries {
  spent = new Set<string>()
  hits = new Map<string, number>()
  strike?: Strike
  hint = ''
  private latched = ''
  private next = 0
  private pulseUntil = 0

  pulse(g: Game, radius: number) {
    for (const e of g.world.rooms) {
      const plan = e.chamber!
      if (!plan.site || this.spent.has(plan.id)) continue
      const { x, y } = anchor(e)
      if (!g.canReach(y) || Math.hypot(x - g.m.x, y - g.m.y) > radius) continue
      if (plan.site === 'vault') this.collect(g, e)
      if (this.strike?.id === plan.id) {
        this.strike = undefined
        this.pulseUntil = g.time + 2.2
        g.msg('Attack interrupted')
      }
    }
  }

  private collect(g: Game, e: Entity) {
    const { id, site } = e.chamber!
    const { x, y } = anchor(e)
    this.spent.add(id)
    if (this.strike?.id === id) this.strike = undefined
    this.hint = ''
    g.burst(x, y, '#ffd57c', 15)
    switch (site) {
      case 'spring':
        g.heal()
        break
      case 'rig':
        g.repair(100)
        g.fuel(30)
        g.scrap += 6
        g.msg('Rig salvaged · +6 scrap')
        break
      case 'vein':
        g.grant(3)
        g.msg('Rich seam · +3 ◆')
        break
      case 'vault':
        g.scrap += 10
        g.credits += 15
        g.msg('Cache · +10 scrap · +15 credits')
        break
      case 'brood':
        g.hunger = Math.min(100, g.hunger + 20)
        g.grant(2)
        g.msg('Nest broken · +20 food · +2 ◆')
        break
      case 'warden':
        g.openVault(x, y)
        g.grant(6)
        g.msg('Warden down · Gear +6 ◆')
        break
    }
  }

  step(g: Game) {
    const { m, time } = g
    this.hint = ''
    if (this.strike && time >= this.strike.until) {
      const s = this.strike
      this.strike = undefined
      g.ring = { x: s.x, y: s.y, r: s.r, t: 0 }
      g.burst(s.x, s.y, '#ff9348', 15)
      if (Math.hypot(m.x - s.x, m.y - s.y) < s.r)
        g.damage(s.kind === 'brood' ? 0.5 : 1, s.kind === 'fault' ? 'rockfall' : s.kind)
      if (s.kind === 'fault') this.spent.add(s.id)
      this.next = time + 1.6
    }
    let touching = '',
      nearest = Infinity
    for (const e of g.world.rooms) {
      const { id, site, height } = e.chamber!
      if (!site || this.spent.has(id) || Math.abs(center(e) - m.x) > 225) continue
      const { x, y, span } = anchor(e)
      if (span < 26 || !g.canReach(y) || (site === 'spring' && g.health === g.maxHealth)) continue
      const d = Math.hypot(x - m.x, y - m.y)
      if (d > span * 1.12 || Math.abs(y - m.y) > span * height * 0.43) continue
      const hits = this.hits.get(id) ?? 0
      if (d < nearest) {
        nearest = d
        this.hint = hints[site] + (site === 'warden' ? ' ' + hits + '/3' : '')
      }
      if (d < Math.max(6, span * 0.12) + 15 * g.size) {
        if (site === 'spring' || site === 'rig') {
          this.collect(g, e)
          continue
        }
        if (site !== 'fault' && (m.boosting || id === this.latched)) {
          touching = id
          if (id !== this.latched) {
            if (site !== 'warden' || hits === 2) {
              this.collect(g, e)
              continue
            }
            this.hits.set(id, hits + 1)
            g.drive.strike(1.25, m.angle)
            g.burst(x, y, '#ffca53')
            g.msg('Warden hit · ' + (hits + 1) + '/3')
            this.next = time + 0.45
            if (this.strike?.id === id) this.strike = undefined
          }
        }
      }
      if (
        this.strike ||
        time < this.next ||
        time < this.pulseUntil ||
        g.tremor ||
        g.world.activeGuardian ||
        g.predators.danger ||
        (g.world.titan && Math.abs(g.world.titan.x - m.x) < 240) ||
        g.world.abyss.near(m.x, m.y) ||
        g.world.abyss.feeders.some((f) => f.near(m.x, m.y))
      )
        continue
      if (site !== 'brood' && site !== 'fault' && site !== 'warden') continue
      if (site === 'fault') {
        if (g.world.damage.get(e)?.falls.some((t) => t !== undefined)) {
          this.spent.add(id)
          this.hint = ''
          continue
        }
        // Crack the roof first. The central rocks reach the floor at impact.
        g.world.damage.impact([e], x, galleryFloor(e) - 0.44 * span * height, span * 0.22, time + 0.57)
      }
      const duration = site === 'warden' ? 1.35 - hits * 0.17 : 1.15
      // The Warden predicts the current heading once, then commits.
      const aim = site === 'warden'
      const lead = Math.min(0.48, (span * 0.55) / Math.max(1, m.speed))
      this.strike = {
        id,
        kind: site,
        x: aim ? m.x + m.vx * lead : x,
        y: aim ? m.y + m.vy * lead : y,
        r: Math.min(span * 0.54, Math.max(12, g.m.speed * 0.34)),
        duration,
        until: time + duration,
      }
    }
    this.latched = touching
    if (this.strike)
      this.hint =
        this.strike.kind === 'warden'
          ? 'Warden · Dodge or hit the eye!'
          : this.strike.kind === 'brood'
            ? 'Nest bite · Dodge or boost!'
            : 'Cave-in · Leave the circle!'
  }
}
