import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { World } from '../src/world.ts'
import { anatomy, tiny, roster } from '../src/frontier.ts'
import { requiredSize } from '../src/growth.ts'

test('all six sizes encounter new species in streamed terrain', () => {
  const w = new World(88),
    seen = new Set()
  for (const y of [40, 1510, 2900, 4700, 6200, 9100]) {
    for (let i = 0; i < 6; i++) {
      w.step(0, i * 800, y, 0, 0)
      for (const e of w.entities) if (e.kind in roster) seen.add(e.kind)
    }
  }
  assert.deepEqual([...new Set([...seen].map((kind) => requiredSize({ kind })))].sort(), [1, 2, 3, 4, 5, 6])
})
test('tiny prey vanish at size two and cannot feed blasts, bites or the magnet', () => {
  const g = new Game(29)
  const bugs = g.world.entities.filter((e) => tiny(e.kind))
  assert.ok(bugs.length >= 3)
  g.mass = 3
  for (const e of bugs) {
    g.hit(e, 100, 1)
    g.hit(e, 100)
  }
  assert.equal(g.kills, 0)
  for (const x of [0, 2400, 0]) {
    g.m.teleport(x, 40)
    g.step(1 / 120, { x: 1, y: 0, boost: false })
    assert.ok(!g.world.entities.some((e) => tiny(e.kind)))
  }
})
test('giants warn before crossing, ignore blasts, and require three separate size six boosted hits', () => {
  for (const y of [4500, 5800]) {
    const g = new Game(9)
    g.world.step(0, 0, 1100, 10, 0)
    assert.ok(!g.world.titan)
    g.world.step(0, 0, y, 11, 0)
    const t = g.world.titan
    assert.ok(t.cooldown >= 2)
    assert.ok(anatomy(t).width > 500)
    g.m.boosting = true
    g.mass = 145
    const core = anatomy(t)
    g.m.teleport(core.x, core.y)
    g.m.boosting = true
    g.titanContact(t, 30)
    assert.equal(t.hp, 3)
    t.cooldown = 0
    g.hit(t, 999, 1)
    g.mass = 80
    g.titanContact(t, 30)
    g.mass = 145
    g.m.boosting = false
    g.titanContact(t, 30)
    assert.equal(t.hp, 3)
    g.m.boosting = true
    for (let i = 0; i < 3; i++) {
      g.time = 12 + i * 2
      g.world.step(0, t.x, y, g.time, 0)
      g.titanContact(t, 30)
      g.titanContact(t, 30)
      assert.equal(t.hp, 2 - i)
    }
    assert.equal(g.kills, 1)
    assert.ok(t.dead)
    assert.ok(g.gems >= 15)
  }
})
test('turning away at launch still leads from cells through insects into wildlife', () => {
  for (const a of [0, 0.25, 0.5, 0.75, 1, -0.15, -0.5]) {
    const g = new Game(20)
    let bugs = false
    const cmd = { x: Math.cos(a * Math.PI), y: Math.sin(a * Math.PI), boost: false }
    for (let i = 0; i < 1500 && g.rank < 2; i++) {
      g.step(1 / 120, cmd)
      if (!g.micro && g.rank === 1) bugs = true
    }
    assert.ok(bugs)
    assert.equal(g.rank, 2)
    g.step(1 / 120, cmd)
    assert.ok(!g.world.entities.some((e) => tiny(e.kind)))
  }
})
