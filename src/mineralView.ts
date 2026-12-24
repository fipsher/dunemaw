import { graphics, intersects, type Bounds } from './graphics.ts'
import { sheet, sprite } from './atlas.ts'
import { pool } from './atmosphere.ts'
import type { Entity } from './world.ts'
import type { Fracture } from './minerals.ts'
import { trajectory } from './debris.ts'

type C = CanvasRenderingContext2D
const quartz = sheet('quartz')
const hash = (n: number) => Math.abs((Math.sin(n * 38.691) * 4271.42) % 1)

export function deposit(c: C, e: Entity, t: number) {
  const r = e.r
  const lit = e.fractureAt !== undefined
  c.save()
  c.translate(0, r)
  c.scale((e.phase ?? 0) > 3 ? -1 : 1, 1)
  pool(c, 0, -r * 0.25, 2 * r, r * 0.78, '080812', 0.95)
  c.globalCompositeOperation = 'lighter'
  pool(c, 0, -r, r * 1.9, r * 1.9, lit ? 'ffeec1' : '158eff', lit ? 0.68 : 0.31)
  c.globalCompositeOperation = 'source-over'
  c.transform(1, 0, 0.12 * Math.sin(e.phase ?? 0), 1, 0, 0)
  if (quartz.naturalWidth) c.drawImage(quartz, -1.06 * r, -2.16 * r, 2.12 * r, 2.32 * r)
  else facet(c, r * 0.54, 2 * r)
  c.globalCompositeOperation = 'lighter'
  const f = Math.max(0, Math.sin(t * 2.7 + (e.phase ?? 0))) ** 9
  pool(c, -0.13 * r, -1.64 * r, r * 0.64, r * 0.64, '8cffff', f)
  pool(c, -0.13 * r, -1.64 * r, r * 0.98, r * 0.075, 'ddffff', f)
  if (lit) {
    c.strokeStyle = '#ffedb9'
    c.lineWidth = 0.46
    c.beginPath()
    for (let i = 0; i < 8; i++) c.lineTo((hash(i) - 0.5) * r * 0.44, -r * (0.2 + i * 0.21))
    c.stroke()
    pool(c, 0, -r, r * 0.6, r * 1.25, 'ffb544', 0.74)
  }
  c.restore()
}

function facet(c: C, r: number, h: number) {
  for (const side of [-1, 1]) {
    c.fillStyle = side < 0 ? '#99f6ff' : '#1869c9'
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(side * r, -h * 0.25)
    c.lineTo(side * r * 0.7, -h * 0.75)
    c.lineTo(0, -h)
    c.fill()
  }
  c.strokeStyle = '#dbffff'
  c.lineWidth = r * 0.16
  c.beginPath()
  c.moveTo(-r * 0.7, -h * 0.75)
  c.lineTo(0, -h)
  c.lineTo(r * 0.7, -h * 0.75)
  c.stroke()
}

// Back plates share the stinger's facing, breathing and attack transforms.
// The atlas is drawn in 320-unit frames with the feet at the origin.
export function carapace(c: C, frame: number, t: number) {
  c.save()
  c.translate(-9, -54 + Math.sin((frame * Math.PI) / 4) * 2)
  c.rotate(0.085)
  pool(c, 0, -6, 86, 42, '1fc8ff', 0.54)
  for (let i = 0; i < 6; i++) {
    c.save()
    c.translate(i * 17 - 45, Math.abs(i - 2) * 2)
    c.rotate(-0.74 + i * 0.084)
    const h = 29 + 20 * Math.sin(i * 0.67)
    if (quartz.naturalWidth) c.drawImage(quartz, -19, -h, 38, h + 12)
    else facet(c, 12, h)
    c.restore()
  }
  for (let i = 0; i < 5; i++) {
    c.save()
    c.translate(i * 19 - 35, 9)
    c.rotate(-1.06)
    facet(c, 8, 24)
    c.restore()
  }
  c.globalCompositeOperation = 'lighter'
  pool(c, 33 * Math.sin(t * 3), -13, 28, 13, '71f4ff', 0.62)
  c.restore()
}

export function splinters(c: C, events: Fracture[], time: number, view: Bounds) {
  for (const event of events) {
    const t = time - event.at
    const drift = (64 * event.energy + Math.abs(event.drift)) * t
    const reach = 32 + drift + Math.abs(event.floor - event.y) + (14 + 79 * Math.sqrt(event.energy)) * t
    if (!intersects(view, event.x, event.y, reach)) continue
    const count = Math.round((event.armor ? 15 : 32 * event.energy) * graphics.current.detail)
    c.save()
    c.translate(event.x, event.floor)
    c.globalCompositeOperation = 'lighter'
    pool(c, 0, event.y - event.floor, 32, 28, '4dbfff', 1 - 5 * t)
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = Math.min(1, (1.45 - t) * 2.5)
    for (let i = 0; i < count; i++) {
      const n = i * 15 + event.x
      const r = 0.22 + hash(n) ** 2 * (event.armor ? 1.35 : 2.3)
      const vx = (hash(n + 1) - 0.5) * 128 * event.energy + event.drift
      const up = 14 + hash(n + 3) * 79 * Math.sqrt(event.energy)
      const arc = trajectory(event.floor - event.y + (up * up) / 650, vx, 0.32, t - up / 325)
      const y = t < up / 325 ? event.y - event.floor - up * t + 162.5 * t * t : arc.y
      const x = vx * Math.min(t, up / 325) + arc.x
      c.save()
      c.translate(x, Math.min(-r, y))
      c.rotate(n + Math.min(t, arc.fall * 1.66 + up / 325) * vx * 0.42)
      if (r > 0.67 && quartz.naturalWidth) {
        const w = quartz.naturalWidth
        c.drawImage(quartz, w * 0.35, w * 0.015, w * 0.29, w * 0.55, -r, -2 * r, 2 * r, 4 * r)
      } else facet(c, r, r * 2.9)
      c.restore()
    }
    c.restore()
  }
}

// Exposed host rock and small glints remain at the foot of a mined seam.
export function sockets(c: C, ore: Entity[], view: Bounds) {
  const stone = sprite('rock', 96)
  if (!stone) return
  for (const e of ore) {
    if (!e.dead || !intersects(view, e.x, e.y + e.r, 2 * e.r + 4)) continue
    c.save()
    c.translate(e.x, e.y + e.r)
    pool(c, 0, 0, e.r * 1.3, 2, '04101c', 0.93)
    for (let i = 0; i < 13; i++) {
      const x = (hash(i + e.x) - 0.5) * e.r * 1.8
      const r = 0.8 + hash(i + e.y) * 2.1
      c.drawImage(stone, x - r, -r * 0.94, r * 2, r * 1.35)
      if (i % 4 === 0) pool(c, x, -r * 0.6, 1.3, 1, '74defe', 0.85)
    }
    c.restore()
  }
}
