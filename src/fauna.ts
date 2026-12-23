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
) {
  const a = animation(e)
  if (!a?.image.naturalWidth) return false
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
  if (e.kind === 'scorpion') {
    c.fillStyle = '#140d0bb0'
    c.beginPath()
    c.ellipse(0, 0, w * 0.35, w * 0.024, 0, 0, Math.PI * 2)
    c.fill()
  }
  const breath = t && pose ? (1 - pose.effort) * 0.023 * Math.sin(t * 3 + (e.phase ?? 0)) : 0
  const mode = e.reaction?.mode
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
  const lit = lamp && e.kind === 'scorpion' && e.y > 0 && !e.escape
  const masks = lit ? silhouettes(a.image) : undefined
  const reach = lamp ? Math.max(0, 1 - Math.hypot(lamp.x - e.x, lamp.y - e.y) / 56) : 0
  if (masks && lamp) {
    const side = c.getTransform().a < 0 ? -1 : 1
    const cast = side * Math.tanh((e.x - lamp.x) / 16) * reach
    c.save()
    c.globalAlpha *= 0.28 + 0.32 * reach
    c.transform(1, 0, -cast * 1.25, 0.25 + reach * 0.67, 0, 0)
    paint(masks.shadow)
    c.restore()
  }
  paint(a.image)
  if (masks) {
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha *= 0.37 + 0.24 * reach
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
