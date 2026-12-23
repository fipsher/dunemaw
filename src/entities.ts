import { digging } from './dig.ts'
import { drawFauna } from './fauna.ts'
import { footing, species, giant, anatomy, type Frontier } from './frontier.ts'
import { gait, foot, type Pose } from './gait.ts'
import { sprite } from './atlas.ts'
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
function ibex(c: C, t: number, p: Pose, img: HTMLCanvasElement) {
  const pace = p.phase,
    stride = p.effort
  const lift = stride * Math.max(0, -cos(2 * pace)) * 1.6
  shadow(c, 0, 10.6, 13 - lift)
  c.lineCap = 'round'
  c.translate(0, -lift)
  // Forelimbs flex backwards at the wrist, rear hocks fold in the opposite direction.
  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      const cycle = pace + (side < 0 ? PI : 0) + (end < 0 ? 2.45 : 0)
      const hip = end === 1 ? 2 + side : -7.7 + side
      const step = foot(cycle, 19, 3.4)
      const hoof = hip + end * 0.8 + step.x * stride
      const ground = 10.6 + lift - step.lift * stride
      const knee = (hip + hoof) * 0.5 - end * (1.1 + stride * Math.max(0, cos(cycle)) * 0.9)
      const coat = side > 0 ? '#ab7648' : '#63412c'
      poly(
        c,
        [hip - 1.6, 0.5, hip + 1.8, 0.5, knee + 1, 6, hoof + 0.48, ground, hoof - 0.55, ground, knee - 1, 6],
        coat,
        '#372218',
        0.37,
      )
      poly(
        c,
        [hip + 1.3, 1, knee + 0.85, 6, hoof + 0.4, ground, knee + 0.2, 6],
        side > 0 ? '#f0c894' : '#945b39',
      )
      poly(
        c,
        [
          hoof - 0.78,
          ground - 0.85,
          hoof + 0.55,
          ground - 1,
          hoof + 1.5,
          ground + 0.45,
          hoof - 0.8,
          ground + 0.45,
        ],
        ink,
      )
    }
  c.rotate(0.035 * sin(pace) * stride + 0.008 * sin(t * 2.2))
  c.drawImage(img, 0, 0, img.width, img.height * 0.68, -13, -16.5, 26, 19.04)
}
function eagle(c: C, t: number, img: HTMLCanvasElement) {
  // The wrist leads the outer primaries. Periodic glides break the wingbeat.
  const phase = t * 9,
    flap = Math.min(1, Math.max(0, 0.8 + sin(t * 1.6)))
  function wing(far: boolean) {
    const elbow = -2 - (4 + flap * sin(phase) * 5) * (far ? 0.63 : 1)
    const tip = elbow - 2 - sin(phase - 0.65) * flap * 7
    const x = far ? 4 : -3
    const color = far ? '#433231' : '#875230'
    poly(c, [5, 0, x + 1, elbow, x - 3, tip, x - 9, tip + 2, x - 7, elbow + 1, -5, 1], color, '#291923', 0.46)
    for (let i = 0; i < 6; i++) {
      const a = x - i * 1.45
      poly(
        c,
        [a + 1, elbow, a - 3, tip + i * 0.45, a - 4.1, tip + 1.1 + i * 0.45, a - 1, elbow + 1],
        i % 2 ? '#36242a' : '#53382b',
      )
    }
    poly(c, [4, -1, x + 1, elbow, x - 6, elbow + 0.4, -4, 1], far ? '#593422' : '#ad7541')
    poly(c, [4, -1, x + 1, elbow, x - 3, elbow, x, elbow + 1], '#f4c283')
  }
  wing(true)
  c.drawImage(img, -15, -4.6, 30, 9.3)
  wing(false)
}
function scarab(c: C, t: number, img: HTMLCanvasElement, p: Pose) {
  c.lineCap = 'round'
  shadow(c, 0, 5, 11)
  for (const side of [-1, 1])
    for (let i = -1; i <= 1; i++) {
      const a = p.effort * sin(p.phase + side * 1.57 + i * PI)
      const x = i * 6 + a * 3.8
      limb(c, i * 4, side * 3, x, side * 6.8, x + i * 3, side * (8.4 + a), 0.65, '#d99b42')
    }
  c.save()
  c.beginPath()
  c.ellipse(-1, 0.1, 10.3, 5.8, 0, 0, PI * 2)
  c.clip()
  c.drawImage(img, -12, -9, 24, 18)
  c.restore()
  for (const side of [-1, 1]) {
    c.beginPath()
    c.moveTo(6, side * 1.3)
    c.quadraticCurveTo(9, side * 3, 11, side * (4 + sin(t * 6)))
    c.strokeStyle = '#d79d4f'
    c.lineWidth = 0.36
    c.stroke()
  }
}
function smoke(c: C, x: number, y: number, t: number, size: number) {
  for (let i = 0; i < 7; i++) {
    const age = (t * 0.68 + i / 7) % 1
    oval(
      c,
      x - age * size * 0.7,
      y - age * size,
      size * (0.06 + age * 0.16),
      size * (0.07 + age * 0.18),
      'rgba(42,33,35,' + 0.35 * (1 - age) + ')',
    )
  }
}
function wheelSpin(c: C, img: HTMLCanvasElement, x: number, y: number, r: number, a: number) {
  c.save()
  c.translate(x, y)
  c.beginPath()
  c.arc(0, 0, r, 0, 2 * PI)
  c.clip()
  c.rotate(a)
  c.drawImage(img, -26 - x, -18 - y, 52, 37)
  c.restore()
}
function fleetVehicle(c: C, e: Entity, t: number) {
  const kind = e.kind
  if (kind !== 'truck' && kind !== 'tank' && kind !== 'train' && kind !== 'heli' && kind !== 'factory')
    return false
  const img = sprite(kind)
  if (!img) return false
  const speed = abs(e.vx ?? 0)
  const travel = (e.vx ?? 0) < 0 ? -e.x : e.x
  if (kind === 'factory') {
    shadow(c, 0, 37, 46)
    smoke(c, 10, -41, t, 39)
    smoke(c, 21, -34, t + 0.35, 26)
    c.drawImage(img, -48, -42, 96, 80)
    glow(c, 2, 8, 14, '#ffb22a')
  } else if (kind === 'heli') {
    c.rotate(Math.min(0.13, speed * 0.0008))
    c.drawImage(img, -30, -14, 60, 29)
    // A foreshortened disk and two pairs of blades spinning around the mast.
    oval(c, 3, -13, 34, 2, '#24233340')
    for (let j = 0; j < 2; j++) {
      const a = t * 24 + (j * PI) / 2
      const dx = 34 * cos(a),
        dy = 1.5 * sin(a)
      poly(c, [3 - dx, -13 - dy, 3 + dx, -13 + dy, 3 + dx, -12 + dy, 3 - dx, -12 - dy], '#181424cc')
    }
    c.save()
    c.translate(-26, 0)
    c.rotate(t * 32)
    box(c, -6, -0.65, 12, 1.3, 0.3, ink)
    box(c, -0.65, -6, 1.3, 12, 0.3, ink)
    c.restore()
    glow(c, -26, -10, 5, sin(t * 8) > 0.6 ? '#ff2616' : '#631414')
    glow(c, 26, 5, 6, '#ffe9ae')
  } else {
    const truck = kind === 'truck',
      tank = kind === 'tank'
    const ground = truck ? 19 : tank ? 20 : 15
    shadow(c, 0, ground, 29)
    if (speed > 10) {
      for (let i = 0; i < 5; i++) {
        const f = (t * 2 + i * 0.2) % 1
        oval(
          c,
          -16 - f * 23,
          ground - 2 - 5 * f,
          3 + 6 * f,
          1 + 3 * f,
          'rgba(215,158,88,' + 0.38 * (1 - f) + ')',
        )
      }
    }
    if (truck) {
      c.drawImage(img, -26, -18, 52, 37)
      if (speed > 0) for (const x of [-14.7, 11.3]) wheelSpin(c, img, x, 9.8, 8.35, travel / 9)
      glow(c, 24, 0.7, 6, '#ffdc84')
      if (sin(t * 9) > 0.15) glow(c, 18, -13, 5, '#ff9b23')
    } else if (tank) {
      c.drawImage(img, -28, -12, 62, 32)
      for (let j = 0; j < 12; j++)
        box(c, -21 + j * 3.4 + (((travel % 3.4) + 3.4) % 3.4), 18.3, 2, 0.8, 0, '#ccbda177')
      glow(c, 8, -2, 4, '#ff3e1f')
    } else {
      c.drawImage(img, -31, -15, 62, 30)
      glow(c, 24, 2, 9, '#ffe0a2')
      glow(c, 21, -11, 6, '#ffcf6a')
    }
  }
  return true
}
function tunneller(c: C, e: Entity, t: number) {
  const boss = !!e.guardian
  const img = sprite(boss ? 'guardian' : 'mole')
  if (!img) return false
  const s = e.r / 30
  c.scale(s, s)
  if (cos(Math.atan2(e.vy ?? 0, e.vx ?? 0)) < 0) c.scale(1, -1)
  const color = [
    '#ff481b',
    '#ffc27e',
    '#a6ebee',
    '#c1ccff',
    '#ff555e',
    '#5ffffc',
    '#ff8216',
    '#ffe36a',
    '#d86cff',
  ][e.guardian ?? 0]
  glow(c, -4, 0, 35, color)
  if (e.guardian) {
    for (const side of [-1, 1]) {
      c.save()
      c.scale(1, side)
      for (let i = 0; i < 1 + Math.ceil(e.guardian / 3); i++) {
        const x = -25 + 9 * i,
          h = 19 + e.guardian * 0.87 - i
        poly(c, [x, 10, x - 5, h, x + 7, 15, x + 5, 9], grad(c, 9, h - 9, [ink, '#756b80', color]), ink)
        poly(c, [x - 5, h, x - 3, h - 6, x + 4, 15], color)
      }
      c.restore()
    }
  }
  c.drawImage(img, -35, -21, 70, 42)
  if (e.guardian) {
    for (let i = 0; i < 3; i++) {
      const x = -19 + i * 7
      poly(c, [x, -11, x + 4, -13, x + 6, -10, x + 1, -8], i < e.hp ? color : ink, ink, 0.5)
    }
  }
  c.globalCompositeOperation = 'lighter'
  glow(c, boss ? -8 : -25, boss ? 0 : -6, 8 + sin(t * 10) * 1.5, color)
  for (let i = 0; i < 4; i++) {
    const x = 14 + 4 * i,
      r = 8 - i * 1.6
    oval(c, x, r * sin(t * 24 + i), 1.2, 0.7, '#ffedcd')
  }
  return true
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
  poly(c, [-10, -3, 10, -3, 0, 10], grad(c, -3, 13, ['#0177b6', '#03c2ee', '#baeaff']))
  poly(c, [-10, -3, -5, -9, -3, -3], '#99ffff')
  poly(c, [-3, -3, 1, -9, 4, -3], '#e1ffff')
  poly(c, [4, -3, 10, -3, 0, 10], '#05769e')
  poly(c, [-10, -3, 0, 10, -6, 0], '#7efaff')
  poly(c, [-4, -3, 4, -3, 0, 10], grad(c, -3, 13, ['#f2ffff', '#42f7fb', '#039cdc']))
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
// Transparent membranes and rotating organelles are drawn at microscope scale.
function microbe(c: C, t: number, form: number) {
  const tint = ['#8af98e', '#78fbff', '#fce980', '#5dffc0'][form]
  c.scale([1.32, 1, 1.15, 1][form], [0.65, 0.91, 0.85, 1][form])
  glow(c, 0, 0, 2.4, tint)
  c.beginPath()
  const count = 40
  for (let i = 0; i < count; i++) {
    const a = (i * PI * 2) / count
    const r = form === 3 ? 1.18 + 0.18 * cos(5 * a + t) + 0.1 * sin(3 * a - t) : 1.2 + 0.07 * sin(2 * a + t)
    c.lineTo(cos(a) * r, sin(a) * r)
  }
  c.closePath()
  fill(c, grad(c, -1.3, 2.6, [tint + 'ce', '#09585cb5', '#123641c9']), tint, 0.09)
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8
    if (form === 2) {
      c.beginPath()
      c.moveTo(1.2 * cos(a), 1.2 * sin(a))
      c.lineTo(1.55 * cos(a + 0.1 * sin(t * 3 + i)), 1.55 * sin(a + 0.1 * sin(t * 3 + i)))
      c.strokeStyle = tint
      c.lineWidth = 0.065
      c.stroke()
    }
    if (form === 1) oval(c, 0.93 * cos(a), 0.93 * sin(a), 0.06, 0.08, '#bdfbfa')
    if (i < 6) oval(c, 0.78 * cos(a * 3 + t), 0.72 * sin(a * 3 + t), 0.075, 0.09, tint)
  }
  oval(c, 0.13, 0, 0.56, 0.63, '#39b987', tint, 0.1)
  oval(c, 0.26, -0.1, 0.29, 0.26, '#fffdae', '#e1ff86', 0.08)
  oval(c, -0.64, -0.64, 0.18, 0.11, '#ffffffaa')
}
function limb(
  c: C,
  x: number,
  y: number,
  kx: number,
  ky: number,
  tx: number,
  ty: number,
  w: number,
  color: Paint,
) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(kx, ky)
  c.lineTo(tx, ty)
  c.lineWidth = w + 0.58
  c.strokeStyle = '#251419'
  c.stroke()
  c.lineWidth = w
  c.strokeStyle = color
  c.stroke()
}

// Back-to-front contraction wave. The head probes ahead while the rear
// prolegs gather under the abdomen, then the thorax extends.
function larva(c: C, e: Entity, t: number, p: Pose) {
  const form = e.form ?? 0
  const body = ['#f1ae4c', '#ffe1a4', '#da8543', '#a96b48'][form]
  const wave = p.phase + 0.24 * sin(t * 2.7)
  const power = 0.22 + 0.78 * p.effort
  c.scale(0.19, 0.19)
  c.lineCap = 'round'
  const shell = grad(c, -9, 16, ['#ffedb9', body, '#9b5224', '#4c251c'])
  for (let i = 0; i < 8; i++) {
    const u = i / 7,
      bend = sin(wave - u * 5)
    const x = -13 + u * 22 + power * 1.9 * bend
    const y = 2 - 5 * sin(u * PI) - 1.9 * power * cos(wave - u * 5)
    const r = 3 + 2.6 * sin(0.32 + u * 2.6)
    if (i > 2) {
      const a = wave * 2 + i * PI
      limb(c, x, y + 2, x + 1, y + 4, x + 2 + power * sin(a), y + 6 + cos(a) * power, 1.05, '#c18245')
    }
    oval(c, x, y, 3.55, r, shell, '#652e1c', 0.48)
    c.beginPath()
    c.ellipse(x, y, 2.4, r * 0.86, 0, PI * 0.78, PI * 1.33)
    c.strokeStyle = '#ffedb9ad'
    c.lineWidth = 0.54
    c.stroke()
    oval(c, x - 0.7, y - r * 0.64, 1.18, 0.54, '#fff0bfaf')
    for (let d = 0; d < 3; d++) oval(c, x - 1.4 + d * 0.91, y + r * 0.48, 0.18, 0.32, '#31180975')
    oval(c, x + 0.6, y + 0.5, 0.55, 0.72, '#613328')
    if (i === 7) {
      c.translate(x + 3, y)
      c.rotate(0.16 + 0.22 * sin(t * 3))
      for (const side of [-1, 1]) {
        const spread = side * (2 + 0.8 * sin(t * 6))
        limb(c, 2, side, 5, spread, 6, spread * 0.55, 0.85, '#d58b39')
      }
      oval(c, 0, 0, 4.2, 4.4, grad(c, -4, 8, ['#ffb34e', '#9e411b', '#451919']), ink, 0.55)
      oval(c, 1, -1, 1.2, 1.25, '#1c1219', '#f6b25e', 0.36)
      oval(c, 1.25, -1.45, 0.42, 0.42, white)
    }
  }
}

function burrower(c: C, e: Entity, t: number, p: Pose, brace: number) {
  const f = e.form ?? 1,
    mouse = e.stage === 4,
    phase = p.phase
  const coat = mouse
    ? ['#cb894b', '#bb663c', '#d9a061', '#866269'][f]
    : ['#779347', '#bc5836', '#d39839', '#47867a'][f]
  const light = mouse ? '#ffdb9c' : '#f1bf66'
  const run = p.effort
  const breath = 0.26 * sin(t * 3.4)
  const rise = mouse ? run * (1.15 - 1.42 * cos(phase - 0.9)) : 0.42 * run * sin(phase * 2)
  const back = mouse ? -0.4 : 2.55
  const y = back + breath - rise + brace * 1.6
  const height = mouse ? 5.7 : 3.25
  const skin = grad(c, y - height, 2 * height, [light, coat, coat, '#623629', '#382025'])
  c.lineCap = 'round'
  shadow(c, 0, 8, 11 - rise)
  // Tail is a chain with delayed follow-through and a tapered tip.
  let x = -6,
    ty = y
  for (let i = 1; i <= 10; i++) {
    const v = i / 10
    const nx = -6 - v * (mouse ? 17 : 20)
    const ny =
      y + (mouse ? 5 : 3) * sin(v * 3.2) + v * (1.3 * sin(t * 3 - v * 4) + run * 2.1 * sin(phase - v * 4))
    c.beginPath()
    c.moveTo(x, ty)
    c.lineTo(nx, ny)
    c.strokeStyle = mouse ? '#d68d78' : i % 3 === 0 ? '#52332b' : coat
    c.lineWidth = 0.36 + (1 - v) * (mouse ? 1.18 : 4.7)
    c.stroke()
    x = nx
    ty = ny
  }
  function legs(far: boolean) {
    for (const front of [false, true]) {
      const root = front ? 4 : -5
      const step = foot(
        phase + (front ? PI : 0) + (far ? (mouse ? 1.1 : PI) : 0),
        mouse ? 15 : 13,
        mouse ? 3.6 : 2.6,
        mouse ? 0.44 : 0.56,
      )
      const toe = root + step.x * run + (far ? -1 : 0) + (front ? 1 : -1)
      const floor = 8 - step.lift * run - (far ? 0.6 : 0)
      const joint = root + (front ? -2.4 : 2.25) + step.x * run * 0.38
      const color = far ? '#63382a' : coat
      limb(c, root, y + 0.5, joint, (floor + y) / 2 + 0.8, toe, floor - 0.6, front ? 1.24 : 1.75, color)
      if (!front && mouse) {
        oval(c, root - 0.5, y + 1.6, 3.2, 3.7, far ? color : skin)
        c.beginPath()
        c.ellipse(root - 0.5, y + 1.6, 3.2, 3.7, 0, -0.8, 1.4)
        c.strokeStyle = '#48292399'
        c.lineWidth = 0.42
        c.stroke()
      }
      oval(c, toe + 0.85, floor - 0.42, 1.65, 0.53, far ? '#955441' : mouse ? '#ffc194' : light, ink, 0.25)
      if (!mouse)
        for (let j = 0; j < 3; j++) {
          c.beginPath()
          c.moveTo(toe + 1, floor - 0.6)
          c.lineTo(toe + 2.7 + j * 0.35, floor - 1 + j * 0.5)
          c.strokeStyle = light
          c.lineWidth = 0.32
          c.stroke()
        }
    }
  }
  legs(true)
  c.beginPath()
  c.moveTo(-10, y + 1)
  c.bezierCurveTo(-10, y - height * 1.4, -3, y - height * 1.25, 4, y - height * 0.72)
  c.bezierCurveTo(13, y - 3, 8, y + height, -1, y + height)
  c.quadraticCurveTo(-9, y + height, -10, y + 1)
  fill(c, skin, ink, 0.52)
  oval(c, 0.4, y + height * 0.65, 6, height * 0.32, '#f9d79bbb')
  if (mouse) {
    for (let i = 0; i < 18; i++) {
      const tx = -8 + ((i * 7) % 13),
        ty = y - 3.1 + ((i * 5) % 9) * 0.39
      poly(c, [tx, ty, tx + 1.9, ty - 0.53, tx + 0.75, ty + 0.24], i % 2 ? '#5c32263b' : '#fff4c34d')
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const dx = -8 + i * 2.6
      if (f > 1) poly(c, [dx, y - 2, dx - 1.4, y - 4.3 - sin(i * 0.6) * 2, dx + 2, y - 2.4], coat, ink, 0.38)
      oval(c, dx, y - 1 + (i % 2), 1, 0.86, '#3f2a22bb')
      oval(c, dx + 0.5, y + 0.8, 0.55, 0.45, light)
    }
  }
  legs(false)
  c.translate(5.5, y - (mouse ? 1.4 : 1) + 0.4 * run * sin(phase + 0.6))
  c.rotate(0.045 * sin(t * 3.6) - 0.12 * run * cos(phase) + 0.18 * brace)
  if (mouse) {
    const len = f === 2 ? 6 : f === 0 ? 4.8 : 3.55
    for (const far of [true, false]) {
      c.save()
      c.translate(far ? 1 : -1.6, -2)
      c.rotate(-0.43 - run * 0.52 + 0.12 * sin(t * 4.3) + 0.3 * Number(far))
      oval(c, 0, -len * 0.55, 2.4, len, far ? '#674136' : coat, ink, 0.44)
      oval(c, 0, -len * 0.55, 1.6, len * 0.72, far ? '#ac6456' : '#eb9e86')
      c.restore()
    }
  }
  c.beginPath()
  c.moveTo(-2, -2.5)
  c.quadraticCurveTo(2, -6.2, 6, -2.6)
  c.lineTo(10, 0.25)
  c.quadraticCurveTo(8.7, 3, -1, 3.1)
  fill(c, grad(c, -4, 7, [light, coat, coat, '#ffdea6']), ink, 0.48)
  const blink = t % 3.8 > 3.66 ? 0.14 : 1
  oval(c, 3.5, -1.5, 1.37, 1.44 * blink, ink, mouse ? '#ffc889' : '#ffce60', 0.38)
  if (blink === 1) oval(c, 3.9, -2, 0.45, 0.45, white)
  if (mouse) {
    oval(c, 9.7, 0.1, 0.84, 0.68, ink)
    for (const dy of [-1.4, 0.8, 2.3]) {
      c.beginPath()
      c.moveTo(6, 1)
      c.lineTo(12, dy + 0.3 * sin(t * 6))
      c.strokeStyle = '#ffead8c4'
      c.lineWidth = 0.26
      c.stroke()
    }
  } else {
    c.beginPath()
    c.moveTo(4, 1.4)
    c.lineTo(9.8, 0.85)
    c.strokeStyle = ink
    c.lineWidth = 0.46
    c.stroke()
    if (t % 2.6 < 0.27) {
      const reach = 6 * sin((PI * (t % 2.6)) / 0.27)
      limb(c, 9, 0.85, 9 + reach, 0.9, 10 + reach, 1.4, 0.4, '#ff896f')
    }
  }
}
// Fixed carapace with independently planted legs. The near and far sets
// alternate down the thorax, and the last joint lifts during recovery.
function armored(
  c: C,
  e: Entity,
  p: Pose,
  t: number,
  w: number,
  h: number,
  img: HTMLCanvasElement,
  brace: number,
) {
  const red = e.kind === 'scorpion'
  c.scale(w / 100, w / 100)
  c.lineCap = 'round'
  const height = (h * 100) / w,
    floor = height / 2
  const lift = sin(p.phase * 2) * p.effort * 1.35 + 0.65 * sin(t * 3)
  const chitin = red ? '#ae4625' : '#237686'
  const rim = red ? '#ff9155' : '#9ae6dd'
  const y = floor - (red ? 24 : 29) + lift
  function legs(far: boolean) {
    for (let i = 0; i < 4; i++) {
      const anchor = -29 + i * 10
      const step = foot(p.phase + (far ? PI : 0) + i * 2.7, red ? 45 : 33, 6)
      const toe = anchor + (i - 2) * 6 + p.effort * step.x
      const footY = floor - (far ? 4 : 0) - step.lift * p.effort
      const knee = anchor + (toe - anchor) * 0.45 + (i - 2) * 3
      const ky = y + 8 - step.lift * p.effort * 0.42
      const ankle = toe + (i > 1 ? 2 : 4)
      const shell = grad(c, y - 2, 24, [rim, chitin, '#48291f', '#140e16'])
      limb(c, anchor, y, knee, ky, ankle, footY - 6, red ? 3.6 : 5.7, far ? '#492c28' : shell)
      poly(c, [ankle - 2, footY - 7, toe, footY, ankle + 2, footY - 6], far ? '#35202a' : shell, ink, 0.5)
      if (!far) {
        limb(c, anchor, y - 1.6, knee, ky - 1.7, ankle - 1, footY - 7, 0.6, rim)
        oval(c, knee, ky, 2.4, 2.2, chitin, ink, 0.6)
        oval(c, knee, ky - 1.2, 1.4, 0.65, rim)
      }
    }
  }
  legs(true)
  if (red) {
    // Curl the stinging segments towards the head during the wind-up.
    let x = -27,
      sy = y - 1
    for (let j = 0; j < 9; j++) {
      const a =
        -2.56 +
        j * (0.465 + brace * 0.035) +
        0.09 * sin(t * 3 - 0.4 * j) +
        0.12 * sin(p.phase - j * 0.44) * p.effort
      const dx = cos(a) * 8,
        dy = sin(a) * 8
      c.save()
      c.translate(x + dx * 0.5, sy + dy * 0.5)
      c.rotate(a)
      const r = 6 - j * 0.27
      oval(c, 0, 0, 6, r, grad(c, -r, 2 * r, ['#f89d68', '#a3341b', '#54181a', '#2e1214']), ink, 1)
      oval(c, 1, -r * 0.55, 3, 0.8, '#ffc397')
      if (j === 8) poly(c, [3, -3, 10, 0, 13, 6, 6, 2, 3, 2], '#ffb24c', ink, 1)
      c.restore()
      x += dx
      sy += dy
    }
    for (let i = 0; i < 6; i++)
      oval(
        c,
        -26 + i * 7,
        y - 3 + sin(i * 0.67) * 3,
        7,
        6 + i * 0.6,
        grad(c, y - 11, 19, [rim, chitin, '#41191b']),
        ink,
        0.8,
      )
  } else {
    c.drawImage(img, 0, 0, img.width, img.height * 0.53, -50, -floor + lift, 100, height * 0.53)
  }
  legs(false)
  // The atlas provides detailed pincer plates, each hinged at its base.
  for (const far of [true, false]) {
    const x = red ? (far ? 0.64 : 0.52) : far ? 0.79 : 0.32
    const end = far ? 1 : red ? 0.97 : 0.72
    const top = red ? (far ? 0.45 : 0.687) : far ? 0.25 : 0.41
    const bottom = red && far ? 0.641 : 1
    const cx = x * 100 - 50,
      cy = (top - 0.5) * height
    c.save()
    c.translate(cx, cy + lift)
    if (red && !far) {
      // Exclude the tip of the other claw from the near pincer.
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(22, 0)
      c.lineTo(45, 8)
      c.lineTo(45, 26)
      c.lineTo(0, 26)
      c.closePath()
      c.clip()
    }
    c.rotate((far ? -1 : 1) * (0.05 * sin(t * 3.4) + brace * 0.24 + 0.09 * sin(p.phase) * p.effort))
    c.drawImage(
      img,
      img.width * x,
      img.height * top,
      img.width * (end - x),
      img.height * (bottom - top),
      0,
      0,
      100 * (end - x),
      height * (bottom - top),
    )
    c.restore()
  }
}

function heavyStride(c: C, e: Entity, p: Pose, t: number, w: number, h: number, img: HTMLCanvasElement) {
  const boar = e.kind === 'boar'
  c.scale(w / 100, w / 100)
  const floor = (h * 50) / w,
    stride = boar ? 47 : 42
  const lift = abs(sin(p.phase)) * p.effort * (boar ? 4 : 2) + 0.55 * sin(t * 2)
  c.lineCap = 'round'
  for (const far of [true, false])
    for (const front of [true, false]) {
      const step = foot(p.phase + (far ? PI : 0) + (front ? 0 : PI), stride, boar ? 8 : 6, 0.6)
      const hip = (front ? (boar ? 11 : 3) : -30) + (far ? 6 : -4)
      const hoof = hip + step.x * p.effort + (front ? 2 : -2)
      const knee = (hip + hoof) / 2 + (front ? -3 : 3)
      const y = floor - step.lift * p.effort - (far ? 3 : 0)
      const radius = boar ? 4.6 : 7.8
      const hide = grad(c, 1, floor, [
        boar ? '#a55d32' : '#97704a',
        '#442317',
        boar ? '#824e2b' : '#926343',
        '#251719',
      ])
      limb(c, hip, 3 - lift, knee, y * 0.6, hoof, y - radius * 0.5, radius * 1.7, far ? '#37251d' : hide)
      if (!far) {
        oval(c, knee, y * 0.6, radius * 1.1, radius * 0.98, hide, ink, 0.35)
        if (!boar)
          poly(
            c,
            [
              knee - radius,
              y * 0.58,
              knee - 3,
              y * 0.4,
              knee + radius,
              y * 0.47,
              knee + radius * 0.8,
              y * 0.63,
              knee,
              y * 0.76,
            ],
            grad(c, y * 0.4, y * 0.36, ['#efa147', '#4c322c', '#b36a2d']),
            ink,
            0.65,
          )
      }
      const hoofPaint = far ? '#31201c' : grad(c, y - radius, radius, ['#462821', '#a2673f', '#30201d'])
      oval(c, hoof + 1, y - radius * 0.46, radius * 1.16, radius * 0.53, hoofPaint, '#24181a', 0.6)
      if (!far)
        for (const d of [0, 1])
          oval(
            c,
            hoof + radius * (0.12 + d * 0.69),
            y - radius * 0.32,
            radius * 0.36,
            radius * 0.32,
            boar ? '#271817' : '#dcab5d',
            ink,
            0.36,
          )
    }
  c.translate(0, -lift)
  // Follow the underside of each painted torso so the muzzle, tusks and
  // belly stay intact as the shoulder moves over the planted leg.
  c.beginPath()
  c.moveTo(-50, -floor)
  c.lineTo(50, -floor)
  c.lineTo(50, floor)
  c.lineTo(boar ? 34 : 26, floor * 0.65)
  c.lineTo(boar ? 26 : 16, floor * 0.42)
  c.quadraticCurveTo(8, floor * 0.62, -6, floor * 0.48)
  c.quadraticCurveTo(-14, floor * 0.68, -24, floor * 0.5)
  c.lineTo(-38, floor * 0.48)
  c.lineTo(-50, floor * 0.16)
  c.closePath()
  c.clip()
  c.drawImage(img, -50, -floor, 100, 2 * floor)
}

// Layer silhouette parts over the painted atlas. Size and gait also vary by form.
function kit(c: C, e: Entity, t: number, w: number, h: number) {
  const f = e.form
  if (f === undefined || f === 1) return
  const k = e.kind
  c.save()
  c.scale(w / 100, h / 70)
  const color = ['#85faff', '#fff042', '#ff9e34', '#ff623d'][f]
  if (k === 'centipede' || k === 'colossus') {
    const top = k === 'centipede' ? -10 : -16
    for (let j = 0; j <= f; j++) {
      const x = -19 + j * 9
      poly(
        c,
        [x, top + 7, x - 5, top - (7 + f * 3), x + 8, top + 3],
        grad(c, top - 12, 16, [color, '#814e2e', '#291d23']),
        ink,
        0.8,
      )
    }
  } else {
    if (f === 0) poly(c, [-30, -12, -50, -25, -25, 0], color, ink, 1)
    if (f > 1) {
      const y = k === 'walker' ? -29 : -18
      box(c, -25, y - 4, 24, 11, 2, grad(c, y - 4, 11, armor), ink)
      for (let i = 0; i < f; i++) box(c, -22 + i * 6, y, 4, 3, 0.6, color)
      if (f === 3) {
        box(c, -14, y - 17, 2, 14, 1, ink)
        glow(c, -13, y - 17, 5 + sin(7 * t), color)
        oval(c, -13, y - 17, 1.8, 1.8, color)
      }
    }
  }
  c.restore()
}
const strideLength: Partial<Record<Kind, number>> = {
  goat: 19,
  grub: 3.5,
  bug: 3.2,
  rhino: 44,
  crab: 23,
  boar: 22,
  bird: 22,
}
export function drawEntity(
  c: C,
  e: Entity,
  t: number,
  attack?: { angle: number; brace: number },
  lamp?: { x: number; y: number },
): void {
  if (e.dead) return
  if (e.escape) digging(c, e, t, false)
  const k = e.kind,
    v = e.vx ?? 0,
    phase = e.phase ?? 0
  c.save()
  c.translate(e.x, e.y)
  c.lineJoin = 'round'
  if (k === 'tank' || k === 'train' || k === 'heli' || k === 'factory') {
    const scale = e.r / { tank: 20, train: 21, heli: 19, factory: 38 }[k]
    if (k === 'train') c.translate(0, 15 * (1 - scale))
    c.scale(scale, scale)
  }
  // Mixed packs share a single walkable floor, including larger crabs.
  if (e.lane) c.translate(0, 10 - (footing[k] ?? 10))
  const scale = e.size ?? 1
  const crawler = k === 'grub' || k === 'bug'
  const biological = k === 'scorpion' || strideLength[k] !== undefined
  const stride = k === 'scorpion' ? (e.stage === 4 ? 15 : e.stage === 5 ? 13 : 14) : (strideLength[k] ?? 22)
  const pose = biological ? gait(e, t, stride, crawler || !!attack || !!e.escape) : undefined
  if (k === 'mole' || k === 'shot') c.rotate(Math.atan2(e.vy ?? 0, v))
  else if (attack) {
    const left = cos(attack.angle) < 0
    const inclination = Math.asin(sin(attack.angle)) * (left ? -1 : 1)
    c.rotate(inclination * (k === 'bug' ? 1 : 0.72))
    if (left) c.scale(-1, 1)
    c.translate(-e.r * attack.brace * 0.18, 0)
  } else if (pose) {
    const r = e.reaction
    const facing =
      r && (r.mode === 'alert' || r.mode === 'guard' || r.mode === 'brace' || r.mode === 'charge')
        ? r.side
        : t
          ? pose.facing
          : v
    if (e.escape) {
      c.scale(Math.sign(e.escape.to - e.escape.from), 1)
      const incline = e.activity ? 1.18 : 0.55
      c.rotate(Math.max(-incline, Math.min(incline, pose.pitch)))
    } else if ((e.activity ? (e.facing ?? facing) : facing) < 0) c.scale(-1, 1)
    if (crawler) c.rotate(pose.pitch)
  } else if (v < -0.05 && k !== 'cell') c.scale(-1, 1)
  const contact = t - (e.impactAt ?? -1)
  if (contact >= 0 && contact < 0.42) {
    c.save()
    c.globalAlpha *= 1 - contact / 0.42
    for (let i = 0; i < 18; i++) {
      const dx = Math.sin(i * 18.1) * contact * 32
      const dy = Math.cos(i * 44.6) * contact * 20
      c.fillStyle = i % 2 ? '#ffdc87' : '#d18b4a'
      c.fillRect(dx, dy + 5 * contact, 0.65, 0.45)
    }
    c.restore()
  }
  if (drawFauna(c, e, t, pose, attack?.brace, lamp)) {
    if (e.job?.carrying) {
      const rock = sprite('rock', 96)
      if (rock) {
        const size = e.size ?? 1
        c.drawImage(rock, 8 * size, 10 - 12 * size + Math.sin(t * 15) * 0.46, 12 * size, 10 * size)
      }
    }
    c.restore()
    if (e.escape) digging(c, e, t, true)
    return
  }
  if (k === 'cell') {
    const a = phase + t * 1.8
    c.scale(scale, scale)
    c.rotate(phase + 0.36 * sin(t * 1.65 + phase))
    microbe(c, a, e.form ?? 0)
    c.restore()
    return
  }
  if (k === 'grub') {
    c.scale(scale, scale)
    larva(c, e, t + phase, pose!)
    c.restore()
    return
  }
  if (k === 'scorpion' && (e.stage === 4 || e.stage === 5)) {
    c.translate(0, 10 - 8 * scale)
    c.scale(scale, scale)
    burrower(c, e, t + phase, pose!, attack?.brace ?? 0)
    c.restore()
    return
  }
  if (k === 'bug' || k === 'truck' || k === 'goat' || k === 'bird') c.scale(scale, scale)
  if (k === 'bug') c.scale(0.22, 0.22)
  const spec = species(k)
  if (spec) {
    const huge = giant(k)
    const art = sprite(
      k === 'colossus' ? 'rhino' : (k as Exclude<Frontier, 'colossus'>),
      huge ? 600 : spec.width > 80 ? 240 : 120,
    )
    const w = huge ? anatomy(e).width : spec.width * scale,
      h = huge ? anatomy(e).height : art ? (w * art.height) / art.width : e.r * 2
    const beat = sin(t * (huge ? 2 : k === 'boar' ? 13 : 6) + phase)
    const floor = footing[k]
    if (floor) {
      c.translate(0, floor - h / 2)
      shadow(c, 0, h / 2, w * 0.46)
      if (art && pose) {
        if (k === 'scorpion' || k === 'crab') armored(c, e, pose, t + phase, w, h, art, attack?.brace ?? 0)
        else heavyStride(c, e, pose, t + phase, w, h, art)
        c.restore()
        return
      }
      c.translate(0, h / 2)
      c.scale(1, 1 + beat * 0.013)
      c.translate(0, -h / 2)
    } else c.translate(0, beat * (huge ? 3 : 1))

    if (k === 'hover' || k === 'scout') glow(c, -0.44 * w, 0, w * 0.27, '#ff9b38')
    if (huge) {
      // A displaced trail shows the direction of the next pass.
      for (let i = 0; i < 22; i++) {
        const f = (t * 0.55 + i * 0.317) % 1
        const borer = k === 'centipede'
        const x = -w * (0.36 + f * 0.42),
          y = (borer ? 0 : h * 0.41) + sin(i * 13) * 44 - f * 60
        c.fillStyle = borer ? '#d7985a99' : '#ffa24589'
        c.beginPath()
        c.arc(x, y, (1 - f) * (4 + (i % 7)), 0, 2 * PI)
        c.fill()
      }
    }
    if (art) c.drawImage(art, -w / 2, -h / 2, w, h)
    else oval(c, 0, 0, w / 2, h / 2, '#ac6937', ink, 1)
    kit(c, e, t, w, h)
    c.restore()
    return
  }
  if (fleetVehicle(c, e, t + phase)) {
    if (k === 'truck' && e.form === 2) {
      box(c, -24, -17, 30, 17, 7, grad(c, -17, 17, [white, '#998580', '#ddcabf', '#472d28']), ink)
      for (const x of [-18, -3]) box(c, x, -17, 2, 17, 1, '#dd5025')
    } else kit(c, e, t, k === 'factory' ? 88 : 49, k === 'factory' ? 70 : 32)
    c.restore()
    return
  }
  switch (k) {
    case 'goat':
      c.translate(0, 10)
      const scale = 1.03 + 0.045 * cos(phase)
      c.scale(scale, scale)
      c.translate(0, -10)
      const animal = sprite('goat', 256)
      if (animal) ibex(c, t + phase, pose!, animal)
      else goat(c, t + phase, abs(v))
      if (e.form === 3) {
        oval(c, 4, -10, 5.2, 5.6, grad(c, -15, 11, [white, '#c18848', '#6a3d22']), ink, 0.4)
        oval(c, 4, -10, 2.8, 2.7, '#67381d', '#eabb73', 0.7)
      } else if (e.form === 0 || e.form === 2) {
        const h = e.form === 0 ? 23 : 19
        poly(c, [6, -10, 1, -h, 5, -h + 4, 8, -10], '#dfb264', brown, 0.6)
      }
      break
    case 'bird':
      const raptor = sprite('bird')
      if (raptor) eagle(c, t + phase, raptor)
      else bird(c, t + phase)
      if (e.form === 0 || e.form === 3)
        poly(c, [-9, 0, -20, -6, -16, 0, -21, 5], e.form ? '#3e2d2c' : '#243b4d', ink, 0.4)
      break
    case 'bug':
      const insect = sprite('bug', 192)
      if (insect) scarab(c, t + phase, insect, pose!)
      else beetle(c, t + phase)
      if (e.form === 3)
        for (const d of [-1, 1]) poly(c, [6, d * 2, 15, d * 6, 13, d, 11, d * 3], brown, ink, 0.5)
      if (e.form === 0) oval(c, -10, 0, 6, 4, '#973a15', ink)
      if (e.form === 2) for (const a of [-4, 0]) box(c, a, -4, 1, 8, 0.5, '#ffb634')
      break
    case 'battery':
    case 'crystal':
      c.translate(0, 1.6 * sin(t * 3 + phase))
      glow(c, 0, 0, 18 + sin(t * 4 + phase) * 3, k === 'battery' ? '#38e777' : '#16dcff')
      stamp(c, k, k === 'battery' ? cell : gem)
      if (k === 'crystal') {
        const glint = Math.max(0, cos(t * 3 + phase)) ** 12
        if (glint > 0.02) {
          c.translate(-4, -5)
          c.scale(glint, glint)
          poly(c, [0, -6, 1, -1, 6, 0, 1, 1, 0, 6, -1, 1, -6, 0, -1, -1], white)
        }
      }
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
      c.rotate(phase)
      c.scale(e.r / 34, e.r / 34)
      const stone = sprite(layerAt(e.y) >= 3 && sin(phase) > 0 ? 'ore' : 'rock')
      if (stone) {
        // Fractures and partially buried chips tie the boulder to the face.
        for (let i = 0; i < 8; i++) {
          c.rotate(2.4)
          const r = 37 + sin(phase + i) * 9
          poly(c, [19, -5, r, 1, r + 9, -3, r, 3, 18, 3], '#100e19a8')
          c.drawImage(stone, 24, -6, 9 + cos(i) * 5, 12)
        }
        c.globalAlpha *= 0.86
        c.drawImage(stone, -35, -34, 70, 68)
        break
      }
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
      if (tunneller(c, e, t)) break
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
