import { artReady } from './graphics.ts'
import { pool, beam } from './atmosphere.ts'
import { save, type Game } from './game.ts'
type C = CanvasRenderingContext2D
const { sin, cos, PI, floor } = Math
function seed(i: number) {
  const n = sin(i * 45.62 + 72.7) * 45367
  return n - floor(n)
}

// Periodic height field. Bake raking light on the rock once, then tile in world space.
export let rockHeights: Float32Array | undefined
export let relief: HTMLCanvasElement | undefined
// Generate small strips between frames so starting a run never waits for the texture.
function* bakeStone() {
  const tile = document.createElement('canvas'),
    s = 512
  tile.width = tile.height = s
  const c = tile.getContext('2d')!,
    pixels = c.createImageData(s, s),
    heights = new Float32Array(s * s)
  const noise = new Float32Array(s * s)
  for (let i = 0; i < noise.length; i++) noise[i] = seed(i)
  function sample(x: number, y: number, n: number) {
    const ix = floor(x),
      iy = floor(y),
      f = x - ix,
      h = y - iy
    const at = (a: number, b: number) => noise[(a & (n - 1)) + s * (b & (n - 1))]
    return (
      (at(ix, iy) * (1 - f) + at(ix + 1, iy) * f) * (1 - h) +
      (at(ix, iy + 1) * (1 - f) + at(ix + 1, iy + 1) * f) * h
    )
  }
  for (let y = 0; y < s; y++) {
    if (y % 32 === 0) yield
    for (let x = 0; x < s; x++) {
      const i = x + y * s,
        fold = sample(x / 128, y / 128, 4) * 62 + sample(x / 32, y / 32, 16) * 8
      const d = (y + fold) / s
      let z = 0
      for (let n = 8; n <= 256; n *= 2)
        z += (0.5 - Math.abs(sample((x * n) / s, d * n * 2, n) - 0.5)) * (64 / n) ** 0.7
      heights[i] = z + noise[i] * 0.32 + Math.pow(0.5 + 0.5 * cos(d * PI * 32), 14) * 0.76
    }
  }
  for (let i = 0; i < heights.length; i++) {
    const h = heights[i],
      slope = h - heights[(i - s - 1) & (s * s - 1)]
    const v = slope * 69 + (h - 2.6) * 10
    pixels.data[i * 4] = v > 0 ? 255 : 7
    pixels.data[i * 4 + 1] = v > 0 ? 206 : 11
    pixels.data[i * 4 + 2] = v > 0 ? 137 : 26
    pixels.data[i * 4 + 3] = v > 0 ? v : -v * 1.6
  }
  c.putImageData(pixels, 0, 0)
  rockHeights = heights
  relief = tile
  artReady()
}
const strips = bakeStone()
function prepare() {
  if (!strips.next().done) requestAnimationFrame(prepare)
}
requestAnimationFrame(prepare)
export function strataLight(c: C, l: number, t: number, w: number, b: number) {
  const tile = relief
  c.save()
  c.beginPath()
  c.rect(l, 0, w, b)
  c.clip()
  const shade = c.createLinearGradient(0, 0, 0, 410)
  shade.addColorStop(0, '#ffb85b38')
  shade.addColorStop(0.14, '#5e232810')
  shade.addColorStop(0.64, '#20111b65')
  shade.addColorStop(1, '#0c10204d')
  c.fillStyle = shade
  c.fillRect(l, Math.max(0, t), w, b - Math.max(0, t))
  if (tile)
    for (let i = floor(l / 512); i * 512 < l + w; i++)
      for (let j = Math.max(0, floor(t / 512)); j * 512 < b; j++) c.drawImage(tile, i * 512, j * 512)
  c.restore()
}
function halo(c: C, x: number, y: number, r: number, color: string) {
  const f = c.createRadialGradient(x, y, 0, x, y, r)
  f.addColorStop(0, color + 'ff')
  f.addColorStop(0.27, color + '73')
  f.addColorStop(1, color + '00')
  c.fillStyle = f
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}
export function horizon(c: C, l: number, t: number, w: number, time: number, night: number) {
  const x = l + w * 0.73 + sin(time * 0.023) * w * 0.09,
    y = -136 + 5 * sin(time * 0.046)
  c.save()
  c.beginPath()
  c.rect(l, t, w, -t)
  c.clip()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = 0.23 - night * 0.13
  halo(c, x, y, 185, '#ffb459')
  c.globalAlpha = 0.26
  halo(c, x, y, 42, night > 0.54 ? '#aecaff' : '#ffce87')
  c.globalCompositeOperation = 'source-over'
  c.globalAlpha = 0.94
  c.fillStyle = '#fff9de'
  c.beginPath()
  c.arc(x, y, 12, 0, PI * 2)
  c.fill()
  const rays = c.createLinearGradient(0, y, 0, 0)
  rays.addColorStop(0, '#fff9d8')
  rays.addColorStop(1, '#ffdea500')
  c.globalAlpha = 0.09
  for (let j = 0; j < 5; j++) {
    const dx = -125 + 54 * j
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + dx, 0)
    c.lineTo(x + dx + 12 + seed(j) * 25, 0)
    c.fillStyle = rays
    c.fill()
  }
  c.globalAlpha = 0.44
  for (let j = 0; j < 48; j++) {
    const a = seed(j) * w + time * (7 + seed(j + 1) * 18) - l * 0.33
    const px = l + (((a % w) + w) % w),
      py = -5 - 82 * seed(j + 9) + sin(time + j) * 4
    c.fillRect(px, py, 1 + seed(j) * 2, 0.9)
  }
  c.restore()
}
export function workLight(c: C, g: Game, shadowOnly = false) {
  const m = g.m
  c.save()
  if (m.y > 0) {
    // Project the curved body away from the nearest active roof light.
    let nearest = Infinity,
      skew = 0
    for (const e of g.world.galleries) {
      const center = (e.colony ?? e.lane)?.x ?? e.home!
      const d = Math.hypot(center - m.x, e.base! - m.y)
      if (d < nearest && d < 86) {
        nearest = d
        skew = (m.x - center) / 86
      }
    }
    if (nearest < 86) {
      c.beginPath()
      for (const p of m.points) c.lineTo(p.x + 17 * skew * g.size, p.y + 9 * g.size)
      c.lineCap = c.lineJoin = 'round'
      c.globalAlpha = 0.35 * (1 - nearest / 86)
      c.strokeStyle = '#030713'
      c.lineWidth = 32 * g.size
      c.stroke()
      c.globalAlpha = 1
    }
  }
  if (shadowOnly) {
    c.restore()
    return
  }
  // The underside carries a contact shadow even as the worm changes direction.
  c.beginPath()
  for (const p of m.points) c.lineTo(p.x, p.y + 4 * g.size)
  c.lineCap = c.lineJoin = 'round'
  for (const [width, color] of [
    [40, '#1209170c'],
    [35, '#12091715'],
    [30, '#12091724'],
    [25, '#12091736'],
  ] as const) {
    c.lineWidth = width * g.size
    c.strokeStyle = color
    c.stroke()
  }
  c.translate(m.x, m.y)
  const neck = m.points[1]
  c.rotate(neck ? Math.atan2(m.y - neck.y, m.x - neck.x) : m.angle)
  c.scale(g.size, g.size)
  c.globalCompositeOperation = 'lighter'
  const power = g.drive.pressure
  if (m.y > 0) {
    const range = 310 + 120 * power
    beam(c, 10, 0, range * 0.72, range, -PI / 2, 'ffae56', 0.53)
    beam(c, 11, 0, range * 0.33, range * 0.92, -PI / 2 - 0.06, 'ffe8ac', 0.32)
    pool(c, 65, 0, 160, 103, 'ff812c', 0.27)
    pool(c, 15, 0, 34, 26, 'ffe0a6', 0.81)
    pool(c, -24, 11, 110, 24, 'ff7320', 0.18 + power * 0.22)
  }
  c.globalAlpha = 0.42 + 0.36 * power
  halo(c, 11, 0, 55 + 30 * power, '#ff721d')
  c.restore()
}
export function finishFrame(c: C, g: Game) {
  const w = c.canvas.width,
    h = c.canvas.height
  c.save()
  c.resetTransform()
  const v = c.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, Math.hypot(w, h) * 0.54)
  v.addColorStop(0, '#060c1a00')
  v.addColorStop(0.65, '#090d1c15')
  v.addColorStop(1, g.flash > 0 && !save.reduce ? '#ff320073' : '#080e218a')
  c.fillStyle = v
  c.fillRect(0, 0, w, h)
  if (g.m.boosting && !save.reduce) {
    const { angle } = g.m
    c.translate(w * 0.5, h * 0.5)
    c.scale(w, h)
    c.strokeStyle = '#fff4bf72'
    c.lineWidth = 0.0015
    c.beginPath()
    for (let i = 0; i < 28; i++) {
      const u = (g.time * 1.8 + seed(i)) % 1
      const x = seed(i + 50) - 0.5,
        y = seed(i + 95) - 0.5
      const a = x - u * cos(angle) * 0.34,
        b = y - u * sin(angle) * 0.44
      if (Math.hypot(a, b) < 0.37) continue
      c.moveTo(a, b)
      c.lineTo(a + 0.044 * cos(angle), b + 0.06 * sin(angle))
    }
    c.stroke()
  }
  c.restore()
}
