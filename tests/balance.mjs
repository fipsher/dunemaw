// Fixed input benchmark. Human playtests are still needed to measure novice survival.
import { Game, save, load } from '../src/game.ts'
const samples = []
for (let seed = 1; seed <= 20; seed++) {
  Object.assign(save, load())
  const g = new Game(seed)
  const data = { seed }
  for (let i = 0; i < 60 * 180 && g.health > 0; i++) {
    const mass = g.mass,
      rank = g.rank
    g.step(1 / 60, { x: 1, y: 0, boost: false })
    if (g.mass > mass) data.firstGrowth ??= g.time
    if (g.rank > rank) data['s' + g.rank] = g.time
    if (g.draft.length) {
      data.draft ??= g.time
      g.choose(g.draft[0])
    }
  }
  samples.push({
    ...data,
    seconds: g.time,
    depth: g.deep,
    stage: g.rank,
    food: g.hunger,
    energy: g.energy,
    kills: g.kills,
    credits: g.credits,
    xp: g.wormXP,
  })
}
console.table(samples.map((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v?.toFixed(1)]))))
for (const k of ['firstGrowth', 's2', 's3', 'draft', 'seconds', 'credits', 'xp']) {
  const sorted = samples
    .map((s) => s[k])
    .filter(Number.isFinite)
    .sort((a, b) => a - b)
  const median = (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2
  console.log(k, sorted.length ? median.toFixed(1) : 'unreached', sorted.length + ' runs')
}
