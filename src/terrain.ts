import { ridge } from './strata.ts'
import { artReady } from './graphics.ts'
import { sediment } from './materialView.ts'
import { passage } from './dig.ts'
import { roomArt } from './destruction.ts'
import { drawRoom } from './caves.ts'
import { habitats } from './habitats.ts'
import { footing, species, galleryFloor, gallerySpan } from './frontier.ts'
import { geologyArt, bedrockArt, sheet } from './atlas.ts'
import { relief, strataLight, horizon } from './lighting.ts'
import { layers, layerAt } from './depth.ts'
import { save, type Game } from './game.ts'

type Context = CanvasRenderingContext2D
const backdrop = sheet('horizon')
const rockArt = new Image()
rockArt.addEventListener('load', artReady)
rockArt.src = './art/quarry.png'
const { sin, cos, floor, PI } = Math
const hash = (x: number) => {
  const a = sin(x * 14.173 + 73) * 38574
  return a - floor(a)
}
const sat = (x: number) => Math.max(0, Math.min(1, x))
function poly(c: Context, fill: string, ...p: number[]) {
  c.beginPath()
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
  c.closePath()
  c.fillStyle = fill
  c.fill()
}
function rect(c: Context, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function fade(c: Context, x: number, y: number, w: number, h: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  c.fillStyle = g
  c.fillRect(x, y, w, h)
}
// Alternating mirrored tiles keep the painted skyline continuous on reversals.
function tiles(
  c: Context,
  left: number,
  w: number,
  shift: number,
  y: number,
  height: number,
  sy: number,
  sh: number,
  art = rockArt,
) {
  if (!art.naturalWidth) return
  const width = art === backdrop ? 850 : (art.naturalWidth * height) / sh
  for (let i = floor((left - shift) / width); i * width + shift < left + w; i++) {
    c.save()
    c.translate(i * width + shift, y)
    if (i % 2) {
      c.translate(width, 0)
      c.scale(-1, 1)
    }
    c.drawImage(art, 0, sy, art.naturalWidth, sh, -0.5, 0, width + 1, height)
    c.restore()
  }
}
function scenery(c: Context, i: number, type: number, time: number) {
  if (type === 1) {
    const color = '#526947'
    for (let n = 0; n < 3; n++) {
      const x = 34 + n * 16,
        h = 33 + hash(n + i) * 19
      poly(c, color, x, -h, x - 11, 0, x + 11, 0)
    }
    rect(c, -2, -60, 4, 60, color)
    c.translate(0, -60)
    c.rotate(time * 0.54 + i)
    for (let j = 0; j < 3; j++) {
      c.rotate((PI * 2) / 3)
      poly(c, '#f8f0bf', 0, -2, 32, 1, 7, 3, 0, 2)
    }
  } else if (type === 2) {
    for (let n = 0; n < 3; n++) {
      const x = n * 19,
        h = 48 + hash(n + i) * 41
      poly(c, '#5e4850', x, -h, x + 7, -h, x + 11, 0, x - 3, 0)
      rect(c, x, -h + 6, 7, 5, '#edd3ae')
      rect(c, x, -h, 7, 2, '#ff8368')
    }
    for (let j = 0; j < 4; j++) {
      const x = j * 22 - 20
      poly(c, '#443849', x, 0, x, -33, x + 22, -19, x + 22, 0)
      rect(c, x + 3, -16, 14, 4, '#ffc875')
    }
  } else if (type === 4) {
    for (let j = 0; j < 5; j++) {
      const n = 5 * i + j,
        x = j * 35 - 88,
        h = 32 + hash(n) * 112
      rect(c, x, -h, 32, h, '#233c59')
      rect(c, x + 22, -h, 10, h, '#172a46')
      rect(c, x + 6, -h - 7, 18, 7, '#29415f')
      if (h > 92) {
        rect(c, x + 15, -h - 22, 1, 16, '#18304d')
        rect(c, x + 14, -h - 23, 3, 2, '#ff5222')
      }
      for (let y = -h + 4; y < -3; y += 9) {
        rect(c, x + 3, y, 16, 3, '#628baf')
        const r = hash(n * 139 + y)
        if (r > 0.57) rect(c, x + 3 + Math.floor(hash(y) * 4) * 4, y, 3, 3, '#fff8a0')
      }
    }
  } else if (type === 5) {
    const y = -78 - hash(i) * 87
    poly(c, '#5993c5', -125, 0, -12, y, 111, 0)
    poly(c, '#a9d8ee', -125, 0, -12, y, -24, y * 0.57, -10, y * 0.42, -12, 0)
    poly(c, '#f3fcff', -66, y * 0.53, -12, y, 35, y * 0.61, 4, y * 0.69, -7, y * 0.58, -22, y * 0.71)
    for (let j = 0; j < 7; j++) {
      const x = j * 26 - 86,
        h = 12 + hash(i * 7 + j) * 31
      poly(c, '#d7faff', x - 11, 0, x + 6, -h, x + 14, -h * 0.6, x + 16, 0)
      poly(c, '#66c4e6', x + 6, 0, x + 6, -h, x + 14, -h * 0.6, x + 16, 0)
    }
  } else if (type === 6) {
    const y = -55 - hash(i) * 95
    poly(c, '#4a2b3c', -123, 0, -43, y * 0.52, -15, y, 15, y, 40, y * 0.6, 117, 0)
    poly(c, '#271d36', -128, 0, -24, y * 0.55, -15, y, 15, y, 4, y * 0.59, 32, y * 0.33, 26, 0)
    poly(
      c,
      '#ff7829',
      -15,
      y,
      16,
      y,
      11,
      y + 4,
      3,
      y * 0.62,
      27,
      y * 0.31,
      -3,
      y * 0.6,
      1,
      y + 4,
      -13,
      y + 4,
      -44,
      y * 0.53,
    )
    const glow = c.createRadialGradient(0, y, 1, 0, y, 47)
    glow.addColorStop(0, '#ffcb71e0')
    glow.addColorStop(1, '#ff453000')
    c.fillStyle = glow
    c.fillRect(-47, y - 47, 94, 94)
  } else {
    for (let n = 0; n < 3; n++) {
      const x = n * 30,
        h = 26 + hash(n + i) * 64
      poly(c, '#a44a38', x - 24, 0, x - 10, -h, x + 11, -h, x + 15, -h * 0.34, x + 25, 0)
      poly(c, '#f08242', x - 24, 0, x - 10, -h, x - 4, -h, x - 9, 0)
    }
    rect(c, -40, -36, 5, 36, '#673c3b')
    rect(c, -47, -26, 4, 11, '#673c3b')
    rect(c, -47, -18, 8, 4, '#673c3b')
  }
}
const tones = ['', '#538a3d', '#523953', '#d3472b', '#3e739d', '#80cbe9', '#9b3540']
function zone(i: number) {
  return ((i % tones.length) + tones.length) % tones.length
}
function weather(c: Context, l: number, t: number, w: number, time: number, snow: boolean) {
  const count = Math.ceil(w / 8),
    height = Math.max(-t, 300)
  for (let i = 0; i < count; i++) {
    const seed = hash(i + 201),
      r = 0.6 + seed * 1.1
    const age = (hash(i) + (time * (snow ? 32 : 55) * r) / height) % 1
    const y = -height * (snow ? 1 - age : age),
      x = l + hash(56 + i) * w + sin(i + time * 1.6) * 11
    rect(c, x, y, r, snow ? r : 2 * r, snow ? '#ffffffdd' : seed > 0.5 ? '#ffcd55' : '#ff652d')
  }
}
// Mid-distance ore conveyors scroll independently of both the quarry and the road.
function conveyor(c: Context, x: number, t: number) {
  c.save()
  c.translate(x, 0)
  const steel = '#604347',
    lit = '#ba7952'
  for (const base of [0, 114, 228]) {
    const h = 46 + base * 0.16
    for (const sign of [-1, 1]) {
      poly(c, steel, base + sign * 11, 0, base + sign * 6, -h, base + sign * 3, -h, base + sign * 7, 0)
      for (let y = 0; y < h - 16; y += 16)
        poly(c, steel, base + sign * 7, -y, base - sign * 6, -y - 16, base - sign * 6, -y - 14)
    }
    rect(c, base - 10, -h, 20, 6, lit)
    rect(c, base - 8, -h - 4, 16, 6, steel)
  }
  c.save()
  c.translate(-45, -42)
  c.rotate(-0.159)
  rect(c, 0, 0, 310, 5, steel)
  rect(c, 0, -2, 310, 2, lit)
  rect(c, 0, -10, 310, 1, steel)
  for (let j = 0; j < 310; j += 12) rect(c, j, -10, 1, 11, steel)
  for (let j = 0; j < 15; j++) {
    const dx = (j * 20 + t * 17) % 300
    poly(c, '#493441', dx, -2, dx + 4, -7, dx + 10, -6, dx + 15, -2)
  }
  c.restore()
  rect(c, 217, -104, 36, 22, steel)
  rect(c, 214, -106, 42, 3, lit)
  for (let j = 0; j < 4; j++) rect(c, 221 + j * 7, -101, 5, 6, '#ffd392')
  rect(c, 247, -117, 2, 12, steel)
  rect(c, 246, -119, 4, 3, sin(t * 4) > 0 ? '#fff29a' : '#ff4216')
  for (let j = 0; j < 8; j++) {
    const f = (t * 0.22 + j / 8) % 1
    c.fillStyle = 'rgba(78,52,54,' + (1 - f) * 0.45 + ')'
    c.beginPath()
    c.arc(231 - 43 * f, -105 - 31 * f + sin(7 * f) * 5, 3 + f * 10, 0, 2 * PI)
    c.fill()
  }
  c.restore()
}
function skyline(c: Context, g: Game, l: number, t: number, w: number, h: number) {
  const center = l + w * 0.5
  rect(c, l, t, w, h, '#0e3881')
  fade(c, l, -710, w, 447, '#0e3881', '#1261ba', '#239ff3')
  if (backdrop.naturalWidth) {
    tiles(c, l, w, center * 0.83 - 425, -156, 156, 0, backdrop.naturalHeight, backdrop)
    // Keep the extension opaque until it overlaps the panorama's upper edge.
    const sky = c.createLinearGradient(0, -268, 0, -122)
    sky.addColorStop(0, '#239ff3')
    sky.addColorStop(0.79, '#549fd6')
    sky.addColorStop(1, '#549fd600')
    c.fillStyle = sky
    c.fillRect(l, -268, w, 146)
    fade(c, l, -110, w, 110, '#ffecbc00', '#ffdf9f77', '#fff1c7bb')
  } else {
    tiles(c, l, w, center * 0.83 - 417, -266, 266, 0, 576)
    fade(c, l, -268, w, 62, '#239ff3', '#239ff38a', '#239ff300')
  }
  const time = save.reduce ? 0 : g.time
  ridge(c, center, w, time)
  // Same 3200-unit bands as the world generator. Crossfade at their boundaries.
  const band = center / 3200,
    base = floor(band),
    f = sat((band - base - 0.41) / 0.18)
  for (let j = 0; j < 2; j++) {
    const type = zone(base + j)
    if (!type) continue
    c.save()
    c.globalAlpha = j ? f : 1 - f
    if (!c.globalAlpha) {
      c.restore()
      continue
    }
    const tone = tones[type]
    if (type >= 4) fade(c, l, -540, w, 540, tone + '00', tone + '55', tone + 'cc', tone + 'ff')
    else fade(c, l, -275, w, 275, tone + '00', tone + '44', tone + 'e8')
    const offset = center * 0.48
    for (let i = floor((l - offset) / 176) - 1; i * 176 + offset < l + w + 100; i++) {
      c.save()
      c.translate(i * 176 + offset, 0)
      c.globalAlpha *= type >= 4 ? 0.86 : 0.57
      scenery(c, i, type, time)
      c.restore()
    }
    c.restore()
  }
  const offset = center * 0.43
  for (let i = floor((l - offset - 320) / 730); i * 730 + offset < l + w + 180; i++) {
    const x = i * 730 + offset - 145
    if (zone(floor((x + 1600) / 3200)) !== 0) continue
    c.save()
    c.globalAlpha = 0.28
    conveyor(c, x, time)
    c.restore()
  }
  const phase = (g.time * PI) / 68,
    night = sat(0.3 - 0.82 * cos(phase)),
    dusk = (1 - Math.abs(cos(phase))) ** 2
  rect(c, l, t, w, h, 'rgba(226,75,18,' + dusk * 0.43 + ')')
  rect(c, l, t, w, h, 'rgba(15,21,68,' + night * 0.78 + ')')
  horizon(c, l, t, w, time, night)
  if (night > 0) {
    c.globalAlpha = night
    for (let i = 0; i < 80; i++) {
      const x = l + hash(i) * w,
        y = -112 - hash(7 * i) * 385
      rect(c, x, y, 1, 1, '#ffeecc')
    }
    c.globalAlpha = 1
  }
  for (let j = 0; j < 2; j++) {
    const type = zone(base + j),
      opacity = j ? f : 1 - f
    if (type >= 5 && opacity) {
      c.save()
      c.globalAlpha = opacity
      weather(c, l, t, w, time, type === 5)
      c.restore()
    }
  }
  for (let i = floor(l / 26); i * 26 < l + w + 20; i++) {
    const x = i * 26,
      r = 2 + hash(i) * 6
    const type = zone(floor((x + 1600) / 3200))
    if (type === 4) {
      rect(c, x, -4, 27, 4, '#586373')
      rect(c, x, -4, 14, 1, '#f7d864')
      continue
    }
    const ice = type === 5,
      lava = type === 6
    poly(c, ice ? '#aed6eb' : lava ? '#3e2333' : '#ba6734', x - r, 0, x, -r, x + r, -r * 0.55, x + r * 1.6, 0)
    poly(c, ice ? '#fff' : lava ? '#ff7022' : '#e79544', x - r, 0, x, -r, x + r, -r * 0.55, x, -r * 0.45)
  }
}
// Background minerals stay muted so the bright, collectable ore reads first.
const strata = [
  ['#bc5921', '#582714', '#ffd384'],
  ['#863f24', '#48201c', '#ff965c'],
  ['#715146', '#35222d', '#e4bc88'],
  ['#635060', '#272139', '#c7aad0'],
  ['#353951', '#161829', '#91aac7'],
  ['#1e4761', '#180d36', '#55e6f4'],
  ['#642238', '#230e23', '#ff922a'],
  ['#425047', '#1c1729', '#edca78'],
  ['#271438', '#090d25', '#bb68ff'],
]
// Crossfade opposing margins once, then tile without a mirrored seam or
// camera-relative parallax. Rock details stay locked to the collision plane.
const materials = new Map<number, HTMLCanvasElement>()
function material(k: number) {
  const img = k < 3 ? geologyArt : bedrockArt
  if (!img.naturalWidth) return
  const index = [0, 0, 1, 0, 1, 2, 1, 0, 3][k],
    key = index + (k < 3 ? 0 : 4)
  const cached = materials.get(key)
  if (cached) return cached
  const sw = img.naturalWidth / 2,
    sh = img.naturalHeight / 2
  const tile = document.createElement('canvas')
  tile.width = tile.height = 608
  const ctx = tile.getContext('2d')!
  ctx.drawImage(img, sw * (index % 2) + 6, sh * floor(index / 2) + 6, sw - 12, sh - 12, 0, 0, 608, 608)
  for (let axis = 0; axis < 2; axis++)
    for (let j = 0; j < 96; j++) {
      ctx.globalAlpha = 1 - j / 96
      if (axis === 0) ctx.drawImage(tile, 512 + j, 0, 1, 608, j, 0, 1, 608)
      else ctx.drawImage(tile, 0, 512 + j, 608, 1, 0, j, 608, 1)
    }
  materials.set(key, tile)
  return tile
}
function rockFace(c: Context, k: number, l: number, t: number, w: number, b: number) {
  const img = material(k)
  if (!img) return
  const tile = k < 3 ? 680 : 560
  c.save()
  c.globalAlpha = k === 0 ? 0.34 : 0.95
  for (let row = floor(t / tile); row * tile < b; row++)
    for (let col = floor(l / tile); col * tile < l + w; col++)
      c.drawImage(img, 0, 0, 512, 512, col * tile, row * tile, tile, tile)
  // A second seamless period breaks up the repeating rock faces.
  const second = tile * 1.63
  c.globalAlpha = k === 0 ? 0.13 : 0.29
  for (let row = floor(t / second); row * second < b; row++)
    for (let col = floor(l / second); col * second < l + w; col++)
      c.drawImage(img, 0, 0, 512, 512, col * second, row * second, second, second)
  if (k >= 3) {
    c.globalAlpha = 1
    rect(
      c,
      l,
      t,
      w,
      b - t,
      ['', '', '', '#18132155', '#0c193257', '#02233255', '#6c150c42', '#18322d72', '#18072a38'][k],
    )
  }
  c.restore()
}

function mineGalleries(c: Context, g: Game, l: number, t: number, w: number, b: number, spatial: boolean) {
  const drawn = new Set<{ x: number; y: number }>()
  for (const e of g.world.galleries) {
    // A family shares one floor. Drawing a chamber per animal leaves
    // overlapping rims and seams as individual members are eaten.
    const room = e.colony ?? e.lane
    if (room) {
      if (drawn.has(room)) continue
      drawn.add(room)
    }
    const x = room?.x ?? e.home!,
      y = galleryFloor(e),
      span = gallerySpan(e),
      height = e.chamber?.height ?? 1,
      h = e.colony
        ? e.colony.stage === 4
          ? 23
          : e.colony.stage === 6
            ? 42
            : 29
        : footing[e.kind]! * 2 * (e.size ?? 1) + 16
    if (
      x + span < l ||
      x - span > l + w ||
      y < t - span * 0.22 * height ||
      y - Math.max(h, span * 0.57 * height) > b
    )
      continue
    const industrial = species(e.kind)!.power > 0
    if (
      drawRoom(
        c,
        x,
        y,
        span,
        roomArt(e),
        g.time,
        save.reduce,
        g.m,
        g.world.damage.get(e),
        e.colony?.grove,
        spatial ? l + w * 0.5 : undefined,
        e.chamber,
      )
    )
      continue
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.moveTo(-span, 0)
    if (e.colony) {
      c.lineTo(-span + 3, -h * 0.62)
      for (let j = -8; j <= 8; j++) c.lineTo((span * j) / 9, -h * (1.02 - 0.003 * j * j + hash(x + j) * 0.11))
      c.lineTo(span - 3, -h * 0.68)
    } else {
      c.lineTo(-span + 5, -h * 0.71)
      c.lineTo(-span + 22, -h)
      c.lineTo(span - 21, -h)
      c.lineTo(span - 4, -h * 0.7)
    }
    c.lineTo(span, 0)
    c.closePath()
    c.fillStyle = '#100e19'
    c.fill()
    c.lineWidth = 3
    c.strokeStyle = industrial ? '#55473e' : '#271d24'
    c.stroke()
    c.clip()
    fade(c, -span, -h, 2 * span, h, industrial ? '#161c2e' : '#150f1a', industrial ? '#44302b' : '#342021')
    for (let j = 0; j < 5; j++) {
      const px = ((j - 2) * (span - 16)) / 2
      if (industrial) {
        rect(c, px - 4, -h, 8, h, '#10131c')
        rect(c, px - 3, -h, 2, h, '#384150')
      } else {
        poly(c, '#120e17', px - 14, -h, px, -h * 0.65, px + 12, -h)
      }
    }
    if (industrial) {
      for (const side of [-1, 1]) {
        const px = side * (span - 30)
        rect(c, px - 6, -h + 3, 12, 2.6, '#ffe0a2')
        fade(c, px - 9, -h + 6, 18, h * 0.8, '#ffb54550', '#ff912200')
      }
    }
    if (e.colony) {
      for (let i = 0; i < 34; i++) {
        const px = (hash(i + x) * 2 - 1) * span,
          r = 0.8 + hash(i - x) * 2.2
        poly(c, '#80523eb0', px - r, 0, px, -r, px + 2 * r, 0)
        poly(c, '#efbc7c72', px - r, 0, px, -r, px + 0.7 * r, -r * 0.58)
      }
    }
    c.restore()
    rect(c, x - span, y - 1, span * 2, 4, industrial ? '#756359' : '#4b3430')
    rect(c, x - span, y - 1, span * 2, 1, industrial ? '#e4b375' : '#996f4c')
  }
}
function excavationDebris(c: Context, g: Game) {
  if (save.reduce) return
  for (const { marks, width } of g.tracks.active.values()) {
    const head = marks.at(-1),
      tail = marks.at(-2)
    if (!head || !tail || g.time - head.time > 0.12) continue
    c.save()
    c.translate(head.x, head.y)
    c.rotate(Math.atan2(head.y - tail.y, head.x - tail.x))
    for (let i = 0; i < 14; i++) {
      const f = (i * 0.618 + g.time * 2) % 1
      c.fillStyle = i % 3 ? '#af7952' : '#66432e'
      c.globalAlpha = 1 - f
      c.beginPath()
      c.arc(
        (0.45 - f) * width,
        (i % 2 ? 1 : -1) * width * (0.32 + 0.34 * Math.sin(f * 3.14)),
        width * (0.014 + 0.025 * (i % 3)),
        0,
        Math.PI * 2,
      )
      c.fill()
    }
    c.restore()
  }
}
function geology(c: Context, l: number, t: number, w: number, b: number) {
  for (let k = layerAt(t); k <= layerAt(b); k++) {
    const depth = layers[k].depth
    const a = Math.max(t, depth),
      end = Math.min(b, layers[k + 1]?.depth ?? Infinity)
    const [light, dark, edge] = strata[k]
    c.save()
    c.beginPath()
    c.rect(l, a, w, end - a)
    c.clip()
    fade(
      c,
      l,
      depth,
      w,
      Math.min(800, end - depth + 800),
      light + (k < 3 ? '48' : 'bd'),
      dark + (k < 3 ? '90' : 'fc'),
    )
    if (end > depth + 800) rect(c, l, depth + 800, w, end - depth - 800, dark + 'fc')
    rockFace(c, k, l, a, w, end)
    if (k > 0 && a === depth) {
      for (let i = floor(l / 53); i * 53 < l + w; i++) {
        const x = i * 53,
          h = 6 + hash(i + k) * 12
        poly(c, dark, x, depth, x + 54, depth, x + 54, depth + 4, x + 16, depth + h, x, depth + 4)
        poly(
          c,
          edge + '80',
          x,
          depth,
          x + 54,
          depth,
          x + 54,
          depth + 2,
          x + 16,
          depth + h * 0.51,
          x,
          depth + 2,
        )
      }
    }
    c.restore()
  }
}
function baseSoil(c: Context, l: number, t: number, w: number, b: number) {
  rect(c, l, Math.max(0, t), w, b - Math.max(0, t), '#51221d')
  for (let i = Math.max(0, floor(t / 240)); i * 240 < b; i++) {
    const y = 240 * i
    if (y >= b || y + 240 < t) continue
    c.save()
    if (i % 2) {
      c.translate(0, 2 * y + 240)
      c.scale(1, -1)
    }
    tiles(c, l, w, 0, y, 240, 584, 438)
    c.restore()
  }
  geology(c, l, t, w, b)
  c.save()
  c.globalAlpha = 0.8
  if (b > layers[3].depth) {
    c.beginPath()
    c.rect(l, 0, w, layers[3].depth)
    c.clip()
  }
  if (t < layers[3].depth) strataLight(c, l, t, w, b)
  c.restore()
  // Mineral streaks and fractured stones are anchored to the ground.
  for (let i = floor(l / 40) - 1; i * 40 < l + w + 20; i++) {
    const x = i * 40
    for (let j = Math.max(0, floor(t / 79) - 1); j * 79 < b + 20; j++) {
      const key = i + 711 * j,
        y = 15 + 79 * j + hash(key) * 61
      if (y < t - 20 || y > b + 20 || y >= layers[2].depth) continue
      const a = x + hash(key + 10) * 37,
        r = 2 + hash(key - 61) * 8
      poly(
        c,
        '#170f2055',
        a - r,
        y,
        a,
        y - r * 0.62,
        a + r,
        y - r * 0.25,
        a + r * 0.6,
        y + r * 0.48,
        a - r * 0.55,
        y + r * 0.46,
      )
      poly(c, '#f9b57547', a - r, y, a, y - r * 0.62, a + r, y - r * 0.25, a - r * 0.24, y)
      rect(c, a - r * 2, y + 7, r * 0.62, 1, '#ffbf742e')
    }
    const y = 8 + hash(i) * 6
    poly(c, '#b3511e', x, 0, x + 41, 0, x + 41, 8, x + 13, y, x, 8)
    poly(c, '#ec9029', x, 0, x + 41, 0, x + 40, 5, x + 18, y - 5, x, 5)
    rect(c, x, 0, 41, 2, '#ffe499')
    const r = hash(i + 44) * 25
    rect(c, x + r, 4, 5, 1.3, '#ffce68')
  }
}

// Only immutable world artwork belongs here. Tunnels, sediment, lighting,
// and camera-dependent biome transitions are composited after the cache.
const chunks = new Map<string, HTMLCanvasElement>()
function soil(c: Context, l: number, t: number, w: number, b: number) {
  if (!relief || !rockArt.naturalWidth || !geologyArt.naturalWidth || !bedrockArt.naturalWidth) {
    baseSoil(c, l, t, w, b)
  } else {
    // Quantize zoom so camera motion doesn't continually rebuild the cache.
    const scale = Math.min(8, 2 ** floor(Math.log2(c.getTransform().a)))
    const span = 512 / scale
    // Overlap opaque neighbours by two texels to avoid hairline seams.
    const pad = 1 / scale
    for (let i = floor(l / span); i * span < l + w; i++) {
      for (let j = Math.max(0, floor(t / span)); j * span < b; j++) {
        const key = scale + ':' + i + ':' + j
        const x = i * span - pad,
          y = j * span - pad
        let tile = chunks.get(key)
        if (tile) chunks.delete(key)
        else {
          // Reuse the least recently drawn buffer at ~24 MiB of RGBA pixels.
          if (chunks.size >= 24) {
            const oldest = chunks.keys().next().value!
            tile = chunks.get(oldest)!
            chunks.delete(oldest)
          } else {
            tile = document.createElement('canvas')
            tile.width = tile.height = 514
          }
          const ctx = tile.getContext('2d', { alpha: false })!
          ctx.setTransform(scale, 0, 0, scale, -x * scale, -y * scale)
          baseSoil(ctx, x, Math.max(0, y), span + 2 * pad, y + span + 2 * pad)
        }
        chunks.set(key, tile)
        c.drawImage(tile, x, y, span + 2 * pad, span + 2 * pad)
      }
    }
  }
  const band = (l + w * 0.5) / 3200,
    f = sat((band - floor(band) - 0.41) / 0.18)
  for (let j = 0; j < 2; j++) {
    const type = zone(floor(band) + j),
      opacity = j ? f : 1 - f
    if (type < 4 || !opacity) continue
    c.save()
    c.globalAlpha = opacity
    if (type === 4) fade(c, l, 0, w, 316, '#26374ad9', '#1e335e00')
    if (type === 5) fade(c, l, 0, w, 720, '#bdeeffed', '#4899c6bb', '#24367984')
    if (type === 6) fade(c, l, 0, w, 720, '#311431db', '#57182e66', '#ea391176')
    rect(c, l, 0, w, 3, ['#8894ac', '#f2feff', '#ff8622'][type - 4])
    c.restore()
  }
  if (t < 370 && b > 320) {
    rect(c, l, 321, w, 50, '#372737')
    rect(c, l, 325, w, 39, '#191724')
    for (let x = floor(l / 85) * 85; x < l + w; x += 85) {
      rect(c, x, 324, 7, 41, '#3b3440')
      rect(c, x + 1, 324, 1, 41, '#796162')
      rect(c, x + 32, 326, 18, 2, '#f7b76b')
      fade(c, x + 26, 328, 30, 27, '#f59e3927', '#f59e3900')
    }
    rect(c, l, 364, w, 2, '#837072')
  }
}
type Stroke = { path: Path2D; size: number }
type Trace = { count: number; min: number; max: number; strokes: Stroke[] }
const traces = new WeakMap<Float32Array, Trace>()
function cache(block: Float32Array) {
  let item = traces.get(block)
  if (!item) {
    item = { count: 0, min: Infinity, max: -Infinity, strokes: [] }
    traces.set(block, item)
  }
  for (let n = item.count + 1; n <= block[0]; n += 5) {
    const x = block[n],
      y = block[n + 1],
      u = block[n + 2],
      v = block[n + 3],
      size = block[n + 4]
    item.min = Math.min(item.min, y, v)
    item.max = Math.max(item.max, y, v)
    let line = item.strokes.at(-1)
    if (!line || line.size !== size) {
      line = { path: new Path2D(), size }
      item.strokes.push(line)
    }
    if (n === 1 || x !== block[n - 3] || y !== block[n - 2] || size !== block[n - 1]) line.path.moveTo(x, y)
    line.path.lineTo(u, v)
  }
  item.count = block[0]
  return item
}
function visibleTrails(g: Game, l: number, t: number, w: number, b: number) {
  const paths: Stroke[] = []
  for (const { marks, width } of g.tracks.active.values()) {
    let lastSize = 0
    for (let i = 1; i < marks.length; i++) {
      const a = marks[i - 1],
        z = marks[i]
      if (z.x < l - width || z.x > l + w + width || z.y < t - width || z.y > b + width) {
        lastSize = 0
        continue
      }
      const size = (width / 33) * Math.min(1, Math.ceil((3 - g.time + a.time) * 4) / 10)
      if (size <= 0) continue
      if (size !== lastSize) {
        const path = new Path2D()
        path.moveTo(a.x, a.y)
        paths.push({ path, size })
        lastSize = size
      }
      paths.at(-1)!.path.lineTo(z.x, z.y)
    }
  }
  for (let i = floor((l - 60) / 512); i <= floor((l + w + 60) / 512); i++) {
    const blocks = g.trails.get(i)
    if (!blocks) continue
    for (const block of blocks) {
      const item = cache(block)
      if (item.max + 55 >= t && item.min - 55 <= b) paths.push(...item.strokes)
    }
  }
  return paths
}

// Half-resolution depth profile for the WebGL cutaway. Draw outside to
// inside across all paths so overlapping cuts share a continuous floor.
export function excavationMask(c: Context, g: Game, l: number, t: number, w: number, h: number) {
  const sx = c.canvas.width / w,
    sy = c.canvas.height / h
  c.resetTransform()
  c.fillStyle = '#000'
  c.fillRect(0, 0, c.canvas.width, c.canvas.height)
  c.setTransform(sx, 0, 0, sy, -l * sx, -t * sy)
  c.lineJoin = c.lineCap = 'round'
  const paths = visibleTrails(g, l, t, w, t + h)
  const sand = g.materials.sand.filter(
    (s) => s.x + 2 * s.r >= l && s.x - 2 * s.r <= l + w && s.y + 2 * s.r >= t && s.y - 2 * s.r <= t + h,
  )
  for (const [width, color] of [
    [58, '#090000'],
    [52, '#140000'],
    [46, '#200'],
    [41, '#600'],
    [36, '#c00'],
    [31, '#f00'],
  ] as const) {
    c.strokeStyle = color
    for (const p of paths) {
      c.lineWidth = width * p.size
      c.stroke(p.path)
    }
    for (const s of sand) {
      const offset = s.r * s.fill
      if (offset >= s.r) continue
      c.lineWidth = (width * (s.r - offset)) / 16.5
      c.beginPath()
      c.moveTo(s.from.x, s.from.y - offset)
      c.lineTo(s.x, s.y - offset)
      c.stroke()
    }
  }
  // Red holds excavation. Green holds distance bands for the rig's shadow.
  // Stroke the full silhouette once per band to avoid stacking at elbows.
  const [head, neck] = g.m.points
  if (head && neck) {
    c.save()
    c.globalCompositeOperation = 'lighter'
    const a = Math.atan2(head.y - neck.y, head.x - neck.x)
    const scale = g.size
    c.beginPath()
    c.moveTo(head.x + Math.cos(a) * 13 * scale, head.y + Math.sin(a) * 13 * scale)
    for (const p of g.m.points) c.lineTo(p.x, p.y)
    for (const [width, value] of [
      [53, 10],
      [47, 18],
      [42, 37],
      [38, 54],
      [34, 68],
      [30, 68],
    ]) {
      c.lineWidth = width * scale
      c.strokeStyle = 'rgb(0,' + value + ',0)'
      c.stroke()
    }
    c.restore()
  }
  return paths.length > 0 || sand.length > 0
}

function tunnels(c: Context, g: Game, l: number, t: number, w: number, b: number) {
  const paths = visibleTrails(g, l, t, w, b)
  if (!paths.length) return
  c.lineJoin = c.lineCap = 'round'
  const k = layerAt(g.m.y)
  for (const [width, col] of [
    [41, k < 3 ? '#a85632' : strata[k][2] + '80'],
    [38, k < 3 ? '#4e2921' : strata[k][1]],
    [33, k < 3 ? '#21151b' : '#0a0817'],
  ] as const) {
    c.strokeStyle = col
    for (const p of paths) {
      c.lineWidth = width * p.size
      c.stroke(p.path)
    }
  }
}
// Cache the close-up sand at native resolution. Repeating the world-anchored
// grain tile keeps texture stable even at the opening microscope scale.
let grains: HTMLCanvasElement | undefined
function fineSand(c: Context, l: number, t: number, w: number, b: number, size: number) {
  if (size >= 0.48) return
  if (!grains) {
    grains = document.createElement('canvas')
    grains.width = grains.height = 512
    const ctx = grains.getContext('2d')!
    for (let i = 0; i < 16500; i++) {
      const x = hash(i + 1) * 512,
        y = hash(i + 30000) * 512,
        r = 0.55 + hash(i + 60000) ** 5 * 4
      ctx.fillStyle = '#180b1e6b'
      ctx.beginPath()
      ctx.ellipse(x, y, r * 0.68, r * 0.49, i, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffdda563'
      ctx.fillRect(x - r * 0.35, y - r * 0.27, r * 0.6, 0.54)
    }
  }
  c.save()
  c.globalAlpha = Math.min(0.44, (0.48 - size) * 1.2)
  const tile = 64
  for (let i = floor(l / tile); i * tile < l + w; i++)
    for (let j = Math.max(0, floor(t / tile)); j * tile < b; j++)
      c.drawImage(grains, i * tile, j * tile, tile, tile)
  c.restore()
}
// A single vertically feathered layer avoids seams at depth transitions.
let beds: HTMLCanvasElement | undefined
function closeRock() {
  if (beds) return beds
  const stone = material(0)
  if (!stone) return
  const tile = document.createElement('canvas')
  tile.width = 512
  tile.height = 2048
  const ctx = tile.getContext('2d')!
  for (let i = 0; i < 4; i++) ctx.drawImage(stone, 0, 0, 512, 512, 0, i * 512, 512, 512)
  const fade = ctx.createLinearGradient(0, 0, 0, 2048)
  for (const [depth, alpha] of [
    [0, 0],
    [0.2, 0.18],
    [0.5, 0.44],
    [0.75, 0.48],
    [0.94, 0.39],
    [1, 0],
  ])
    fade.addColorStop(depth, 'rgba(0,0,0,' + alpha + ')')
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 512, 2048)
  return (beds = tile)
}

export function drawTerrain(
  c: Context,
  g: Game,
  left: number,
  top: number,
  w: number,
  h: number,
  meshTunnels = false,
): void {
  const b = top + h
  c.save()
  c.imageSmoothingEnabled = true
  if (top < 0) {
    // At the microscopic zoom the distant quarry stays legible above the ground.
    const backdropScale = Math.min(1, Math.max(0.18, w / 287))
    c.save()
    c.scale(backdropScale, backdropScale)
    skyline(c, g, left / backdropScale, top / backdropScale, w / backdropScale, h / backdropScale)
    c.restore()
  }
  if (b > 0) {
    c.beginPath()
    c.rect(left, 0, w, b)
    c.clip()
    soil(c, left, top, w, b)
    habitats(c, g, left, top, w, b)
    // Cool the unlit rock behind the playable layer, preserving shallow daylight.
    const dark = c.createLinearGradient(0, 0, 0, 360)
    dark.addColorStop(0, '#090d1900')
    dark.addColorStop(0.36, '#08101f53')
    dark.addColorStop(1, '#03081892')
    c.fillStyle = dark
    c.fillRect(left, top, w, h)
    if (top < 600 && b > 110) {
      const rock = closeRock()
      if (rock)
        for (let i = floor(left / 245); i * 245 < left + w; i++) c.drawImage(rock, i * 245, 110, 245, 490)
    }
    fineSand(c, left, top, w, b, g.size)

    if (!meshTunnels) tunnels(c, g, left, top, w, b)
    excavationDebris(c, g)
    sediment(c, g, save.reduce, { left, top, right: left + w, bottom: b })
    if (!meshTunnels) drawGalleries(c, g, left, top, w, h)
  }
  c.restore()
}

// In the cutaway the chambers sit in front of the rock, so a dug path
// cannot paint a solid wall over the gallery's fixtures and openings.
export function drawGalleries(
  c: Context,
  g: Game,
  left: number,
  top: number,
  w: number,
  h: number,
  spatial = false,
) {
  const b = top + h
  if (b <= 0 || !g.world.galleries.length) return
  c.save()
  c.beginPath()
  c.rect(left, 0, w, b)
  c.clip()
  for (const e of g.world.galleries) {
    const p = e.passage
    if (!p?.crossing) continue
    if (
      Math.max(p.from, p.to) < left - 20 ||
      Math.min(p.from, p.to) > left + w + 20 ||
      Math.max(p.crossing.y, p.crossing.targetY) < top - 25 ||
      Math.min(p.crossing.y, p.crossing.targetY) > b + 25
    )
      continue
    passage(c, e, g.time)
  }
  for (const { x, y, dx, dy, r } of g.world.links) {
    if (x > left + w || x + dx < left || Math.min(y, y + dy) > b + r || Math.max(y, y + dy) < top - r)
      continue
    // Shear the section so the vertical clearance matches linkFloor.
    c.save()
    c.transform(1, dy / dx, 0, 1, x, y)
    const lining = c.createLinearGradient(0, -r, 0, r)
    lining.addColorStop(0, '#342431')
    lining.addColorStop(0.13, '#0c0a19')
    lining.addColorStop(0.66, '#151931')
    lining.addColorStop(0.94, '#423544')
    lining.addColorStop(1, '#ad7958')
    c.fillStyle = lining
    c.fillRect(0, -r, dx, 2 * r)
    for (let i = 0; i < dx; i += 4) {
      const size = r * (0.05 + 0.28 * hash(i + x))
      poly(c, '#211927', i, -r, i + 3, -r + size, i + 8, -r)
      poly(c, '#735444', i, r, i + 2, r - size * 0.46, i + 6, r)
    }
    c.restore()
  }
  mineGalleries(c, g, left, top, w, b, spatial)
  for (const e of g.world.galleries)
    if (e.passage && !e.passage.crossing && e.home! > left - 160 && e.home! < left + w + 160)
      passage(c, e, g.time)
  c.restore()
}
