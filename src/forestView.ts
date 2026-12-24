import { sheet } from './atlas.ts'
import { pool } from './atmosphere.ts'
import { capX, plume, rootX } from './forest.ts'
import type { Game } from './game.ts'
import { galleryFloor, gallerySpan } from './frontier.ts'
const roots = sheet('root-arch')
type Context = CanvasRenderingContext2D
const { sin, cos, PI } = Math
function hash(i: number) {
  const n = sin(i * 39.13 + 7.86) * 3911
  return n - Math.floor(n)
}

export function mushroomLight(c: Context, t: number, age: number, violet: boolean) {
  const pulse = 0.56 + sin(t * 2.7) * 0.16
  const warning = age < 0 ? Math.max(0, 1 + age / 0.78) : Math.max(0, 1 - age * 1.6)
  c.save()
  c.globalCompositeOperation = 'lighter'
  const cap = capX(violet)
  pool(c, violet ? -69 : -60, violet ? -40 : -34, 33, 23, violet ? 'd691ff' : '33eefc', pulse * 0.52)
  pool(c, cap, -22, 35, 25, 'ff7826', pulse * 0.5 + warning * 0.34)
  pool(c, cap, -22, 25, 17, 'cbff32', warning)
  pool(c, 62, -4, 30, 7, 'fea331', 0.28 + warning * 0.4)
  for (let i = 0; i < 38; i++) {
    const f = (t * 0.16 + hash(i)) % 1
    const x = -86 + hash(i + 3) * 166 + 3 * sin(i + t)
    const y = -3 - f * 36
    const light = sin(f * PI) * (0.6 + 0.36 * sin(t * 3 + i))
    pool(c, x, y, 1.9, 1.9, violet ? 'e8c1ff' : '64ffce', light)
    pool(c, x, y, 0.54, 0.54, 'e6fff7', light)
  }
  c.restore()
}

function cloud(c: Context, age: number, reduced: boolean, violet: boolean) {
  const p = plume(age, violet)
  if (!p) return
  const t = reduced ? 0 : age
  c.save()
  c.translate(p.x, p.y)
  c.scale(p.rx, p.ry)
  for (let i = 0; i < 26; i++) {
    const a = hash(i) * PI * 2 + t * 0.6
    const r = hash(i + 52) * 0.85
    pool(c, r * cos(a), r * sin(a), 0.65, 0.73, i % 2 ? '9ac339' : 'd3ec54', 0.29 * p.intensity)
  }
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 96; i++) {
    const a = hash(i + 9) * 2 * PI + t * (0.6 + hash(i))
    const r = Math.sqrt(hash(i + 3)) * (1 + 0.13 * sin(i + t * 2))
    const x = cos(a) * r,
      y = sin(a) * r
    const q = (0.56 + 0.42 * sin(i + t * 5)) * p.intensity
    pool(c, x, y, 0.06, 0.13, 'a2ff1f', q * 0.9)
    pool(c, x, y, 0.022, 0.047, 'fffaa0', q)
  }
  c.restore()
}

// Draw the root lattice between wildlife and the player. Spores pass
// in front of the drill, so exposure remains readable at full speed.
export function forestLayer(
  c: Context,
  g: Game,
  x: number,
  y: number,
  w: number,
  h: number,
  reduced: boolean,
  front: boolean,
) {
  for (const e of g.world.forests) {
    const den = e.colony!,
      bed = den.grove!
    const span = gallerySpan(e),
      floor = galleryFloor(e)
    if (den.x + span < x || den.x - span > x + w || floor < y || floor - span * 0.6 > y + h) continue
    const age = g.time - bed.release
    if (front && (age < 0 || age >= 3.6)) continue
    c.save()
    c.translate(den.x, floor)
    c.scale((bed.direction * span) / 110, span / 110)
    if (front) {
      c.beginPath()
      c.rect(-100, -47, 200, 47)
      c.clip()
      cloud(c, age, reduced, bed.violet)
    } else if (roots.naturalWidth) {
      for (const d of [-1, 1]) {
        c.save()
        c.scale(-d, 1)
        if (g.world.damage.get(e)?.wrecked !== undefined && d * bed.direction === -1) {
          c.restore()
          continue
        }
        const height = d === 1 ? 22 : 26
        pool(c, -rootX, -6, 32, 14, '030e10', 0.76)
        c.drawImage(roots, -rootX - 26, 1.3 - height, 52, height)
        c.restore()
      }
    }
    c.restore()
  }
}
