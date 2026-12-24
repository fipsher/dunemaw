import {
  creatureArt,
  centipedeCoat,
  stingerCoat,
  lizardCoat,
  mouseCoat,
  bugCoat,
  grubCoat,
} from './creatureArt.ts'
import { mantle } from './volcanoView.ts'
import { armored } from './minerals.ts'
import { carapace } from './mineralView.ts'
import { pool } from './atmosphere.ts'
import { sheet } from './atlas.ts'
import type { Entity } from './world.ts'
import type { Pose } from './gait.ts'
import { anatomy } from './frontier.ts'

// Foot and silhouette bounds are measured in the original 320px-wide render.
// Each atlas contains two seconds sampled at 12 fps. Phase follows travel.
function clip(name: string, width: number, body: number, foot: number, cycles: number) {
  return { image: sheet(name), width, body, foot, cycles }
}
const larva = clip('larvae', 6, 254, 127, 2)
const beetle = clip('beetles', 5.5, 228, 133, 3)
const mouse = clip('mice', 40, 252, 127, 5)
const lizard = clip('iguanas', 44, 268, 143, 3)
const stinger = clip('stingers', 31, 237, 173, 3)
const titan = clip('borer', 640, 254, 106, 4)

const coats = new Map([
  [titan, centipedeCoat],
  [stinger, stingerCoat],
  [lizard, lizardCoat],
  [mouse, mouseCoat],
  [beetle, bugCoat],
  [larva, grubCoat],
])

// Relative skylight on each animation atlas, with extra bounce near the lamp.
const edgeLight = new Map<typeof larva, (reach: number) => number>([
  [larva, () => 0.42],
  [beetle, () => 0.34],
  [mouse, (r) => 0.51 + 0.13 * r],
  [lizard, (r) => 0.55 + 0.14 * r],
  [stinger, (r) => 0.53 + 0.15 * r],
  [titan, () => 0.44],
])

function animation(e: Entity) {
  switch (e.kind) {
    case 'grub':
      return larva
    case 'bug':
      return beetle
    case 'scorpion':
      return e.stage === 4 ? mouse : e.stage === 5 ? lizard : stinger
    case 'centipede':
      return titan
  }
}

// Bake the silhouettes once per animation sheet. The narrow exposed edge
// catches skylight without outlining the entire animal.
const masks = new WeakMap<HTMLImageElement, { shadow: HTMLCanvasElement; rim: HTMLCanvasElement }>()
function silhouettes(image: HTMLImageElement) {
  const cached = masks.get(image)
  if (cached) return cached
  const shadow = document.createElement('canvas')
  shadow.width = 6 * 160
  shadow.height = Math.round((shadow.width * image.naturalHeight) / image.naturalWidth)
  const c = shadow.getContext('2d')!
  c.drawImage(image, 0, 0, shadow.width, shadow.height)
  c.globalCompositeOperation = 'source-in'
  c.fillStyle = '#080411'
  c.fillRect(0, 0, shadow.width, shadow.height)
  const rim = document.createElement('canvas')
  rim.width = shadow.width
  rim.height = shadow.height
  const r = rim.getContext('2d')!
  r.drawImage(shadow, 0, 0)
  r.globalCompositeOperation = 'source-in'
  r.fillStyle = '#8cfff3'
  r.fillRect(0, 0, rim.width, rim.height)
  r.globalCompositeOperation = 'destination-out'
  r.drawImage(shadow, 0, 1.35)
  const result = { shadow, rim }
  masks.set(image, result)
  return result
}

export function drawFauna(
  c: CanvasRenderingContext2D,
  e: Entity,
  t: number,
  pose?: Pose,
  brace = 0,
  lamp?: { x: number; y: number },
  spatial = false,
) {
  const a = animation(e)
  if (!a?.image.naturalWidth) return false
  if (a === lizard && e.young && e.young.age < 2.1) {
    if (!e.escape && !e.refuge && Math.abs(e.home! - e.x) < 8) hatch(c, e, t)
    if (e.young.age < 0) return true
  }
  const large = a === titan
  const cols = large ? 4 : 6
  const sw = a.image.naturalWidth / cols,
    sh = (a.image.naturalHeight * cols) / 24
  const size = e.size ?? 1
  const turn = pose ? pose.phase / (Math.PI * 2 * a.cycles) : t * 0.5
  const frame = Math.floor(24 * (turn + (e.phase ?? 0) / (Math.PI * 2))) % 24
  const w = size * a.width
  const floor = e.kind === 'scorpion' ? 10 : large ? anatomy(e).height / 2 : w * 0.196
  const unit = w / a.body
  c.save()
  c.translate(a === mouse || a === lizard ? -4 * size : 0, floor)
  if (e.kind === 'scorpion' && !e.caught) {
    c.fillStyle = '#140d0bb0'
    c.beginPath()
    c.ellipse(0, 0, w * 0.35, w * 0.024, 0, 0, Math.PI * 2)
    c.fill()
  }
  const breath = t && pose ? (1 - pose.effort) * 0.023 * Math.sin(t * 3 + (e.phase ?? 0)) : 0
  const mode = e.reaction?.mode
  if (e.reaction?.hidden) brace = 1.5
  if (e.job?.work) brace = 0.8 + 0.6 * Math.sin(t * 19)
  if (e.young && e.young.age < 0.44) brace = 4 * (1 - e.young.age / 0.44)
  if (e.activity === 'Clash' || e.activity === 'Hunting') brace = 0.9
  if (e.activity === 'Feeding') brace = 0.65 + 0.5 * Math.sin(13 * t)
  const stance = mode === 'alert' ? 0.09 : mode === 'brace' ? -0.16 : mode === 'flee' ? -0.05 : 0
  c.scale(unit, unit * (1 + breath + stance - 0.12 * brace))
  function paint(img: HTMLImageElement | HTMLCanvasElement) {
    const width = img.width / cols,
      height = (img.height * cols) / 24
    c.drawImage(
      img,
      (frame % cols) * width,
      Math.floor(frame / cols) * height,
      width,
      height,
      -160,
      -a!.foot,
      320,
      (320 * sh) / sw,
    )
  }
  const lit = lamp && !e.caught && e.kind === 'scorpion' && e.y > 0 && !e.escape
  const reach = lamp ? Math.max(0, 1 - Math.hypot(lamp.x - e.x, lamp.y - e.y) / 56) : 0
  const grounded = spatial && !e.caught && !e.escape
  const rimStrength = grounded ? (edgeLight.get(a)?.(reach) ?? 0) : 0
  const masks = lit || rimStrength ? silhouettes(a.image) : undefined
  if (lit && masks && lamp) {
    const side = c.getTransform().a < 0 ? -1 : 1
    const cast = side * Math.tanh((e.x - lamp.x) / 16) * reach
    c.save()
    c.globalAlpha *= 0.28 + 0.32 * reach
    c.transform(1, 0, -cast * 1.25, 0.25 + reach * 0.67, 0, 0)
    paint(masks.shadow)
    c.restore()
  }
  const coat = spatial && coats.get(a)
  if (coat)
    c.drawImage(creatureArt(a.image, coat, frame, cols, 24 / cols), -160, -a.foot, 320, (320 * sh) / sw)
  else paint(a.image)
  if (e.colony?.caldera) mantle(c, t, frame)
  if (armored(e)) carapace(c, frame, t)
  if (masks) {
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha *= rimStrength || 0.37 + 0.24 * reach
    paint(masks.rim)
    if (a === lizard) {
      const x = 94,
        y = -56
      pool(c, x, y, 17, 14, 'ff671a', 0.84)
      pool(c, x, y, 6, 5, 'ffd471', 1)
    }
  }
  c.restore()
  return true
}

// A shell splits along a jagged seam. Both halves follow the nest floor
// as the young animal takes its first steps.
export function hatch(c: CanvasRenderingContext2D, e: Entity, t: number) {
  const age = e.young!.age
  const p = Math.min(1, Math.max(0, age / 0.55))
  c.save()
  c.translate((e.home! - e.x) * (c.getTransform().a < 0 ? -1 : 1), 10)
  c.globalAlpha *= Math.min(1, 2.1 - age)
  for (let i = 0; i < 34; i++) {
    c.strokeStyle = ['#382014', '#81522b', '#daa75e', '#59371e'][i % 4]
    c.lineWidth = 0.55
    const x = Math.sin(i * 37) * 7
    c.beginPath()
    c.moveTo(x - 3, -1 + Math.cos(i) * 1.3)
    c.quadraticCurveTo(x, 0, x + 3, -2 + Math.sin(i * 7) * 1.6)
    c.stroke()
  }
  c.rotate(t && age < 0 ? Math.sin(t * 23) * 0.16 * Math.max(0, 1 + age) : 0)
  for (const d of [-1, 1]) {
    c.save()
    c.translate(d * p * 6, -5.7 + 2.6 * p - 12 * p * (1 - p))
    c.rotate(d * p * 1.12)
    c.scale(d, 1)
    c.beginPath()
    c.moveTo(0, -6.2)
    c.bezierCurveTo(4, -6.2, 6.6, 5.6, 0, 5.6)
    for (let i = 1; i <= 6; i++) c.lineTo((i % 2 ? 1 : -1) * d * 0.95, 5.6 - i * 1.7)
    c.closePath()
    const shell = c.createRadialGradient(-d * 1.4, -3, 0, 0, 0, 6)
    shell.addColorStop(0, '#fffada')
    shell.addColorStop(0.55, '#d9b685')
    shell.addColorStop(1, '#755035')
    c.fillStyle = shell
    c.fill()
    c.clip()
    c.fillStyle = '#653a2680'
    for (let i = 1; i <= 27; i++) {
      c.beginPath()
      c.arc(2 + 2 * Math.cos(i * 11), 4.8 * Math.sin(i * 49), 0.14 + (i % 5) * 0.08, 0, Math.PI * 2)
      c.fill()
    }
    c.restore()
  }
  c.restore()
}
