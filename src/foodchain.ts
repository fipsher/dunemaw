import { gallerySpan } from './frontier.ts'
import { point, visitNeighbor, type Escape } from './instinct.ts'
import type { Colony } from './ecology.ts'
import type { Entity, World } from './world.ts'

export type Activity =
  | 'Stalking'
  | 'Hunting'
  | 'Feeding'
  | 'Fleeing'
  | 'Challenging'
  | 'Defending'
  | 'Clash'
  | 'Retreating'
  | 'Claimed'
  | 'Returning'
type Raid = {
  visitor: Entity
  resident: Entity
  hunt: boolean
  direction: number
  phase: 'travel' | 'watch' | 'pursuit' | 'impact' | 'hold' | 'return'
  until: number
  won: boolean
  displaced?: boolean
  others: Entity[]
}
function walk(e: Entity, target: number, speed: number, dt: number) {
  const step = Math.sign(target - e.x) * Math.min(speed * dt, Math.abs(target - e.x))
  e.vx = step / dt
  e.x += step
}
function travel(e: Entity, x: number, y: number, time: number, returnTrip: boolean): Escape {
  return (e.passage = e.escape =
    {
      from: e.x,
      to: x,
      start: time,
      duration: Math.max(0.5, Math.hypot(e.x - x, e.y - y) / 72),
      depth: 4,
      crossing: { y: e.y, targetY: y, returnTrip },
    })
}
function follow(e: Entity, time: number) {
  const route = e.escape!
  const p = point(route, time)
  e.x = p.x
  e.y = route.crossing!.y + p.y
  e.vx = p.vx
  if (p.t < 1) return false
  e.escape = undefined
  return true
}

function release(raid: Raid) {
  if (!raid.displaced) raid.resident.activity = undefined
  for (const other of raid.others) other.activity = undefined
}

function quiet(room: Colony, x: number, y: number) {
  return Math.hypot((room.x - x) / 130, (room.y - y) / 46) > 1
}
function available(e: Entity, time: number) {
  return (
    !e.dead &&
    !e.young &&
    !e.job &&
    !e.activity &&
    !e.reaction &&
    !e.escape &&
    !e.arriving &&
    !e.refuge &&
    time >= (e.stunnedUntil ?? 0) &&
    time >= (e.guard ?? 0)
  )
}

// Schedule by home site, including loaded rooms outside the camera and
// outside the normal actor update radius. No player encounter is required.
export class FoodChain {
  private nextScan = 0
  private ready = new WeakMap<Colony, number>()
  private rested = new WeakMap<Colony, number>()
  private raids: Raid[] = []

  claimed(room: Colony) {
    return this.raids.some((r) => !r.hunt && r.phase === 'hold' && r.resident.colony === room)
  }

  step(world: World, time: number, dt: number, x: number, y: number) {
    if (dt <= 0) return
    const blocked = world.alarm || !!world.activeGuardian
    for (let i = this.raids.length - 1; i >= 0; i--) {
      const raid = this.raids[i]
      const { visitor: a, resident: b } = raid
      if (a.dead || !world.galleries.includes(a) || !world.galleries.includes(b)) {
        if (!a.dead) {
          a.x = a.home!
          a.y = a.base!
          a.escape = undefined
          a.passage = undefined
        }
        if (a.escape) a.escape.end = time
        a.activity = undefined
        if (raid.phase !== 'return') release(raid)
        this.raids.splice(i, 1)
        continue
      }
      const interrupted =
        blocked ||
        world.damage.unstable(a, time) ||
        world.damage.unstable(b, time) ||
        !quiet(b.colony!, x, y) ||
        !quiet(a.colony!, x, y) ||
        (a.stunnedUntil ?? 0) > time ||
        (b.stunnedUntil ?? 0) > time ||
        world.damage.get(a)?.wrecked !== undefined ||
        world.damage.get(b)?.wrecked !== undefined ||
        (b.dead && !raid.displaced && !(raid.hunt && raid.won))
      if (interrupted && raid.phase !== 'return') {
        this.withdraw(raid, time)
      }
      if (this.advance(world, raid, time, dt)) this.raids.splice(i, 1)
    }
    if (blocked || time < this.nextScan) return
    this.nextScan = time + 0.5
    const groups = new Map<Colony, Entity[]>()
    for (const e of world.galleries) {
      const room = e.colony
      if (
        !room ||
        world.damage.needsWork(e) ||
        !available(e, time) ||
        !quiet(room, x, y)
      )
        continue
      const members = groups.get(room)
      if (members) members.push(e)
      else groups.set(room, [e])
    }
    for (const [home, adults] of groups) {
      if (home.child || home.stage < 5 || adults.length < 2) continue
      const ready = this.ready.get(home)
      if (ready === undefined) {
        this.ready.set(home, time + 0.55 + (adults[0].phase ?? 0) * 1.6)
        continue
      }
      if (ready > time) continue
      const candidates = adults.filter((e) => e.stage === home.stage)
      if (!candidates.length) continue
      const a = candidates.reduce((best, e) => (e.r > best.r ? e : best))
      let b: Entity | undefined
      let best = Infinity
      for (const [den, animals] of groups) {
        if (den === home) continue
        if (animals.some((e) => e.activity)) continue
        const hunt = den.stage === home.stage - 1
        if (!hunt && den.stage !== home.stage) continue
        if (hunt && animals.length < 2) continue
        if (!hunt && Math.abs(den.y - home.y) > 40) continue
        const dx = Math.abs(den.x - home.x),
          dy = Math.abs(den.y - home.y)
        if (dx > 222 || dy > 148 || (hunt && dx < 54)) continue
        const side = Math.sign(home.x - den.x)
        const entry = den.x + side * (gallerySpan(animals[0]) - 12)
        if (Math.abs(entry - a.x) < 35) continue
        const victim = animals.reduce((near, e) =>
          Math.abs(e.x - entry) < Math.abs(near.x - entry) ? e : near,
        )
        if (victim.stage !== den.stage || (this.rested.get(den) ?? 0) > time) continue
        const cost = Math.hypot(dx, dy) + (hunt ? -38 : 0)
        if (cost < best) {
          best = cost
          b = victim
        }
      }
      if (!b) continue
      const direction = Math.sign(b.colony!.x - home.x)
      const hunt = b.stage !== a.stage
      const entry = b.colony!.x - direction * (gallerySpan(b) - 12)
      const path = travel(a, entry, b.base!, time, false)
      a.activity = hunt ? 'Stalking' : 'Challenging'
      b.activity = hunt && !b.colony!.child ? 'Fleeing' : 'Defending'
      a.facing = direction
      b.facing = hunt && !b.colony!.child ? direction : -direction
      const others = groups
        .get(b.colony!)!
        .filter((other) => other !== b)
        .sort((l, r) => direction * (r.x - l.x))
      for (const other of others) {
        other.activity = 'Retreating'
        other.facing = direction
      }
      this.raids.push({
        visitor: a,
        resident: b,
        others,
        hunt,
        direction,
        phase: 'travel',
        until: time + path.duration,
        won: false,
      })
      this.ready.set(home, time + 25 + (a.phase ?? 0) * 2)
      this.ready.set(b.colony!, time + (hunt ? 42 : 25))
      this.rested.set(home, time + 20)
      this.rested.set(b.colony!, time + (hunt ? 42 : 25))
    }
  }

  private withdraw(r: Raid, time: number) {
    const a = r.visitor
    release(r)
    a.activity = 'Returning'
    r.phase = 'return'
    travel(a, a.home!, a.base!, time, true)
  }

  private advance(world: World, r: Raid, time: number, dt: number) {
    const { visitor: a, resident: b, direction: d, hunt } = r
    const den = b.colony!
    const edge = gallerySpan(b) - 13
    if (r.phase !== 'return') {
      for (const [i, other] of r.others.entries()) {
        if (other.dead || (r.phase === 'travel' && time < r.until - 0.35)) continue
        const away = den.x + d * (edge - i * (den.stage === 4 ? 20 : 29))
        walk(other, away, 46, dt)
      }
    }
    if (r.phase === 'return') {
      if (follow(a, time)) {
        a.activity = undefined
        return true
      }
    } else if (r.phase === 'travel') {
      if (time > r.until - 0.35) walk(b, den.x - d * edge * 0.18, hunt ? 13 : 38, dt)
      if (follow(a, time)) {
        r.phase = 'watch'
        r.until = time + (hunt ? 0.38 : 0.63)
      }
    } else if (r.phase === 'watch') {
      walk(b, den.x - d * edge * 0.18, hunt ? 24 : 34, dt)
      if (time >= r.until) {
        a.activity = hunt ? 'Hunting' : 'Clash'
        if (!hunt) b.activity = 'Clash'
        r.phase = 'pursuit'
        r.until = time + 2
      }
    } else if (r.phase === 'pursuit') {
      if (den.child) {
        b.activity = 'Defending'
        b.facing = -d
        walk(b, a.x, 82, dt)
        walk(a, b.x, 48, dt)
        if (Math.abs(a.x - b.x) < 21) {
          a.impactAt = b.impactAt = time
          this.withdraw(r, time)
        }
        return false
      }
      if (
        hunt &&
        b.form === 0 &&
        Math.abs(a.x - b.x) < 25 &&
        visitNeighbor(b, -d, time, world.galleries, world.damage)
      ) {
        this.withdraw(r, time)
        return false
      }
      walk(b, den.x + d * edge, hunt ? 43 : 0, dt)
      walk(a, b.x, hunt ? 70 : 76, dt)
      if (Math.abs(b.x - a.x) < (hunt ? 12 : 20)) {
        r.phase = 'impact'
        r.until = time + 0.29
        a.vx = b.vx = 0
        a.impactAt = b.impactAt = time
        if (hunt) {
          r.won = world.galleries.some((e) => e !== b && !e.dead && e.colony === den) && world.hurt(b)
          if (r.won) a.activity = 'Feeding'
        } else r.won = a.r > b.r * 1.03
      } else if (time > r.until) this.withdraw(r, time)
    } else if (r.phase === 'impact') {
      if (!hunt) {
        walk(a, den.x - d * edge * 0.72, 33, dt)
        walk(b, den.x + d * edge * 0.6, 34, dt)
      }
      if (time >= r.until) {
        if (!r.won) this.withdraw(r, time)
        else {
          r.phase = 'hold'
          r.until = time + (hunt ? 1.1 : 9)
          if (!hunt) {
            a.activity = 'Claimed'
            b.activity = 'Retreating'
            b.facing = d
          }
        }
      }
    } else {
      if (!hunt) {
        if (!r.displaced) {
          const edgeTarget = den.x + d * (edge - r.others.length * 28)
          walk(b, edgeTarget, 48, dt)
          if (Math.abs(b.x - edgeTarget) < 2 && time >= r.until - 8.5 && r.displaced === undefined) {
            r.displaced = visitNeighbor(b, -d, time, world.galleries, world.damage)
            if (r.displaced) b.activity = undefined
          }
        }
        walk(a, den.x - d * edge * 0.65 + Math.sin(time * 2) * 6, 22, dt)
      }
      if (time >= r.until) this.withdraw(r, time)
    }
    return false
  }
}
