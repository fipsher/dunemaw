// Screen bounds in world units. Include the whole footprint of moving effects.
export type Bounds = { left: number; top: number; right: number; bottom: number }
export function intersects(view: Bounds, x: number, y: number, radius: number) {
  return (
    x + radius >= view.left && y + radius >= view.top && x - radius <= view.right && y - radius <= view.bottom
  )
}

// Spend less on cosmetic effects before reducing the backing buffer.
// Only the last fallback limits presentation. Simulation stays at 120 Hz.
export const tiers = [
  { scale: 1, detail: 1, interval: 0 },
  { scale: 1, detail: 0.65, interval: 0 },
  { scale: 0.8, detail: 0.4, interval: 0 },
  { scale: 0.6, detail: 0.35, interval: 31 },
]
export class GraphicsBudget {
  private level = 0
  private slow = 0
  private fast = 0
  get current() {
    return tiers[this.level]
  }

  sample(dt: number) {
    if (dt > 0.023) {
      this.slow += dt
      this.fast = 0
    } else if (dt < 0.019) {
      this.slow = Math.max(0, this.slow - dt)
      this.fast += dt
    } else {
      this.fast = 0
    }
    if (this.slow >= 1.5 || this.fast >= 6) {
      this.level = Math.max(0, Math.min(tiers.length - 1, this.level + (this.slow >= 1.5 ? 1 : -1)))
      this.slow = this.fast = 0
    }
  }
}

export const graphics = new GraphicsBudget()
export let artRevision = 0
export function artReady() {
  artRevision++
}
