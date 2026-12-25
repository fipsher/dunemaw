import { anchor } from './discoveries.ts'
import type { Game } from './game.ts'
import { center } from './layout.ts'

export function discoveries(
  c: CanvasRenderingContext2D,
  g: Game,
  px: number,
  left: number,
  top: number,
  w: number,
  h: number,
  reduced: boolean,
) {
  const events = g.discoveries
  for (const e of g.world.rooms) {
    const { id, site } = e.chamber!
    if (!site || events.spent.has(id) || center(e) < left - 40 || center(e) > left + w + 40) continue
    const { x, y, span } = anchor(e, g)
    if (
      span < (site === 'vault' || site === 'spring' || site === 'rig' ? 8 : 26) ||
      y < top - 40 ||
      y > top + h + 40
    )
      continue
    const boss = site === 'warden',
      danger = boss || site === 'brood' || site === 'fault'
    const color = danger ? '#ff7755' : site === 'spring' ? '#ff91b6' : site === 'vein' ? '#68ffff' : '#ffd36a'
    c.save()
    c.translate(x, y)
    const scale = Math.max(px * 0.95, span * (boss ? 0.015 : 0.009))
    c.scale(scale, scale)
    const glow = c.createRadialGradient(0, 0, 1, 0, 0, 25)
    glow.addColorStop(0, color + 'c0')
    glow.addColorStop(1, color + '00')
    c.fillStyle = glow
    c.fillRect(-25, -25, 50, 50)
    c.strokeStyle = color
    c.lineWidth = 1.5
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.fillStyle = '#06162b'
    c.beginPath()
    if (boss) {
      const active = events.strike?.id === id
      const t = reduced ? 0 : g.time
      // An armoured iris with offset crown plates. Track the drill with
      // the pupil while the warning itself stays fixed in world space.
      c.save()
      c.rotate(t * (active ? 0.9 : 0.36))
      const steel = c.createLinearGradient(-7, -16, 9, 16)
      steel.addColorStop(0, '#e1e9e9')
      steel.addColorStop(0.36, '#657689')
      steel.addColorStop(0.5, '#182036')
      steel.addColorStop(1, '#aa6531')
      for (let i = 0; i < 8; i++) {
        c.rotate(Math.PI / 4)
        const lift = active ? 2 + 1.6 * Math.sin(t * 7) : 0
        c.fillStyle = steel
        c.strokeStyle = '#130e1a'
        c.lineWidth = 1.2
        c.beginPath()
        c.moveTo(-5, -9)
        c.lineTo(-6, -15 - lift)
        c.lineTo(-3, -18 - lift)
        c.lineTo(3, -18 - lift)
        c.lineTo(6, -15 - lift)
        c.lineTo(5, -9)
        c.closePath()
        c.fill()
        c.stroke()
        c.fillStyle = active ? '#ff6431' : '#ffd168'
        c.fillRect(-2.8, -16.5 - lift, 5.6, 1.8)
      }
      c.restore()
      const lens = c.createRadialGradient(-3, -3, 1, 0, 0, 12)
      lens.addColorStop(0, '#fffed4')
      lens.addColorStop(0.38, '#ffd44a')
      lens.addColorStop(0.7, '#ff621d')
      lens.addColorStop(1, '#4e131b')
      c.fillStyle = lens
      c.beginPath()
      c.arc(0, 0, 11, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = '#ffda91'
      c.stroke()
      const angle = Math.atan2(g.m.y - y, g.m.x - x)
      c.fillStyle = '#280c1b'
      c.beginPath()
      c.ellipse(3 * Math.cos(angle), 3 * Math.sin(angle), 3, 6, 0, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#fff'
      c.beginPath()
      c.arc(-3, -4, 1.9, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#160f17'
      c.fillRect(-21, -29, 42, 6)
      c.fillStyle = '#ff7556'
      c.fillRect(-20, -28, 40 * (1 - (events.hits.get(id) ?? 0) / 180), 4)
    } else {
      c.arc(0, 0, 10, 0, Math.PI * 2)
      c.fill()
      c.stroke()
      c.fillStyle = color
      if (site === 'spring') {
        c.fillRect(-6, -2, 12, 4)
        c.fillRect(-2, -6, 4, 12)
      } else if (site === 'vein') {
        c.beginPath()
        c.moveTo(0, -7)
        c.lineTo(5, 0)
        c.lineTo(0, 7)
        c.lineTo(-5, 0)
        c.fill()
      } else if (site === 'vault') {
        c.strokeRect(-6, -4, 12, 9)
        c.fillRect(-6, -1, 12, 1.5)
        c.fillRect(-1, -2, 2, 4)
      } else if (site === 'rig') {
        c.strokeRect(-5, -6, 10, 12)
        c.fillRect(-3, -1, 6, 5)
        c.fillRect(-2, -8, 4, 2)
      } else if (site === 'brood') {
        for (const side of [-1, 1]) {
          c.beginPath()
          c.moveTo(side * 2, -4)
          c.lineTo(side * 7, -6)
          c.lineTo(side * 3, 6)
          c.fill()
        }
      } else {
        c.fillRect(-1.5, -6, 3, 7)
        c.fillRect(-1.5, 3, 3, 3)
      }
    }
    c.restore()
  }
  const s = events.strike
  if (!s) return
  c.save()
  c.translate(s.x, s.y)
  c.beginPath()
  c.arc(0, 0, s.r, 0, Math.PI * 2)
  c.fillStyle = '#ff352444'
  c.fill()
  c.strokeStyle = '#ff6749'
  c.lineWidth = 2 * px
  c.stroke()
  c.beginPath()
  c.arc(0, 0, s.r, -Math.PI / 2, Math.PI * (1.5 - (2 * (s.until - g.time)) / s.duration))
  c.strokeStyle = '#ffed93'
  c.lineWidth = 4 * px
  c.stroke()
  c.restore()
}
