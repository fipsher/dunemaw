import { sprite } from './atlas.ts'
import { trajectory } from './debris.ts'
import { fixture, ridge, ribs, roofHeight, roofLoss, type RoomArt, type Ruin } from './destruction.ts'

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

// Keep the feathered painting immutable. Rooms sharing it can have different damage.
type Strip = { x: number; broken: ImageData }
const roofs = new WeakMap<HTMLCanvasElement, Map<number, Strip>>()
const variants = new Map<HTMLCanvasElement, { panel: HTMLCanvasElement; mask: number }>()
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
  return { x, broken }
}

export function prepareRoof(
  panel: HTMLCanvasElement,
  top: number,
  room: Ruin | undefined,
  now: number,
  direction = 1,
) {
  if (!room) return panel
  let mask = 0
  for (let i = 0; i < ribs.length; i++) {
    const start = room.falls[direction === 1 ? i : ribs.length - 1 - i]
    if (start !== undefined && start <= now) mask |= 1 << i
  }
  if (!mask) return panel
  for (const [image, key] of variants) {
    if (key.panel === panel && key.mask === mask) {
      variants.delete(image)
      variants.set(image, key)
      return image
    }
  }
  // Limit to four full paintings across all biomes, reusing the oldest surface.
  const image = variants.size >= 4 ? variants.keys().next().value! : document.createElement('canvas')
  variants.delete(image)
  image.width = panel.width
  image.height = panel.height
  const ctx = image.getContext('2d')!
  ctx.drawImage(panel, 0, 0)
  let strips = roofs.get(panel)
  if (!strips) roofs.set(panel, (strips = new Map()))
  for (let i = 0; i < ribs.length; i++) {
    if (!(mask & (1 << i))) continue
    let strip = strips.get(i)
    if (!strip) {
      strip = fracture(panel, i, top)
      strips.set(i, strip)
    }
    ctx.putImageData(strip.broken, strip.x, 0)
  }
  variants.set(image, { panel, mask })
  return image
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

// Fracture grit precedes the large slabs. Bounce, spin and the first
// impact plume all share the same ballistic clock.
function rubble(c: Context, x: number, y: number, age: number, seed: number, room?: Ruin, now = 0) {
  const rock = sprite('rock', 96)
  const settled = age > 2.6
  c.save()
  c.translate(x, 0)
  if (room && age > 0.46) {
    // Fine scree fills the gaps underneath the blocks.
    const build = clamp((age - 0.46) * 4)
    c.beginPath()
    c.moveTo(-18, 0.5)
    for (let i = -18; i <= 18; i++) {
      const depth =
        ridge(room, x + i, now) * 0.68 + (1.6 + noise(seed + i) * 2.1) * build * (1 - Math.abs(i) / 18)
      c.lineTo(i, 0.45 - depth)
    }
    c.lineTo(18, 0.5)
    const bed = c.createLinearGradient(0, -6, 0, 1)
    bed.addColorStop(0, '#95603c')
    bed.addColorStop(0.52, '#41261a')
    bed.addColorStop(1, '#211613')
    c.fillStyle = bed
    c.fill()
  }
  if (age > 0.42 || !room) {
    c.fillStyle = '#140c0999'
    c.beginPath()
    c.ellipse(0, 0.12, 17, 1.55, 0, 0, Math.PI * 2)
    c.fill()
  }
  for (let j = 0; j < (settled ? 16 : 38); j++) {
    const id = seed * 117 + j * 13
    const chip = j >= 16
    const t = age + (chip && room ? 0.18 : 0) - noise(id + 3) * 0.21
    if (t < 0) continue
    const offset = j === 0 ? 0 : (noise(id + 1) - 0.5) * 27
    const r = chip
      ? 0.25 + noise(id + 2) * 0.72
      : j === 0 && room
        ? 5.3 + noise(id + 10) * 1.6
        : (1.5 + noise(id + 2) * 3.2) * (1 - 0.033 * Math.abs(offset))
    const vx = (noise(id + 5) - 0.5) * (chip ? 26 : 10) + offset * 0.25
    const top = room ? -110 * roofHeight((x + offset) / 110) : y
    const h = Math.max(1, -top - r * 0.65)
    const flight = trajectory(h, vx, chip ? 0.39 : 0.19 + 0.12 * noise(id + 7), t)
    const px = offset + flight.x
    const since = t - flight.fall
    const pile = room ? ridge(room, x + px, now) : 0
    const py = flight.y - r * 0.65 - pile * clamp((since + 0.05) * 12) * (j === 0 ? 0.06 : 0.48)
    if (!chip && !flight.landed && room) {
      c.fillStyle = '#1c110b70'
      c.beginPath()
      c.ellipse(px, 0, r * (1 + 0.008 * py), 0.7, 0, 0, Math.PI * 2)
      c.fill()
    }
    c.save()
    c.translate(px, py)
    c.rotate(noise(id + 4) * 6.28 + flight.x / Math.max(1, r))
    if (rock && !chip) c.drawImage(rock, -r, -r * 0.82, r * 2, r * 1.64)
    else {
      c.fillStyle = j % 3 ? '#ac703e' : '#ffce87'
      c.fillRect(-r, -r * 0.7, r * 2, r * 1.4)
    }
    c.restore()
    if (!settled && j < 10 && since > 0 && since < 1.78) {
      const f = since / 1.78
      const drift = Math.sign(vx) * (1 - Math.exp(-4 * f)) * (9 + 14 * noise(id + 6))
      const lift = 2 + Math.sqrt(f) * (11 + 24 * noise(id + 8))
      dust(c, px + drift, -lift, 8 + f * 19, clamp(f * 16) * (1 - f) ** 1.5 * 0.91)
    }
  }
  c.restore()
}

export function drawDamage(c: Context, room: Ruin, art: RoomArt, now: number, seed: number) {
  for (let i = 0; i < ribs.length; i++) {
    const start = room.falls[i]
    if (start === undefined || start > now + 0.21) continue
    const x = ribs[i],
      y = -110 * roofHeight(x / 110)
    const age = now - start
    cracks(c, x, y, seed + i)
    if (age >= 0) {
      // Broken lip follows the same tapered span as the collision opening.
      c.beginPath()
      for (let j = -16; j <= 16; j++) {
        const roof = -110 * roofHeight((x + j) / 110)
        c.lineTo(x + j, roof - roofLoss(j) * 110 * (0.62 + noise(seed + j + i) * 0.46))
      }
      for (let j = 16; j >= -16; j--) {
        const roof = -110 * roofHeight((x + j) / 110)
        c.lineTo(x + j, roof - roofLoss(j) * 110 * noise(seed + j * 3) * 0.34)
      }
      const seam = c.createLinearGradient(0, y - 7, 0, y + 1)
      seam.addColorStop(0, '#100d0ae6')
      seam.addColorStop(0.8, '#25160eab')
      seam.addColorStop(1, '#c6864a6b')
      c.fillStyle = seam
      c.fill()
    }
    if (age < 1.15) {
      for (let j = 0; j < 5; j++) {
        const f = clamp((age + 0.12 - 0.05 * j) / 1.07)
        dust(c, x + (j - 2) * 6, y + f * 30, 6 + f * 12, Math.sin(Math.PI * f) * 0.34)
      }
    }
    rubble(c, x, y, age, seed + i, room, now)
    // The arch sheds broad plates after the fine grit, on the same
    // gravity clock as the smaller fragments. Keep the talus on the ridge.
    if (age >= 0) {
      const rock = sprite('rock', 96)
      for (const side of [-1, 1]) {
        const id = seed + i * 37 + side
        const t = age - 0.04 - 0.14 * noise(id)
        if (t < 0) continue
        const half = 4.2 + noise(id + 3) * 4.4
        const arc = trajectory(-y - 3, side * (3 + noise(id) * 7), 0.16, t)
        const px = x + side * 6 + arc.x
        const pile = ridge(room, px, now)
        const since = t - arc.fall
        if (since >= 0 && since < 0.64) {
          dust(c, px + side * since * 23, -since * 13, 5 + since * 26, 0.57 * (1 - since / 0.64))
        }
        c.save()
        c.translate(px, arc.y - 2.2 - pile * 0.72)
        c.rotate(
          side * (0.09 + Math.min(t, arc.fall) * 1.18) * Math.max(0.26, 1 - Math.max(0, since) * 3) +
            (noise(id + 5) - 0.5) * 0.51,
        )
        c.scale(half * side, 2.4 + noise(id + 7) * 2.1)
        c.beginPath()
        c.moveTo(-1, -0.28)
        c.lineTo(-0.53, -1)
        c.lineTo(0.8, -0.72)
        c.lineTo(1, 0.37)
        c.lineTo(0.51, 0.91)
        c.lineTo(-0.84, 0.58)
        c.closePath()
        c.fillStyle = '#241620'
        c.fill()
        c.clip()
        if (rock) c.drawImage(rock, -1, -1, 2, 2)
        c.fillStyle = '#28181bc7'
        c.beginPath()
        c.moveTo(-1, -0.28)
        c.lineTo(0.3, 0.06)
        c.lineTo(1, -0.2)
        c.lineTo(1, 1)
        c.lineTo(-1, 1)
        c.fill()
        c.fillStyle = '#ffc37eac'
        c.beginPath()
        c.moveTo(-1, -0.28)
        c.lineTo(-0.53, -1)
        c.lineTo(0.8, -0.72)
        c.lineTo(-0.44, -0.63)
        c.fill()
        c.restore()
      }
    }
  }
  if (room.repairs) {
    const stone = sprite('rock', 96)
    if (stone)
      for (let j = 0; j < Math.min(5, room.repairs) * 5; j++) {
        const row = Math.floor(j / 5)
        const r = 2.7 + noise(seed + j) * 1.9
        c.drawImage(
          stone,
          fixture(art) + ((j % 5) - 2) * (6 - row * 0.67) - r,
          -r * 1.35 - row * 3.1,
          r * 2,
          r * 1.55,
        )
      }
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
  rubble(c, x, -5, age, seed + 7)
}
