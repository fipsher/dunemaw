import { sheet } from './atlas.ts'
import { pool } from './atmosphere.ts'
import type { Game } from './game.ts'
import { cliffHomes, span, type Shelf } from './chasm.ts'
type C = CanvasRenderingContext2D
const rock = sheet('shelf')

const { sin } = Math
const background = sheet('rift')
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

function ledge(c: C, s: Shelf, time: number, reduce: boolean) {
  const age = time - s.breakAt,
    w = s.length
  if (age > 1.8 || !rock.naturalWidth) return
  c.save()
  c.translate(s.root, s.y)
  c.scale(s.side, 1)
  if (age < 0) c.drawImage(rock, 0, -10, w, 66)
  if (age > -0.42 && age < 0) {
    const heat = clamp(1 + age / 0.42)
    for (let i = 1; i < 7; i++) {
      const x = (i * w) / 7
      pool(c, x, 4, 24, 18, 'ff8323', heat * 0.85)
      c.strokeStyle = '#ffcb79'
      c.lineWidth = 0.95
      c.beginPath()
      c.moveTo(x, 0)
      for (let j = 1; j <= 6; j++) c.lineTo(x + hash(i + j) * 7 - 3, j * heat * (7 - i * 0.7))
      c.stroke()
    }
  }
  if (age >= 0) {
    for (let i = 0; i < 7; i++) {
      const t = Math.max(0, age - 0.016 * (6 - i)),
        b = w / 7
      c.save()
      c.globalAlpha = clamp((1.5 - t) * 4)
      c.translate((i + 0.5) * b + t * (8 + i * 5), 170 * t * t + 12)
      c.rotate(t * (hash(i + 1) - 0.37) * 3)
      c.drawImage(rock, (i * rock.width) / 7, 0, rock.width / 7, rock.height, -b / 2, -22, b + 0.25, 66)
      c.restore()
    }
  }
  if (!reduce && age > -0.27) {
    for (let i = 0; i < 85; i++) {
      const t = age + 0.27 - hash(i) * 0.45
      if (t <= 0 || t > 1.35) continue
      const x = 35 + (w - 40) * hash(i + 15) + t * (hash(i + 6) * 96 - 35)
      c.globalAlpha = 1
      if (i % 4 === 0) pool(c, x, 6 + t * 32, 15 + t * 42, 13 + t * 38, '8bb4bf', 0.38 * clamp(1 - t))
      else {
        c.globalAlpha = clamp(1.35 - t)
        c.fillStyle = i % 5 ? '#527381' : '#ffa94e'
        c.fillRect(x, 12 + 170 * t * t - t * hash(i + 8) * 65, 1 + hash(i) * 3, 1 + hash(i + 4) * 3)
      }
    }
  }
  c.restore()
}

export function drawChasms(c: C, g: Game, reduce: boolean, cameraX?: number) {
  for (const a of g.world.chasms.active) {
    if (!plate.width || Math.abs(a.x - g.m.x) > 1100 || Math.abs(a.y - g.m.y) > 780) continue
    const far = cameraX === undefined || reduce ? 0 : 30 * Math.tanh((cameraX - a.x) / 108)
    c.drawImage(plate, a.x - 365 + far, a.y - 359, 730, 718)
    if (cameraX !== undefined) {
      pool(c, a.x + far, a.y + 168, 226, 265, '0b6d84', 0.28)
      for (const side of [-1, 1]) pool(c, a.x + side * 243, a.y, 79, 340, '010616', 0.9)
    }
    c.save()
    c.beginPath()
    c.rect(a.x - 350, a.y - 340, 700, 674)
    c.clip()
    if (rock.naturalWidth) {
      for (const side of [-1, 1]) {
        for (const h of cliffHomes(side)) {
          c.save()
          c.translate(a.x + side * (span + 11), a.y + h - 360)
          c.rotate((-side * Math.PI) / 2)
          c.drawImage(rock, -74, -10, 158, 76)
          c.restore()
        }
        c.save()
        c.translate(a.x - 310 * side, a.y + 310)
        c.scale(side, 1)
        c.drawImage(rock, 0, -12, 350, 85)
        c.restore()
      }
    }
    const t = reduce ? 0 : g.time
    for (let i = 0; i < 130; i++) {
      const x = a.x + hash(i) * 490 - 245 + 8 * sin(i + t)
      const y = a.y - 300 + ((hash(i + 9) * 600 + t * (6 + hash(i + 4) * 15)) % 600)
      c.fillStyle = i % 4 ? '#8efaff77' : '#fdb563aa'
      c.fillRect(x, y, 1, 1.3)
    }
    for (const s of a.shelves) ledge(c, s, g.time, reduce)
    c.restore()
  }
}
