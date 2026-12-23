import { sprite as part } from './atlas.ts'
import type { Drive } from './drive.ts'
type Context = CanvasRenderingContext2D
type Point = { x: number; y: number }
type Color = string | CanvasGradient
const { sin, cos, PI, atan2 } = Math
const iron = '#201b22'
const steel = ['#594d4b', '#f4e3cb', '#998e8a', '#c8b9ac', '#61565a', '#42373c', '#221d24']
const gold = ['#bf6606', '#fff092', '#ffc422', '#ffb309', '#e78906', '#ac4906', '#622b17']
const rubber = ['#191725', '#58535b', '#312e35', '#23212a', '#1a151d', '#0e1016']
function gradient(c: Context, y: number, h: number, colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s))
  return g
}
function radial(c: Context, x: number, y: number, r: number, colors: string[]) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s))
  return g
}
function paint(c: Context, fill: Color, stroke?: Color, width = 0.35) {
  c.fillStyle = fill
  c.fill()
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke()
  }
}
function poly(c: Context, p: number[], f: Color, s?: Color, w?: number) {
  c.beginPath()
  c.moveTo(p[0], p[1])
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
  c.closePath()
  paint(c, f, s, w)
}
function ellipse(c: Context, x: number, y: number, a: number, b: number, f: Color, s?: Color, w?: number) {
  c.beginPath()
  c.ellipse(x, y, a, b, 0, 0, PI * 2)
  paint(c, f, s, w)
}
function bolt(c: Context, x: number, y: number, r = 0.86) {
  ellipse(c, x - 0.2 * r, y + 0.36 * r, 1.3 * r, 1.3 * r, '#190f15ae')
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  poly(
    c,
    [-1, 0, -0.52, -0.9, 0.52, -0.9, 1, 0, 0.52, 0.9, -0.52, 0.9],
    gradient(c, -1, 2, ['#fff7e2', '#a08f82', '#5d5354']),
    iron,
    0.25,
  )
  ellipse(c, 0, 0, 0.42, 0.42, '#493b34')
  c.restore()
}
// Curved plate edges follow the projected end cap of each cylinder.
function drum(c: Context, x: number, w: number, r: number, bend: number, colors: string[], edge = iron) {
  c.beginPath()
  c.ellipse(x, 0, bend, r, 0, -PI / 2, PI / 2, true)
  c.lineTo(x + w, r)
  c.ellipse(x + w, 0, bend, r, 0, PI / 2, -PI / 2, false)
  c.closePath()
  paint(c, gradient(c, -r, 2 * r, colors), edge, 0.48)
}
function wear(c: Context, x: number, y: number, w: number, h: number, n: number) {
  for (let i = 0; i < n; i++) {
    const a = x + w * (0.5 + 0.49 * sin(i * 31.24)),
      b = y + h * (0.5 + 0.49 * sin(i * 812.72)),
      s = 0.22 + 0.55 * (0.5 + 0.5 * cos(i * 262))
    poly(
      c,
      [a - s, b, a, b - 0.33 * s, a + s, b + 0.1 * s, a - 0.2 * s, b + 0.32 * s],
      i % 3 ? '#65250690' : '#fff3c1b0',
    )
  }
}
function stripe(c: Context, x: number, y: number, w: number, h: number) {
  c.save()
  poly(
    c,
    [x, y, x + w, y - 0.35, x + w, y + h - 0.35, x, y + h],
    gradient(c, y, h, ['#ffcc2b', '#ec8b00']),
    '#633515',
    0.25,
  )
  c.clip()
  for (let i = -1; i < 4; i++) {
    const u = x + i * h
    poly(c, [u, y - 1, u + 0.5 * h, y - 1, u + 1.5 * h, y + h + 1, u + h, y + h + 1], '#25232a')
  }
  wear(c, x, y, w, h, 7)
  c.restore()
}
function sleeve(c: Context, marked: boolean) {
  // Dark corrugated coupler stays visible in the expanding side of a bend.
  for (let j = 0; j < 4; j++) drum(c, -9 + 2 * j, 2.4, 10.3, 1.25, rubber, '#100e16')
  drum(c, -4.8, 11, 11.3, 1.5, steel)
  drum(c, -4, 9.3, 12, 1.6, gold, '#592b17')
  drum(c, 4.7, 0.6, 11.85, 1.6, ['#fae8b3', '#e5a84d', '#4d2c19'])
  poly(c, [-4.8, -8, -4.5, -11, 2.4, -11, 3.8, -9.6, 3, -8.8, -3.6, -8], '#dd7900', '#7e3912')
  poly(c, [-4.5, -10.9, -4, -11.9, 2.1, -11.9, 3.6, -10.4, -2.8, -10.4], '#ffe477')
  if (marked) stripe(c, -5.7, -2.4, 8.65, 4.3)
  else {
    poly(c, [-5.7, -1, 3, -1, 3, -0.74, -5.7, -0.74], '#9c5009')
    poly(c, [-5.7, -0.74, 3, -0.74, 3, -0.52, -5.7, -0.52], '#ffda67')
  }
  wear(c, -4.5, -7, 7, 15, 12)
  bolt(c, -3.6, -5)
  bolt(c, 1.4, 5)
  ellipse(c, 6, 0, 2.5, 11, '#21161c', iron)
}
function head(c: Context) {
  drum(c, -17, 13, 12.8, 2, rubber)
  drum(c, -15, 6, 14.2, 2.3, gold)
  drum(c, -10, 5, 14.9, 3, steel)
  // Flared manifold and short exhaust stack.
  c.save()
  c.translate(-9, -12)
  c.rotate(-0.27)
  for (const [x, y, w, h] of [
    [-3.8, -3, 7.6, 4],
    [-2.2, -9, 4.4, 6],
    [-2.8, -10, 5.6, 1.5],
  ]) {
    const g = c.createLinearGradient(x, 0, x + w, 0)
    steel.forEach((s, i) => g.addColorStop(i / 6, s))
    poly(c, [x, y, x + w, y, x + w, y + h, x, y + h], g, iron, 0.5)
  }
  ellipse(c, 0, -10, 2.8, 0.85, iron, '#b3a099')
  c.restore()
  drum(c, -4, 12, 17.4, 8, gold)
  ellipse(c, 8, 0, 12.3, 17.6, gradient(c, -18, 36, gold), iron, 0.7)
  poly(c, [-8, -14, -2, -17, 6, -17, 3, -14, -5, -12], '#ea8206', '#824315')
  poly(c, [-8, -14, -3, -17.6, 5, -17.6, 1.8, -16.3, -4, -15.5], '#ffe786')
  // Recessed cooling louvers and replaceable hazard panel.
  poly(c, [-16, -6, -10, -6.5, -10, 4, -16, 4.4], gradient(c, -6, 10, steel), iron)
  for (let j = -4; j <= 2; j += 2) {
    poly(c, [-15.2, j, -10.8, j - 0.35, -11, j + 0.9, -15.2, j + 1.15], '#32161a')
    poly(c, [-15, j + 0.4, -11.2, j, -11.3, j + 0.6, -14.9, j + 0.95], '#ff7520')
  }
  poly(c, [-10, -7, 3, -8, 2, 7, -10, 7.8], gradient(c, -7, 15, gold), '#673311', 0.6)
  stripe(c, -10, -3, 12, 6)
  wear(c, -9, -11, 9, 21, 24)
  for (const y of [-5, 5]) bolt(c, -8.3, y)
  bolt(c, -4, 10, 1)
  ellipse(c, 8.5, 0, 12.3, 18, gradient(c, -18, 36, steel), iron, 0.6)
  ellipse(c, 9, 0, 11.9, 17.4, gradient(c, -18, 36, rubber), '#130f15')
  ellipse(c, 9.5, 0, 10.8, 15.9, '#30171a', gradient(c, -16, 32, steel), 0.7)
  c.save()
  c.beginPath()
  c.ellipse(9.5, 0, 10.5, 15.6, 0, 0, 2 * PI)
  c.clip()
  for (let i = 0; i < 8; i++) {
    const x = 9.6 - i * 0.78,
      r = 15 - i * 0.94
    ellipse(
      c,
      x,
      0,
      r * 0.69,
      r,
      gradient(c, -r, 2 * r, ['#2d1519', '#a74115', '#6c200a', '#411c19']),
      '#391312',
      0.6,
    )
  }
  ellipse(c, 4, 0, 14, 18, radial(c, 3, 0, 14, ['#fffed2', '#ffef73', '#ff9d00', '#ff4b00af', '#ff4b0000']))
  c.restore()
}
// Static geometry is rasterized once at a resolution suitable for the garage close-up.
const sprites = new Map<string, HTMLCanvasElement>()
function sprite(c: Context, id: string, build: (ctx: Context) => void) {
  let img = sprites.get(id)
  if (!img) {
    img = document.createElement('canvas')
    img.width = img.height = 480
    const ctx = img.getContext('2d')!
    ctx.setTransform(8, 0, 0, 8, 240, 240)
    ctx.lineJoin = 'round'
    build(ctx)
    sprites.set(id, img)
  }
  c.drawImage(img, -30, -30, 60, 60)
}
// The rotor turns in a foreshortened plane. Teeth project out of it along
// the shaft, so their bevels have depth even at steep heading angles.
function rotor(c: Context, phase: number, hot: boolean, evolution: string) {
  const reach = evolution.includes('Ram') ? 5.4 : 7.2
  for (let j = 0; j < 6; j++) {
    const a = phase + (j * PI) / 3
    c.save()
    c.translate(9, 0)
    c.scale(0.69, 1)
    c.rotate(a)
    const back = cos(a) * -3.1,
      dy = sin(a) * 3.1
    poly(
      c,
      [-5 + back, -16 + dy, 4 + back, -16 + dy, 5, -12, 1, -reach, -4, -11, -5, -16],
      gradient(c, -17, 10, ['#352e36', '#675550', '#e25d0b']),
      iron,
      0.65,
    )
    poly(
      c,
      [-5, -16, 3.8, -16.6, 5.5, -13, 1, -reach, -4.4, -10.9],
      gradient(c, -17, 10, ['#e8ddd3', '#7c7170', '#51403a', '#ff7b12']),
      iron,
      0.55,
    )
    poly(
      c,
      [-4.8, -15.8, 3.6, -16.4, 1, -reach, -3.8, -11.2],
      gradient(c, -17, 10, ['#fff8df', '#aea4a4', '#928383', '#e9c2a1']),
      '#534446',
      0.26,
    )
    poly(c, [-4.8, -15.8, 3.6, -16.4, 2.4, -15.3, -4.2, -14.9], '#fff4d8')
    poly(c, [1, -reach, 3.6, -16.4, 3.2, -13, 1.8, -reach - 0.55], hot ? '#fff699' : '#ffe6c1')
    poly(c, [-3.8, -11.2, 1, -reach, 3.4, -reach - 3, 1, -reach + 0.4], '#ff8b0d')
    bolt(c, -0.45, -13.6, 1.13)
    c.restore()
  }
}
function aura(c: Context, x: number, y: number, r: number, col: string) {
  ellipse(c, x, y, r, r, radial(c, x, y, r, [col + 'cd', col + '6a', col + '00']))
}
// Keep the cutter continuous when boost engages midway through a revolution.
const rotations = new WeakMap<Context, { time: number; phase: number }>()
function phaseAt(c: Context, time: number, speed: number) {
  const last = rotations.get(c)
  const phase =
    last && time >= last.time ? (last.phase + (time - last.time) * speed) % (2 * PI) : time * speed
  rotations.set(c, { time, phase })
  return phase
}
function vortex(c: Context, time: number) {
  for (let i = 0; i < 3; i++) {
    const u = (i / 3 + time * 1.3) % 1
    c.globalAlpha = 1 - u
    c.beginPath()
    c.ellipse(12 + u * 18, 0, 5 + u * 4, 11 + u * 8, 0, 0, 2 * PI)
    c.strokeStyle = '#5af8ff'
    c.lineWidth = 0.9
    c.stroke()
  }
}
// Axis through the teeth, projected onto the inclined face of the steel bearing.
function cuttingRing(c: Context, head: HTMLCanvasElement, phase: number, heat: number) {
  c.save()
  c.translate(13.7, 0.1)
  c.scale(10.95, 19.5)
  c.beginPath()
  c.arc(0, 0, 1, 0, PI * 2)
  c.clip()
  c.save()
  c.rotate(phase)
  c.drawImage(head, -45.7 / 10.95, -29.1 / 19.5, 58 / 10.95, 51 / 19.5)
  c.restore()
  // Keep the furnace and the specular key light fixed relative to the casing.
  const gleam = c.createLinearGradient(0, -1, 0, 1)
  gleam.addColorStop(0, '#ffecbd47')
  gleam.addColorStop(0.33, '#ffeabd00')
  gleam.addColorStop(1, '#280f1655')
  c.fillStyle = gleam
  c.fillRect(-1, -1, 2, 2)
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = 0.6 + heat * 0.35
  aura(c, -0.12, 0.04, 0.57 + heat * 0.27, '#ff4e07')
  c.restore()
}

function exhaust(c: Context, pressure: number, time: number) {
  const reach = 10 + pressure * 39
  c.save()
  c.translate(-20, 0)
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = 0.28 + pressure * 0.5
  aura(c, 0, 0, 7 + 9 * pressure, '#ff5707')
  if (pressure > 0.06) {
    const jet = c.createLinearGradient(0, 0, -reach, 0)
    jet.addColorStop(0, '#ffedb9')
    jet.addColorStop(0.34, '#ff7b12aa')
    jet.addColorStop(1, '#ff4c0000')
    for (let i = 0; i < 5; i++) {
      const y = (i - 2) * 1.8
      const x = -reach * (0.78 + 0.22 * sin(time * 57 + i * 7))
      poly(c, [1, y - 2, x, y * 1.6 + sin(i + time * 29) * 2, 1, y + 2], jet)
    }
  }
  c.restore()
}

function heavyRig(
  c: Context,
  points: Point[],
  time: number,
  hot: boolean,
  size: number,
  evolution: string,
  rig: number,
  finishes: string[],
  drive?: Drive,
  reduce = false,
) {
  const tx = c.getTransform()
  const scalePixels = size * Math.hypot(tx.a, tx.b)
  const detail = scalePixels < 1.38 ? 1 : scalePixels < 2.8 ? 2 : scalePixels < 5 ? 4 : 6
  const head = part('cutter', detail * 74),
    jacket = part('jacket', detail * 40),
    engine = part('engine', detail * 40),
    tail = part('nozzle', detail * 54)
  if (!head || !jacket || !engine || !tail || points.length < 4) return false
  const n = points.length - 1,
    count = Math.max(2, Math.round((n - 3) / 2))
  const phase = reduce ? 0 : (drive?.spin ?? time * 1.5)
  const pressure = drive?.pressure ?? (hot ? 1 : 0)
  const heat = Math.min(1, pressure + (drive?.load ?? 0) * 0.6)
  const accent = ['', '#c2dbef', '#57deff', '#ff6934', '#50efac', '#ae9aff', '#ff4212', '#599eff'][rig]
  c.save()
  c.lineCap = c.lineJoin = 'round'
  c.beginPath()
  for (const p of points) c.lineTo(p.x, p.y)
  c.strokeStyle = '#130f13'
  c.lineWidth = 24 * size
  c.stroke()
  c.strokeStyle = '#67554b'
  c.lineWidth = 20 * size
  c.stroke()
  c.strokeStyle = '#1d1b20'
  c.lineWidth = 16 * size
  c.stroke()
  // Each heavy drum spans two spine samples. Interpolate the mounting points
  // so adding an odd segment lengthens the assembly without leaving a gap.
  for (let mount = 2 * count; mount >= 0; mount--) {
    // Draw half-step bellows behind all armor.
    const coupling = mount > count
    const i = coupling ? mount - count - 0.5 : mount
    const u = 3 + (i * (n - 3)) / count,
      j = Math.floor(u),
      f = u - j
    const a = points[j],
      b = points[Math.min(n, j + 1)]
    const front = points[j - 1],
      rear = points[Math.min(n, j + 1)]
    const angle = atan2(front.y - rear.y, front.x - rear.x)
    const last = i === count,
      vent = i % 2 === 0
    const scale = size * (1 - 0.12 * (i / count) ** 2)
    const width = last ? 42 : Math.min(31, ((n - 3) * 13) / count + 2)
    c.save()
    c.translate(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f)
    c.rotate(angle)
    c.scale(size, cos(angle) < 0 ? -scale : scale)
    if (coupling) {
      sprite(c, 'bellows', (ctx) => {
        for (let k = -2; k <= 2; k++) drum(ctx, k * 2.7 - 1.3, 2.7, 13.3, 1.3, rubber)
      })
      c.restore()
      continue
    }
    if (!reduce) c.translate(drive?.offset(j) ?? 0, 0)
    if (last) exhaust(c, pressure, reduce ? 0 : time)
    c.drawImage(last ? tail : vent ? engine : jacket, -width / 2, -16, width, 32)
    if (!last) {
      // Polished piston spans the inside of the flexible coupling.
      for (const side of [-1, 1]) {
        const y = side * 9.5
        c.fillStyle = '#231e1f'
        c.fillRect(width * 0.38, y - 1.6, 6, 3.2)
        c.fillStyle = '#c9a776'
        c.fillRect(width * 0.38, y - 1, 5.7, 0.8)
      }
    }
    const trim = last ? finishes[2] : finishes[1] || accent
    if (trim) {
      c.fillStyle = trim
      c.fillRect(last ? -10 : width * 0.3, -8, 1.3, 16)
    }
    if (
      !last &&
      (rig === 1 ||
        rig === 2 ||
        finishes[4] ||
        evolution.includes('Predator') ||
        evolution.includes('Excavator'))
    ) {
      const blade = rig === 2 || evolution.includes('Predator')
      poly(c, [-8, -14, -9, blade ? -21 : -17, 6, -17, 9, -14], gradient(c, -20, 7, steel), iron, 0.6)
      c.fillStyle = finishes[4] || accent || '#ffc56a'
      c.fillRect(-7, -16.6, 12, 0.9)
    }
    // Each growth milestone fits the extra spine joints with paired fins.
    if (!last && n >= 9 && (vent || n >= 11)) {
      for (const sign of [-1, 1]) {
        c.save()
        c.scale(1, sign)
        const height = n >= 11 ? 23 : 18
        poly(c, [-12, -11, -16, -height, 0, -height + 3, 8, -11], gradient(c, -height, 10, steel), iron, 1.3)
        poly(c, [-11, -13, -13, -height + 2, 0, -height + 5, 4, -13], accent || '#ffbd35', iron, 0.8)
        c.restore()
      }
    }
    if (!last && vent) {
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = 0.26 + 0.55 * heat
      aura(c, -1, 0, 7 + heat * 6, evolution.includes('Quake') ? '#68ceff' : '#ff660a')
    }
    c.restore()
  }
  const p = points[0],
    next = points[1]
  const angle = atan2(p.y - next.y, p.x - next.x)
  c.translate(p.x, p.y)
  c.rotate(angle)
  c.scale(size, cos(angle) < 0 ? -size : size)
  if (!reduce) c.translate(drive?.offset(0) ?? 0, 0.23 * sin(phase * 6))
  c.drawImage(head, -32, -29, 58, 51)
  cuttingRing(c, head, phase, heat)
  if (finishes[0] || accent) {
    c.fillStyle = finishes[0] || accent
    c.fillRect(-21, -10, 1.65, 19)
  }
  if (evolution.includes('Ram')) {
    for (const sign of [-1, 1])
      poly(c, [3, 15 * sign, 23, 19 * sign, 5, 20 * sign], gradient(c, -19, 38, steel), iron, 0.6)
  }
  c.globalCompositeOperation = 'lighter'
  for (const sign of [-1, 1]) {
    ellipse(c, -7, sign * 14, 2, 0.75, '#ffdb93')
    aura(c, -7, sign * 14, 6, '#ff9023')
  }
  aura(c, 12, 0, 7 + heat * 12, '#ff5b0d')
  if (evolution.includes('Vortex')) vortex(c, time)
  c.restore()
  return true
}

export function drawWorm(
  c: Context,
  points: Point[],
  time: number,
  boost: boolean,
  frenzy: boolean,
  size: number,
  evolution: string,
  rig = 0,
  finishes: string[] = [],
  drive?: Drive,
  reduce = false,
): void {
  if (!points.length) return
  if (heavyRig(c, points, time, boost || frenzy, size, evolution, rig, finishes, drive, reduce)) return
  const p = points[0],
    next = points[1] ?? { x: p.x - 1, y: p.y }
  const angle = atan2(p.y - next.y, p.x - next.x)
  c.save()
  c.lineCap = c.lineJoin = 'round'
  c.beginPath()
  for (const q of points) c.lineTo(q.x, q.y)
  c.strokeStyle = iron
  c.lineWidth = 16 * size
  c.stroke()
  const hot = boost || frenzy
  for (let i = points.length - 1; i > 0; i--) {
    const q = points[i],
      prev = points[i - 1],
      rear = points[i + 1] ?? q
    const a = atan2(prev.y - rear.y, prev.x - rear.x)
    const r = size * Math.min(1, 0.7 + (points.length - i) * 0.075)
    c.save()
    c.translate(q.x, q.y)
    c.rotate(a)
    c.scale(r, cos(a) < 0 ? -r : r)
    const marked = i % 3 === 0
    sprite(c, marked ? 'stripe' : 'shell', (ctx) => sleeve(ctx, marked))
    if (i % 3 === 2) {
      drum(c, -5, 9, 12.4, 1.4, steel)
      poly(c, [-6, -6, 2, -6, 3, -4, 3, 5, -6, 6], rubber[2], iron, 0.65)
      for (let j = 0; j < 3; j++) {
        c.fillStyle = hot ? '#ffbb35' : '#88eeff'
        c.fillRect(-5 + j * 2.7, -3, 1.45, 6)
      }
    }
    if (i === points.length - 1) {
      drum(c, -13, 7, 9, 1.4, steel)
      drum(c, -17, 5, 7, 1.3, rubber)
      c.fillStyle = hot ? '#fffcad' : '#ff7510'
      c.fillRect(-18, -5, 2, 10)
      if (hot) {
        const length = 32 + 6 * sin(65 * time)
        poly(c, [-17, -6, -17, 6, -length - 15, 0], '#ff61109c')
        poly(c, [-17, -4, -17, 4, -length, 0], '#fff0a2')
        aura(c, -20, 0, 17, '#ff6300')
      }
    }
    if (rig || evolution.includes('Predator') || evolution.includes('Excavator')) {
      const tint = ['#ff842f', '#dceaf8', '#38dafc', '#ff4c29', '#56ebbd', '#bea3ff', '#ff632b', '#65aaff'][
        rig
      ]
      c.fillStyle = tint
      c.fillRect(-3, -8, 2, 16)
      if (rig === 2 || evolution.includes('Predator')) poly(c, [-6, -8, -10, -15, 4, -9], tint, iron, 1)
      if (rig === 1 || evolution.includes('Excavator'))
        poly(c, [-6, -8, -5, -12, 3, -12, 5, -8], tint, iron, 0.8)
    }
    if (finishes[1]) {
      c.fillStyle = finishes[1]
      c.fillRect(2, -8, 1.5, 16)
    }
    if (finishes[4] && marked) poly(c, [-6, -8, -4, -12, 4, -12, 6, -8], finishes[4], iron, 1)
    if (finishes[2] && i >= points.length - 2) {
      c.fillStyle = finishes[2]
      c.fillRect(-6, -5, 3, 10)
      aura(c, -6, 0, hot ? 13 : 7, finishes[2])
    }
    if (hot || evolution.includes('Quake')) {
      c.fillStyle = frenzy ? '#fff690' : '#ff7510'
      c.fillRect(-7, -6, 1.25, 12)
      aura(c, -6, 0, 8, '#ff7600')
    }
    c.restore()
  }
  c.translate(p.x, p.y)
  c.rotate(angle)
  c.scale(size, cos(angle) < 0 ? -size : size)
  c.scale(1.17, 1.17)
  sprite(c, 'head', head)
  if (finishes[0]) {
    poly(c, [-9, -12, -4, -15, 2, -14, 0, -10, -9, -8], finishes[0], iron, 1)
    poly(c, [-9, 12, -4, 15, 2, 14, 0, 10, -9, 8], finishes[0], iron, 1)
  }
  for (const side of [-1, 1]) {
    poly(c, [-10, side * 10, -7, side * 15, 1, side * 16, -1, side * 11], steel[4], iron, 0.6)
    ellipse(c, -4, side * 13, 2.4, 1.3, '#fffcdb', iron, 0.5)
    aura(c, -4, side * 13, 5, '#ffce67')
  }
  const speed = frenzy ? 9 : boost ? 6 : 2.2
  rotor(c, phaseAt(c, time, speed), hot, evolution)
  c.globalCompositeOperation = 'lighter'
  aura(c, 5, 0, (hot ? 17 : 8) + sin(time * 8) * 1.5, '#ff6500')
  if (hot) {
    aura(c, -13, 0, 9, '#ff5800')
    aura(c, -13, -23, 6, '#ff9700')
  }
  if (evolution.includes('Vortex')) vortex(c, time)
  c.restore()
}
