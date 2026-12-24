import { graphics } from './graphics.ts'
import { Game, save } from './game.ts'
import type { Entity } from './world.ts'
type C = CanvasRenderingContext2D
export function warning(c: C, o: Entity, g: Game) {
  if (!o.warn) return
  c.save()
  c.globalAlpha = 0.35 + o.warn * 0.6
  c.beginPath()
  if (o.kind === 'vent') {
    for (const vx of [-44, 0, 44]) {
      c.moveTo(o.x, o.y - 16)
      c.lineTo(o.x + vx, o.y - 226)
    }
  } else {
    c.moveTo(o.x, o.y)
    c.lineTo(o.aim ? o.x + o.aim.x * 288 : g.m.x, o.aim ? o.y + o.aim.y * 288 : g.m.y)
  }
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
function scanner(c: C, g: Game, t: number) {
  const active = g.on('X7')
  const radius = active ? 150 : g.t('X3') * 10
  if (!radius) return
  const { x, y } = g.m
  c.save()
  if (active) {
    c.strokeStyle = '#7bfadd6e'
    c.lineWidth = 1
    c.fillStyle = '#39ead615'
    c.beginPath()
    c.arc(x, y, radius, 0, Math.PI * 2)
    c.fill()
    c.stroke()
    if (!save.reduce) {
      const phase = (t * 0.78) % 1
      c.strokeStyle = 'rgba(104,255,225,' + 0.65 * (1 - phase) + ')'
      c.beginPath()
      c.arc(x, y, radius * phase, 0, Math.PI * 2)
      c.stroke()
    }
  }
  for (const e of g.world.entities) {
    if (e.dead || (!active && e.kind !== 'crystal') || Math.hypot(e.x - x, e.y - y) > radius) continue
    const hostile = e.boss || ['mine', 'vent', 'heli', 'tank', 'shot'].includes(e.kind)
    c.strokeStyle = hostile
      ? '#ff7352'
      : e.kind === 'crystal'
        ? '#86f9ff'
        : e.kind === 'cache'
          ? '#ffdc62'
          : '#6dffcb'
    c.lineWidth = 1.6
    const r = e.r + 5 + Math.sin(t * 5)
    c.beginPath()
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4
      c.moveTo(e.x + r * Math.cos(a - 0.34), e.y + r * Math.sin(a - 0.34))
      c.arc(e.x, e.y, r, a - 0.34, a + 0.34)
    }
    c.stroke()
  }
  c.restore()
}

function talentEffects(c: C, g: Game) {
  const t = save.reduce ? 0 : g.time
  const { x, y, angle, points } = g.m
  scanner(c, g, t)
  const eater = g.on('D18'),
    breaker = g.on('X18'),
    ram = g.on('D12'),
    blue = g.on('E12') || g.perfect > g.time
  if (eater || breaker || ram || blue) {
    c.save()
    const accent = blue ? '#59caff' : eater ? '#ff8b1f' : breaker ? '#53ff96' : '#ff623f'
    const size = g.size
    c.lineCap = 'round'
    if (eater || breaker || blue) {
      c.strokeStyle = accent + '4d'
      c.lineWidth = 20 * size
      c.beginPath()
      for (const p of points) c.lineTo(p.x, p.y)
      c.stroke()
      c.setLineDash([6 * size, 9 * size])
      c.strokeStyle = accent
      c.lineDashOffset = t * 48
      c.lineWidth = 1.8 * size
      c.stroke()
      c.setLineDash([])
    }
    c.translate(x, y)
    c.rotate(angle)
    c.scale(size, size)
    if (ram) {
      c.strokeStyle = '#ffd35b'
      c.lineWidth = 3
      for (const tip of [35, 44]) {
        c.beginPath()
        c.moveTo(tip - 14, -20)
        c.lineTo(tip, 0)
        c.lineTo(tip - 14, 20)
        c.stroke()
      }
    }
    c.strokeStyle = accent
    c.lineWidth = 2
    for (let n = 0; n < 3; n++) {
      const a = t * 3 + (2 * Math.PI * n) / 3
      c.beginPath()
      c.arc(3, 0, 28, a, a + 1.55)
      c.stroke()
    }
    c.restore()
  }

  for (const p of g.shards) {
    c.save()
    c.translate(p.x, p.y)
    c.rotate(Math.atan2(p.vy, p.vx))
    c.globalAlpha = Math.min(1, p.life * 8)
    c.fillStyle = '#ff742c'
    c.beginPath()
    c.moveTo(-p.s * (save.reduce ? 1 : 4), 0)
    c.lineTo(1, -p.s * 0.72)
    c.lineTo(1, p.s * 0.72)
    c.fill()
    c.fillStyle = p.color
    c.fillRect(-2, -2, 5, 4)
    c.restore()
  }
  for (const [i, d] of g.drones.entries()) {
    if (d.returns > g.time) continue
    c.save()
    c.translate(d.x, d.y + Math.sin(t * 8 + i) * 1.5)
    c.fillStyle = '#173038'
    c.beginPath()
    c.roundRect(-7, -5, 14, 10, 3)
    c.fill()
    c.strokeStyle = '#77d8e6'
    c.lineWidth = 1
    c.stroke()
    c.fillStyle = '#71ffbf'
    c.fillRect(-3, -1, 6, 2)
    c.fillRect(-1, -3, 2, 6)
    for (const side of [-1, 1]) {
      c.fillStyle = '#acd9e5'
      c.fillRect(side * 7 - 1, -5, 2, 5)
      const blade = 3 + Math.cos(t * 28 + i) * 2
      c.fillRect(side * 7 - blade, -6, 2 * blade, 1)
      c.fillStyle = '#74fff2'
      c.fillRect(side * 5 - 1, 5, 2, 2 + Math.sin(t * 12 + side))
    }
    c.restore()
  }
}
export function effects(c: C, g: Game) {
  c.save()
  const m = g.m
  talentEffects(c, g)
  if (!save.reduce) {
    const a = m.angle,
      dir = Math.sign(Math.cos(a)) || 1
    const ex = m.x + (-9 * Math.cos(a) + 26 * dir * Math.sin(a)) * g.size
    const ey = m.y + (-9 * Math.sin(a) - 26 * dir * Math.cos(a)) * g.size
    if (m.y < 10) {
      for (let j = 0; j < 10; j++) {
        const u = (g.time * 2 + j * 0.1) % 1
        c.fillStyle = '#353140'
        c.globalAlpha = 0.48 * (1 - u)
        c.beginPath()
        c.arc(
          ex - m.vx * u * 0.28,
          ey - 23 * u - m.vy * u * 0.16 + Math.sin(j) * 2,
          (2 + u * 5) * Math.min(1, g.size * 2),
          0,
          Math.PI * 2,
        )
        c.fill()
      }
    } else if (g.time > 0) {
      // Tangential sparks fly backwards from the two edges of the cutting drum.
      const drive = g.drive
      c.save()
      c.translate(m.x, m.y)
      c.rotate(a)
      c.scale(g.size, g.size)
      const count = Math.round((10 + drive.pressure * 8 + drive.load * 10) * graphics.current.detail)
      for (let j = 0; j < count; j++) {
        const side = j % 2 ? 1 : -1
        const u = (g.time * 3.6 + j * 0.618) % 1
        const spread = 6 + 10 * Math.sin(j * 13.7) ** 2
        const x = 17 - u * (33 + spread + drive.pressure * 24)
        const y = side * (15 + u * spread + 2 * Math.sin(j))
        c.globalAlpha = (1 - u) * 0.86
        c.strokeStyle = j % 3 ? '#ffc164' : '#fff5b4'
        c.lineWidth = 0.85 + (j % 3) * 0.3
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x - 3 - 7 * drive.pressure, y + side * spread * 0.1)
        c.stroke()
      }
      c.restore()
    }
  }
  for (const p of g.explosions) {
    const u = p.life / 0.42,
      r = 12 + (1 - u) * 57
    if (!save.reduce) {
      // A sharp pressure rim outruns the fireball. The heavy fragments fall behind.
      c.globalAlpha = u * u * 0.9
      c.lineWidth = u * 3
      c.strokeStyle = '#ffdc8a'
      c.beginPath()
      c.arc(p.x, p.y, r * 1.35, 0, Math.PI * 2)
      c.stroke()
      for (let j = 0; j < 11; j++) {
        const a = j * 2.4 + p.x,
          dist = r * (0.81 + 0.35 * Math.sin(13 * j))
        const x = p.x + Math.cos(a) * dist,
          y = p.y + Math.sin(a) * dist - 36 * (1 - u) + 41 * (1 - u) ** 2
        c.save()
        c.translate(x, y)
        c.rotate(a + u * 6)
        c.fillStyle = '#372026'
        c.fillRect(-3, -2, 7, 5)
        c.fillStyle = '#ffac2b'
        c.fillRect(-3, -2, 7, 1.3)
        c.restore()
      }
    }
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
    c.save()
    c.translate(p.x, p.y)
    const scale = Math.min(1, 2.6 * g.size)
    c.scale(scale, scale)
    c.strokeText(p.msg, 0, -17)
    c.fillText(p.msg, 0, -17)
    c.restore()
  }
  c.restore()
}
