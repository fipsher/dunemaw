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
test('starter battery routes end and hunting drafts spread out', () => {
  for (const y of [88, -4]) {
    Object.assign(save, load())
    const g = new Game(20),
      times = []
    for (let i = 0; i < 120 * 100 && g.armor > 0; i++) {
      // Follow the opening feeding lane before choosing a hunting route.
      g.step(1 / 120, {
        x: 1,
        y: g.rank === 1 ? 0 : Math.max(-1, Math.min(1, (y - g.m.y) * 0.03)),
        boost: false,
      })
      if (g.draft.length) {
        times.push(g.time)
        g.choose(g.draft[0])
      }
    }
    assert.equal(g.armor, 0)
    assert.ok(save.credits >= 10)
    if (y < 0) {
      assert.ok(times.length >= 2)
      times.slice(1).forEach((time, i) => assert.ok(time - times[i] >= 26 + 10 * i - 0.001))
    }
  }
})
