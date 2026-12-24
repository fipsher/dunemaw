import { sheet } from './atlas.ts'
import { pool } from './atmosphere.ts'
import { contraction, ease, type Feeder, type Tendril } from './feeding.ts'
import type { Game } from './game.ts'
type C = CanvasRenderingContext2D
const mantle = sheet('mantle'),
  wall = sheet('viscera'),
  limb = sheet('tendril')
const { sin, cos, PI } = Math
const tile = document.createElement('canvas')
tile.width = 0
wall.onload = () => {
  tile.width = wall.width
  tile.height = wall.height
  const c = tile.getContext('2d')!
  c.drawImage(wall, 0, 0)
  c.globalCompositeOperation = 'destination-in'
  for (const [x, y] of [
    [tile.width, 0],
    [0, tile.height],
  ]) {
    const g = c.createLinearGradient(0, 0, x, y)
    g.addColorStop(0, 'transparent')
    g.addColorStop(0.074, 'black')
    g.addColorStop(0.9, 'black')
    g.addColorStop(1, 'transparent')
    c.fillStyle = g
    c.fillRect(0, 0, tile.width, tile.height)
  }
}

function chamber(c: C, f: Feeder, t: number) {
  const swallow = t - f.fed
  // Overlapping longitudinal sections contract in sequence. The attachment
  // points travel with the tissue and the walkable ledge stays fixed.
  if (tile.width)
    for (let i = 0; i < 181; i++) {
      const x = i * 4 - 362
      const squeeze = contraction(x, t)
      const depth = 198 - 15 * squeeze - 10 * (f.gripped ? 1 : 0) * squeeze
      c.drawImage(tile, i * 12, 0, 12, 594, x, -depth, 4.24, depth + 0.2)
      c.drawImage(tile, i * 12, 594, 12, 130, x, 0, 4.24, 40 + 6 * squeeze)
    }
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const x of [-333, -257, -141, -44, 93, 170, 284, 322]) {
    const v = contraction(x, t)
    const glow = 0.17 + v * 0.48
    const y = -174 + v * 15
    pool(c, x, y, 94, 58, 'b90a66', glow)
    pool(c, x, 17, 64, 32, 'fa1267', glow)
    pool(c, x, 1, 69, 6, '36bcda', glow * 0.5)
  }
  for (let i = 0; i < 78; i++) {
    const x = 332 * sin(i * 51) + 6 * cos(i + t)
    const u = (i * 0.618 + t * 0.056) % 1
    const y = -163 * u
    pool(c, x, y, 3.8, 3.8, i % 4 ? '34c6dc' : 'ff3873', sin(u * PI) * 0.43)
  }
  if (swallow >= 0 && swallow < 1) {
    const d = swallow * 286
    for (const s of [-1, 1]) pool(c, s * d, -167, 88, 62, 'ff0760', 1 - swallow)
  }
  c.restore()
}

function arm(c: C, a: Tendril, f: Feeder, t: number, now: number, front: boolean) {
  if (!limb.naturalWidth) return
  const x = a.root - f.x,
    y = -175 + contraction(x, t) * 15
  const endX = a.x - f.x,
    endY = a.y - f.floor
  const phase = a.state,
    age = now - a.since
  const holding = phase === 'lift' || phase === 'grip'
  const closure = holding ? ease(age / 0.14) : phase === 'release' ? 1 - ease(age / 0.23) : 0
  const warning = phase === 'windup' || phase === 'strike'
  const active = warning || holding
  const reach =
    phase === 'strike' ? ease(age / 0.33) : phase === 'release' ? 1 - ease(age / 0.57) : holding ? 1 : 0
  const length = Math.hypot(endX - x, endY - y)
  const bend = (1 - 0.77 * reach) * (17 + 6 * sin(t * 2.9 + x)) * ease((length - 20) / 64) * (x < 0 ? -1 : 1)
  const angle = 0.14 * sin(t * 2 + x) * (1 - reach)
  const radius = phase === 'grip' ? 18 : 15
  const palmY = endY - radius
  if (!front) {
    pool(c, x, y, 46, 49, active ? 'ff075a' : '5b115e', 0.91)
    // Tangents at the base and wrist point down. The intervening curve
    // straightens as the arm extends, then curls again as it retracts.
    let px = x,
      py = y
    const n = 32
    for (let i = 1; i <= n; i++) {
      const u = i / n,
        v = 1 - u
      const nx = x + (endX - x) * ease(u) + bend * sin(2 * PI * u) * sin(PI * u)
      const ny = y + (palmY - y) * u - 12 * ease(1 - length / 80) * sin(PI * u)
      const dx = nx - px,
        dy = ny - py
      const w = (25 - 14 * u) * (1 + 0.14 * sin(u * 15 - 6 * t))
      c.save()
      c.translate(px, py)
      c.rotate(Math.atan2(dy, dx))
      c.drawImage(limb, (i - 1) * 67, 8, 68, 204, -1.1, -w / 2, Math.hypot(dx, dy) + 2.4, w)
      c.restore()
      if (i % 5 === 0) pool(c, nx, ny, w * 0.74, w * 0.79, 'ff1570', active ? 0.76 : 0.21)
      px = nx
      py = ny
    }
    if (mantle.naturalWidth) {
      const bulk = contraction(x, t)
      c.save()
      c.translate(x, y)
      c.scale(x < 0 ? -1 : 1, 1)
      c.drawImage(mantle, -63, -28 - bulk * 5, 126, 42 + bulk * 8)
      pool(c, 0, 9, 24, 17, 'e01a6e', 0.17 + 0.38 * bulk)
      c.restore()
    }
    pool(c, endX, palmY, 23, 26, 'fc185c', active ? 0.88 : 0.34)
    if (warning) {
      pool(c, endX, -1, 48, 8, 'ff155a', 0.91)
      pool(c, endX, -1, 64, 25, 'ef0a52', 0.48)
    }
  }
  if (front && !holding) return
  c.save()
  c.translate(endX, palmY)
  c.rotate(angle)
  for (const dir of [-1, 1]) {
    if (holding && (dir === 1) !== front) continue
    c.save()
    c.scale(dir, 1)
    c.rotate(0.57 + 0.54 * closure)
    c.drawImage(limb, 557, 280, 1064, 444, -5, -8, radius * 2.47, 16)
    c.restore()
  }
  c.restore()
}

export function feeders(
  c: C,
  g: Game,
  x: number,
  y: number,
  w: number,
  h: number,
  reduced: boolean,
  front = false,
) {
  const t = reduced ? 0 : g.time
  for (const f of g.world.abyss.feeders) {
    if (f.x < x - 370 || f.x > x + w + 370 || f.floor < y - 50 || f.floor > y + h + 205) continue
    c.save()
    c.translate(f.x, f.floor)
    if (!front) chamber(c, f, t)
    for (const a of f.arms) arm(c, a, f, t, g.time, front)
    c.restore()
  }
}
