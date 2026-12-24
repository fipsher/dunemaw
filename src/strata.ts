import { layerAt } from './depth.ts'
type C = CanvasRenderingContext2D
const lamps = [
  '#b5df68',
  '#9fedbd',
  '#ebc58b',
  '#96cefd',
  '#e38657',
  '#5bf4fc',
  '#ff6732',
  '#ffd369',
  '#bb82ff',
]
export function relief(c: C, x: number, y: number, t: number, broken: boolean, mine: boolean) {
  const layer = layerAt(y),
    light = lamps[layer]
  let state = Math.imul(Math.floor(x * 19), 2654435761) ^ Math.floor(y * 137)
  const roll = () => ((state = (Math.imul(1664525, state) + 1013904223) | 0) >>> 0) / 4294967296
  const side = roll() < 0.5 ? -1 : 1,
    style = Math.floor(roll() * 5)
  c.scale(side, 1)
  function shard(x: number, y: number, w: number, h: number, dx: number) {
    c.fillStyle = '#18121cee'
    c.beginPath()
    c.moveTo(x - w, y)
    c.lineTo(x + dx, y + h)
    c.lineTo(x + w, y)
    c.lineTo(x, y - h * 0.16)
    c.fill()
    c.fillStyle = light + '85'
    c.beginPath()
    c.moveTo(x + w, y)
    c.lineTo(x + dx, y + h)
    c.lineTo(x + w * 0.38, y + h * 0.3)
    c.fill()
  }
  const cx = roll() * 90 - 55,
    cy = -29 - roll() * 12
  const lamp = c.createRadialGradient(cx, cy, 1, cx, cy, 52)
  lamp.addColorStop(0, light + '51')
  lamp.addColorStop(1, light + '00')
  c.fillStyle = lamp
  c.fillRect(cx - 52, cy - 52, 104, 104)
  if (mine) {
    for (const sign of [-1, 1]) {
      c.save()
      c.translate(sign * 62, 0)
      c.rotate(sign * (broken ? 1.12 : 0.14))
      const h = broken ? 27 : 40
      c.fillStyle = '#1f181a'
      c.fillRect(-3, -h, 6, h)
      c.fillStyle = '#a77851'
      c.fillRect(-2, -h, 1, h)
      for (let i = 6; i < h; i += 9) c.fillRect(-3, -i, 6, 1.5)
      c.fillStyle = broken ? '#552924' : '#ffce67'
      c.fillRect(-2, -h, 4, 3)
      c.restore()
    }
  } else {
    if (!broken)
      for (let i = 0, n = 4 + roll() * 12; i < n; i++) {
        const a = roll() * 146 - 73,
          b = -49 + a * a * 0.0034
        shard(a, b, 2 + roll() * 7, 4 + roll() * (style === 0 ? 29 : 13), roll() * 8 - 4)
      }
    if (style === 1 || layer === 5)
      for (let i = 0; i < 8; i++)
        shard(57 + roll() * 25, 0, 2 + roll() * 6, -6 - roll() * 19, roll() * 11 - 8)
    if (style === 2 || layer === 6) {
      c.fillStyle = light + '88'
      c.beginPath()
      c.ellipse(-35, 2, 31, 2, 0, 0, Math.PI * 2)
      c.fill()
      for (let i = 0; i < 5; i++) {
        c.fillStyle = light
        c.fillRect(-58 + i * 9 + 3 * Math.sin(i + t * 2), i % 3, 4, 0.65)
      }
    }
    if (style === 3 || layer < 2)
      for (let i = 0; i < 8; i++) {
        const a = roll() * 24 - 75,
          b = 3 + roll() * 11
        c.fillStyle = '#675144'
        c.fillRect(a, -b, 1, b)
        c.fillStyle = light + 'bf'
        c.beginPath()
        c.ellipse(a, -b, b * 0.33, b * 0.18, -0.25, 0, Math.PI * 2)
        c.fill()
      }
    if (style === 4 || style === 0) {
      // A broken column divides the back wall while the foreground floor stays open.
      const base = style === 4 ? 33 : -58
      c.fillStyle = '#140f19cf'
      c.beginPath()
      c.moveTo(base - 17, 1)
      c.lineTo(base - 5, -14)
      c.lineTo(base - 8, -36)
      c.lineTo(base - 19, -45)
      c.lineTo(base + 16, -45)
      c.lineTo(base + 4, -28)
      c.lineTo(base + 7, -7)
      c.lineTo(base + 12, 1)
      c.fill()
      for (let j = 0; j < 7; j++) shard(base + roll() * 9 - 4, -6 - j * 5, 4 + roll() * 6, 9, 3)
    }
  }
}
export function ridge(c: C, center: number, w: number, t: number) {
  c.save()
  c.fillStyle = '#48385175'
  c.strokeStyle = '#594255a6'
  c.lineWidth = 1.6
  for (let i = Math.floor((center * 0.37 - w / 2 - 70) / 215); i <= (center * 0.37 + w / 2 + 70) / 215; i++) {
    c.save()
    c.translate(i * 215 + center * 0.63, 0)
    c.scale(1, 0.66 + 0.24 * Math.cos(i * 7))
    c.beginPath()
    c.moveTo(-14, 0)
    c.lineTo(0, -81)
    c.lineTo(14, 0)
    for (let j = 0; j < 7; j++) {
      const v = 13 - 1.6 * j
      c.moveTo(-v, -10 * j)
      c.lineTo(v, -10 * j - 10)
      c.lineTo(-v, -10 * j - 10)
    }
    c.stroke()
    c.fillRect(-6, -81, 12, 4)
    c.fillRect(17, -17, 30, 17)
    c.translate(0, -81)
    c.fillStyle = '#ffcb74'
    c.fillRect(-1, -3, 2, 3)
    c.rotate(0.19 * Math.sin(t + i))
    c.fillStyle = '#543f51ad'
    c.fillRect(-25, -1, 50, 3)
    c.fillRect(22, -2, 5, 9)
    c.restore()
  }
  c.restore()
}
