import { sprite } from './atlas.ts'
import { fixture, ribs, roofHeight, roofLoss, type RoomArt, type Ruin } from './destruction.ts'

type Context = CanvasRenderingContext2D
const noise = (i: number) => {
  const x = Math.sin(i * 42.31 + 15.7) * 7557.13
  return x - Math.floor(x)
}
const clamp = (x: number) => Math.max(0, Math.min(x, 1))

function dust(c: Context, x: number, y: number, r: number, strength: number) {
  if (strength <= 0) return
  const stop = c.createRadialGradient(x, y, 0, x, y, r)
  stop.addColorStop(0, '#ffd392bd')
  stop.addColorStop(0.5, '#c1824d80')
  stop.addColorStop(1, '#ac654500')
  c.save()
  c.globalAlpha *= strength
  c.fillStyle = stop
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
  c.restore()
}

// Each painting has one working surface. Replace pixels in place only
// when a section changes, leaving the feathered outline and floor untouched.
type Strip = { active: boolean; x: number; original: ImageData; broken: ImageData }
const roofs = new WeakMap<HTMLCanvasElement, Map<number, Strip>>()
function fracture(panel: HTMLCanvasElement, index: number, top: number): Strip {
  const c = panel.getContext('2d')!
  const scale = panel.width / 220
  const sy = panel.height / 84.65
  const x = Math.round((110 + ribs[index] - 17) * scale)
  const width = Math.round((110 + ribs[index] + 17) * scale) - x
  const height = Math.ceil(47 * sy)
  const original = c.getImageData(x, 0, width, height)
  const broken = c.createImageData(width, height)
  broken.data.set(original.data)
  const source = new Uint32Array(original.data.buffer)
  const target = new Uint32Array(broken.data.buffer)
  for (let col = 0; col < width; col++) {
    const local = (x + col + 0.5) / scale - 110
    const loss = 110 * roofLoss(local - ribs[index])
    const ceiling = -110 * roofHeight(local / 110)
    for (let row = 0; row < height; row++) {
      const y = top + row / sy
      const weight = clamp((y + 54) / 5) * clamp((ceiling + 19 - y) / 19)
      const shift = Math.round(loss * weight * sy)
      if (shift) target[row * width + col] = source[(row + shift) * width + col]
    }
  }
  return { active: false, x, original, broken }
}

export function prepareRoof(panel: HTMLCanvasElement, top: number, room: Ruin | undefined, now: number) {
  let strips = roofs.get(panel)
  if (!strips && !room) return
  if (!strips) {
    strips = new Map()
    roofs.set(panel, strips)
  }
  for (let i = 0; i < ribs.length; i++) {
    const start = room?.falls[i]
    const broken = start !== undefined && start <= now
    let strip = strips.get(i)
    if (!strip && broken) {
      strip = fracture(panel, i, top)
      strips.set(i, strip)
    }
    if (strip && strip.active !== broken) {
      panel.getContext('2d')!.putImageData(broken ? strip.broken : strip.original, strip.x, 0)
      strip.active = broken
    }
  }
}

function cracks(c: Context, x: number, y: number, seed: number) {
  c.save()
  c.translate(x, y)
  for (let j = 0; j < 3; j++) {
    const id = seed * 31 + j * 19
    const start = (noise(id) - 0.5) * 22
    c.beginPath()
    c.moveTo(start, -5)
    for (let k = 1; k <= 6; k++) c.lineTo(start + (noise(id + k) - 0.5) * 4 + (j - 1) * k, -5 + k * 1.7)
    c.strokeStyle = '#130b08ce'
    c.lineWidth = 0.55
    c.stroke()
  }
  c.restore()
}

// Each fragment keeps its final position. Calculate flight and bounce from
// the impact timestamp, so leaving a chunk needs no active particle objects.
function rubble(c: Context, x: number, y: number, age: number, seed: number, prop: boolean) {
  const rock = sprite('rock', 96)
  const settled = age > 1.8
  if (settled) {
    c.fillStyle = '#160d0ab3'
    c.beginPath()
    c.ellipse(x, 0.15, 16, 1.3, 0, 0, Math.PI * 2)
    c.fill()
  }
  for (let j = 0; j < (settled ? 16 : 36); j++) {
    const id = seed * 31 + j * 4
    const t = age - noise(id) * 0.34
    if (t < 0) continue
    const offset = (noise(id + 1) - 0.5) * 31
    const r =
      j >= 16 ? 0.24 + noise(id + 3) * 0.65 : (1 + noise(id + 2) * 3.9) * (1 - 0.036 * Math.abs(offset))
    const endY = -r * 0.51 - 1.6 * clamp(1 - Math.abs(offset) / 11) * noise(id + 15)
    const duration = 0.46 + noise(id + 6) * 0.28
    const f = clamp(t / duration)
    const b = clamp((t - duration) / 0.25)
    const px = x + offset * (0.75 + 0.25 * f)
    const py = y + (endY - y) * f * f - (prop ? 6 : 0) * 4 * f * (1 - f) - b * (1 - b) * r * 3
    c.save()
    c.translate(px, py)
    c.rotate((noise(id + 4) - 0.5) * (f * 8 + b))
    if (rock && j < 16) c.drawImage(rock, -r, -r * 0.84, r * 2, r * 1.68)
    else {
      c.fillStyle = j % 3 ? '#ac703e' : '#ffce87'
      c.fillRect(-r, -r * 0.7, r * 2, r * 1.4)
    }
    c.restore()
  }
  if (!settled)
    for (let k = 0; k < 8; k++) {
      const t = age - 0.45 - 0.27 * noise(k + seed)
      if (t <= 0 || t >= 1) continue
      dust(
        c,
        x + (noise(k + seed * 3) - 0.5) * (20 + 20 * t),
        -t * (8 + 13 * noise(k)),
        4 + 12 * t,
        Math.sin(t * Math.PI) * 0.46,
      )
    }
}

export function drawDamage(c: Context, room: Ruin, art: RoomArt, now: number, seed: number) {
  for (let i = 0; i < ribs.length; i++) {
    const start = room.falls[i]
    if (start === undefined || start > now) continue
    const x = ribs[i],
      y = -110 * roofHeight(x / 110)
    const age = now - start
    cracks(c, x, y, seed + i)
    if (age < 0.85) dust(c, x, y + age * 12, 18, 1 - age / 0.85)
    rubble(c, x, y, age, seed + i, false)
  }
  if (room.wrecked === undefined) return
  const x = fixture(art),
    age = now - room.wrecked
  c.save()
  c.translate(x, 0)
  const h = art === 'mine' ? 16 : 10
  const scorch = c.createRadialGradient(0, -h / 2, 4, 0, -h / 2, 18)
  scorch.addColorStop(0, '#130e0c')
  scorch.addColorStop(0.55, '#231512f7')
  scorch.addColorStop(1, '#24161000')
  c.fillStyle = scorch
  c.fillRect(-19, -h - 4, 38, h + 4)
  for (let i = 0; i < 34; i++) {
    const t = clamp((age - noise(i) * 0.08) / (0.4 + 0.24 * noise(i + 13)))
    c.save()
    c.translate(
      (noise(i + seed) - 0.5) * (18 + 20 * t),
      -2 - noise(i + 2) * 3 - (1 - t) * 4 - 27 * t * (1 - t) * noise(i + 5),
    )
    c.rotate((noise(i + 13) - 0.5) * (2 + 6 * t))
    c.fillStyle = i % 2 ? '#cd893c' : '#73411e'
    c.fillRect(-3, 0, 3 + noise(i) * 6, art === 'mine' ? 1.5 : 0.38)
    c.restore()
  }
  c.restore()
  rubble(c, x, -5, age, seed + 7, true)
}
