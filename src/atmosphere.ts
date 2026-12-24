import type { RoomArt, Ruin } from './destruction.ts'
import type { Game } from './game.ts'

type C = CanvasRenderingContext2D
const { sin, cos, PI } = Math
const clamp = (v: number) => Math.max(0, Math.min(1, v))
function hash(i: number) {
  const n = sin(i * 94.27 + 35) * 1332.77
  return n - Math.floor(n)
}

// Cache the falloff profiles. Each emitter costs a transformed texture
// draw, independent of how much screen space its light covers.
const lights = new Map<string, HTMLCanvasElement>()
function profile(color: string, shaft: boolean) {
  const key = color + shaft
  let tile = lights.get(key)
  if (tile) return tile
  tile = document.createElement('canvas')
  tile.width = tile.height = 128
  const ctx = tile.getContext('2d')!
  const data = ctx.createImageData(128, 128)
  const rgb = parseInt(color, 16)
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const i = (128 * y + x) * 4
      const u = (x - 63.5) / 64,
        v = y / 127
      const r = shaft ? Math.abs(u) / (0.26 + 0.74 * v) : Math.hypot(u, v * 2 - 1)
      const edge = clamp(1 - r)
      const band = shaft
        ? (0.82 + 0.13 * cos(u * 21) + 0.05 * sin(u * 55)) * clamp(v * 16) * (1 - v) ** 0.88
        : 1
      data.data[i] = rgb >> 16
      data.data[i + 1] = (rgb >> 8) & 255
      data.data[i + 2] = rgb & 255
      data.data[i + 3] = 255 * edge * edge * band
    }
  ctx.putImageData(data, 0, 0)
  lights.set(key, tile)
  return tile
}

export function pool(c: C, x: number, y: number, w: number, h: number, color: string, power: number) {
  if (power <= 0) return
  const alpha = c.globalAlpha
  c.globalAlpha = alpha * clamp(power)
  c.drawImage(profile(color, false), x - w, y - h, w * 2, h * 2)
  c.globalAlpha = alpha
}
export function beam(
  c: C,
  x: number,
  y: number,
  width: number,
  length: number,
  angle: number,
  color: string,
  power: number,
) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.globalAlpha *= clamp(power)
  c.drawImage(profile(color, true), -width, 0, width * 2, length)
  c.restore()
}

type Palette = { tint: string; sun: string; shafts: number[]; sources: number[][] }
const palette: Record<RoomArt, Palette> = {
  caldera: {
    tint: 'ff4209',
    sun: 'ffaa53',
    shafts: [-42, 50],
    sources: [
      [-65, -6],
      [0, -4],
      [55, -12],
    ],
  },
  prism: {
    tint: '359cff',
    sun: '80dfff',
    shafts: [-42, 24, 64],
    sources: [
      [-80, -25],
      [-63, -9],
      [-21, -46],
      [83, -19],
      [70, -8],
    ],
  },
  forest: {
    tint: '19eceb',
    sun: '80ffe8',
    shafts: [-26],
    sources: [
      [-60, -34],
      [-81, -24],
      [-53, -16],
      [-6, -27],
    ],
  },
  den: {
    tint: '19ffd2',
    sun: '80ffe8',
    shafts: [-19, 41],
    sources: [
      [-91, -13],
      [-43, -34],
      [-15, -42],
      [2, -16],
      [64, -22],
      [70, -18],
    ],
  },
  burrow: {
    tint: '32baff',
    sun: 'ffda83',
    shafts: [22],
    sources: [
      [-65, -8],
      [-47, -12],
      [54, -7],
    ],
  },
  geode: {
    tint: 'c36bff',
    sun: 'd3adff',
    shafts: [8],
    sources: [
      [-95, -13],
      [-47, -40],
      [53, -38],
      [79, -12],
      [-28, -20],
    ],
  },
  mine: {
    tint: '239cff',
    sun: 'ffac42',
    shafts: [-55, 17, 63],
    sources: [
      [-99, -18],
      [-86, -25],
      [98, -11],
    ],
  },
}

// Coordinates are anchored to the painted caps, crystals and lamps.
const inkcap: Palette = {
  tint: 'ad50ff',
  sun: 'e0aaff',
  shafts: [-42],
  sources: [
    [-69, -40],
    [-43, -30],
    [-82, -24],
  ],
}
export function chamberLight(
  c: C,
  art: RoomArt,
  t: number,
  shut: boolean,
  localX: number,
  localY: number,
  now: number,
  damage?: Ruin,
  violet = false,
  direction = 1,
) {
  const { tint, sun, shafts, sources } = violet ? inkcap : palette[art]
  const mine = art === 'mine'
  const proximity = clamp(1 - Math.hypot(localX, localY) / 125)
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const [x, y] of sources) {
    const f = 0.69 + 0.13 * sin(t * 1.6 + x) + 0.15 * proximity
    pool(c, x, y, 23, 17, tint, f * 0.56)
    pool(c, x, y, 7, 5, tint, f * 0.64)
    pool(c, x, y, 2.7, 1.3, 'caffff', f * 0.68)
    pool(c, x, -0.4, 22, 3, tint, f * 0.28)
  }
  if (!shut)
    for (const x of shafts) {
      const y = mine ? (x < 0 ? -32 : x === 17 ? -36 : -28) : art === 'burrow' ? -49 : -45
      const angle = (mine ? 0 : art === 'burrow' ? 0.49 : 0.38) + sin(t * 0.38 + x) * 0.02
      const strength = (mine ? 0.66 : 0.43) + 0.065 * sin(t * 0.9 + x)
      const length = -y / cos(angle)
      const foot = x + y * Math.tan(angle)
      pool(c, x, y + 2, 18, 14, sun, strength)
      beam(c, x, y, 34, length + 7, angle, sun, strength)
      for (let j = 0; j < 4; j++)
        beam(
          c,
          x + j * 3.5 - 6,
          y + 1,
          3 + j * 1.35,
          length + 2,
          angle + (j - 2) * 0.049,
          sun,
          strength * 0.29,
        )
      pool(c, foot, -1, 28, 5, sun, 0.46)
      pool(c, foot, -5, 50, 12, sun, 0.16)
    }
  // The fine root tips move most at their free ends.
  if (art === 'den') {
    c.save()
    c.globalCompositeOperation = 'source-over'
    for (let i = 0; i < 9; i++) {
      const x = 6 + hash(i + 3) * 23
      const y = -44 + hash(i + 2) * 5
      const length = 6 + hash(i + 9) * 12
      const sway = sin(i + t * 2) * (0.27 + proximity * 1.35)
      c.beginPath()
      c.moveTo(x, y)
      c.bezierCurveTo(x - 3, y + 4, x + 2 + sway, y + length * 0.6, x + sway * 1.4, y + length)
      c.strokeStyle = '#241710b0'
      c.lineWidth = 0.34
      c.stroke()
    }
    c.restore()
  }
  // A disturbed roof releases grit. The dust front follows the approach.
  const count = c.getTransform().a > 1 ? 64 : 12
  for (let i = 0; i < count; i++) {
    const x = (hash(i) - 0.5) * 168
    const fall = (hash(i + 92) + t * (0.09 + 0.13 * hash(i + 19))) % 1
    const y = -(1 - fall) * (38 - 16 * (x / 86) ** 4)
    const motion = clamp(1 - Math.hypot(x - localX, localY) / 47)
    const px = x + sin(t + i) * 1.5 + motion * sin(t * 3 + i) * 3
    const light = shut
      ? 0.2
      : shafts.some((s) => Math.abs(s - x - (mine ? 0 : (y + 42) * 0.42)) < 12)
        ? 0.95
        : 0.45
    const a = sin(fall * PI) * light * (0.68 + 0.27 * sin(t * 3 + i))
    const r = 0.1 + 0.18 * hash(i + 37)
    pool(c, px, y, r * 5, r * 5, sun, a * 0.52)
    c.globalAlpha = a
    c.fillStyle = '#fff3c9'
    c.fillRect(px, y, r * 1.45, r * (1 + motion * 3))
    c.globalAlpha = 1
  }
  for (let i = 0; i < 7; i++) {
    const x = 75 * sin(i * 8.15) + sin(t * 0.6 + i) * 7
    const wake = clamp(1 - Math.hypot(x - localX, localY) / 54)
    pool(c, x, -3 - sin(t + i) * 1.5 - wake * 4, 32, 5 + wake * 7, shut ? tint : sun, 0.045 + wake * 0.15)
  }
  if (damage)
    for (const [i, start] of damage.falls.entries()) {
      if (start === undefined || start > now) continue
      const x = (i - 2) * 34 * direction
      pool(c, x, -42, 17, 11, tint, 0.32)
      pool(c, x, -2, 16, 6, tint, 0.23)
    }
  c.restore()
}

export function illumination(c: C, g: Game, reduced: boolean) {
  if (reduced) return
  c.save()
  c.globalCompositeOperation = 'lighter'
  const ring = g.ring
  if (ring.t < 0.4 && ring.y > 0) {
    const f = clamp(ring.t / 0.4),
      r = ring.r * (0.6 + Math.sqrt(f))
    pool(c, ring.x, ring.y, r, r, '56edff', 0.82 * (1 - f) ** 2)
  }
  for (const p of g.explosions)
    if (p.y > 0) {
      const f = clamp(p.life / 0.42)
      pool(c, p.x, p.y, 98, 80, 'ff6920', f * f)
      pool(c, p.x, p.y, 40, 40, 'ffdf7b', f * f)
    }
  c.restore()
}
