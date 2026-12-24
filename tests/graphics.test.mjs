import test from 'node:test'
import assert from 'node:assert/strict'
import { GraphicsBudget, intersects, tiers } from '../src/graphics.ts'

test('quality reduces effects first and recovers gradually after sustained headroom', () => {
  const budget = new GraphicsBudget()
  const run = (frames, dt) => {
    for (let i = 0; i < frames; i++) budget.sample(dt)
  }
  run(1, 0.075)
  run(60, 1 / 60)
  assert.equal(budget.current, tiers[0])
  run(46, 1 / 30)
  assert.equal(budget.current.scale, 1)
  assert.ok(budget.current.detail < 1)
  run(46, 1 / 30)
  assert.equal(budget.current, tiers[2])
  run(150, 1 / 30)
  assert.equal(budget.current, tiers[3])
  run(300, 1 / 60)
  assert.equal(budget.current, tiers[3])
  run(65, 1 / 60)
  assert.equal(budget.current, tiers[2])
  run(800, 1 / 60)
  assert.equal(budget.current, tiers[0])
})

test('retain particles crossing any viewport edge even with their origin outside', () => {
  const view = { left: -20, right: 40, top: 100, bottom: 200 }
  for (const [x, y] of [
    [-25, 150],
    [45, 150],
    [0, 95],
    [0, 205],
  ]) {
    assert.ok(intersects(view, x, y, 5))
    assert.ok(!intersects(view, x, y, 4))
  }
})
