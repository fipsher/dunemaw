import { Game, isOrganic } from '../src/game.ts'
import { huntingView } from '../src/view.ts'
import { requiredSize } from '../src/growth.ts'
import assert from 'node:assert/strict'
const rows = []
const [W, H] = process.argv[2] ? [844, 390] : [390, 844]
for (let seed = 1; seed <= 10; seed++)
  for (const dir of [-1, 1]) {
    const g = new Game(seed)
    const coast = { x: dir, y: 0, boost: false }
    const width = () => g.size * huntingView(g, W, H).unit * 32
    for (let i = 0; i < 60; i++) g.step(1 / 60, coast)
    const initial = width()
    while (g.rank === 1 && g.time < 50) g.step(1 / 60, coast)
    assert.equal(g.rank, 2)
    const at = g.time
    let blank = 0,
      matched = 0,
      count = 0,
      grubs = 0
    for (let i = 0; i < 600; i++) {
      g.step(1 / 60, coast)
      if (i % 6) continue
      const { x, y, w, h } = huntingView(g, W, H)
      const food = g.world.entities.filter(
        (e) =>
          !e.dead &&
          isOrganic(e) &&
          requiredSize(e) <= g.rank &&
          e.x >= x &&
          e.x < x + w &&
          e.y >= y &&
          e.y < y + h,
      )
      const larvae = food.filter((e) => e.kind === 'grub')
      count += food.length
      grubs += larvae.length
      if (!food.length) blank++
      if (larvae.length) matched++
    }
    rows.push({
      seed,
      dir,
      at,
      blank,
      matched,
      food: count / 100,
      larvae: grubs / 100,
      initial,
      final: width(),
      rank: g.rank,
    })
  }
console.log(
  JSON.stringify(
    {
      mean: Object.fromEntries(
        Object.keys(rows[0])
          .slice(2)
          .map((k) => [k, rows.reduce((s, r) => s + r[k], 0) / rows.length]),
      ),
      rows,
    },
    null,
    1,
  ),
)
