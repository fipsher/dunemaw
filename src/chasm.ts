import { landmark } from './depth.ts'
export function chasmSite(col: number, row: number, seed: number) {
  return row >= 23 && row % 3 === 2 && landmark(col, row, seed, 3)
}

export type Shelf = { root: number; side: number; length: number; y: number; breakAt: number }
export type Chasm = { x: number; y: number; shelves: Shelf[] }
export const span = 242
export const halfDepth = 310
export const cliffHomes = (side: number) => (side < 0 ? [271, 401, 600] : [180, 402, 504])
export function covers(s: Shelf, x: number) {
  const d = (x - s.root) * s.side
  return d >= 0 && d <= s.length
}

// Keep only damaged formations when their chunks stream out.
export class Chasms {
  active: Chasm[] = []
  private fractured = new Map<string, Chasm>()
  load(first: number, last: number, center: number, seed: number) {
    this.active = []
    for (let row = first; row <= last; row++)
      for (let col = center - 1; col <= center + 1; col++) {
        if (!chasmSite(col, row, seed)) continue
        const x = 800 * col + 400,
          y = 720 * row + 360
        const shift = 18 * Math.sin(col * 71 + (row - 23) * 17)
        const shelves = [
          [1, -200, 205],
          [-1, -45, 208],
          [1, 123, 238],
          [-1, 225, 164],
        ].map(([side, h, length]) => ({
          root: x - side * 302,
          y: y + h,
          side,
          length: length + shift * side,
          breakAt: Infinity,
        }))
        this.active.push(this.fractured.get(x + ':' + y) ?? { x, y, shelves })
      }
  }
  near(x: number, y: number, pad = 0) {
    return this.active.find((a) => Math.abs(a.x - x) < span + pad && Math.abs(a.y - y) < halfDepth + pad)
  }
  crack(a: Chasm, s: Shelf, time: number) {
    if (time >= s.breakAt) return
    s.breakAt = time
    this.fractured.set(a.x + ':' + a.y, a)
    // Debris from the upper shelf strikes the next overhang on that wall.
    const below = a.shelves.find((b) => b.side === s.side && b.y > s.y)
    if (below) this.crack(a, below, time + Math.sqrt((2 * (below.y - s.y)) / 340) + 0.09)
  }
  pulse(x: number, y: number, r: number, time: number) {
    for (const a of this.active)
      for (const s of a.shelves) {
        const closest = s.root + s.side * Math.max(0, Math.min(s.length, (x - s.root) * s.side))
        if (Math.hypot(x - closest, y - s.y) < r) this.crack(a, s, time + 0.08)
      }
  }
}
