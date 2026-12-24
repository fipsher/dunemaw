// Exercise 30 simulated minutes of streaming and combat at 120 Hz.
// Keep the rig alive to isolate runtime stability from survival balancing.
import assert from 'node:assert/strict'
import { Game, save } from '../src/game.ts'
import { stageFor } from '../src/growth.ts'
import { abyssBand } from '../src/depth.ts'
save.station = 8
save.stations = 511
const g = new Game(823)
let largest = 0
for (let minute = 0; minute < 30; minute++) {
  const rank = 12 + 3 * minute
  const depth = 15000 + (rank - 10) * abyssBand + 600
  g.mass = stageFor(rank).mass
  g.m.teleport(g.m.x, depth)
  for (let n = 0; n < 7200; n++) {
    if (g.draft.length) g.choose(g.draft[0])
    g.hunger = 100
    g.health = g.maxHealth
    g.step(1 / 120, { x: 1, y: 0.3 * Math.sin(n / 100), boost: n % 600 === 0 })
    largest = Math.max(largest, g.world.entities.length)
  }
  assert.ok(Number.isFinite(g.m.x + g.m.y + g.progress + g.size + g.m.speed))
  assert.ok(g.trails.size <= 32)
  assert.ok(largest < 420)
  if ((minute + 1) % 5 === 0) {
    global.gc?.()
    console.log({
      minute: minute + 1,
      stage: g.rank,
      largest,
      heapMB: Math.round(process.memoryUsage().heapUsed / 1e6),
      trailColumns: g.trails.size,
    })
  }
}
assert.ok(g.time > 1799)
