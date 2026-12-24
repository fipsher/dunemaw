import { sprite } from './atlas.ts'
import { trajectory } from './debris.ts'
import { pool } from './atmosphere.ts'
import type { Game } from './game.ts'
import type { Entity } from './world.ts'
import { layerAt } from './depth.ts'
type C = CanvasRenderingContext2D
const { cos, sin, PI } = Math
const noise = (i: number) => Math.abs((sin(i * 70.87) * 43758.5) % 1)

export function sediment(c: C, g: Game, reduce: boolean) {
  const { sand, clay } = g.materials
  if (!sand.length && !clay.length) return
  c.save()
  c.lineCap = 'round'
  // As grains accumulate, the free surface rises toward the roof.
  for (const [width, col] of [
    [2.48, '#99532b'],
    [2.26, '#4e2818'],
    [2, '#24151a'],
  ] as const) {
    c.strokeStyle = col
    for (const s of sand) {
      const dy = s.r * s.fill
      c.lineWidth = width * (s.r - dy)
      c.beginPath()
      c.moveTo(s.from.x, s.from.y - dy)
      c.lineTo(s.x, s.y - dy)
      c.stroke()
    }
  }
  for (const s of sand) {
    if (!s.age) continue
    const n = s.x * 13 + s.y,
      r = s.r
    const base = s.y + r * (1 - 2 * s.fill)
    c.globalAlpha = Math.min(1, (1 - s.fill) * 4)
    const width = Math.abs(s.x - s.from.x) + 0.8 * r
    const depth = 2 * r * s.fill
    if (depth > 0.01) {
      const soil = c.createLinearGradient(0, base, 0, base + depth)
      soil.addColorStop(0, '#ffcb71')
      soil.addColorStop(0.14, '#c67b37')
      soil.addColorStop(0.5, '#8a4924')
      soil.addColorStop(1, '#73382200')
      c.fillStyle = soil
      c.beginPath()
      c.ellipse(s.x, base + depth * 0.51, width * 0.69, depth * 0.54, 0, 0, PI * 2)
      c.fill()
    }
    for (let i = 0; i < 33; i++) {
      const seed = n + i,
        fx = noise(seed) - 0.5
      const falling = !reduce && i < 16
      const drop = Math.max(0, s.age - noise(seed + 33) * 0.22) % (Math.sqrt((4 * r) / 325) + 0.05)
      const y = falling
        ? Math.min(base, s.y - r + 162.5 * drop * drop)
        : base + r * (noise(seed + 1) * 1.3 - 0.04) * s.fill
      const x = s.x + fx * r * (falling ? 0.6 : 1.55)
      const d = r * (0.04 + noise(seed + 5) * 0.092)
      c.fillStyle = i % 4 === 0 ? '#ffe199' : i % 3 === 0 ? '#ac5725' : '#e49c4d'
      c.fillRect(x, y, d, d * (falling ? 1.9 : 0.76))
    }
  }
  for (const s of clay) {
    const n = s.y * 41 + s.x
    const angle = Math.atan2(s.y - s.from.y, s.x - s.from.x)
    c.globalAlpha = Math.min(0.91, (1.8 - s.age) * 2)
    for (const side of [-1, 1]) {
      const r = s.r * (0.93 + 0.18 * noise(n + side))
      c.save()
      c.translate(s.x - side * sin(angle) * r, s.y + side * cos(angle) * r + Math.min(0.24, s.age * 0.4) * r)
      c.rotate(angle + 0.13 * sin(n))
      for (let i = 0; i < 3; i++) {
        c.fillStyle = ['#442022', '#85422c', '#bc6940'][i]
        c.beginPath()
        c.ellipse(0, -i * r * 0.08, r * (0.84 - i * 0.18), r * (0.19 - i * 0.075), 0, 0, PI * 2)
        c.fill()
      }
      c.restore()
    }
  }
  c.restore()
}

export function fissure(c: C, e: Entity, g: Game) {
  const crack = g.materials.cracks.get(e)
  if (!crack) return
  const reach = Math.min(1, (g.time - crack.at) * 14 + 0.15)
  c.save()
  c.translate(e.x, e.y)
  c.rotate(crack.angle)
  for (let i = 0; i < 8; i++) {
    const angle = (i * PI) / 4 + noise(i + e.x) * 0.42
    c.beginPath()
    c.moveTo(0, 0)
    for (let j = 1; j <= 6; j++) {
      const h = (noise(i * 8 + j) - 0.5) * 0.24
      c.lineTo((cos(angle + h) * e.r * j * reach) / 6, (sin(angle + h) * e.r * j * reach) / 6)
    }
    c.strokeStyle = '#130d16'
    c.lineWidth = e.r * 0.065
    c.stroke()
    c.strokeStyle = '#ffbd78'
    c.lineWidth = e.r * 0.018
    c.stroke()
  }
  c.restore()
}

export function rubble(c: C, g: Game) {
  for (const e of g.materials.stones) {
    const t = g.time - e.at,
      r = e.r
    const tile = sprite(layerAt(e.y) >= 3 && sin(e.phase) > 0 ? 'ore' : 'rock')
    if (!tile) continue
    c.save()
    c.translate(e.x, e.y)
    c.globalAlpha = Math.min(1, (1.65 - t) * 2)
    for (let i = 0; i < 9; i++) {
      const a = (i * PI * 2) / 9 + e.angle
      const vx = (cos(a) * 59 + cos(e.angle) * 32) * e.force
      const up = (18 + noise(i + e.x) * 69) * e.force
      const h = r * (0.58 - 0.35 * sin(a))
      const arc = trajectory(h + (up * up) / 650, vx, 0.28, t - up / 325)
      const y = t < up / 325 ? 162.5 * t * t - up * t : h + arc.y
      const x = vx * Math.min(t, up / 325) + arc.x
      c.save()
      c.translate(x + r * 0.42 * cos(a), y + r * 0.42 * sin(a))
      c.rotate((noise(i + 2) - 0.5) * 6 * Math.min(t, 0.65))
      c.translate(-r * 0.42 * cos(a), -r * 0.42 * sin(a))
      c.beginPath()
      c.moveTo(0, 0)
      c.arc(0, 0, r * 1.25, a - PI / 9, a + PI / 9)
      c.closePath()
      c.clip()
      c.rotate(e.phase + 19.2)
      c.drawImage(tile, -r, -r, r * 2, r * 2)
      c.restore()
    }
    for (let i = 0; i < 17; i++) {
      const k = e.y + i
      pool(
        c,
        (noise(k) - 0.5) * r * (2 + t * 3),
        r * (noise(k + 8) - 0.5 - t),
        r * 0.96,
        r * 0.82,
        'cb996f',
        0.36 * Math.max(0, 1 - t * 1.7),
      )
    }
    c.restore()
  }
}
