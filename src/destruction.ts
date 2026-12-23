import { galleryFloor, gallerySpan, species } from './frontier.ts'
import type { Entity } from './world.ts'

// Positions use the same local coordinates as the 220-unit cave paintings.
export const ribs = [-68, -34, 0, 34, 68]
export type Ruin = { falls: (number | undefined)[]; wrecked?: number }
export type RoomArt = 'mine' | 'den' | 'burrow' | 'geode'

export function roomArt(e: Entity): RoomArt {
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
  return 0.048 * (1 - u * u) ** 2
}

// Permanent changes are sparse: at most five roof timestamps and one
// fixture per damaged room. Never keep a reference to an evicted chunk.
function key(e: Entity) {
  return e.colony?.slots[0] ?? e.lane ?? e.id
}

export class Destruction {
  private rooms = new Map<ReturnType<typeof key>, Ruin>()

  get(e: Entity) {
    return this.rooms.get(key(e))
  }

  impact(galleries: Entity[], x: number, y: number, radius: number, time: number) {
    let changes = 0
    for (const e of galleries) {
      const center = (e.colony ?? e.lane)?.x ?? e.home!
      const span = gallerySpan(e)
      if (Math.abs(x - center) > span + radius) continue
      const floor = galleryFloor(e)
      if (y > floor + radius || y < floor - span * 0.55 - radius) continue
      const scale = span / 110
      const px = (x - center) / scale,
        py = (y - floor) / scale,
        reach = radius / scale
      const id = key(e)
      const room: Ruin = this.rooms.get(id) ?? { falls: [] }
      const roofReach = Math.min(reach, Math.max(40, reach * 0.56))
      const before = changes
      for (let i = 0; i < ribs.length; i++) {
        const col = ribs[i]
        if (room.falls[i] !== undefined) continue
        const dx = Math.max(0, Math.abs(px - col) - 13)
        const distance = Math.hypot(dx, py + roofHeight(col / 110) * 110)
        if (distance > roofReach) continue
        room.falls[i] = time + distance / 350
        changes++
      }
      const prop = fixture(roomArt(e))
      if (
        room.wrecked === undefined &&
        Math.hypot(Math.max(0, Math.abs(px - prop) - 9), py + 4) <= reach + 4
      ) {
        room.wrecked = time
        changes++
      }
      if (changes > before) this.rooms.set(id, room)
    }
    return changes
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
