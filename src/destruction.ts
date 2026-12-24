import { Magma, cooling } from './volcano.ts'
import { galleryFloor, gallerySpan, species } from './frontier.ts'
import type { Entity } from './world.ts'

// Positions use the same local coordinates as the 220-unit cave paintings.
export const ribs = [-68, -34, 0, 34, 68]
export type Ruin = {
  lava?: Magma
  repairs?: number
  unsafeUntil?: number
  falls: (number | undefined)[]
  wrecked?: number
}
export type RoomArt = 'caldera' | 'prism' | 'forest' | 'mine' | 'den' | 'burrow' | 'geode'

export function roomArt(e: Entity): RoomArt {
  if (e.colony?.caldera) return 'caldera'
  if (e.colony?.prism) return 'prism'
  if (e.colony?.grove) return 'forest'
  if (e.chamber?.scene === 24) return 'den'
  if (e.chamber?.scene === 25) return 'burrow'
  if (e.chamber?.scene === 26) return 'geode'
  if (species(e.kind)!.power) return 'mine'
  const stage = e.colony?.stage ?? e.stage
  const x = (e.colony ?? e.lane)?.x ?? e.home!
  const slot = Math.floor(x / (galleryFloor(e) >= 720 ? 132 : stage === 4 ? 800 / 6 : 160))
  const alternate = Math.abs(slot % 2) === 1
  if (alternate) return stage === 5 ? 'burrow' : 'den'
  return stage === 4 ? 'burrow' : stage === 5 ? 'den' : 'geode'
}

export function fixture(art: RoomArt) {
  return art === 'den' ? 81 : art === 'geode' ? -49 : -88
}

export function roofHeight(u: number) {
  return 0.44 - 0.33 * u ** 4
}

// Taper to zero at each section boundary so intact and broken rock meet.
export function roofLoss(offset: number) {
  const u = Math.min(1, Math.abs(offset) / 17)
  return 0.071 * (1 - u * u) ** 2
}

// Permanent changes are sparse: at most five roof timestamps and one
// fixture per damaged room. Never keep a reference to an evicted chunk.
function key(e: Entity) {
  return e.colony?.slots[0] ?? e.lane?.id ?? e.lane ?? e.id
}

export class Destruction {
  private rooms = new Map<ReturnType<typeof key>, Ruin>()

  get(e: Entity) {
    return this.rooms.get(key(e)) ?? e.chamber?.ruins
  }

  rupture(e: Entity, time: number) {
    const room = this.get(e) ?? { falls: [] }
    if (!e.colony?.caldera || room.lava) return false
    room.lava = new Magma(time)
    this.rooms.set(key(e), room)
    return true
  }

  impact(galleries: Entity[], x: number, y: number, radius: number, time: number, drilling = false) {
    let changes = 0
    for (const e of galleries) {
      const center = (e.colony ?? e.lane)?.x ?? e.home!
      const span = gallerySpan(e)
      if (Math.abs(x - center) > span + radius) continue
      const floor = galleryFloor(e)
      const height = e.chamber?.height ?? 1
      if (y > floor + radius || y < floor - span * height * 0.55 - radius) continue
      const scale = span / 110
      const px = (x - center) / scale,
        py = (y - floor) / scale,
        reach = radius / scale
      const id = key(e)
      if (e.colony?.caldera && Math.hypot(px, py + 6) <= reach + 12 && this.rupture(e, time)) changes++
      const room: Ruin = this.get(e) ?? { falls: [] }
      const roofReach = Math.min(reach, Math.max(40, reach * 0.56)) + (drilling ? 5 : 0)
      const before = changes
      let direct = 0
      for (let i = 0; i < ribs.length; i++) {
        const col = ribs[i]
        if (room.falls[i] !== undefined) continue
        const dx = Math.max(0, Math.abs(px - col) - 13)
        const distance = Math.hypot(dx, py + roofHeight(col / 110) * 110 * height)
        if (distance > roofReach) continue
        direct |= 1 << i
        room.falls[i] = time + 0.21 + distance / 350
        room.unsafeUntil = Math.max(room.unsafeUntil ?? 0, room.falls[i]! + 2.4)
        changes++
      }
      // A pair of missing supports can shear off the next overhang.
      // Propagate only from a new direct strike, never recursively.
      if (changes > before) {
        const struck = room.falls.slice()
        for (let i = 0; i < ribs.length; i++) {
          const start = struck[i]
          if (start === undefined || !(direct & (1 << i))) continue
          for (const d of [-1, 1]) {
            const j = i + d
            if (struck[i - d] === undefined || j < 0 || j >= ribs.length || room.falls[j] !== undefined)
              continue
            room.falls[j] = start + 0.32
            room.unsafeUntil = Math.max(room.unsafeUntil ?? 0, start + 2.72)
            changes++
          }
        }
      }
      // A lone bridge cannot hang between two voids. Wait for both
      // neighbours to release before adding the final, delayed collapse.
      if (direct)
        for (let i = 1; i < ribs.length - 1; i++) {
          const a = room.falls[i - 1],
            b = room.falls[i + 1]
          if (room.falls[i] !== undefined || a === undefined || b === undefined) continue
          const failure = Math.max(a, b) + 0.46
          room.falls[i] = failure
          room.unsafeUntil = Math.max(room.unsafeUntil ?? 0, failure + 2.4)
          changes++
        }
      const prop = fixture(roomArt(e))
      if (
        room.wrecked === undefined &&
        Math.hypot(Math.max(0, Math.abs(px - prop) - 9), py + 4 * height) <= reach + 4
      ) {
        room.repairs = 0
        room.wrecked = time
        changes++
      }
      if (changes > before) this.rooms.set(id, room)
    }
    return changes
  }

  needsWork(e: Entity) {
    const room = this.get(e)
    return room && (room.wrecked !== undefined || room.falls.some((t) => t !== undefined))
  }

  unstable(e: Entity, time: number) {
    return time < (this.get(e)?.unsafeUntil ?? -Infinity)
  }

  // Overlapping fans of scree build a ridge between adjacent breaks.
  rise(e: Entity, x: number, time: number) {
    const room = this.get(e)
    if (!room) return 0
    const scale = gallerySpan(e) / 110
    const local = (x - ((e.colony ?? e.lane)?.x ?? e.home!)) / scale
    const crust = room.lava ? room.lava.height(local) * cooling(time - room.lava.opened) : 0
    return scale * (ridge(room, local, time) * (e.chamber?.height ?? 1) + crust)
  }

  // A missing section extends the open air above the old vault.
  breach(e: Entity, u: number, time: number) {
    const room = this.get(e)
    if (!room) return 0
    const index = Math.round((u * 110) / 34) + 2
    const start = room.falls[index]
    if (start === undefined || time < start) return 0
    const offset = u * 110 - ribs[index]
    return roofLoss(offset)
  }
}

export function ridge(room: Ruin, x: number, time: number) {
  const i = Math.round(x / 34) + 2
  const a = room.falls[i]
  const neighbor = Math.min(room.falls[i - 1] ?? Infinity, room.falls[i + 1] ?? Infinity)
  if (a === undefined || neighbor === Infinity) return 0
  const f = Math.min(1, Math.max(0, (time - Math.max(a, neighbor) - 0.47) * 3.5))
  return 5.6 * f * Math.cos((Math.PI * (x - ribs[i])) / 34) ** 2
}
