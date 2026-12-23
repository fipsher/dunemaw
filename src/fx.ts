import { Game, save } from './game.ts'
import type { Entity } from './world.ts'
type C = CanvasRenderingContext2D
export function warning(c: C, o: Entity, g: Game) {
  if (!o.warn) return
  c.save()
  c.globalAlpha = 0.35 + o.warn * 0.6
  c.beginPath()
  c.moveTo(o.x, o.y)
  c.lineTo(o.kind === 'mine' ? o.x : g.m.x, o.kind === 'mine' ? o.y - 145 : g.m.y)
  c.strokeStyle = '#ff3832'
  c.lineWidth = 1 + o.warn
  c.setLineDash([6, 6])
  c.stroke()
  c.beginPath()
  c.arc(o.x, o.y, o.r + 6, -1.57, -1.57 + o.warn * 6.28)
  c.setLineDash([])
  c.lineWidth = 3
  c.stroke()
  c.restore()
}
export function effects(c: C, g: Game) {
  c.save()
  const m = g.m
  if (!save.reduce) {
    const a = m.angle,
      dir = Math.sign(Math.cos(a)) || 1
    const ex = m.x + (-12 * Math.cos(a) + 22 * dir * Math.sin(a)) * g.size
    const ey = m.y + (-12 * Math.sin(a) - 22 * dir * Math.cos(a)) * g.size
    if (m.y < 10) {
      for (let j = 0; j < 10; j++) {
        const u = (g.time * 2 + j * 0.1) % 1
        c.fillStyle = '#353140'
        c.globalAlpha = 0.48 * (1 - u)
        c.beginPath()
        c.arc(
          ex - m.vx * u * 0.28,
          ey - 23 * u - m.vy * u * 0.16 + Math.sin(j) * 2,
          2 + u * 5,
          0,
          Math.PI * 2,
        )
        c.fill()
      }
    } else if (g.time > 0) {
      for (let j = 0; j < 14; j++) {
        const u = (g.time * 4 + j * 0.071) % 1
        const theta = a + Math.sin(7 * j) * 1.6
        c.fillStyle = j % 3 ? '#eda041' : '#ffeeb1'
        c.globalAlpha = 1 - u
        const r = (18 + u * 19) * g.size
        c.fillRect(
          m.x + r * Math.cos(theta) - m.vx * u * 0.15,
          m.y + r * Math.sin(theta) - m.vy * u * 0.15,
          2,
          2,
        )
      }
    }
  }
  for (const p of g.explosions) {
    const u = p.life / 0.42,
      r = 12 + (1 - u) * 57
    const f = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
    f.addColorStop(0, '#ffffcd')
    f.addColorStop(0.4, '#ffb300')
    f.addColorStop(0.68, '#ff5310')
    f.addColorStop(1, '#ff3e0600')
    c.globalAlpha = u
    c.fillStyle = f
    c.fillRect(p.x - r, p.y - r, 2 * r, 2 * r)
  }
  c.textAlign = 'center'
  c.font = '800 16px "Barlow Condensed", sans-serif'
  c.lineWidth = 3
  c.strokeStyle = '#321e17'
  c.fillStyle = '#ffef94'
  for (const p of g.popups) {
    c.globalAlpha = Math.min(1, p.life * 5)
    c.strokeText(p.msg, p.x, p.y - 17)
    c.fillText(p.msg, p.x, p.y - 17)
  }
  c.restore()
}
