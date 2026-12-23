import { point } from './instinct.ts'
import { sprite } from './atlas.ts'
import type { Entity } from './world.ts'

type Context = CanvasRenderingContext2D
const noise = (i: number) => Math.abs((Math.sin(i * 37.27) * 8127.2) % 1)

// The cutaway follows the animal. Displaced earth closes behind it and
// loose stones spill back down on both sides of the opening.
export function digging(c: Context, e: Entity, t: number, front: boolean) {
  const route = e.escape!
  const depth = route.crossing ? 6 : e.y - e.base!
  const dir = Math.sign(route.to - route.from)
  const effort = Math.min(1, depth / 9)
  const rock = sprite('rock', 96)
  c.save()
  c.translate(e.x, e.y)
  c.scale(dir, 1)
  c.globalAlpha *= effort
  if (front) {
    const soil = c.createLinearGradient(0, 4, 0, 12)
    soil.addColorStop(0, '#30160c00')
    soil.addColorStop(1, '#28140ce6')
    c.fillStyle = soil
    c.beginPath()
    c.ellipse(0, 8, 15, 4, 0, 0, Math.PI * 2)
    c.fill()
  }
  for (let i = 0; i < 21; i++) {
    const k = i + (e.phase ?? 0) * 19
    const f = (t * 2.35 + noise(k) * 3) % 1
    const rim = depth > 17 ? 1 : 0
    const top = i % 2 === 0 && rim
    const x = (noise(k + 8) - 0.5) * 35 - 12 * f
    const y = top ? -6 - 3 * noise(k + 3) : depth < 17 ? 10 - depth : 8 + noise(k + 2) * 2
    const r = 0.35 + noise(k + 13) * 1.5
    if (front !== (i % 3 === 0)) continue
    c.save()
    c.globalAlpha *= Math.sin(f * Math.PI)
    c.translate(x, y - (top ? -1 : 1) * f * (1 - f) * (rim ? 9 : 40) * noise(k + 7))
    c.rotate(f * 5 + k)
    if (rock) c.drawImage(rock, -r, -r, r * 2, r * 2)
    c.restore()
  }
  c.restore()
}

// Keep the cut through the soil for a moment, including when a meal ends
// the chase mid-tunnel. Draw behind all actors so the worm can follow it.
export function passage(c: Context, e: Entity, time: number) {
  const route = e.passage!
  if (route.crossing) {
    const { y } = route.crossing
    const fade = Math.min(
      1,
      ((route.end ?? route.start + route.duration) + 0.6 - time) / 0.6,
      (time - route.start) * 4,
    )
    if (fade <= 0) return
    c.save()
    c.globalAlpha *= fade
    const rock = sprite('rock', 96)
    const length = Math.hypot(route.to - route.from, route.crossing.targetY - y)
    if (length < 1) {
      c.restore()
      return
    }
    const slope = Math.atan2(route.crossing.targetY - y, route.to - route.from)
    const across = (u: number, h: number) => {
      const a = point(route, route.start + route.duration * u)
      const offset = h * (Math.sign(route.to - route.from) || 1)
      return [a.x - Math.sin(slope) * offset, y + a.y + Math.cos(slope) * offset] as const
    }
    const count = Math.ceil(length * 1.6)
    const rim = new Path2D()
    const floor = new Path2D()
    for (let i = 0; i <= count; i++) {
      rim.lineTo(...across(i / count, -8 - noise(i) * 3 - 2 * Math.sin(i * 0.35)))
      floor.lineTo(...across(i / count, 9.7 + noise(i + 2) * 0.7))
    }
    for (let i = count; i >= 0; i--) {
      rim.lineTo(...across(i / count, 10 + noise(i)))
    }
    rim.closePath()
    const shade = c.createLinearGradient(route.from, 0, route.to, 0)
    shade.addColorStop(0, '#2d2920')
    shade.addColorStop(0.52, '#0e0e10')
    shade.addColorStop(1, '#213032')
    c.fillStyle = shade
    c.fill(rim)
    c.strokeStyle = '#391d12'
    c.lineWidth = 1.6
    c.stroke(rim)
    if (rock) {
      for (let i = 1; i < count; i++) {
        const r = 0.7 + noise(i + 7) * (i % 2 ? 3 : 1.55)
        const dy = i % 2 ? -10 - 2 * Math.sin(i * 0.35) : 11
        c.save()
        c.translate(...across(i / count, dy))
        c.rotate(i * 2.7)
        c.globalAlpha *= 0.48 + noise(i + 2) * 0.5
        c.drawImage(rock, -r, -r, r * 2, r * 2)
        c.restore()
      }
    }
    c.strokeStyle = '#ce86438a'
    c.lineWidth = 0.65
    c.stroke(floor)
    c.restore()
    return
  }
  const end = route.end ?? route.start + route.duration
  const fade = Math.min(1, (end + 0.45 - time) / 0.45)
  if (fade <= 0) return
  const elapsed = Math.min(time, end) - route.start
  const rock = sprite('rock', 96)
  c.save()
  c.translate(0, e.base!)
  c.globalAlpha *= fade * Math.min(1, elapsed * 6)
  const width = 10 * (e.size ?? 1) + 3
  // Overlapping soft shadows expose a moving pocket of soil, tapering
  // toward the start of the trail as the loose ground settles.
  for (let i = 14; i >= 0; i--) {
    const a = point(route, route.start + elapsed - i * 0.055)
    if (a.y < 3) continue
    const w = (1 - i / 18) * Math.min(1, a.y / 17) * width
    c.save()
    c.translate(a.x, a.y + 2)
    c.scale(1.65, 1)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1.52 * w)
    g.addColorStop(0, '#090708fc')
    g.addColorStop(0.52, '#170c09ec')
    g.addColorStop(0.74, '#40201588')
    g.addColorStop(1, '#743b2100')
    c.fillStyle = g
    c.fillRect(-2 * w, -2 * w, 4 * w, 4 * w)
    c.restore()
  }
  if (rock) {
    const n = Math.floor(elapsed * 48)
    for (let i = Math.max(0, n - 39); i <= n; i++) {
      const a = point(route, route.start + i / 48)
      if (a.y < 8) continue
      const f = 1 - (n - i) / 40
      const r = 0.55 + noise(i * 8) * 2.1
      const x = a.x + (noise(i + 2) - 0.5) * 9
      const y = a.y + 2 + (i % 2 ? 1 : -1) * (width * (0.4 + f * 0.42) + noise(i) * 3)
      c.globalAlpha = fade * f * 0.74
      c.drawImage(rock, x - r, y - r, r * 2, r * 2)
    }
  }
  c.restore()
}
