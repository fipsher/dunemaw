import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { World } from '../src/world.ts'
import { anatomy, tiny } from '../src/frontier.ts'
import { requiredSize } from '../src/growth.ts'

test('the first twelve sizes have living prey in streamed terrain', () => {
  const w = new World(88)
  w.nest(40)
  const seen = new Map()
  for (const y of [40, 1510, 2900, 4700, 6200, 9100, 15400, 17500, 19600]) {
    for (let i = 0; i < 6; i++) {
      w.step(0, i * 800, y, 0, 0)
      for (const e of w.entities) {
        if (!['cell', 'grub', 'bug', 'scorpion', 'crab', 'rhino'].includes(e.kind)) continue
        const rank = requiredSize(e)
        if (!seen.has(rank)) seen.set(rank, new Set())
        seen.get(rank).add(e.variant)
      }
    }
  }
  for (let rank = 1; rank <= 12; rank++) assert.ok(seen.get(rank)?.size >= 2, 'stage ' + rank)
})
test('tiny prey vanish at goat size and cannot feed blasts, bites or the magnet', () => {
  const g = new Game(29)
  const bugs = g.world.entities.filter((e) => tiny(e.kind))
  assert.ok(bugs.length >= 3)
  g.mass = 500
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
test('giants warn before crossing, ignore blasts, and take repeated core damage at matching stage', () => {
  for (const y of [4500, 5800]) {
    const g = new Game(9)
    g.world.step(0, 0, 1100, 10, 0)
    assert.ok(!g.world.titan)
    g.world.step(0, 0, y, 11, 0)
    const t = g.world.titan
    assert.ok(t.cooldown >= 2)
    assert.ok(anatomy(t).width > 450)
    g.m.boosting = true
    g.mass = (t.stage - 1) * 100
    const core = anatomy(t)
    g.m.teleport(core.x, core.y)
    g.m.boosting = true
    g.titanContact(t, 30)
    assert.equal(t.hp, 3)
    t.cooldown = 0
    g.hit(t, 999, 1)
    g.mass = (t.stage - 3) * 100
    g.titanContact(t, 30)
    g.mass = (t.stage - 1) * 100
    g.m.boosting = false
    g.titanContact(t, 30)
    assert.equal(t.hp, 3)
    g.m.boosting = true
    for (let i = 0; i < 40 && !t.dead; i++) {
      g.time = 12 + i * 2
      g.world.step(0, t.x, y, g.time, 0)
      g.m.boosting = false
      g.titanContact(t, 30)
      const remaining = t.combat.hp
      g.titanContact(t, 30)
      assert.equal(t.combat.hp, remaining)
    }
    assert.equal(g.kills, 1)
    assert.ok(t.dead)
    assert.ok(g.gems >= 15)
  }
})
test('both starting directions lead through cells into the insect habitat', () => {
  for (const direction of [-1, 1]) {
    const g = new Game(20)
    const cmd = { x: direction, y: 0, boost: false }
    g.m.angle = direction < 0 ? Math.PI : 0
    for (let i = 0; i < 60 * 45 && g.rank < 2; i++) {
      g.step(1 / 60, cmd)
      if (g.draft.length) g.choose(g.draft[0])
    }
    assert.equal(g.rank, 2)
    assert.ok(g.time > 15)
    g.step(1 / 60, cmd)
    assert.ok(g.world.entities.some((e) => e.kind === 'grub'))
    assert.ok(g.world.entities.some((e) => !e.dead && e.kind === 'cell' && e.id.startsWith('c')))
  }
})
