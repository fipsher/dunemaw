import { sheet } from './atlas.ts'
import { pool, beam } from './atmosphere.ts'
import { trajectory } from './debris.ts'
import { masonry, isGate, type Temple } from './ruins.ts'
import type { Game } from './game.ts'

type C = CanvasRenderingContext2D
const backdrop = sheet('sanctum'),
  atlas = sheet('reliquary'),
  sentinel = sheet('sentinel')
const { sin, cos, PI } = Math
function seed(i: number) {
  const n = sin(i * 17.578 + 77) * 473.29
  return n - Math.floor(n)
}
const clamp = (v: number) => Math.min(1, Math.max(0, v))

// Match the painted ledge to the physical floor. Fade the edges into
// surrounding bedrock once, independent of screen zoom.
const chamber = document.createElement('canvas')
chamber.width = 0
backdrop.onload = () => {
  chamber.width = backdrop.width
  chamber.height = backdrop.height
  const c = chamber.getContext('2d')!
  c.drawImage(backdrop, 0, 0)
  c.globalCompositeOperation = 'destination-in'
  for (const [x, y] of [
    [chamber.width, 0],
    [0, chamber.height],
  ]) {
    const g = c.createLinearGradient(0, 0, x, y)
    g.addColorStop(0, 'transparent')
    g.addColorStop(x ? 0.065 : 0.13, 'black')
    g.addColorStop(x ? 0.935 : 0.81, 'black')
    g.addColorStop(1, 'transparent')
    c.fillStyle = g
    c.fillRect(0, 0, chamber.width, chamber.height)
  }
}

function dust(c: C, x: number, y: number, t: number, spread: number) {
  if (t < 0 || t > 1.65) return
  for (let j = 0; j < 20; j++) {
    const n = seed(j + 30),
      u = t * (0.68 + n * 0.52)
    const w = (6 + u * 24) * (0.5 + seed(j) * 0.7)
    const dx = (seed(j + 14) - 0.5) * (spread + u * 58)
    pool(
      c,
      x + dx,
      y - u * (8 + 22 * n),
      w,
      w * 0.84,
      j % 3 ? 'bfa88a' : '685448',
      0.61 * clamp(1 - u * 0.74),
    )
  }
}

function structure(c: C, i: number, age: number, reduced: boolean) {
  const gate = isGate(i),
    w = gate ? 66 : 44,
    h = gate ? 117 : 145
  const sx = gate ? 486 : 110,
    sw = gate ? 503 : 300
  if (!atlas.naturalWidth) return
  if (age < 0) {
    pool(c, 0, 0, w * 1.1, 14, '100d11', 1)
    c.drawImage(atlas, sx, 7, sw, 874, -w / 2, -h, w, h + 1)
    return
  }
  const t = reduced ? 4 : Math.min(4, age)
  const rows = gate ? 7 : 9,
    cols = gate ? 5 : 3
  const dx = w / cols,
    dy = h / rows
  // Break the original masonry along shared jagged seams. Each fragment
  // retains its own piece of the relief through free fall, rotation and skid.
  function corner(j: number, k: number) {
    const n = 31 * k + 7 * j + i
    return [
      (j + (j === 0 || j === cols ? 0 : (seed(n) - 0.5) * 0.77)) * dx,
      (k + (k === 0 || k === rows ? 0 : (seed(n + 6) - 0.5) * 0.73)) * dy,
    ]
  }
  for (let k = 0; k < rows; k++)
    for (let j = 0; j < cols; j++) {
      const n = k * 97 + j * 11 + i * 53
      const x = (j + 0.5) * dx,
        y = (k + 0.5) * dy
      const a = Math.max(0, t - (h - y) * 0.0016 - seed(n) * 0.08)
      const vx = (seed(n + 3) - 0.5) * 55 + (x - w / 2) * (i === 1 || i === 2 ? 2.45 : 0.36)
      const p = trajectory(h - y, vx, 0.12 + 0.16 * seed(n + 2), a)
      const settle = clamp(a / p.fall)
      const size = 1 - (0.48 + 0.29 * seed(n + 4)) * settle ** 3
      const pile = 1 + seed(n + 5) * 6 * Math.max(0, 1 - Math.abs(x - w / 2 + p.x) / 42)
      c.save()
      c.translate(x - w / 2 + p.x, p.y - pile * settle)
      c.rotate((seed(n + 7) - 0.5) * 9 * Math.min(a, p.fall * 1.5))
      c.scale(size, size)
      c.translate(-x, -y)
      c.beginPath()
      for (const [a, b] of [
        [j, k],
        [j + 1, k],
        [j + 1, k + 1],
        [j, k + 1],
      ]) {
        const [px, py] = corner(a, b)
        c.lineTo(px, py)
      }
      c.closePath()
      c.clip()
      c.drawImage(atlas, sx, 7, sw, 874, 0, 0, w, h + 1)
      c.fillStyle = 'rgba(23,16,16,' + settle * 0.34 + ')'
      c.fillRect(0, 0, w, h)
      c.restore()
    }
  if (!reduced) {
    dust(c, 0, -12, t, w)
    dust(c, 0, -2, t - 0.7, w + 12)
  }
}

function vault(c: C, hall: Temple, now: number, reduced: boolean) {
  const start = hall.broken[hall.vault]
  if (start === undefined || !atlas.naturalWidth) return
  const rise = clamp((now - start) / 0.38)
  const since = now - (hall.looted ?? Infinity)
  c.save()
  c.translate(masonry[hall.vault], 0)
  c.globalAlpha = rise
  const glow = 1 - clamp((since - 0.8) * 1.3)
  pool(c, 0, -35, 96, 98, '19fcdc', glow)
  c.drawImage(atlas, 1012, 0, 762, 887, -37, -84, 74, 85)
  if (since >= 0) {
    c.save()
    c.globalAlpha = 1 - glow
    c.beginPath()
    c.arc(0, -49, 21, Math.PI, 0)
    c.lineTo(21, -10)
    c.lineTo(-21, -10)
    c.clip()
    if (chamber.width) c.drawImage(chamber, 612, 157, 246, 382, -22, -71, 44, 63)
    c.fillStyle = '#0b1019ae'
    c.fillRect(-22, -71, 44, 63)
    c.restore()
    pool(c, 0, -35, 47, 63, '0a1014', 1 - glow)
    pool(c, 0, -26, 34, 27, '081118', 1 - glow)
  }
  c.globalCompositeOperation = 'lighter'
  pool(c, 0, -50, 37, 42, '00eedc', glow)
  pool(c, 0, -50, 40, 2, '91ffff', glow)
  if (!reduced && since >= 0 && since < 1.25) {
    for (let i = 0; i < 38; i++) {
      const a = since * (0.8 + seed(i) * 0.4)
      c.globalAlpha = clamp(1 - a)
      const x = (seed(i + 4) - 0.5) * 83 * a,
        y = -31 - a * (45 + seed(i + 7) * 64)
      pool(c, x, y, 6, 6, 'ffaf33', 1)
      c.fillStyle = '#ffe9ae'
      c.fillRect(x, y, 1.6, 2.4)
    }
  }
  c.restore()
}

function guardian(c: C, hall: Temple, now: number, reduced: boolean) {
  if (!sentinel.naturalWidth) return
  const age = now - (hall.awake ?? Infinity)
  const dead = now - (hall.disabled ?? Infinity)
  const wake = clamp(age * 2)
  const shot = hall.shot
  const charge = shot ? clamp((now - shot.start) / 0.87) : 0
  c.save()
  const drop = dead >= 0 ? trajectory(-hall.gy - 28, 0, 0.2, reduced ? 4 : dead) : undefined
  const y = drop ? drop.y - 28 : hall.gy
  pool(c, hall.gx, 0, 51, 7, '161119', 0.96)
  c.translate(hall.gx, y)
  if (drop && !reduced) dust(c, 0, 23, dead - drop.fall, 40)
  const power = drop ? 0 : wake
  pool(c, 0, 0, 73, 71, 'ff870e', power * 0.87)
  c.save()
  const spin = reduced ? 0 : Math.max(0, age - Math.max(0, dead)) * 0.65
  c.rotate(drop ? (reduced ? 3.8 : Math.min(dead * 5, 3.8)) : spin)
  c.drawImage(sentinel, -35, -33.5, 70, 70)
  c.restore()
  // Inner gimbal turns independently from the armoured shell.
  c.save()
  c.beginPath()
  c.arc(0, 0, 13, 0, PI * 2)
  c.clip()
  c.rotate(-spin * 2.7)
  c.drawImage(sentinel, -35, -33.5, 70, 70)
  c.restore()
  if (power > 0) {
    c.globalCompositeOperation = 'lighter'
    pool(c, 0, 0, 26, 26, 'ff4900', power)
    pool(c, 0, 0, 12, 12, 'ffad15', power)
    pool(c, 0, 0, 34 + 12 * charge, 1.7, 'ff6607', power)
    pool(c, 0, 0, 5 + charge * 6, 5 + charge * 6, 'fffabb', power)
    for (let i = 0; i < 4; i++) {
      const a = spin + (i * PI) / 2
      pool(c, 26 * cos(a), 26 * sin(a), 7, 7, 'ffac29', power)
    }
  }
  c.restore()
}

function ray(c: C, hall: Temple, time: number) {
  const s = hall.shot
  if (!s) return
  const t = time - s.start
  const y = s.endY ?? 0
  c.save()
  c.globalCompositeOperation = 'lighter'
  const dx = s.target - s.x,
    dy = y - s.y
  const lock = t > 0.49
  const f = s.hit ? clamp((1.17 - t) / 0.3) : clamp(t * 6)
  c.globalAlpha = f
  c.lineCap = 'round'
  if (!lock) c.setLineDash([2, 3])
  c.beginPath()
  c.moveTo(s.x, s.y)
  c.lineTo(s.target, y)
  c.strokeStyle = lock ? '#ff3b0a' : '#ffb537'
  c.lineWidth = s.hit ? 8 * f : 0.75
  c.stroke()
  if (s.hit) {
    c.lineWidth = 3.2 * f
    c.strokeStyle = '#ffedbd'
    c.stroke()
    beam(c, s.x, s.y, 14, Math.hypot(dx, dy), -Math.atan2(dx, dy), 'ff6100', 0.94)
    pool(c, s.target, y, 52, 48, 'ff6509', 1)
  }
  pool(c, s.target, y, 22, 10, 'ff4c11', 1)
  c.strokeStyle = '#ff8030'
  c.lineWidth = 1
  c.beginPath()
  c.ellipse(s.target, y, lock ? 12 : 19, 3, 0, 0, 2 * PI)
  c.stroke()
  c.restore()
}

export function drawRuins(
  c: C,
  g: Game,
  l: number,
  top: number,
  w: number,
  h: number,
  reduced: boolean,
  front: boolean,
  spatial = false,
) {
  for (const hall of g.world.ruins.active) {
    if (hall.x < l - 300 || hall.x > l + w + 300 || hall.floor < top - 50 || hall.floor > top + h + 170)
      continue
    c.save()
    c.translate(hall.x, hall.floor)
    if (front) ray(c, hall, g.time)
    else {
      // The recess sits behind the masonry, gates and guardian.
      const recess = spatial && !reduced ? 18 * Math.tanh((l + w * 0.5 - hall.x) / 108) : 0
      if (chamber.width) c.drawImage(chamber, -286 + recess, -152, 572, 201)
      if (spatial) {
        pool(c, recess, -91, 113, 68, '40243d', 0.33)
        pool(c, 0, -1, 245, 21, '090419', 0.83)
        for (const x of masonry) pool(c, x + 6, -21, 23, 53, '100916', 0.68)
      }
      const t = reduced ? 0 : g.time
      c.save()
      c.globalCompositeOperation = 'lighter'
      for (const side of [-1, 1]) {
        pool(c, side * 143, -24, 36, 42, 'ffa230', 0.52 + 0.1 * sin(t * 12))
      }
      for (let i = 0; i < 150; i++) {
        const x = seed(i) * 454 - 227 + 4 * cos(i + t)
        const y = -130 * ((seed(i + 4) + 0.029 * t) % 1)
        c.globalAlpha = 0.41 + 0.28 * sin(t * 2 + i)
        c.fillStyle = '#ffe1a3'
        c.fillRect(x, y, 0.3 + seed(i) * 0.62, 0.59)
      }
      c.restore()
      vault(c, hall, g.time, reduced)
      for (const [i, x] of masonry.entries()) {
        c.save()
        c.translate(x, 0)
        structure(c, i, g.time - (hall.broken[i] ?? Infinity), reduced)
        c.restore()
      }
      guardian(c, hall, g.time, reduced)
    }
    c.restore()
  }
}
