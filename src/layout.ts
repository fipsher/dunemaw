import { galleryFloor, gallerySpan } from './frontier.ts'
import type { Entity } from './world.ts'

export function center(e: Entity) {
  return (e.colony ?? e.lane)?.x ?? e.home!
}

// The chamber paintings extend 63 units above and 23 below their floor
// for every 110 units of half-width. Fit both axes before drawing or collision.
export function fitRooms(galleries: Entity[]) {
  const groups = new Map<object, Entity[]>()
  for (const e of galleries) {
    e.roomSpan = undefined
    const key = e.colony ?? e.lane ?? e
    const members = groups.get(key)
    if (members) members.push(e)
    else groups.set(key, [e])
  }
  const rooms = Array.from(groups.values(), (members) => {
    const e = members[0],
      span = Math.min(310, gallerySpan(e) * (e.chamber?.width ?? 1))
    return {
      members,
      x: center(e),
      floor: galleryFloor(e),
      span,
      height: Math.max(1, e.chamber?.height ?? 1),
      priority: (e.chamber?.width ?? 1) >= 2.5,
      fit: span,
    }
  }).sort((a, b) => a.x - b.x)
  for (let i = 0; i < rooms.length; i++) {
    const a = rooms[i]
    for (let j = i + 1; j < rooms.length; j++) {
      const b = rooms[j],
        dx = b.x - a.x
      if (dx > 625) break
      const [upper, lower] = a.floor < b.floor ? [a, b] : [b, a]
      const horizontal = (dx - 4) / (a.span + b.span)
      const vertical =
        (lower.floor - upper.floor - 3) /
        (0.21 * upper.span * upper.height + 0.58 * lower.span * lower.height)
      const scale = Math.max(vertical, horizontal)
      if (scale >= 1) continue
      if (a.priority !== b.priority) {
        const [large, small] = a.priority ? [a, b] : [b, a]
        const min = small.span * Math.min(scale, 0.78)
        const reserved = Math.min(
          large.span,
          Math.max(
            dx - 4 - min,
            (lower.floor - upper.floor - 3 - min * small.height * (upper === small ? 0.21 : 0.58)) /
              (large.height * (upper === large ? 0.21 : 0.58)),
          ),
        )
        if (reserved >= large.span * scale) {
          large.fit = Math.min(large.fit, reserved)
          small.fit = Math.min(small.fit, min)
          continue
        }
      }
      a.fit = Math.min(a.fit, a.span * scale)
      b.fit = Math.min(b.fit, b.span * scale)
    }
  }
  for (const room of rooms) for (const e of room.members) e.roomSpan = Math.max(1, room.fit)
}
