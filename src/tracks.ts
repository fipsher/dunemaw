import type { Game } from './game.ts'
import type { Entity } from './world.ts'
import { anatomy, giant } from './frontier.ts'
type Mark = { x: number; y: number; time: number }
type Track = { marks: Mark[]; width: number }
export class DigTracks {
  active = new Map<Entity, Track>()
  step(g: Game) {
    const t = g.time
    for (const [e, p] of this.active) {
      while (p.marks.length && p.marks[0].time < t - 3) p.marks.shift()
      if (!p.marks.length) this.active.delete(e)
    }
    for (const e of g.world.entities) {
      if (e.dead || e.y <= 0 || Math.abs(e.x - g.m.x) > 900 || Math.abs(e.y - g.m.y) > 700) continue
      const large = giant(e.kind)
      if (!large && !e.escape && !e.guardian && e.kind !== 'mole' && !(e.hunter && e.kind !== 'scout'))
        continue
      const width = large
        ? anatomy(e).height * 0.92
        : e.escape
          ? 14 * (e.size ?? 1)
          : e.r * (e.kind === 'mole' ? 1.65 : 2.5)
      const x = e.x + (large ? Math.sign(e.vx ?? 0) * anatomy(e).width * 0.35 : 0)
      let path = this.active.get(e)
      if (!path) {
        if (this.active.size >= 48) continue
        path = { marks: [], width }
        this.active.set(e, path)
      }
      const a = path.marks,
        last = a.at(-1)
      if (last) {
        const d = Math.hypot(last.x - x, last.y - e.y)
        if (d > Math.max(28, width * 1.6) || t - last.time > 0.25) a.length = 0
        else if (d < width * 0.08) {
          last.time = t
          continue
        } else if (t - last.time < 1 / 45) continue
      }
      a.push({ x, y: e.y, time: t })
      if (a.length > 140) a.shift()
    }
  }
}
