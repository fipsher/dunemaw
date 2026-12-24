import { caldera } from './volcanoView.ts'
import { mushroomLight } from './forestView.ts'
import type { Grove } from './forest.ts'
import { chamberLight } from './atmosphere.ts'
import { drawDamage, prepareRoof } from './rockfall.ts'
import type { RoomArt, Ruin } from './destruction.ts'
import { sheet } from './atlas.ts'

type Context = CanvasRenderingContext2D
// Feather once at load time. The images share a ground line at 73% height.
function chamber(name: string) {
  const image = sheet(name)
  const tile = document.createElement('canvas')
  tile.width = 0
  image.onload = () => {
    tile.width = image.naturalWidth
    tile.height = image.naturalHeight
    const c = tile.getContext('2d')!
    c.scale(tile.width / 2022, tile.height / 778)
    c.drawImage(image, 0, 0, 2022, 778)
    c.globalCompositeOperation = 'destination-in'
    c.filter = 'blur(14px)'
    c.beginPath()
    for (let x = 0; x <= 2022; x += 6) {
      const q = (x - 1011) / 1011
      c.lineTo(
        x,
        30 + 225 * q ** 6 + 18 * Math.sin(x * 0.019) + 9 * Math.cos(x * 0.043) + 12 * Math.sin(x * 11),
      )
    }
    for (let x = 2022; x >= 0; x -= 6) {
      const q = (x - 1011) / 1011
      c.lineTo(
        x,
        681 - 88 * q ** 6 + 19 * Math.sin(x * 0.022) + 13 * Math.cos(x * 0.077) + 10 * Math.sin(x * 6),
      )
    }
    c.closePath()
    c.fill()
    c.filter = 'none'
    for (const [x, y, margin] of [
      [2022, 0, 0.028],
      [0, 778, 0.12],
    ]) {
      const f = c.createLinearGradient(0, 0, x, y)
      f.addColorStop(0, 'transparent')
      f.addColorStop(margin, 'black')
      f.addColorStop(1 - margin, 'black')
      f.addColorStop(1, 'transparent')
      c.fillStyle = f
      c.fillRect(0, 0, 2022, 778)
    }
  }
  return tile
}
const den = chamber('den'),
  mine = chamber('mine'),
  burrow = chamber('burrow'),
  geode = chamber('geode')
const violet = chamber('inkcap')
const panels = {
  caldera: chamber('caldera'),
  prism: chamber('prism'),
  forest: chamber('mycelium'),
  den,
  burrow,
  mine,
  geode,
}
export function drawRoom(
  c: Context,
  x: number,
  y: number,
  span: number,
  art: RoomArt,
  time: number,
  reduced: boolean,
  worm: { x: number; y: number },
  damage?: Ruin,
  grove?: Grove,
) {
  const panel = grove?.violet ? violet : panels[art]
  if (!panel.width) return false
  const t = (reduced ? 0 : time) + Math.abs(x) * 0.017
  c.save()
  c.translate(x, y)
  c.scale(span / 110, span / 110)
  const top = grove?.violet ? -60.5 : grove ? -64 : panel === burrow || panel === geode ? -63 : -62
  const direction = grove?.direction ?? 1
  c.save()
  c.scale(direction, 1)
  prepareRoof(panel, top, damage, reduced ? Infinity : time, direction)
  c.drawImage(panel, -110, top, 220, 84.65)
  function glow(x: number, y: number, r: number, col: string) {
    const gr = c.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, col)
    gr.addColorStop(1, 'transparent')
    c.fillStyle = gr
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  function oval(x: number, y: number, w: number, h: number, col: string) {
    c.fillStyle = col
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    c.fill()
  }
  const alarm = damage
    ? Math.min(damage.wrecked ?? Infinity, ...Array.from(damage.falls, (start) => start ?? Infinity))
    : Infinity
  const shut = art === 'mine' && alarm <= time
  if (shut) {
    c.save()
    c.globalAlpha = 0.85
    c.scale(1, 0.34)
    const dusk = c.createRadialGradient(0, -55, 74, 0, -55, 121)
    dusk.addColorStop(0, '#03081b')
    dusk.addColorStop(1, '#03081b00')
    c.fillStyle = dusk
    c.fillRect(-122, -177, 244, 244)
    c.restore()
  }
  chamberLight(
    c,
    art,
    t,
    shut,
    ((worm.x - x) * 110 * direction) / span,
    ((worm.y - y) * 110) / span,
    reduced ? Infinity : time,
    damage,
    grove?.violet,
    direction,
  )
  if (grove) mushroomLight(c, t, time - grove.release, grove.violet)
  c.restore()
  if (art === 'mine') {
    if (!shut) {
      for (const [x, y] of [
        [-55, -32],
        [17, -36],
        [63, -28],
      ])
        glow(x, y, 14 + Math.sin(7 * t + x), '#ffae364a')
      for (let j = 0; j < 14; j++) {
        const u = (t * 0.26 + j / 14) % 1
        oval(12 + 26 * u, -7 - 12 * u, 0.83, 0.49, '#7eb3bb')
      }
    }
    const fleeing = shut ? (reduced ? Infinity : time - alarm) : 0
    for (let j = 0; j < 3 && fleeing < 2; j++) {
      const phase = (t - fleeing) * 1.35 + j
      const dir = shut ? (j === 0 ? -1 : 1) : Math.cos(phase) < 0 ? -1 : 1
      const x = -45 + j * 43 + Math.sin(phase) * 11 + dir * fleeing * 58
      if (Math.abs(x) > 95) continue
      c.save()
      c.translate(x, 0)
      c.scale(dir, 1)
      oval(0, 0, 4, 0.63, '#160d0a99')
      c.lineWidth = 0.92
      c.strokeStyle = '#13222b'
      c.lineCap = 'round'
      for (const d of [-1, 1]) {
        const a = d * Math.sin(t * 10 + j)
        c.beginPath()
        c.moveTo(0, -3.6)
        c.lineTo(a * 0.79 + 0.48, -1.8)
        c.lineTo(a * 1.6, -0.38 - Math.max(0, d * Math.cos(t * 10 + j)) * 0.65)
        c.stroke()
      }
      c.fillStyle = '#192837'
      c.fillRect(-1.85, -6.5, 2, 3.8)
      c.translate(0, Math.sin(t * 20 + j * 2) * 0.14)
      oval(0, -5, 1.3, 2, '#b7450c')
      c.fillStyle = '#ffd260'
      c.fillRect(-1.1, -4.8, 2.2, 0.41)
      oval(0.25, -7.21, 1.16, 1.29, '#14222b')
      oval(0.1, -7.94, 1.42, 0.84, '#ffa523')
      oval(1.13, -7.1, 0.64, 0.42, '#affaff')
      glow(1.2, -7.1, 3, '#77eeffaa')
      c.fillStyle = '#302728'
      c.fillRect(1.67, -4, 3.6, 3)
      c.fillStyle = '#dd9246'
      c.fillRect(2, -3.74, 2.92, 2.17)
      c.restore()
    }
  }
  if (art === 'caldera') caldera(c, damage, time, reduced)
  if (damage) drawDamage(c, damage, art, reduced ? Infinity : time, Math.floor(x))
  c.restore()
  return true
}
