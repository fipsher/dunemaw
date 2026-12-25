import type { Grove } from './forest.ts'
import { grow } from './family.ts'
import type { Entity } from './world.ts'
import { specialize } from './roster.ts'

export type Colony = {
  caldera?: boolean
  prism?: boolean
  grove?: Grove
  x: number
  y: number
  stage: number
  slots: string[]
  child?: string
}

type Arrival = { due: number; stage: number; roll: number; settled: boolean; birth?: number }

// IDs identify home sites in the seeded chunk, not individual animals.
// Retain only changed sites when the chunk leaves the streaming window.
export class Ecology {
  private clutches = new Map<string, number>()
  private arrivals = new Map<string, Arrival>()

  vacate(e: Entity, now: number) {
    const den = e.colony
    const stage = den?.stage ?? e.stage!
    const roll = ((e.phase ?? 0) * 13.77 + now * 0.13) % 1
    const delay = stage < 4 ? 25 : stage <= 6 ? 42 : 65
    this.arrivals.set(e.id, { due: now + delay + roll * 6, stage, roll, settled: false })
    if (!den) return
    if (den.child === e.id) den.child = undefined
    const open = den.slots.filter((id) => this.arrivals.get(id)?.settled === false)
    const empty = open.length === den.slots.length
    // A cleared rust den attracts small scavengers before its native hunters.
    // Renew the quiet period after the last kill and stagger the entrances.
    open.forEach((id, i) => {
      const a = this.arrivals.get(id)!
      a.due = now + delay + a.roll * 4 + i * 7
      if (empty && stage === 5 && i < 2) a.stage = 4
    })
  }

  restore(e: Entity, now = 0) {
    const a = this.arrivals.get(e.id)
    if (!a) {
      // Only a subset of large lizard dens start with an incubating egg.
      const den = e.colony
      if (den?.stage === 5 && e.home === den.x && Math.abs(Math.floor(den.x / 160)) % 5 <= 1) {
        const birth = this.clutches.get(e.id)
        // Start the first incubation clock when this habitat enters simulation range.
        if (birth === undefined) grow(e, Infinity, now)
        else if (now < birth + 20) grow(e, birth, now)
      }
      return
    }
    if (a.settled) {
      this.populate(e, a)
      if (a.birth !== undefined) grow(e, a.birth, now)
    } else e.dead = true
  }

  incubate(e: Entity, now: number) {
    const birth = now + 2 + (e.phase ?? 0) * 0.45
    this.clutches.set(e.id, birth)
    grow(e, birth, now)
  }

  revisit(e: Entity, now: number, x: number, y: number) {
    const a = this.arrivals.get(e.id)
    if (!a || a.settled || now < a.due) return
    const den = e.colony
    const small = a.stage < 4
    const entrance = den ? den.x + (small ? 20 : den.stage === 4 ? 52 : 64) : e.home! + 33
    const clearance = small ? 12 : Math.max(32, e.r * 2)
    if (Math.hypot(x - entrance, y - e.base!) < clearance || Math.hypot(x - e.home!, y - e.base!) < clearance)
      return
    // After an alarm or a blocked entrance, let the scout clear the
    // opening before the rest of the group follows.
    if (den && Math.hypot(x - den.x, y - den.y) < 180) {
      for (const id of den.slots) {
        const next = this.arrivals.get(id)
        if (next && next !== a && !next.settled) next.due = Math.max(next.due, now + 4)
      }
    }
    this.populate(e, a)
    if (
      den &&
      den.stage >= 4 &&
      a.stage === den.stage &&
      !den.child &&
      den.slots.some((id) => {
        if (id === e.id) return false
        const other = this.arrivals.get(id)
        return (
          !other ||
          (other.settled &&
            other.stage === den.stage &&
            (other.birth === undefined || now >= other.birth + 20))
        )
      })
    ) {
      a.birth = now + (den.stage === 5 ? 3 : 0)
      grow(e, a.birth, now)
      a.settled = true
      return
    }
    // An unobserved, long-settled colony is already at home on reloading.
    if (now - a.due < 6 || Math.hypot(x - entrance, y - e.base!) < 160) {
      e.x = entrance
      e.vx = -1
      e.arriving = true
    }
    a.settled = true
  }

  private populate(e: Entity, a: Arrival) {
    if (e.young) {
      e.r = e.young.radius
      e.size = e.young.size
      e.young = undefined
    }
    e.job = undefined
    e.maturedAt = undefined
    e.exposed = undefined
    e.dead = false
    e.hp = 1
    e.x = e.home!
    e.y = e.base!
    e.vx = e.vy = 0
    e.arriving = false
    e.activity = undefined
    e.impactAt = undefined
    e.reaction = undefined
    e.escape = undefined
    e.refuge = undefined
    e.passage = undefined
    e.combat = undefined
    e.guard = e.stunnedUntil = e.windupUntil = e.strikes = undefined
    e.r /= e.size ?? 1
    specialize(e, a.roll, a.stage)
    if (e.colony?.caldera) e.variant = 'Ember stinger'
    if (e.cliff) e.variant = 'Cliff stinger'
    if (e.forager) e.variant = 'Abyss stinger'
  }
}
