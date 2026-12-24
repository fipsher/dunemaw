import { rootX } from './forest.ts'
import { gallerySpan, tiny } from './frontier.ts'
import { traitsOf } from './roster.ts'
import type { Destruction } from './destruction.ts'
import type { Entity } from './world.ts'

export type Reaction = {
  mode: 'alert' | 'flee' | 'guard' | 'brace' | 'charge' | 'recover'
  until: number
  safeAt: number
  side: number
  hidden?: boolean
  protecting?: boolean
  collapse?: boolean
  escaped?: boolean
  approach?: boolean
  investigating?: boolean
}

const limit = (n: number, r: number) => Math.max(-r, Math.min(r, n))

// Escapees keep their real collision bodies while digging. The jaws can
// intercept the moving animal underneath the den, and Pulse still reaches it.
export type Escape = {
  sheltering?: boolean
  crossing?: { y: number; targetY: number; returnTrip: boolean }
  end?: number
  start: number
  from: number
  to: number
  duration: number
  depth: number
}

export function point(route: Escape, time: number) {
  const t = Math.max(0, Math.min(1, (time - route.start) / route.duration))
  const f = t * t * (3 - 2 * t)
  const dive = Math.min(1, Math.min(t, 1 - t) * 3.25)
  return {
    x: route.from + (route.to - route.from) * f,
    vx: ((route.to - route.from) * 6 * t * (1 - t)) / route.duration,
    y:
      route.depth * Math.sin((dive * Math.PI) / 2) +
      (route.crossing ? (route.crossing.targetY - route.crossing.y) * f : 0),
    t,
  }
}

export function runEscape(e: Entity, time: number) {
  const route = e.escape!
  const { x, y, vx, t } = point(route, time)
  e.x = x
  e.vx = vx
  e.y = (route.crossing?.y ?? e.base!) + y
  if (t === 1) {
    e.escape = undefined
    if (route.crossing) {
      e.reaction = undefined
      if (!route.crossing.returnTrip) e.refuge = { x: e.x, y: e.y, safeAt: time + 3 }
      return
    }
    if (route.sheltering) {
      e.reaction = undefined
      return
    }
    e.reaction = {
      mode: 'flee',
      until: time,
      safeAt: time + 1,
      side: Math.sign(route.from - route.to),
      escaped: true,
    }
  }
}

function cross(e: Entity, x: number, y: number, time: number, returnTrip: boolean) {
  e.passage = e.escape = {
    start: time,
    from: e.x,
    to: x,
    depth: 5,
    duration: Math.abs(e.x - x) / 65,
    crossing: { y: e.y, targetY: y, returnTrip },
  }
}

// A visitor still belongs to its original spawn slot. Leaving a den does
// not start the repopulation clock or create another copy of the animal.
export function shelter(e: Entity, x: number, y: number, time: number, dt: number) {
  const guest = e.refuge!
  const near = Math.hypot(x - guest.x, y - guest.y) < 105
  if (near || Math.hypot(x - e.home!, y - e.base!) < 100) guest.safeAt = time + 2.5
  if (time > guest.safeAt) {
    e.refuge = undefined
    cross(e, e.home!, e.base!, time, true)
    return
  }
  const retreat = Math.abs(x - guest.x) < 56 && near ? Math.sign(guest.x - e.home!) * 23 : 0
  const d = guest.x + retreat + 4 * Math.sin(time * 2 + (e.phase ?? 0)) - e.x
  e.vx = limit(d * 4, 24)
  e.x += e.vx * dt
  e.y = guest.y
}

export function visitNeighbor(
  e: Entity,
  side: number,
  time: number,
  galleries: Entity[],
  damage: Destruction,
) {
  const den = e.colony!
  let nearest: Entity | undefined
  let distance = 235
  for (const other of galleries) {
    const room = other.colony
    if (!room || room === den || room.stage !== den.stage || Math.abs(room.y - den.y) > 37) continue
    const ahead = (den.x - room.x) * side
    if (ahead > 0 && ahead < distance) {
      nearest = other
      distance = ahead
    }
  }
  if (!nearest || damage.unstable(nearest, time) || damage.get(nearest)?.wrecked !== undefined) return false
  const room = nearest.colony!
  const span = gallerySpan(nearest)
  const landing = room.x + side * (span - 16)
  let count = 0
  for (const other of galleries) {
    if (other.dead || other === e) continue
    if (other.colony === room && other.activity) return false
    if (other.colony === room) count++
    const dest = other.refuge?.x ?? (other.escape?.crossing ? other.escape.to : undefined)
    if (dest !== undefined && Math.abs(dest - room.x) < span && Math.abs(other.base! - room.y) < 40)
      return false
    if (Math.abs(other.x - landing) < 20 && Math.abs(other.y - room.y) < 14) return false
  }
  if (count >= 3 || span < 54) return false
  cross(e, landing, room.y, time, false)
  return true
}

// Decisions are tied to the home chamber. The first animal at the entrance
// holds the line, leaving separate stretches of floor for its siblings.
export function react(
  e: Entity,
  x: number,
  y: number,
  time: number,
  dt: number,
  rank: number,
  vibration: number,
  galleries: Entity[],
  damage: Destruction,
) {
  const den = e.colony!
  const small = tiny(e.kind)
  const span = small ? (den.stage === 2 ? 34 : 43) : gallerySpan(e)
  const dx = x - den.x
  const height = small ? 19 : 31 * Math.sqrt(e.chamber?.height ?? 1)
  const range = span * (1.22 + vibration * 0.62)
  const sensed = Math.hypot(dx / range, (y - den.y) / (height * (1 + vibration * 0.5))) < 1
  let r = e.reaction
  // Only booming impacts outside the normal danger radius trigger a
  // search. A quiet departure must not turn a false alarm into a charge.
  const distant =
    !sensed &&
    vibration >= 0.78 &&
    !small &&
    Math.abs(dx) > range &&
    Math.hypot(dx / (span * 2.52), (y - den.y) / (height * 1.12)) < 1 &&
    damage.get(e)?.wrecked === undefined
  if (!sensed && (r?.investigating || (!r && distant && dt))) {
    if (!r)
      r = e.reaction = {
        mode: 'alert',
        side: Math.sign(dx),
        until: time + 0.15,
        safeAt: time + 0.65,
        investigating: true,
      }
    if (distant) {
      r.safeAt = time + 0.65
      r.side = Math.sign(dx)
    }
    if (time >= r.safeAt) {
      e.reaction = undefined
      return false
    }
    const lead = den.slots[r.side < 0 ? 0 : den.slots.length - 1] === e.id
    const radius = span - 17
    const target = limit(e.home! - den.x + (lead && !e.young ? 16 : -7) * r.side, radius) + den.x
    const velocity = time > r.until ? limit((target - e.x) * 6, lead ? 34 : 20) : 0
    e.vx = (e.vx ?? 0) + (velocity - (e.vx ?? 0)) * (1 - Math.exp(-dt * 15))
    e.x = den.x + limit(e.x + dt * e.vx - den.x, radius)
    return true
  }
  if (r?.investigating) r = e.reaction = undefined
  if (!r) {
    if (!sensed || !dt) return false
    const delay = 0.18 + 0.19 * (0.5 + 0.5 * Math.sin(e.phase ?? 0))
    r = e.reaction = {
      mode: 'alert',
      until: time + delay,
      safeAt: time + 1,
      side: Math.sign(dx) || 1,
      approach: Math.abs(dx) > span * 0.55,
    }
  }
  if (sensed) r.safeAt = time + 1.15
  if (time > r.safeAt) {
    e.reaction = undefined
    return false
  }
  const slot = den.slots.indexOf(e.id)
  const order = r.side < 0 ? slot : den.slots.length - 1 - slot
  const wrecked = damage.get(e)?.wrecked !== undefined
  const parent =
    den.child &&
    !e.young &&
    !wrecked &&
    !galleries.some(
      (a) =>
        a.colony === den &&
        !a.dead &&
        !a.young &&
        !a.escape &&
        !a.refuge &&
        (a.home! - e.home!) * r!.side > 0,
    )
  r.protecting = !!parent
  const defender =
    !small &&
    !e.young &&
    (parent || (order === 0 && !den.child)) &&
    e.stage === den.stage &&
    (rank === den.stage || !!parent) &&
    !wrecked
  const distance = Math.hypot(x - e.x, y - e.y)
  if (r.mode === 'alert' && time >= r.until) {
    r.mode = defender && (x - e.x) * r.side > 0 ? 'guard' : 'flee'
  }
  if (!defender && r.mode !== 'alert') r.mode = 'flee'
  if (
    r.mode === 'guard' &&
    distance < (parent ? 56 : 42) &&
    Math.abs(y - den.y) < 18 &&
    (x - e.x) * r.side > 0
  ) {
    r.mode = 'brace'
    r.until = time + (parent ? 0.36 : 0.55)
  }
  if (r.mode === 'brace' && (Math.abs(y - den.y) > 23 || distance > 60)) r.mode = 'guard'
  if (r.mode === 'brace' && time >= r.until) {
    r.mode = 'charge'
    r.until = time + 0.36
  }
  if (r.mode === 'charge' && time >= r.until) {
    r.mode = 'recover'
    r.until = time + 1.55
  }
  if (r.mode === 'recover' && time >= r.until) r.mode = 'guard'
  const radius = span - (small ? 5 : 17)
  const root = den.x + ((slot === 0 ? -1 : 1) * span * rootX) / 110
  const conceal =
    den.grove &&
    !wrecked &&
    !e.young &&
    r.mode === 'flee' &&
    (slot === 0 || slot === den.slots.length - 1) &&
    !r.escaped &&
    Math.hypot(x - root, y - den.y) > 21
  r.hidden = !!conceal && Math.abs(root - e.x) < 4
  let target = e.x
  let speed = small ? 24 : 48
  if (conceal) {
    target = root
    speed = 62
  } else if (e.young) {
    target = den.x - r.side * radius * 0.52
    speed = 52
  } else if (r.mode === 'flee') {
    // Once the worm passes, break away on the nearer side instead of
    // attempting to run back through its jaws.
    if ((x - e.x) * r.side < -8) r.side *= -1
    const spacing = small ? 10 : den.stage === 4 ? 25 : 34
    const rear = r.side < 0 ? den.slots.length - 1 - slot : slot
    const back = r.escaped ? den.slots.length - 1 - rear : rear
    target = den.x - r.side * Math.max(5, radius - spacing * back)
    speed *= traitsOf(e).pace + 0.38
    // A guard buys the rear animal time to dig first. The next one must
    // risk waiting for the worm to get closer before taking its own route.
    if (
      r.approach &&
      !small &&
      !wrecked &&
      !r.escaped &&
      rank >= e.stage! &&
      Math.abs(target - e.x) < 4 &&
      Math.abs(y - den.y) < 22 &&
      distance < span * (back === 0 ? 1.52 : 0.65) &&
      (x - e.x) * r.side > 0
    ) {
      if (back === 0 && visitNeighbor(e, r.side, time, galleries, damage)) return true
      const to = den.x + r.side * (back === 0 ? radius : radius - spacing)
      const length = Math.abs(to - e.x)
      if (length > 28) {
        e.passage = e.escape = {
          start: time,
          from: e.x,
          to,
          duration: 1.55 + length / 140,
          depth: back === 0 ? 34 : 27,
        }
        e.vx = 0
        return true
      }
    }
  } else if (r.mode === 'guard' || r.mode === 'recover') {
    target = den.x + r.side * span * (r.mode === 'guard' ? (parent ? 0.46 : 0.24) : 0.08)
    speed = 32
  } else if (r.mode === 'brace') {
    // Plant the rear feet before launching along the committed side.
    target = den.x - r.side * radius * 0.14
    speed = 22
  } else if (r.mode === 'charge') {
    target = den.x + r.side * radius
    speed = 128
  }
  const velocity = limit((target - e.x) * (r.mode === 'charge' ? 20 : 6), speed)
  e.vx = (e.vx ?? 0) + (velocity - (e.vx ?? 0)) * (1 - Math.exp(-dt * (r.mode === 'charge' ? 32 : 15)))
  e.x = den.x + limit(e.x + e.vx * dt - den.x, conceal ? Math.max(radius, span * 0.75) : radius)
  if (small) {
    const lift = r.mode === 'flee' ? (slot % 2 ? 7 : -7) : 0
    e.y += (e.base! + lift - e.y) * Math.min(1, dt * 5)
  }
  return true
}

// Split the group toward opposite exits. An animal unable to find an
// open neighboring den takes cover under the floor until the fall ends.
export function evacuate(e: Entity, time: number, dt: number, galleries: Entity[], damage: Destruction) {
  const den = e.colony!
  const ruin = damage.get(e)!
  const radius = Math.max(5, gallerySpan(e) - 14)
  if (!e.reaction?.collapse) {
    const first = Math.min(
      ...Array.from(ruin.falls, (t) => (t !== undefined && t >= time - 0.4 ? t : Infinity)),
    )
    const source = den.x + ((ruin.falls.indexOf(first) - 2) * 34 * gallerySpan(e)) / 110
    const side =
      (Math.abs(e.x - den.x) < radius * 0.25 ? Math.sign(source - e.x) : Math.sign(den.x - e.x)) || 1
    e.reaction = { mode: 'flee', side, collapse: true, until: time + 0.12, safeAt: ruin.unsafeUntil! }
  }
  const r = e.reaction
  const delta = den.x - r.side * radius - e.x
  e.vx = limit(delta * 12, 74 * traitsOf(e).pace)
  e.x += e.vx * dt
  if (Math.abs(delta) < 5 && time >= r.until) {
    if (!visitNeighbor(e, r.side, time, galleries, damage)) {
      const slot = den.slots.indexOf(e.id)
      e.passage = e.escape = {
        sheltering: true,
        from: e.x,
        to: Math.abs(e.home! - e.x) < 1 ? e.x + r.side * 2 : e.home!,
        start: time,
        duration: Math.max(1.65, ruin.unsafeUntil! - time + 0.25 + slot * 0.29),
        depth: 21 + slot * 4,
      }
      e.vx = 0
    }
    e.reaction = undefined
  }
  return true
}
