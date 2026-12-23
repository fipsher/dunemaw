import type { Game } from './game.ts'

type C = CanvasRenderingContext2D
const { sin, cos, PI, floor } = Math
function hash(n: number) {
  const x = sin(n * 21.67 + 7) * 8731
  return x - floor(x)
}
function ellipse(c: C, x: number, y: number, w: number, h: number, a: number, fill: string | CanvasGradient) {
  c.fillStyle = fill
  c.beginPath()
  c.ellipse(x, y, w, h, a, 0, 2 * PI)
  c.fill()
}
function glint(c: C, x: number, y: number, r: number, color: string) {
  const light = c.createRadialGradient(x, y, 0, x, y, r)
  light.addColorStop(0, color + '85')
  light.addColorStop(1, color + '00')
  c.fillStyle = light
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}

// Bake tapered branches with bark, fine rootlets and resin at the forks.
function roots(c: C, seed: number) {
  function branch(x: number, y: number, width: number, angle: number, n: number, id: number) {
    for (let i = 0; i < n; i++) {
      const k = id * 241 + i
      const d = width * (1 - i / n)
      angle = angle * 0.89 + (hash(k) - 0.5) * 0.8
      const nx = x + sin(angle) * 3.3,
        ny = y + cos(angle) * 3.3
      if (i % 4 === 2 && d > 0.45)
        branch(x, y, d * 0.52, angle + (hash(k + 9) > 0.5 ? 1.18 : -1.18), Math.ceil(n * 0.46), k + 31)
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(nx, ny)
      c.strokeStyle = '#1b1018'
      c.lineWidth = d + 0.24
      c.stroke()
      c.strokeStyle = '#64351f'
      c.lineWidth = d
      c.stroke()
      c.beginPath()
      c.moveTo(x - d * 0.29, y)
      c.lineTo(nx - d * 0.29, ny)
      c.strokeStyle = '#d5a06097'
      c.lineWidth = d * 0.18
      c.stroke()
      if (i > 10 && hash(k + 44) > 0.76) {
        glint(c, x, y, 4, '#e68c1b')
        ellipse(c, x, y + 0.55, 0.42, 0.8, 0, '#e19d47')
        ellipse(c, x - 0.15, y + 0.28, 0.12, 0.19, 0, '#fff2b7')
      }
      x = nx
      y = ny
    }
  }
  branch(0, 0, 3.8, hash(seed) * 1.6 - 0.8, 31, seed)
}

function fungi(c: C, seed: number) {
  ellipse(c, 0, 19, 17, 3.8, 0, '#0c182b69')
  for (let i = 0; i < 42; i++) {
    const x = hash(i + seed) * 32 - 16,
      y = 19 + hash(i + seed * 3) * 3
    ellipse(c, x, y, hash(i) * 2.1, 0.72, i * 0.18, '#0b292bcd')
    ellipse(c, x, y - 0.54, hash(i) * 1.6, 0.24, i * 0.18, '#658b7c8e')
  }
  glint(c, 0, 11, 19, '#167788')
  for (let i = -5; i <= 5; i++) {
    const x = i * 2.7 + hash(i + seed),
      h = (0.6 + hash(i + 6 + seed)) * (12 - Math.abs(i) * 1.7)
    const w = 1.1 + h * 0.17,
      y = 19 + sin(i + seed) * 1.5
    c.save()
    c.translate(x, y)
    c.rotate(i * 0.12 + hash(i * 41 + seed) * 0.35)
    c.beginPath()
    c.moveTo(0, 0)
    c.quadraticCurveTo(-w * 0.5, -h * 0.5, 0, -h)
    c.lineWidth = w * 0.36
    c.strokeStyle = '#162438'
    c.stroke()
    c.lineWidth = w * 0.14
    c.strokeStyle = '#7fa795'
    c.stroke()
    glint(c, 0, -h, w * 2.2, '#21bfba')
    const cap = c.createLinearGradient(0, -h - w * 0.8, 0, -h)
    cap.addColorStop(0, '#b1fdc4')
    cap.addColorStop(0.24, '#58c9b2')
    cap.addColorStop(1, '#184955')
    c.fillStyle = cap
    c.beginPath()
    c.moveTo(-w, -h)
    c.bezierCurveTo(-w * 0.45, -h - w * 1.12, w * 0.55, -h - w * 1.06, w, -h)
    c.fill()
    ellipse(c, 0, -h, w, w * 0.16, 0, '#93edcb')
    ellipse(c, 0, -h + 0.09, w * 0.85, w * 0.09, 0, '#186273')
    for (let j = 0; j < 9; j++) {
      const k = i * 91 + seed + j
      ellipse(c, (hash(k) * 2 - 1) * w * 1.6, -h - hash(k + 33) * 7, 0.12, 0.12, 0, '#b2ffdda8')
    }
    c.restore()
  }
}

function fossil(c: C, seed: number) {
  c.translate(0, 29)
  c.rotate(seed * 1.34)
  for (let i = 0; i < 105; i++) {
    const r = 1.9 * Math.exp(i * 0.021),
      a = i * 0.156
    const x = r * cos(a),
      y = r * sin(a)
    ellipse(c, x, y, r * 0.54, r * 0.19, a, '#150f1dbc')
    ellipse(c, x, y, r * 0.5, r * 0.155, a, '#c38d68a1')
    ellipse(c, x, y, r * 0.46, r * 0.075, a, '#e8c4949b')
  }
}

function ribs(c: C, seed: number) {
  for (let i = -6; i <= 6; i++) {
    const x = i * 5,
      h = 30 - i * i * 0.62,
      y = 5 + i * i * 0.22 + hash(i + seed)
    ellipse(c, x, y, 2.4, 2.9, i * 0.1, '#b4815c')
    if (hash(i + seed * 3) < 0.12) continue
    for (const [w, col] of [
      [2.9, '#2d151b'],
      [2.15, '#af7954'],
      [0.76, '#ddae77'],
    ] as const) {
      c.strokeStyle = col
      c.lineWidth = w
      c.beginPath()
      c.moveTo(x, y + 2)
      c.bezierCurveTo(x - 3, y + h * 0.32, x + i * 1.6 + 9, y + h * 0.8, x + i * 1.6 - 2, y + h)
      c.stroke()
    }
  }
}

// Stamps are generated once at close-up scale, then mirrored and varied per site.
const scenes = [roots, fungi, fossil, ribs]
const cache = new Map<number, HTMLCanvasElement>()
function stamp(c: C, kind: number, key: number, x: number, y: number, scale: number) {
  const seed = kind * 3 + floor(hash(key) * 3)
  let tile = cache.get(seed)
  if (!tile) {
    tile = document.createElement('canvas')
    const [w, h, res] = [
      [100, 128, 5],
      [52, 32, 6],
      [66, 62, 4],
      [90, 44, 4],
    ][kind]
    tile.width = w * res
    tile.height = h * res
    const ctx = tile.getContext('2d')!
    ctx.translate(tile.width / 2, 0)
    ctx.scale(res, res)
    ctx.lineJoin = ctx.lineCap = 'round'
    scenes[kind](ctx, seed + 7)
    cache.set(seed, tile)
  }
  c.save()
  c.translate(x, y)
  const s = scale / [5, 6, 4, 4][kind]
  c.scale(hash(key + 4) > 0.5 ? s : -s, s)
  c.drawImage(tile, -tile.width / 2, 0)
  c.restore()
}

export function habitats(c: C, g: Game, l: number, t: number, w: number, b: number) {
  if (t > 600 || b < 8) return
  c.save()
  c.beginPath()
  c.rect(l, 4, w, 596)
  c.clip()
  const wash = c.createLinearGradient(0, 0, 0, 600)
  for (const [depth, color] of [
    [0, '#da802100'],
    [38, '#9b682522'],
    [82, '#37192172'],
    [122, '#0c3948cd'],
    [165, '#07303ace'],
    [226, '#32284ca8'],
    [312, '#442d46a8'],
    [419, '#45345297'],
    [555, '#921e155e'],
    [600, '#7c351100'],
  ] as const)
    wash.addColorStop(depth / 600, color)
  c.fillStyle = wash
  c.fillRect(l, 8, w, 592)
  c.globalAlpha = 0.66
  for (const [kind, spacing, y, h, jitter] of [
    [0, 49, 6, 128, 0],
    [1, 45, 115, 40, 44],
    [2, 110, 218, 58, 35],
    [2, 135, 380, 58, 28],
    [3, 144, 514, 65, 35],
  ]) {
    if (t > y + h + jitter || b < y) continue
    for (let i = floor(l / spacing) - 1; i * spacing < l + w + spacing; i++) {
      const k = i + y * 18
      stamp(
        c,
        kind,
        k,
        i * spacing + hash(k + 12) * spacing * 0.5,
        y + hash(k + 5) * jitter,
        0.75 + hash(k + 22) * 0.33,
      )
    }
  }
  // Trails are anchored to the home chamber, not to fleeing animals.
  c.lineCap = 'round'
  for (const e of g.world.entities) {
    const den = e.colony
    if (!den || e.dead || e.stage! > 3 || e.stage! < g.rank - 1) continue
    const x = e.home!,
      y = e.base!
    if (
      Math.max(den.x, x) < l - 8 ||
      Math.min(den.x, x) > l + w + 8 ||
      Math.min(den.y, y) > b + 8 ||
      Math.max(den.y, y) < t - 8
    )
      continue
    const a = hash(den.x + y) * 8 - 4
    c.beginPath()
    c.moveTo(den.x, den.y)
    c.bezierCurveTo(den.x + a, den.y + (y - den.y) * 0.65, x + a, den.y, x, y)
    c.lineWidth = 2.2
    c.strokeStyle = '#120e244a'
    c.stroke()
    c.lineWidth = 0.49
    c.setLineDash([0.34, 1.3])
    c.strokeStyle = e.stage === 2 ? '#f0aa61b5' : '#84d8caab'
    c.stroke()
    c.setLineDash([])
    ellipse(c, x, y, 4.4, 2.9, a * 0.12, '#150f2052')
    glint(c, x, y, 6, e.stage === 2 ? '#e98b27' : '#2da993')
  }
  c.restore()
}
