// Reproducible five-minute benchmark, no profile bonuses or forced progression.
// Run with node --experimental-strip-types tests/opening.mjs [seeds].
import { Game, save, load, isOrganic } from '../src/game.ts'
import { huntTarget } from '../src/hunt.ts'
import { huntingView } from '../src/view.ts'
const samples = Number(process.argv[2] || 5)
for (const mode of ['coast', 'hunt', 'evade']) {
  const stages = {},
    runs = []
  for (let seed = 1; seed <= samples; seed++) {
    Object.assign(save, load())
    const g = new Game(seed)
    let target,
      a = 0,
      boost = false,
      attacks = 0,
      hits = 0,
      loss = 0
    const times = [0]
    for (let i = 0; i < 60 * 300 && g.health > 0; i++) {
      if (g.draft.length) g.choose(g.draft[0])
      if (i % 6 === 0) {
        target = huntTarget(g, target)
        const { x, y, w, h } = huntingView(g, 390, 844)
        const s = (stages[g.rank] ??= { samples: 0, visible: 0, multiple: 0 })
        const visible = (e) => e.x > x && e.x < x + w && e.y > y && e.y < y + h
        s.samples++
        if (target && visible(target)) s.visible++
        if (
          g.world.entities.filter((e) => !e.dead && e.stage === g.rank && isOrganic(e) && visible(e)).length >
          1
        )
          s.multiple++
      }
      if (i % 24 === 0 && mode !== 'coast') {
        if (target) a = Math.atan2(target.y - g.m.y, target.x - g.m.x)
        const p = g.predators
        boost = false
        if (mode === 'evade' && p.danger) {
          const dir = Math.atan2(p.toY - p.fromY, p.toX - p.fromX)
          a = dir + (Math.sign(Math.sin(a - dir) || 1) * Math.PI) / 2
          boost = g.m.cooldown <= 0
        }
      }
      const hp = g.health + g.armor,
        phase = g.predators.phase
      g.step(1 / 60, { x: Math.cos(a), y: Math.sin(a), boost })
      if (phase !== 'aim' && g.predators.phase === 'aim') attacks++
      if (hp > g.health + g.armor) {
        loss += hp - (g.health + g.armor)
        if (hp - (g.health + g.armor) >= 1 && g.lastDamage === 'ambush') hits++
      }
      times[g.rank - 1] ??= Math.round(g.time)
    }
    runs.push({
      seed,
      seconds: Math.round(g.time),
      size: g.rank,
      arrivals: times.join('/'),
      attacks,
      hits,
      damage: loss,
      food: Math.round(g.hunger),
      depth: Math.round(g.deep),
    })
  }
  console.log(mode)
  console.table(runs)
  for (const [rank, s] of Object.entries(stages))
    console.log(
      'Size',
      rank,
      'target visible',
      Math.round((s.visible * 100) / s.samples),
      '% multiple prey',
      Math.round((s.multiple * 100) / s.samples) + '%',
    )
}
