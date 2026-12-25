import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { save, load, awardXP, wormGoal, runGoal } from '../src/profile.ts'

test('worm XP carries over and grants repeating loot at the level cap', () => {
  Object.assign(save, load())
  assert.equal(save.level, 1)
  let drops = 0
  const xp = Array.from({ length: 49 }, (_, i) => wormGoal(i + 1)).reduce((a, b) => a + b, 0)
  awardXP(xp + 2 * wormGoal(50) + 13, () => drops++)
  assert.deepEqual([save.level, save.xp, drops], [50, 13, 2])
  for (let i = 1; i < 100; i++) assert.ok(runGoal(i + 1) > runGoal(i))
})
test('opening feeding lane takes about 30s and starter routes cannot sustain hunger', () => {
  for (const y of [88, -4]) {
    Object.assign(save, load())
    const g = new Game(20),
      times = []
    let nextStage = 0
    for (let i = 0; i < 120 * 150 && g.health > 0; i++) {
      // Follow the opening feeding lane before choosing a hunting route.
      g.step(1 / 120, {
        x: 1,
        y: g.rank === 1 ? 0 : Math.max(-1, Math.min(1, (y - g.m.y) * 0.03)),
        boost: false,
      })
      if (g.rank > 1 && !nextStage) nextStage = g.time
      if (g.draft.length) {
        times.push(g.time)
        g.choose(g.draft[0])
      }
    }
    assert.equal(g.health, 0)
    assert.ok(save.credits >= 10)
    assert.ok(nextStage >= 20 && nextStage <= 40)
    assert.ok(g.time > nextStage + 10 && g.time < 150)
    assert.ok(times.every((time) => time >= 60))
  }
})
test('hunting drafts respect the first minute and increasing cooldown even with excess scrap', () => {
  Object.assign(save, load())
  const g = new Game(20)
  g.world.entities = []
  g.world.step = () => {}
  const times = []
  g.scrap = 1e6
  for (let i = 0; i < 120 * 230; i++) {
    g.hunger = 100
    g.step(1 / 120, { x: 1, y: 0, boost: false })
    if (g.draft.length) {
      times.push(g.time)
      g.choose(g.draft[0])
    }
  }
  assert.equal(times.length, 3)
  for (const [i, t] of [60, 135, 225].entries()) assert.ok(Math.abs(times[i] - t) < 0.04)
})
