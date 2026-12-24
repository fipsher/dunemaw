import { galleryFloor, gallerySpan } from './frontier.ts'
import { sheet } from './atlas.ts'
import { pool, beam } from './atmosphere.ts'
import { echoRange, hinge, type Leviathan } from './abyss.ts'
import type { Game } from './game.ts'
type C = CanvasRenderingContext2D
const { sin, cos, PI } = Math
const background = sheet('hadal'),
  skull = sheet('leviathan')
const clamp = (x: number) => Math.min(1, Math.max(0, x))
function hash(n: number) {
  const v = sin(n * 58.433) * 735.09
  return v - Math.floor(v)
}
const plate = document.createElement('canvas')
plate.width = 0
background.onload = () => {
  plate.width = background.width
  plate.height = background.height
  const c = plate.getContext('2d')!
  c.drawImage(background, 0, 0)
  c.globalCompositeOperation = 'destination-in'
  for (const [x, y] of [
    [plate.width, 0],
    [0, plate.height],
  ]) {
    const g = c.createLinearGradient(0, 0, x, y)
    g.addColorStop(0, 'transparent')
    g.addColorStop(0.083, 'black')
    g.addColorStop(0.91, 'black')
    g.addColorStop(1, 'transparent')
    c.fillStyle = g
    c.fillRect(0, 0, plate.width, plate.height)
  }
}

// The depth mask retains a readable halo around the player
// while the distant rock and ordinary caves fall into shadow.
export function night(c: C, g: Game, x: number, y: number, w: number, h: number) {
  const a = clamp((g.m.y - 14950) / 140)
  if (!a) return
  c.save()
  const m = g.m
  const shade = c.createRadialGradient(m.x, m.y, 10, m.x, m.y, Math.max(200, 265 * g.size))
  shade.addColorStop(0, '#00061822')
  shade.addColorStop(0.56, '#00051bac')
  shade.addColorStop(1, '#01051ae8')
  c.globalAlpha = a
  c.fillStyle = shade
  c.fillRect(x, y, w, h)
  c.restore()
}

function iris(c: C, x: number, y: number, r: number, open: number, look: number, rage: number) {
  if (open <= 0) return
  c.save()
  c.translate(x, y)
  c.rotate(-0.31)
  const hot = rage > 0.3 ? 'ff4108' : 'ff921b'
  c.globalCompositeOperation = 'lighter'
  pool(c, 0, 0, 47, 38, hot, 0.64 * open)
  pool(c, 0, 0, 54, 3, hot, 0.4 * open)
  c.globalCompositeOperation = 'source-over'
  c.beginPath()
  c.ellipse(0, 0, r, r * 0.77 * open, 0, 0, PI * 2)
  c.clip()
  const g = c.createRadialGradient(0, 0, 1, 0, 0, r)
  g.addColorStop(0, '#fffbb0')
  g.addColorStop(0.44, rage > 0.3 ? '#ff8c17' : '#ffd041')
  g.addColorStop(0.83, '#b52e03')
  g.addColorStop(1, '#170405')
  c.fillStyle = g
  c.fillRect(-r, -r, 2 * r, 2 * r)
  for (let i = 0; i < 60; i++) {
    const a = (i * PI) / 30
    c.strokeStyle = i % 3 ? '#ffeb902e' : '#500c0a55'
    c.lineWidth = 0.36
    c.beginPath()
    c.moveTo(cos(a) * r * 0.38, sin(a) * r * 0.38)
    c.lineTo(cos(a) * r, sin(a) * r)
    c.stroke()
  }
  c.translate(-r * 0.22, look * r * 0.17)
  c.fillStyle = '#080005'
  c.beginPath()
  c.ellipse(0, 0, r * (0.2 - 0.1 * rage), r * 0.74, 0.25, 0, PI * 2)
  c.fill()
  c.fillStyle = '#fff9dc'
  c.beginPath()
  c.ellipse(-r * 0.23, -r * 0.41, r * 0.18, r * 0.09, 0, 0, PI * 2)
  c.fill()
  c.restore()
}

// The front teeth cross in front of the drill during contact. Use the
// skull transform for both passes so there is no gap when the jaw closes.
export function fangs(c: C, g: Game, reduced: boolean) {
  if (!skull.naturalWidth) return
  for (const a of g.world.abyss.active) {
    if (a.phase !== 'snap' && a.phase !== 'retreat') continue
    const alpha =
      a.phase === 'snap' ? clamp((g.time - a.since - 0.18) * 10) : clamp(1 - (g.time - a.since) * 4)
    if (!alpha) continue
    c.save()
    c.translate(a.x, a.floor)
    c.scale(a.side, 1)
    c.translate(a.nose + hinge, a.jawY)
    c.rotate(a.gape + (reduced ? 0 : sin(g.time * 3) * 0.009))
    c.scale(hinge / 1440, hinge / 1440)
    c.translate(-1440, -520)
    c.globalAlpha = alpha
    c.drawImage(skull, 0, 358, 1000, 355, 0, 358, 1000, 355)
    c.restore()
  }
}

function beast(c: C, a: Leviathan, g: Game, t: number) {
  if (!skull.naturalWidth || a.light <= 0) return
  const rage = a.gape / 0.33
  const open = clamp(a.light * 3.2)
  const scale = hinge / 1440
  c.save()
  c.scale(a.side, 1)
  c.translate(a.nose + hinge, a.jawY)
  const breathe = sin(t * 3) * 0.009
  // A dark flexible throat joins the jaws at the hinge during extension.
  c.save()
  c.globalAlpha = clamp((a.light - 0.19) * 1.24)
  const throat = c.createLinearGradient(-169, 0, 80, 0)
  throat.addColorStop(0, '#130616')
  throat.addColorStop(0.31, '#2d101e')
  throat.addColorStop(0.62, '#101425')
  throat.addColorStop(1, '#030911')
  c.fillStyle = throat
  c.beginPath()
  c.moveTo(-137, -12 - 125 * a.gape)
  c.quadraticCurveTo(-99, -3, -149, 21)
  c.lineTo(9, 24)
  c.lineTo(113, 28)
  c.lineTo(113, -74)
  c.lineTo(-42, -66)
  c.fill()
  for (let j = 0; j < 12; j++) {
    const u = j / 12
    c.strokeStyle = j % 2 ? '#b7878c40' : '#1a06198e'
    c.lineWidth = 0.8
    c.beginPath()
    c.moveTo(-143 + u * 77, -11 - (140 - 72 * u) * a.gape)
    c.quadraticCurveTo(-98 + u * 46, 0, -133 + u * 87, 18)
    c.stroke()
  }
  // Overlapping armoured ridges follow the head forward from the darkness.
  for (let i = 14; i >= 0; i--) {
    const x = i * 22,
      y = sin(i * 0.54 + t * 2) * 4 - 8 * sin(i * 0.39) + 4 * cos(i * 1.6)
    c.save()
    c.translate(x, y)
    c.rotate(-0.09 + 0.09 * cos(i + t))
    c.scale(1, 1 + 0.09 * sin(i))
    c.globalAlpha *= clamp(1 - i / 12)
    c.beginPath()
    c.moveTo(-16, -70)
    c.lineTo(29, -89)
    c.lineTo(36, 42)
    c.lineTo(-11, 41)
    c.quadraticCurveTo(13, -9, -16, -70)
    c.clip()
    c.drawImage(skull, 1310, 89, 293, 521, -25, -90, 67, 135)
    pool(c, 11, -36, 10, 9, '00deff', 0.61)
    c.restore()
  }
  // The mandible and skull are different atlas regions sharing one pivot.
  c.save()
  c.rotate(-0.036 * rage)
  c.drawImage(skull, 0, 714, 1610, 263, -hinge, -82 * scale, 1610 * scale, 263 * scale)
  c.restore()
  c.restore()
  c.rotate(a.gape + breathe)
  c.scale(scale, scale)
  c.translate(-1440, -520)
  c.save()
  c.globalAlpha = clamp((a.light - 0.15) * 1.25)
  c.drawImage(skull, 0, 0, 1610, 713, 0, 0, 1610, 713)
  c.restore()
  const look = Math.tanh((g.m.y - a.floor - a.jawY) / 48)
  c.save()
  c.translate(882, 289)
  c.scale(5, 5)
  iris(c, 0, 0, 11.8, open, look, rage)
  iris(c, 36, -3, 11.4, clamp(open * 1.35 - 0.35), look, rage)
  c.restore()
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 7; i++) {
    const x = 1317 + i * 47,
      y = 342 + i * i * 3.2
    pool(c, x, y, 53, 45, '00d4ff', a.light * (0.61 + 0.38 * sin(t * 4 - i)))
  }
  c.restore()
}

function polyps(c: C, a: Leviathan, g: Game, t: number) {
  const mx = g.m.x - a.x,
    my = g.m.y - a.floor
  c.save()
  for (let i = 0; i < 36; i++) {
    const x = hash(i + 63) * 660 - 330
    const bottom = i % 3 !== 0
    const y = bottom ? 1 : -216 + hash(i) * 12
    const wake = clamp(1 - Math.hypot(x - mx, y - my) / 117)
    const pulse = 0.35 + 0.19 * sin(t * 2.7 + x * 0.052) + wake * 0.56
    const color = i % 4 ? '03eaff' : 'b16cff'
    c.save()
    c.translate(x, y)
    c.scale(1, bottom ? 1 : -1)
    const span = (bottom ? 7 : 19) + hash(i + 45) * (bottom ? 12 : 34)
    pool(c, 0, -span * 0.45, 39, span * 2, color, pulse * 0.54)
    for (let j = -3; j <= 3; j++) {
      const h = span * (1 - Math.abs(j) * 0.14) * (1 - 0.45 * wake)
      const tip = j * 3.6 + sin(t * 2 + x + j * 0.3) * 2.1 + wake * 7 * Math.sign(x - mx)
      c.globalAlpha = clamp(pulse + 0.2)
      c.strokeStyle = '#' + color
      c.lineWidth = 0.44
      c.beginPath()
      c.moveTo(j, 0)
      c.bezierCurveTo(j * 1.1, -h * 0.55, tip - 3, -h * 0.52, tip, -h)
      c.stroke()
      pool(c, tip, -h, 5, 5, color, pulse)
      c.fillStyle = '#cfffff'
      c.beginPath()
      c.ellipse(tip, -h, 0.65, 1.22, tip * 0.06, 0, 2 * PI)
      c.fill()
    }
    c.restore()
  }
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 105; i++) {
    const x = hash(i + 1) * 684 - 342 + sin(t + i) * 4
    const y = -201 * ((hash(i + 33) + t * (0.015 + 0.023 * hash(i))) % 1)
    const light = 0.34 + 0.31 * sin(t * 3 + i)
    pool(c, x, y, 4.4, 4.4, '59fff6', light)
    c.fillStyle = '#89eaff'
    c.globalAlpha = light
    c.fillRect(x, y, 0.8, 0.8)
  }
  c.restore()
}

export function drawAbyss(c: C, g: Game, x: number, y: number, w: number, h: number, reduced: boolean) {
  const t = reduced ? 0 : g.time
  if (y + h < 15000) return
  for (const e of g.world.galleries) {
    if (e.base! < 15000 || e.home! < x - 110 || e.home! > x + w + 110) continue
    const floor = galleryFloor(e),
      span = gallerySpan(e)
    if (floor < y || floor > y + h + 90) continue
    const wake = clamp(1 - Math.hypot(e.home! - g.m.x, floor - g.m.y) / 175)
    c.save()
    c.globalCompositeOperation = 'lighter'
    for (let j = 0; j < 12; j++) {
      const u = hash(j + e.home!) * 1.6 - 0.8
      const px = e.home! + u * span,
        py = floor - span * (0.39 - 0.3 * u ** 4) + 4 * sin(j * 12)
      const strength = 0.14 + 0.13 * sin(t * 3 + px * 0.065) + wake * 0.55
      pool(c, px, py, 14, 12, '0087ed', strength)
      pool(c, px, py, 4, 3, '92fff5', strength)
    }
    c.restore()
  }
  for (const a of g.world.abyss.active) {
    if (a.x < x - 368 || a.x > x + w + 368 || a.floor < y - 42 || a.floor > y + h + 236) continue
    c.save()
    c.translate(a.x, a.floor)
    if (plate.width) c.drawImage(plate, -371, -225, 742, 265)
    c.beginPath()
    c.rect(-351, -213, 702, 215)
    c.clip()
    c.save()
    c.globalCompositeOperation = 'lighter'
    beam(c, -292, -195, 78, 228, -0.65, '45afff', 0.15)
    pool(c, 76, -2, 196, 21, '226ca1', 0.36)
    c.restore()
    beast(c, a, g, t)
    for (const side of [-1, 1]) {
      const fade = c.createLinearGradient(268 * side, 0, 352 * side, 0)
      fade.addColorStop(0, '#01061300')
      fade.addColorStop(1, '#010716f7')
      c.fillStyle = fade
      c.fillRect(268 * side, -213, side * 85, 216)
    }
    polyps(c, a, g, t)
    if (a.phase === 'stunned' && !reduced) {
      const f = clamp((g.time - a.since) / 0.55)
      c.save()
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = 1 - f
      const ring = g.ring
      const r = ring.r * echoRange * Math.sqrt(f)
      c.strokeStyle = '#66ddff'
      c.lineWidth = 1.6
      c.beginPath()
      c.arc(ring.x - a.x, ring.y - a.floor, r, 0, PI * 2)
      c.stroke()
      pool(c, a.side * (a.nose + 24), a.jawY, 89, 80, '26bcff', 1)
      c.restore()
    }
    if (!reduced && a.phase === 'snap' && a.gape < 0.24) {
      const f = clamp((g.time - a.since - 0.27) / 0.31)
      for (let j = 0; j < 52; j++) {
        const dx = a.side * (a.nose + hash(j + 16) * 173 + f * (hash(j) - 0.58) * 132)
        const dy = -4 - f * (1 - f) * hash(j + 9) * 144
        pool(c, dx, dy, 13, 12, '749ebe', (1 - f) * 0.53)
      }
    }
    c.restore()
  }
}
