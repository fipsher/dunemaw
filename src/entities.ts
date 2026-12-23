import { layerAt } from './depth.ts'
import type { Entity, Kind } from './world'

type C = CanvasRenderingContext2D
type Paint = string | CanvasGradient
const { PI, sin, cos, abs } = Math
const ink = '#291f29',
  white = '#fff9e6',
  brown = '#533426'
const armor = ['#d3d4c7', '#878790', '#4b4c58', '#313039']
const yellow = ['#ffe778', '#ffb627', '#db650b']
const red = ['#ff8360', '#e73a25', '#8a1923']
const glass = ['#caefff', '#6bbed5', '#204459']
function grad(c: C, y: number, h: number, colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}
function fill(c: C, f: Paint, s?: Paint, w = 0.8) {
  c.fillStyle = f
  c.fill()
  if (s) {
    c.strokeStyle = s
    c.lineWidth = w
    c.stroke()
  }
}
function poly(c: C, p: number[], f: Paint, s?: Paint, w?: number) {
  c.beginPath()
  c.moveTo(p[0], p[1])
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
  c.closePath()
  fill(c, f, s, w)
}
function box(c: C, x: number, y: number, w: number, h: number, r: number, f: Paint, s?: Paint) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  fill(c, f, s)
}
function oval(c: C, x: number, y: number, a: number, b: number, f: Paint, s?: Paint, w?: number) {
  c.beginPath()
  c.ellipse(x, y, a, b, 0, 0, 2 * PI)
  fill(c, f, s, w)
}
function glow(c: C, x: number, y: number, r: number, col: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, col + 'bc')
  g.addColorStop(1, col + '00')
  oval(c, x, y, r, r, g)
}
function shadow(c: C, x: number, y: number, r: number) {
  oval(c, x, y, r, r * 0.18, '#45191638')
  oval(c, x, y, r * 0.72, r * 0.11, '#3b15184a')
}
function goat(c: C, t: number, v: number) {
  const alert = v > 25,
    moving = v > 1
  const stride = moving ? sin(t * 12) : 0
  shadow(c, 0, 10.6, 11)

  c.translate(0, moving ? -0.6 - abs(stride) * 2 : 0.1 * sin(t * 4))
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      c.save()
      c.translate(i * 5 + j * 0.75, 3)
      c.rotate(stride * (j < 0 ? 0.48 : -0.54) * i - 0.1 * i)
      poly(c, [-1.3, -1, 1, -1, 0.55, 7, -0.9, 7, -1.6, 3], j < 0 ? '#ab8062' : white, brown, 0.65)
      box(c, -1.1, 5.9, 2.1, 1.9, 0.4, brown)
      c.restore()
    }
  poly(c, [-6, 0, -12, -6, -8, -6, -4, -3], white, brown)
  oval(c, -1, 0.1, 8.5, 5.3, grad(c, -5, 10, [white, '#fff6db', '#dba375']), brown)
  poly(c, [-8, -1, -5, -4, 1, -4, -3, -1, -6, 0], '#fff')
  c.translate(6, -4 + (moving ? sin(t * 12) * 0.5 : sin(t * 3) * 0.65))
  c.rotate(alert ? -0.13 : 0.08 * cos(t * 3))
  poly(c, [-4, 7, -4, -1, 3, -2, 3, 5, 1, 7, -1, 5], '#ffeecc')
  poly(c, [2, -3, 1, -10, -3, -12, -1, -9, -1, -4], '#a47750', brown)
  c.beginPath()
  c.moveTo(-4, -2)
  c.quadraticCurveTo(-4, -10, -11, -10)
  c.quadraticCurveTo(-4, -14, -0.6, -4)
  c.closePath()
  fill(c, '#e2af6e', brown)
  poly(c, [-8, -10, -4, -9, -2, -5, -5, -9], '#fff1c1')
  poly(c, [2, 4, 4, 4, 2, 9, 1, 7, 0, 8, 0, 5], '#e1ba90', brown, 0.6)
  oval(c, 0, 0, 5.5, 5.3, grad(c, -5, 10, ['#fff', '#fff5dc', '#f3c798']), brown)
  poly(c, [-4, -2, -9, -3, -8, 0, -5, 1, -3, 0], '#ffe4b9', brown, 0.65)
  poly(c, [-4, -1, -8, -2, -6, 0], '#e78562')
  if (alert) oval(c, 4.7, 4.5, 2.2, 2.4, '#792e2f', brown)
  oval(c, 4, 2.2, 3.8, 2.3, '#ffdbb3', brown, 0.6)
  oval(c, 6.6, 1.7, 1.35, 0.95, '#944331')
  oval(c, 1.8, -1.4, 2.5, 2.8, '#fff', brown, 0.55)
  oval(c, 2.6, -1.3, 1.15, 1.65, ink)
  oval(c, 2.8, -2, 0.42, 0.42, white)
  if (alert) poly(c, [3, -6, 4, -9, 6, -8], white, brown, 0.4)
}
function bird(c: C, t: number) {
  const wing = sin(t * 12)
  poly(c, [-4, 0, -12, -3, -10, 2, -3, 3], '#503741', ink)
  oval(c, 0, 0, 7, 4.6, grad(c, -4, 8, ['#974b30', '#633940', '#efd1a1']), ink)
  oval(c, 5, -2, 4.6, 4.2, white, brown)
  poly(c, [8, -3, 13, -1, 8, 1], '#ffaf11', brown)
  oval(c, 6, -2.5, 1, 1.3, ink)
  poly(c, [2, 0, -3, wing * 10, -10, wing * 13, -9, wing * 8, -11, wing * 8, -6, 2], '#764439', ink)
  poly(c, [1, 0, -6, wing * 6, -9, wing * 11, -3, wing * 8], '#bc744b')
}
function beetle(c: C, t: number) {
  shadow(c, 0, 6, 10)
  for (const i of [-1, 1])
    for (let n = -1; n <= 1; n++) {
      const x = n * 5 + sin(t * 12 + n) * 2
      poly(
        c,
        [n * 4, 2 * i, x + 1, 8 * i, x + 3, 9 * i, x, 9 * i, n * 4 - 2, 2 * i],
        '#46252a',
        '#e29542',
        0.4,
      )
    }
  oval(c, 6, 0, 4.6, 4.6, ink, '#efaa56')
  oval(c, 7, -1, 1.25, 1.25, '#fffeb3')
  oval(c, -2, 0, 8, 6, grad(c, -6, 12, ['#fcff9a', '#add834', '#54871c', '#28451e']), ink)
  poly(c, [-9, -1, 4, 0, 5, 1, -8, 0], '#415d19')
  for (const i of [-1, 1]) oval(c, -3, 3 * i, 1.65, 1.2, '#345026')
  oval(c, 1, -3.3, 2, 0.8, '#fcffb9')
}
function wheel(c: C, x: number, y: number, r: number) {
  oval(c, x, y, r, r, '#38303a', '#1a151e', 1.25)
  oval(c, x, y, r * 0.63, r * 0.63, grad(c, y - r * 0.6, r * 1.2, armor), ink)
  oval(c, x, y, r * 0.25, r * 0.25, ink)
}
function truck(c: C) {
  shadow(c, 0, 18, 24)
  box(c, -20, 7, 41, 5, 1, grad(c, 7, 5, armor), ink)
  poly(c, [3, 7, 3, -10, 14, -10, 20, 1, 22, 1, 22, 9, 4, 9], grad(c, -10, 19, yellow), ink)
  poly(c, [6, -8, 13, -8, 17, -1, 6, -1], grad(c, -8, 7, glass), ink)
  box(c, 5, 1, 4, 1, 0, ink)
  box(c, 18, 3, 4, 3, 0.5, white, ink)
  poly(c, [-23, -10, 1, -10, -2, 6, -18, 6], grad(c, -10, 16, yellow), ink, 1)
  for (let j = 0; j < 4; j++)
    poly(c, [-21 + j * 5, -8, -19 + j * 5, -8, -16 + j * 5, 4, -18 + j * 5, 4], '#8c4b14')
  box(c, -24, -12, 28, 4, 1, grad(c, -12, 4, yellow), ink)
  for (const x of [-14, -3, 13]) wheel(c, x, 13, 5.4)
}
function train(c: C) {
  box(c, -28, 6, 56, 4, 1, ink)
  box(c, -24, -14, 48, 27, 5, grad(c, -14, 27, ['#fffbea', '#b9bec5', '#77636b']), ink)
  box(c, -24, 3, 48, 7, 0, grad(c, 3, 7, red))
  for (let i = 0; i < 5; i++) box(c, -21 + i * 9, -9, 7, 9, 1, grad(c, -9, 9, glass), ink)
  for (const x of [-15, 15]) wheel(c, x, 14, 4)
  box(c, 20, 5, 3, 3, 1, white)
}
function factory(c: C) {
  shadow(c, 0, 37, 43)
  for (let j = 0; j < 2; j++) {
    const x = j * 18 - 33,
      y = -48 + j * 13
    box(c, x, y, 12, 56, 0, grad(c, y, 56, ['#fff2cb', '#cc9572', '#78564c']), ink)
    for (let i = 0; i < 3; i++) box(c, x, y + i * 13, 12, 6, 0, '#c73b27')
    box(c, x - 1, y - 2, 14, 4, 0.5, '#534048', ink)
  }
  box(c, -38, -2, 76, 39, 1, grad(c, -2, 39, armor), ink)
  for (let x = -38; x < 36; x += 25) {
    poly(c, [x, -2, x, -21, x + 25, -2], grad(c, -22, 20, red), ink)
    box(c, x + 3, 2, 19, 9, 0.5, grad(c, 2, 9, glass), ink)
    box(c, x + 11, 2, 2, 9, 0, ink)
    box(c, x + 3, 15, 19, 22, 0, '#393339', ink)
    for (let j = 0; j < 5; j++) box(c, x + 4, 16 + j * 4, 17, 2, 0, '#797779')
  }
}
function tank(c: C) {
  shadow(c, 0, 19, 24)
  box(c, -22, 6, 43, 13, 6, ink)
  for (let i = 0; i < 4; i++) wheel(c, -15 + i * 10, 12.5, 4.7)
  const paint = grad(c, -12, 20, ['#dee4a7', '#7f925a', '#444a40'])
  poly(c, [-23, 7, -18, -2, 16, -2, 22, 7], paint, ink)
  box(c, 3, -10, 25, 4, 1, '#646553', ink)
  box(c, 24, -11, 6, 6, 0.5, '#565051', ink)
  box(c, -13, -13, 23, 12, 4, paint, ink)
  box(c, -8, -10, 11, 3, 1, '#fd4b3b', ink)
  box(c, -20, 4, 39, 2, 0, '#b6b46e')
}
function heli(c: C, t: number) {
  poly(c, [-3, 4, -25, -2, -29, -10, -25, -11, -20, -6, 0, -4], grad(c, -9, 13, armor), ink)
  box(c, -3, -14, 3, 9, 1, ink)
  const blade = 25 * Math.abs(sin(t * 28))
  box(c, -blade, -14, 2 * blade, 1.8, 0.5, ink)
  oval(c, 0, -13, 25, 2, '#52444430')
  oval(c, 1, 0, 16, 10, grad(c, -10, 20, armor), ink)
  poly(c, [2, -9, 9, -8, 15, -3, 17, 1, 2, 1], grad(c, -9, 10, glass), ink)
  box(c, -10, -3, 8, 6, 1, '#c13623', ink)
  for (const x of [-6, 6]) box(c, x, 8, 1.5, 5, 0, ink)
  box(c, -11, 12, 25, 2, 1, ink)
  c.translate(-25, -5)
  c.rotate(t * 22)
  box(c, -1, -6, 2, 12, 1, ink)
}
function rock(c: C) {
  poly(c, [-33, -8, -21, -28, 6, -34, 29, -17, 33, 10, 15, 32, -14, 31, -31, 17], '#5f5053', '#37232a', 1.5)
  poly(c, [-33, -8, -21, -28, 6, -34, 29, -17, 3, -11, -18, -8], '#a69489')
  poly(c, [-18, -8, 3, -11, 29, -17, 17, 7, -4, 18, -20, 11], '#7a6967')
  poly(c, [-33, -8, -18, -8, -20, 11, -31, 17], '#84716b')
  poly(c, [-20, 11, -4, 18, 17, 7, 33, 10, 15, 32, -14, 31], '#493843')
  poly(c, [15, 32, -4, 18, 17, 7], '#564451')
  poly(c, [-21, -28, 6, -34, -6, -29, -29, -14], '#dec1a9')
  poly(c, [-12, -21, -4, -15, -7, -9, 4, -3, -5, -11, -2, -15], '#392e39')
  c.save()
  c.globalCompositeOperation = 'source-atop'
  for (let i = 0; i < 650; i++) {
    const x = 34 * sin(i * 73.42),
      y = 34 * cos(i * 63.53),
      r = 0.3 + (i % 17) * 0.085
    c.fillStyle = i % 2 ? '#32203438' : '#fff0c628'
    c.fillRect(x, y, r * 1.8, r)
  }
  c.restore()
}
function barrel(c: C) {
  shadow(c, 0, 11, 11)
  box(c, -8, -10, 16, 21, 2, grad(c, -10, 21, red), ink)
  for (const y of [-10, -5, 5, 9]) box(c, -9, y, 18, 2, 0.5, grad(c, y, 2, armor), ink)
  poly(c, [0, -3, 4, 1, 0, 5, -4, 1], '#ffde5d', ink)
}
function cell(c: C) {
  box(c, -4, -12, 8, 4, 1, white, ink)
  box(c, -8, -9, 16, 20, 2, grad(c, -9, 20, armor), ink)
  box(c, -6, -7, 12, 16, 1, grad(c, -7, 16, ['#83ff99', '#11c86a', '#088651']), ink)
  poly(c, [2, -7, -5, 2, -1, 2, -2, 9, 5, -1, 1, -1], white, ink, 0.55)
}
function gem(c: C) {
  poly(c, [-10, -3, -5, -9, 5, -9, 10, -3, 0, 10], '#24efe4', '#064060', 1.2)
  poly(c, [-10, -3, 10, -3, 0, 10], '#028fc8')
  poly(c, [-4, -3, 4, -3, 0, 10], '#42f7fb')
  poly(c, [-10, -3, -5, -9, -2, -9, -4, -3], white)
  poly(c, [4, -3, 5, -9, 10, -3], '#05adb8')
}
function mine(c: C, t: number) {
  for (let i = 0; i < 8; i++) {
    c.rotate(PI / 4)
    poly(c, [-3, -7, 0, -13, 3, -7], '#e8583a', ink)
  }
  oval(c, 0, 0, 9, 9, grad(c, -9, 18, armor), ink)
  oval(c, 0, 0, 7, 7, '#88102a', ink)
  glow(c, 0, 0, 13 + sin(t * 9) * 5, '#ff1822')
  box(c, -1.2, -5, 2.4, 6.6, 0.5, white)
  oval(c, 0, 4, 1.3, 1.3, white)
}
function mole(c: C, t: number, hp: number) {
  box(c, -29, -16, 38, 32, 5, grad(c, -16, 32, armor), ink)
  for (let j = 0; j < 2; j++) {
    box(c, -26, j * 34 - 23, 36, 12, 4, grad(c, j * 34 - 23, 12, red), ink)
    for (let i = 0; i < 5; i++) box(c, -24 + i * 7, j * 34 - 21, 3, 8, 1, ink)
  }
  box(c, -22, -6, 20, 12, 1, ink)
  for (let i = 0; i < hp; i++) box(c, -20 + i * 6, -4, 4, 8, 1, '#ff4028')
  for (let i = 0; i < 5; i++) {
    const x = i * 6,
      r = 21 - i * 4
    poly(c, [x, -r, x + 9, -r + 4, x + 9, r - 4, x, r], grad(c, -r, 2 * r, armor), ink)
    box(c, x, cos(t * 20 + i) * r * 0.55 - 1, 5, 2, 1, '#ff7543')
  }
}
function cacheBox(c: C) {
  box(c, -15, -11, 30, 22, 3, grad(c, -11, 22, ['#fff4bf', '#eaaa4d', '#713516']), ink)
  box(c, -13, -9, 26, 18, 2, grad(c, -9, 18, armor), ink)
  for (const x of [-11, 7]) box(c, x, -10, 4, 20, 0.5, grad(c, -10, 20, yellow), brown)
  box(c, -7, -5, 14, 10, 2, ink, '#efca7f')
  poly(c, [-4, 0, 0, -4, 4, 0, 0, 4], '#5bfffa')
}
function vent(c: C, t: number, warn: number) {
  glow(c, 0, -2, 31 + warn * 24, '#fe4e16')
  for (let i = 0; i < 7; i++) {
    const p = (t * 1.6 + i * 0.14) % 1
    oval(c, sin(i * 12) * 10 * p, -6 - p * (16 + 32 * warn), 1 - p * 0.7, 2 - p, '#ffb937')
  }
  poly(
    c,
    [-19, 10, -10, -9, 8, -11, 19, 10, 10, 15, -9, 15],
    grad(c, -9, 24, ['#a04426', '#55222f', '#28131c']),
    ink,
  )
  for (let i = -1; i <= 1; i++)
    poly(c, [i * 6 - 1, -9, i * 8, 3, i * 9 + 2, 9, i * 9 - 2, 6, i * 8 - 3, 0], '#ec4d19')
  oval(c, 0, -9, 10, 4, '#ff7626', '#ffcc4c')
  oval(c, 0, -10, 8, 2, '#fff5b4')
}
function guardian(c: C, t: number, hp: number) {
  glow(c, 0, 0, 47, '#d33aff')
  for (let i = 0; i < 10; i++) {
    c.rotate(PI / 5)
    poly(c, [-6, -28, 3, -28, 5, -36, -3, -33], '#8138ac', '#ffaefa')
  }
  mole(c, t, hp)
  box(c, -25, -7, 34, 14, 3, '#211634', '#bd5bed')
  for (let i = 0; i < hp; i++) box(c, -22 + i * 6, -4, 4, 8, 1, '#ff89ff')
}
const cached = new Map<Kind, HTMLCanvasElement>()
function stamp(c: C, k: Kind, draw: (ctx: C) => void) {
  let img = cached.get(k)
  const r = k === 'factory' ? 54 : k === 'rock' ? 36 : 30
  if (!img) {
    img = document.createElement('canvas')
    img.width = img.height = r * 8
    const ctx = img.getContext('2d')!
    ctx.setTransform(4, 0, 0, 4, r * 4, r * 4)
    ctx.lineJoin = 'round'
    draw(ctx)
    cached.set(k, img)
  }
  c.drawImage(img, -r, -r, r * 2, r * 2)
}
export function drawEntity(c: C, e: Entity, t: number): void {
  if (e.dead) return
  const k = e.kind,
    v = e.vx ?? 0,
    phase = e.phase ?? 0
  c.save()
  c.translate(e.x, e.y)
  c.lineJoin = 'round'
  if (k === 'tank' || k === 'train' || k === 'heli' || k === 'factory') {
    const scale = e.r / { tank: 20, train: 21, heli: 19, factory: 38 }[k]
    c.scale(scale, scale)
  }
  if (k === 'mole' || k === 'shot') c.rotate(Math.atan2(e.vy ?? 0, v))
  else if (v < -0.05) c.scale(-1, 1)
  switch (k) {
    case 'goat':
      c.translate(0, 10)
      const scale = 0.94 + 0.12 * cos(phase)
      c.scale(scale, scale)
      c.translate(0, -10)
      goat(c, t + phase, abs(v))
      break
    case 'bird':
      bird(c, t + phase)
      break
    case 'bug':
      beetle(c, t + phase)
      break
    case 'battery':
    case 'crystal':
      c.translate(0, 1.6 * sin(t * 3 + phase))
      glow(c, 0, 0, 18 + sin(t * 4 + phase) * 3, k === 'battery' ? '#38e777' : '#16dcff')
      stamp(c, k, k === 'battery' ? cell : gem)
      break
    case 'truck':
      stamp(c, k, truck)
      glow(c, 19, 4, 7, '#ffecac')
      if (sin(t * 9 + phase) > 0.15) {
        box(c, 6, -13, 4, 3, 1, '#ffb024')
        glow(c, 8, -12, 8, '#ff961c')
      }
      break
    case 'tank':
      stamp(c, k, tank)
      break
    case 'train':
      stamp(c, k, train)
      break
    case 'vent':
      vent(c, t + phase, e.warn ?? 0)
      break
    case 'cache':
      glow(c, 0, 0, 29 + sin(t * 3) * 5, '#ffcc34')
      stamp(c, k, cacheBox)
      break
    case 'mine':
      if (e.warn) glow(c, 0, 0, 20 + e.warn * 28, '#ff2821')
      mine(c, t)
      break
    case 'barrel':
      stamp(c, k, barrel)
      break
    case 'rock':
      oval(c, 1, 4, e.r * 1.08, e.r * 1.03, '#1709146e')
      c.rotate(phase)
      c.scale(e.r / 34, e.r / 34)
      stamp(c, k, rock)
      if (layerAt(e.y) >= 3) {
        const ore = ['', '', '', '#ffc270', '#aba1bd', '#56d9ff', '#ff8239', '#ffde81', '#cb8cff'][
          layerAt(e.y)
        ]
        poly(c, [-29, -15, -11, -6, -2, -12, 7, 0, 24, 4, 30, 17, 21, 8, 4, 4, -4, -7, -12, -2], ore)
      }
      break
    case 'factory':
      stamp(c, k, factory)
      break
    case 'heli':
      heli(c, t)
      break
    case 'mole':
      if (e.guardian) {
        c.scale(e.r / 33, e.r / 33)
        guardian(c, t, e.hp)
      } else mole(c, t, e.hp)
      break
    case 'shot':
      poly(c, [-19, 0, -3, -4, -3, 4], '#ff6118')
      glow(c, 0, 0, 13, '#ff1200')
      oval(c, 0, 0, 5, 4, '#fff78a', '#e5210e', 1.4)
      break
  }
  c.restore()
}
