import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { huntTarget } from '../src/hunt.ts'
const coast = { x: 1, y: 0, boost: false }
test('after cells, the first edible larva is visible and requires steering', () => {
  for (const x of [-1, 1]) {
    const g = new Game(32)
    while (g.rank === 1 && g.time < 35) g.step(1 / 60, { ...coast, x })
    assert.equal(g.rank, 2)
    g.step(1 / 60, { ...coast, x })
    const meal = huntTarget(g)
    assert.equal(meal.kind, 'grub')
    assert.ok(Math.hypot(meal.x - g.m.x, meal.y - g.m.y) < 25)
    assert.ok(meal.y > g.m.y + 8)
    for (let i = 0; i < 60 * 15; i++) g.step(1 / 60, { ...coast, x })
    assert.equal(g.rank, 2)
    assert.equal(g.predators.actor, undefined)
    assert.ok(g.hunger < 100)
  }
})
test('guidance ignores locked layers, machines, dead prey and hostile or outgrown targets', () => {
  const g = new Game(1)
  g.mass = 100
  const grub = { kind: 'grub', stage: 2, x: 15, y: 40 }
  g.world.entities = [
    { ...grub, dead: true },
    { ...grub, stage: 3 },
    { ...grub, kind: 'truck' },
    { ...grub, y: 640 },
    { ...grub, stage: 1 },
  ]
  assert.equal(huntTarget(g), undefined)
  g.world.entities.push(grub)
  assert.equal(huntTarget(g), grub)
  g.mass = 500
  assert.equal(huntTarget(g), undefined)
})
test('the rupture locks onto a heading and a perpendicular dodge avoids damage', () => {
  for (const dodge of [false, true]) {
    const g = new Game(4)
    g.mass = 100
    g.world.entities = []
    g.world.step = () => {}
    for (let i = 0; i < 500 && !g.tremor; i++) g.step(1 / 60, coast)
    const f = g.tremor
    assert.ok(f && f.until > g.time + 1)
    const pos = [f.x, f.y]
    while (g.time < f.until) g.step(1 / 60, dodge ? { ...coast, x: 0, y: 1 } : coast)
    assert.deepEqual([f.x, f.y], pos)
    assert.equal(g.health, dodge ? 3 : 2)
  }
})
