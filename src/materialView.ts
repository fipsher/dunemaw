import { graphics, intersects, type Bounds } from './graphics.ts'
import { sprite } from './atlas.ts'
import { trajectory } from './debris.ts'
import { pool } from './atmosphere.ts'
import type { Game } from './game.ts'
import type { Entity } from './world.ts'
import { layerAt } from './depth.ts'
type C = CanvasRenderingContext2D
const { cos, sin, PI } = Math
const noise = (i: number) => Math.abs((sin(i * 70.87) * 43758.5) % 1)

// Build grain groups once. One path per colour replaces 33 style changes
// and draws per cut. Keep the same seed and falling/settling split.
const grainGroups = ['#ffe199', '#ac5725', '#e49c4d'].map((color, group) => ({
  color,
  indices: Array.from({ length: 33 }, (_, i) => i).filter(
    (i) => (i % 4 === 0 ? 0 : i % 3 === 0 ? 1 : 2) === group,
  ),
}))

export function sediment(c: C, g: Game, reduce: boolean, view: Bounds) {
  const { sand, clay } = g.materials
  if (!sand.length && !clay.length) return
  const visible = sand.filter((s) =>
    intersects(view, s.x, s.y, 3 * s.r + Math.abs(s.x - s.from.x) + Math.abs(s.y - s.from.y)),
  )
  c.save()
  c.lineCap = 'round'
  // As grains accumulate, the free surface rises toward the roof.
  for (const [width, col] of [
    [2.48, '#99532b'],
    [2.26, '#4e2818'],
    [2, '#24151a'],
  ] as const) {
    c.strokeStyle = col
    for (const s of visible) {
      const dy = s.r * s.fill
      c.lineWidth = width * (s.r - dy)
      c.beginPath()
      c.moveTo(s.from.x, s.from.y - dy)
      c.lineTo(s.x, s.y - dy)
      c.stroke()
    }
  }
  for (const s of visible) {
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
    const detail = graphics.current.detail
    const period = Math.sqrt((4 * r) / 325) + 0.05
    for (const { color, indices } of grainGroups) {
      c.beginPath()
      for (const i of indices) {
        if (i >= 33 * detail) break
        const seed = n + i
        const falling = !reduce && i < 16 * detail
        const x = s.x + (noise(seed) - 0.5) * r * (falling ? 0.6 : 1.55)
        const d = r * (0.04 + noise(seed + 5) * 0.092)
        let y
        if (falling) {
          const drop = Math.max(0, s.age - noise(seed + 33) * 0.22) % period
          // On contact, grains hop once before settling into the rising bed.
          const contact = Math.sqrt(Math.max(0, (2 * (base - s.y + r)) / 325))
          const bounce = Math.max(0, drop - contact)
          y =
            drop < contact
              ? s.y - r + 162.5 * drop * drop
              : base +
                Math.min(0, bounce * (162.5 * bounce - 325 * contact * (0.12 + 0.19 * noise(seed + 7))))
        } else y = base + r * (noise(seed + 1) * 1.3 - 0.04) * s.fill
        const drift = falling ? Math.sin(seed * 41) * r * 0.34 * Math.max(0, (y - s.y + r) / (2 * r)) : 0
        c.rect(x + drift, y, d, d * (falling && y < base ? 1.9 : 0.76))
      }
      c.fillStyle = color
      c.fill()
    }
  }
  for (const s of clay) {
    if (!intersects(view, s.x, s.y, 4 * s.r)) continue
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

// World-space spall, exposed seams and fragments left below a broken deposit.
export function fractureScars(c: C, g: Game, view: Bounds, reduced: boolean) {
  for (const e of g.materials.scars) {
    const age = g.time - e.at
    if (age < 0 || age >= 18 || !intersects(view, e.x, e.y, e.r * 2.15)) continue
    c.save()
    c.translate(e.x, e.y)
    c.scale(e.r, e.r)
    c.globalAlpha = Math.min(1, (18 - age) / 4)
    pool(c, 0, 0, 1.42, 1.08, '080512', 0.84)
    const growth = reduced ? 1 : Math.min(1, age * 9)
    const seed = e.phase + e.x * 0.3
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + seed + 0.72 * noise(seed + i)
      const length = (0.72 + noise(i + seed) * 1.25) * growth
      c.save()
      c.rotate(a)
      c.scale(length, length * 0.81)
      c.beginPath()
      c.moveTo(0.06, 0.09 * (noise(seed + i) - 0.5))
      for (let j = 1; j <= 6; j++) c.lineTo(0.1 + j * 0.145, 0.3 * (noise(seed + i * 11 + j) - 0.5))
      if (i % 2 === 0) {
        c.moveTo(0.535, 0.3 * (noise(seed + i * 11 + 3) - 0.5))
        c.lineTo(0.57, 0.21)
        c.lineTo(0.78, 0.32)
        c.lineTo(0.89, 0.3)
      }
      c.strokeStyle = '#0a081dd9'
      c.lineWidth = 0.043
      c.stroke()
      c.translate(0, 0.026)
      c.strokeStyle = i % 4 ? '#b8a49677' : '#f6b765b0'
      c.lineWidth = 0.013
      c.stroke()
      c.restore()
    }
    // Dust settles towards the lower lip. Use a fixed seed so camera
    // motion and quality changes never move the individual stones.
    c.globalAlpha *= reduced ? 1 : Math.min(1, age * 2.7)
    for (let i = 0; i < 28; i++) {
      const x = (noise(11 * i + seed) - 0.5) * 2.65
      const d = 0.033 + 0.11 * noise(17 * i + seed)
      const y = 0.08 + 0.84 * noise(i + seed) - x * x * 0.1
      c.save()
      c.translate(x, y)
      c.rotate(noise(i + seed) * 1.4 - 0.7)
      c.scale(d, d)
      c.fillStyle = '#100c1ae6'
      c.beginPath()
      c.moveTo(-1, 0.35)
      c.lineTo(-0.55, -0.56)
      c.lineTo(0.48, -0.81)
      c.lineTo(1, 0.38)
      c.lineTo(0.25, 0.82)
      c.fill()
      c.fillStyle = i % 5 ? '#5e5660' : '#a8754c'
      c.beginPath()
      c.moveTo(-1, 0.35)
      c.lineTo(-0.55, -0.56)
      c.lineTo(0.48, -0.81)
      c.lineTo(0.06, 0.18)
      c.fill()
      c.restore()
    }
    c.restore()
  }
}

export function rubble(c: C, g: Game, view: Bounds) {
  for (const e of g.materials.stones) {
    const t = g.time - e.at,
      r = e.r
    // Include the fastest shard and the expanding dust plume.
    if (!intersects(view, e.x, e.y, 6 * r + 91 * e.force * t)) continue
    const tile = sprite(layerAt(e.y) >= 3 && sin(e.phase) > 0 ? 'ore' : 'rock')
    if (!tile) continue
    c.save()
    c.translate(e.x, e.y)
    if (t >= 0 && t < 0.46 && graphics.current.detail > 0.35) {
      const f = t / 0.46
      const reach = r * (0.45 + 2.35 * Math.sqrt(f))
      c.save()
      c.rotate(e.angle)
      c.scale(1, 0.78)
      c.globalAlpha = (1 - f) ** 2
      c.lineWidth = r * 0.11 * (1 - f)
      c.strokeStyle = '#ffcb73'
      c.beginPath()
      for (let j = 0; j < 7; j++) {
        const a = j * 0.898 + e.phase
        c.moveTo(reach * cos(a), reach * sin(a))
        c.arc(0, 0, reach, a, a + 0.26 + 0.51 * noise(j + e.phase))
      }
      c.stroke()
      c.fillStyle = layerAt(e.y) === 5 ? '#8efaff' : '#ffe6a3'
      for (let j = 0; j < 32 * graphics.current.detail; j++) {
        const a = j * 2.4 + e.phase,
          d = reach * (0.54 + noise(j + e.x))
        const x = d * cos(a),
          y = d * sin(a) + t * t * 78
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x - r * 0.32 * cos(a), y - r * 0.32 * sin(a))
        c.lineTo(x + sin(a) * 1.8, y - cos(a) * 1.8)
        c.fill()
      }
      c.restore()
    }
    c.globalAlpha = Math.min(1, (1.65 - t) * 2)
    for (let i = 0; i < 9; i += graphics.current.detail < 0.5 ? 2 : 1) {
      const a = (i * PI * 2) / 9 + e.angle
      const vx = (cos(a) * 59 + cos(e.angle) * 32) * e.force
      const up = (18 + noise(i + e.x) * 69) * e.force
      const h = r * (0.58 - 0.35 * sin(a))
      const arc = trajectory(h + (up * up) / 650, vx, 0.28, t - up / 325)
      const y = t < up / 325 ? 162.5 * t * t - up * t : h + arc.y
      const x = vx * Math.min(t, up / 325) + arc.x
      c.save()
      // Angular rock fragments spin about their mass centers. Large slabs
      // split into smaller chips as they travel, then stop turning at contact.
      const seed = e.phase + i * 17
      const mass = 0.54 + 0.42 * noise(seed + 4)
      const radius = Math.min(r, 48 * g.size) * mass * (0.86 - 0.48 * Math.min(1, t * 3))
      const flight = Math.min(t, up / 325 + arc.fall)
      const spin = ((noise(seed + 2) - 0.5) * 12 * flight) / mass
      c.translate(x + r * 0.5 * cos(a), y + r * 0.38 * sin(a) - radius * 0.34)
      c.rotate(a + spin)
      c.beginPath()
      for (let j = 0; j < 7; j++) {
        const theta = (2 * PI * j) / 7
        const reach = radius * (0.54 + 0.52 * noise(seed + 7 * j))
        c.lineTo(cos(theta) * reach, sin(theta) * reach * 0.71)
      }
      c.closePath()
      c.fillStyle = '#322236'
      c.fill()
      c.strokeStyle = '#1b1323'
      c.lineWidth = 0.095 * radius
      c.stroke()
      c.clip()
      c.rotate(e.phase + 19.2 - a)
      c.drawImage(tile, -radius, -radius, 2 * radius, 2 * radius)
      c.rotate(-e.phase - 19.2 - spin)
      const face = c.createLinearGradient(0, -radius * 0.7, 0, radius * 0.7)
      face.addColorStop(0, '#ffd392bd')
      face.addColorStop(0.38, '#fdb25713')
      face.addColorStop(1, '#130d22db')
      c.fillStyle = face
      c.fillRect(-radius, -radius, 2 * radius, 2 * radius)
      c.restore()
    }
    // Hot mineral flecks leave short ballistic streaks at the fracture.
    if (t < 0.42) {
      c.save()
      c.globalCompositeOperation = 'lighter'
      const reach = Math.min(r, g.size * 46)
      for (let j = 0; j < 24 * graphics.current.detail; j++) {
        const a = e.angle + 2.4 * j
        const age = t * (0.8 + 0.65 * noise(j + e.phase))
        const dist = reach * (0.52 + age * 4.3 * e.force)
        const x = cos(a) * dist,
          y = sin(a) * dist + age * age * reach * 4
        c.globalAlpha = Math.max(0, 1 - age / 0.42)
        c.strokeStyle = j % 3 ? '#ffc069' : '#fff0c1'
        c.lineWidth = Math.min(1.7, reach * 0.06)
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x - reach * 0.24 * cos(a), y - reach * (0.24 * sin(a) + age * 0.38))
        c.stroke()
      }
      c.restore()
    }
    for (let i = 0; t < 1 / 1.7 && i < 17 * graphics.current.detail; i++) {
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
