import { layerAt } from './depth.ts'
import { footing, galleryFloor, gallerySpan, species } from './frontier.ts'
import { center } from './layout.ts'
import type { Ruin } from './destruction.ts'
import type { Entity } from './world.ts'

// Atlas indices are in reading order. Mix in neighbours near transitions,
// but keep distinctive landmarks (ruins, lava, eggs) in their own strata.
const scenes = [
  [0, 1, 2, 3, 4, 5],
  [1, 2, 3, 4, 5, 8],
  [3, 4, 5, 6, 8, 10],
  [6, 8, 10, 7, 9, 5],
  [7, 9, 11, 6, 10, 14],
  [12, 13, 14, 9, 6, 8],
  [15, 16, 17, 7, 11, 14],
  [18, 19, 20, 10, 14, 4],
  [21, 22, 23, 9, 12, 17],
]
export type Site = 'spring' | 'vein' | 'vault' | 'rig' | 'fault' | 'brood' | 'warden'
export type Chamber = {
  id: string
  scene: number
  height: number
  width: number
  site?: Site
  cluster: number
  ruins?: Ruin
}
function mix(x: number) {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return (x ^ (x >>> 16)) >>> 0
}

export function assignChambers(list: Entity[], seed: number) {
  const groups = new Map<object, Entity[]>()
  for (const e of list) {
    if (
      !footing[e.kind] ||
      e.cliff ||
      e.forager ||
      e.base! <= 0 ||
      e.colony?.grove ||
      e.colony?.prism ||
      e.colony?.caldera
    )
      continue
    const key = e.colony ?? e.lane ?? e
    const group = groups.get(key)
    if (group) group.push(e)
    else groups.set(key, [e])
  }
  const bands = new Map<number, Entity[][]>()
  for (const group of groups.values()) {
    const y = galleryFloor(group[0])
    const band =
      y < 720
        ? y < 195
          ? -6
          : y < 268
            ? -5
            : y < 365
              ? -4
              : y < 520
                ? -3
                : y < 610
                  ? -2
                  : -1
        : Math.floor(y / 240)
    const row = bands.get(band)
    if (row) row.push(group)
    else bands.set(band, [group])
  }
  for (const [band, row] of bands) {
    row.sort((a, b) => center(a[0]) - center(b[0]))
    const col = Math.floor(center(row[0][0]) / 800)
    const salt = seed ^ Math.imul(band, 0x632be5ab)
    const key = mix(salt ^ Math.imul(col, 0x9e3779b1))
    // Use the depth at the centre of the band for seam choices. Even
    // and odd columns start from disjoint sets, including single rooms.
    const edge = scenes[layerAt(band < 0 ? (band === -1 ? 665 : 300) : band * 240 + 120)]
    const first = col % 2 === 0 ? edge.slice(0, 3) : edge.slice(3)
    let prev = -1,
      penultimate = -1
    for (const [i, members] of row.entries()) {
      const e = members[0],
        y = galleryFloor(e),
        k = layerAt(y)
      const h = mix(key + i),
        shape = mix(h),
        event = mix(shape)
      const industrial = !!species(e.kind)?.power
      let options = i === 0 || i === row.length - 1 ? first : [...scenes[k], 24, 25, 26]
      if (industrial && col % 2 === 0) options = [...options, 27]
      options = options.filter((a) => a !== prev && a !== penultimate)
      const scene = options[h % options.length]
      penultimate = prev
      prev = scene
      // Reserve large rooms first in fitRooms. Colony lanes need room to scatter.
      const bucket = shape % 100
      const u = (mix(event) % 1000) / 1000
      const protectedLane = e.starter || e.latePack || (col === 0 && y >= 268 && y < 520 && !!e.colony)
      const factor =
        bucket < 20
          ? 0.5 + 0.25 * u
          : bucket < 55
            ? 0.9 + 0.3 * u
            : bucket < 80
              ? 1.5 + 0.5 * u
              : bucket < 90
                ? 2.5 + u
                : 0.7 + 0.3 * u
      const width = protectedLane
        ? 1
        : k === 6
          ? Math.min(1.15, Math.max(0.85, factor))
          : Math.max(members.length >= 3 ? 1 : 0, factor)
      const height =
        protectedLane || k === 6
          ? 1
          : bucket >= 90 && k !== 6
            ? 2 + (2 * ((shape >>> 8) % 100)) / 100
            : 0.78 + (0.5 * ((shape >>> 8) % 100)) / 100
      let site: Site | undefined
      if (!e.starter && !e.latePack && y > 195 && event % 100 < 32) {
        if (industrial) site = 'rig'
        else if (scene === 5 || scene === 8 || scene === 21) site = 'spring'
        else if (scene === 1 || scene === 23) site = 'brood'
        else if (k >= 3 && event % 5 === 0) site = 'warden'
        else if (scene === 12 || scene === 13 || scene === 14) site = 'vein'
        else site = (['vein', 'vault', 'fault', 'brood'] as const)[(event >>> 10) % 4]
      }
      const plan: Chamber = { id: e.id, scene, height, width, site, cluster: key }
      if (!site && !e.colony && !e.starter && !e.latePack && event % 13 === 0)
        plan.ruins = { falls: [-10, -9] }
      for (const member of members) member.chamber = plan
    }
  }
}

export type Link = { x: number; y: number; dx: number; dy: number; r: number }
export function networks(rooms: Entity[]) {
  const links: Link[] = []
  const byChunk = new Map<string, Entity[]>()
  for (const e of rooms) {
    const x = center(e),
      y = galleryFloor(e)
    if (y < 268 || gallerySpan(e) < 32) continue
    const key = Math.floor(x / 800) + ':' + Math.floor(y / 720)
    const group = byChunk.get(key)
    if (group) group.push(e)
    else byChunk.set(key, [e])
  }
  for (const group of byChunk.values()) {
    group.sort((a, b) => center(a) - center(b))
    for (const [i, a] of group.entries()) {
      const h = mix(a.chamber!.cluster + i)
      if (h % 5 > 1) continue
      const candidates = group.filter((b) => {
        const dx = center(b) - center(a),
          dy = Math.abs(galleryFloor(b) - galleryFloor(a))
        return dx > 36 && dx < 245 && dy < 200 && layerAt(galleryFloor(a)) === layerAt(galleryFloor(b))
      })
      const b = candidates.find((b) => Math.abs(galleryFloor(b) - galleryFloor(a)) < 65)
      const c = candidates.find((b) => Math.abs(galleryFloor(b) - galleryFloor(a)) >= 65)
      for (const target of [b, h % 3 === 0 || !b ? c : undefined]) {
        if (!target) continue
        const clearance = Math.min(
          gallerySpan(a) * (a.chamber?.height ?? 1),
          gallerySpan(target) * (target.chamber?.height ?? 1),
        )
        const r = Math.min(39, clearance * 0.2)
        const x = center(a) + gallerySpan(a) * 0.46
        const end = center(target) - gallerySpan(target) * 0.46
        if (end - x < 12 || Math.abs(galleryFloor(target) - galleryFloor(a)) > (end - x) * 3) continue
        links.push({ x, y: galleryFloor(a) - r, dx: end - x, dy: galleryFloor(target) - galleryFloor(a), r })
      }
    }
  }
  return links
}

export function linkFloor(link: Link, x: number, y: number, size: number) {
  const u = (x - link.x) / link.dx
  if (u < 0 || u > 1 || 16 * size > link.r) return
  const mid = link.y + link.dy * u
  if (Math.abs(y - mid) < link.r) return mid + link.r
}
