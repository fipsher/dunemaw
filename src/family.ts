import { fixture, ribs, roomArt, type Destruction } from './destruction.ts'
import { gallerySpan } from './frontier.ts'
import type { Entity } from './world.ts'

export type Young = { birth: number; size: number; radius: number; age: number }
export type Job = { section: number; carrying: boolean; work: number }

export function grow(e: Entity, birth: number, time: number) {
  const child = (e.young ??= { birth, size: e.size!, radius: e.r, age: 0 })
  child.birth = birth
  child.age = time - birth
  const u = Math.min(1, Math.max(0, child.age / 20))
  const scale = 0.32 + 0.68 * u * u * (3 - 2 * u)
  e.size = child.size * scale
  e.r = child.radius * scale
  if (u < 1 && e.colony) e.colony.child = e.id
  if (u === 1) {
    e.young = undefined
    e.maturedAt = birth + 20
  }
}

export function care(galleries: Entity[], time: number) {
  for (const e of galleries) {
    const den = e.colony
    if (!den) continue
    if (den.slots[0] === e.id) den.child = undefined
    if (!e.dead && e.young) {
      grow(e, e.young.birth, time)
    }
  }
}

export function rebuild(e: Entity, time: number, dt: number, damage: Destruction, galleries: Entity[]) {
  const room = damage.get(e)
  if (!room || !e.colony || e.young || e.activity || damage.unstable(e, time)) return false
  const section = room.falls.findIndex((t) => t !== undefined)
  if (section < 0 && room.wrecked === undefined) return false
  if (!e.job && galleries.some((a) => a !== e && a.colony === e.colony && !a.dead && a.job)) return false
  if (!e.job || e.job.section !== section) e.job = { section, carrying: false, work: 0 }
  const job = e.job
  const span = gallerySpan(e)
  const wall = Math.sign(fixture(roomArt(e))) * (span - 14)
  const source = section < 0 ? -wall * 0.68 : (ribs[section] * span) / 110
  const target = e.colony.x + (job.carrying ? wall : source)
  const delta = target - e.x
  e.vx = Math.sign(delta) * Math.min(39, Math.abs(delta) / dt)
  e.x += e.vx * dt
  if (Math.abs(delta) > 1) return true
  job.work += dt
  if (job.work < 0.56) return true
  job.work = 0
  if (!job.carrying) {
    job.carrying = true
    return true
  }
  if (section < 0) room.wrecked = undefined
  else room.falls[section] = undefined
  room.repairs = (room.repairs ?? 0) + 1
  e.job = damage.needsWork(e)
    ? { section: room.falls.findIndex((t) => t !== undefined), work: 0, carrying: false }
    : undefined
  return true
}
