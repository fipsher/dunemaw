import { sheet, sprite } from './atlas.ts'
import { pool } from './atmosphere.ts'
import { ridge, type Ruin } from './destruction.ts'
import { cooling, middle, pitch, pressure } from './volcano.ts'
type C = CanvasRenderingContext2D
const molten = sheet('molten')
const { sin, cos, PI } = Math
function noise(i: number) {
  const n = sin(i * 47.19 + 7.13) * 481.23
  return n - Math.floor(n)
}

export function fumarole(c: C, t: number, warn: number) {
  c.save()
  c.translate(0, 5)
  pool(c, 0, -6, 39, 35, 'ff3b00', 0.66 + warn)
  seal(c, t, -Infinity, false)
  pool(c, 0, -10, 18, 19, 'ff6c09', 0.28 + 0.68 * warn)
  for (let i = 0; i < 21; i++) {
    const a = (noise(i) + t * 0.85) % 1
    const x = (noise(i + 6) - 0.5) * (11 + 17 * a)
    const y = -9 - a * (19 + warn * 24)
    c.globalAlpha = 1 - a
    pool(c, x, y, 3, 4, 'ff6303', 0.6)
    c.fillStyle = '#ffc863'
    c.fillRect(x, y, 0.43, 1.1)
  }
  c.restore()
}

export function mantle(c: C, t: number, frame: number) {
  c.save()
  c.translate(-7, -51 + 2 * sin((frame * PI) / 4))
  pool(c, 0, 0, 94, 58, 'ff4c04', 0.71)
  for (let i = 0; i < 7; i++) {
    const h = 21 + 14 * sin(i * 0.52)
    c.save()
    c.translate(i * 14 - 42, Math.abs(i - 3) * 2)
    c.rotate(-0.49 + i * 0.065)
    const g = c.createLinearGradient(-7, -h, 5, 4)
    g.addColorStop(0, '#ac9380')
    g.addColorStop(0.23, '#453a40')
    g.addColorStop(0.6, '#110f18')
    g.addColorStop(1, '#752819')
    c.fillStyle = g
    c.beginPath()
    c.moveTo(-10, 6)
    c.lineTo(-8, -h)
    c.lineTo(5, -h * 0.63)
    c.lineTo(10, 4)
    c.lineTo(2, 12)
    c.fill()
    c.strokeStyle = '#ff7120'
    c.lineWidth = 2.1
    c.beginPath()
    c.moveTo(6, -h * 0.5)
    c.lineTo(2, -7)
    c.lineTo(7, -3)
    c.lineTo(2, 10)
    c.stroke()
    pool(c, 4, -4, 12, 16, 'ff4506', 0.68 + 0.29 * sin(4 * t + i))
    c.restore()
  }
  c.restore()
}

function seal(c: C, t: number, age: number, reduced: boolean) {
  const rock = sprite('rock')
  const burst = age >= 0
  const f = burst ? 0 : age > -1 ? 1 : 0.36 + 0.1 * sin(t * 4)
  pool(c, 0, -6, 39, 32, 'ff4300', f)
  c.save()
  c.beginPath()
  c.ellipse(0, -1, 18, 2.4, 0, 0, 2 * PI)
  c.clip()
  c.fillStyle = '#ff5105'
  c.fillRect(-18, -4, 36, 9)
  if (molten.naturalWidth) c.drawImage(molten, -26, -6, 52, 15)
  c.restore()
  for (let i = 0; i < 16; i++) {
    const k = i * 7
    const x = (i % 2 ? 1 : -1) * (2 + i * 0.96)
    const size = 5 + noise(k) * 5
    const a = burst ? (reduced ? 1 : Math.min(1, age / (0.44 + noise(k + 1) * 0.45))) : 0
    c.save()
    c.translate(
      x + a * Math.sign(x) * (12 + noise(k + 3) * 31),
      -0.8 - (1 - a) * Math.max(0, 11 - Math.abs(x) * 0.72) - a * (1 - a) * (36 + 100 * noise(k + 4)),
    )
    c.rotate(x + a * 8)
    if (rock) c.drawImage(rock, -size / 2, -size / 2, size, size)
    c.restore()
  }
  if (!burst) {
    c.lineJoin = 'round'
    for (let j = 0; j < 4; j++) {
      c.beginPath()
      for (let i = 0; i < 7; i++)
        c.lineTo((j - 1.5) * (2 + i * 0.9) + noise(i + j) * 2, -12 + 2 * i + Math.abs(j - 1.5) * 2)
      c.strokeStyle = '#ff3000'
      c.lineWidth = 1.65
      c.stroke()
      c.strokeStyle = '#ffe899'
      c.lineWidth = 0.46
      c.stroke()
    }
    pool(c, 0, -8, 17, 14, 'ff6303', f)
  }
}

// Advect the incandescent surface away from the vent. The fluid solver
// supplies the outline, including the dry edges and any submerged rubble.
export function caldera(c: C, room: Ruin | undefined, time: number, reduced: boolean) {
  c.save()
  const lava = room?.lava,
    age = lava ? time - lava.opened : -Infinity
  const t = reduced ? 0 : time
  seal(c, t, age, reduced)
  if (room && lava && age >= 0) {
    const chill = cooling(age),
      heat = 1 - chill
    const p = pressure(age)
    const flow = reduced ? 0 : Math.min(age, 4) * 10 + 12 * chill * (2 - chill)
    const width = middle * pitch
    for (let i = -width; i <= width; i += 12) {
      const h = lava.height(i)
      if (h > 0.3) pool(c, i, -h, 35, 34, 'ff4104', Math.min(1, h / 6) * heat * 0.44)
    }
    for (const sign of [-1, 1]) {
      c.save()
      c.scale(sign, 1)
      c.beginPath()
      c.moveTo(0, 1)
      let end = 0
      for (let i = 0; i <= width + pitch; i++) {
        const h = lava.height(i)
        if (h < 0.16) break
        const ripple = 0.47 * sin(i * 0.54 - flow) + 0.4 * sin(i * 1.6 - flow * 0.73)
        c.lineTo(i, -h - ridge(room, i * sign, time) + ripple + 0.55 * noise(i))
        end = i
      }
      for (let i = end; i >= 0; i--) c.lineTo(i, 0.3 + noise(i * sign) * 1.25)
      c.closePath()
      c.clip()
      c.fillStyle = '#eb3805'
      c.fillRect(0, -50, end, 54)
      if (molten.naturalWidth) c.drawImage(molten, flow - 64, -26 + sign * 3, 173, 39)
      const shade = c.createLinearGradient(0, -12, 0, 3)
      shade.addColorStop(0, '#7e160000')
      shade.addColorStop(1, '#310b09bd')
      c.fillStyle = shade
      c.fillRect(0, -42, end, 46)
      c.globalAlpha = 0.94 * chill
      c.fillStyle = '#1b1720'
      c.fillRect(0, -50, end, 54)
      c.globalAlpha = 1
      for (let i = 0; i < 97; i++) {
        const x = (noise(i + sign * 16) * 114 + flow * (0.5 + noise(i + 1) * 0.5)) % 114
        const y = -lava.height(x * sign) * noise(i + 70) - ridge(room, x * sign, time)
        c.fillStyle = i % 3 ? '#1f1316ba' : '#5c3228c7'
        c.beginPath()
        c.ellipse(
          x,
          y,
          (1 + noise(i + 4) * 3) * (1 + chill),
          0.18 + noise(i + 7) * 0.69,
          0.22 * sin(i),
          0,
          2 * PI,
        )
        c.fill()
      }
      c.restore()
    }
    if (!reduced && age < 6) {
      for (let i = 0; i < 38; i++) {
        const a = age - 4 * noise(i + 9)
        if (a < 0 || a > 2) continue
        const x = (noise(i) - 0.5) * (12 + a * 39)
        pool(c, x, -9 - a * 20, 13 + 7 * a, 11 + 6 * a, '393039', 0.43 * sin((a * PI) / 2))
      }
    }
    if (p > 0) {
      pool(c, 0, -19, 42, 49, 'ff4d00', p)
      // Ballistic spatter inherits the pressure at launch, not at landing.
      if (!reduced)
        for (let i = 0; i < 390; i++) {
          const birth = 3.8 * noise(i + 8),
            a = age - birth
          if (a < 0 || a > 1.2) continue
          const power = Math.sqrt(pressure(birth))
          const vx = (noise(i + 30) - 0.5) * 104
          const v = power * (62 + noise(i + 2) * 89)
          const x = (noise(i + 1) - 0.5) * 10 + vx * a
          const y = -6 - v * a + 146 * a * a
          if (y > 0) continue
          const r = 0.17 + noise(i + 7) ** 3 * 1.35
          pool(c, x, y, 5 * r, 5 * r, 'ff4200', 0.52)
          c.fillStyle = i % 3 ? '#ff8b16' : '#ffe995'
          c.beginPath()
          c.ellipse(x, y, r * 1.6, r * 0.65, Math.atan2(292 * a - v, vx), 0, 2 * PI)
          c.fill()
        }
      c.save()
      c.beginPath()
      for (const side of [-1, 1])
        for (let j = 0; j <= 32; j++) {
          const f = side === 1 ? 1 - j / 32 : j / 32
          c.lineTo(
            side * (11 * (1 - f) + noise(j + side) * 2) + 2 * sin(f * 8 - t * 13),
            -f * (16 + 22 * p) * Math.min(1, age * 7, p * 10) - lava.at(0) * 0.55 * (1 - f),
          )
        }
      c.lineTo(-11, -lava.at(0) * 0.55)
      c.clip()
      c.fillStyle = '#ffad09'
      c.fillRect(-15, -45, 30, 46)
      c.rotate(-PI / 2)
      if (molten.naturalWidth) c.drawImage(molten, -76 + (reduced ? 0 : (age * 57) % 64), -20, 122, 40)
      c.restore()
    }
  }
  if (!reduced)
    for (let i = 0; i < 70; i++) {
      const a = (time * 0.57 + noise(i)) % 1
      const x = (noise(i + 7) - 0.5) * (age >= 0 ? 172 : 42) + 4 * sin(i + 6 * a)
      c.globalAlpha = sin(PI * a) * (age >= 0 ? 1 - cooling(age) : 0.51)
      c.fillStyle = '#ffb03f'
      c.fillRect(x, -a * 45, 0.27 + noise(i) * 0.4, 0.85)
    }
  c.restore()
}
