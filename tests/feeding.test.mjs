import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { contraction, feedingSite } from '../src/feeding.ts'
import { lairSite } from '../src/abyss.ts'

function enter(side = 1) {
  const g = new Game(8)
  g.mass = 900
  g.bodyScale = g.naturalSize
  g.world.rank = 10
  g.lastX = 400 - side * 359
  g.lastY = 16221
  g.m.teleport(g.lastX, g.lastY)
  g.m.angle = side === 1 ? 0 : Math.PI
  g.m.speed = 41
  g.m.vx = 41 * side
  g.world.step(0, g.lastX, g.lastY, 0, 0)
  return g
}
function advance(g, t, boost = false, side = 1) {
  while (g.time < t) {
    g.step(1 / 120, { x: side * 0.12, y: 0, boost })
    if (g.draft.length) g.choose(g.draft[0])
  }
}
test('the living walls pulse out of phase and have their own walkable chamber', () => {
  const g = enter()
  assert.ok(feedingSite(0, 22, 8))
  assert.ok(!lairSite(0, 22, 8))
  assert.notEqual(contraction(0, 0), contraction(148, 0))
  assert.notEqual(contraction(0, 1), contraction(0, 0))
  assert.equal(g.world.caveFloor(400, 16221, g.size), 16235)
})
test('the claw lifts live wildlife, feeding awards no kills and the prey site repopulates', () => {
  const g = enter(),
    w = g.world,
    f = w.abyss.feeders[0]
  advance(g, 1.58)
  const arm = f.arms[0],
    e = arm.prey
  assert.equal(arm.state, 'lift')
  assert.equal(e.y, arm.y)
  assert.ok(e.y < e.base - 65)
  advance(g, 2.4)
  assert.ok(e.dead)
  assert.equal(g.kills, 0)
  w.step(0, 9200, 16221, 4, 0)
  w.step(0, 400, 16221, 8, 0)
  assert.ok(!w.entities.some((a) => a.id === e.id))
  w.step(0, 400, 16221, 120, 0)
  assert.ok(w.entities.some((a) => a.id === e.id && !a.caught))
})
test('a grip restricts movement, damages once then releases the worm', () => {
  const g = enter(),
    f = g.world.abyss.feeders[0]
  advance(g, 4)
  assert.ok(f.gripped)
  const x = g.m.x
  advance(g, 5.1)
  assert.equal(g.m.x, x)
  assert.ok(g.health === 3)
  advance(g, 6)
  assert.ok(!f.gripped)
  assert.ok(g.m.x > x + 25)
  assert.equal(g.lastDamage, 'tendril')
  assert.ok(g.health === 2)
})
test('Pulse and Boost both free the worm before the squeeze, from either entrance', () => {
  for (const side of [1, -1]) {
    const g = enter(side),
      f = g.world.abyss.feeders[0]
    advance(g, 4, false, side)
    assert.ok(f.gripped)
    if (side === -1) {
      g.energy = g.skillCost('pulse')
      g.pulse()
    }
    advance(g, 4.35, side === 1, side)
    assert.ok(!f.gripped)
    advance(g, 5.7, false, side)
    assert.ok(g.health === 3)
  }
})
test('interrupting a lift drops the stinger back onto the ledge', () => {
  const g = enter()
  advance(g, 1.39)
  const arm = g.world.abyss.feeders[0].arms[0],
    e = arm.prey
  assert.ok(e.caught)
  g.world.abyss.feeders[0].repel(arm.x, arm.y, 30, g.time)
  assert.ok(!e.caught)
  g.m.teleport(60, 16221)
  advance(g, 2)
  assert.ok(!e.dead)
  assert.equal(e.y, e.base)
})

test('the worm can intercept a dropped stinger before it reaches the floor', () => {
  const g = enter()
  advance(g, 1.39)
  const f = g.world.abyss.feeders[0],
    a = f.arms[0],
    e = a.prey
  f.repel(a.x, a.y, 30, g.time)
  advance(g, 2)
  assert.ok(e.dead && e.y < e.base)
  assert.equal(g.kills, 1)
  assert.equal(f.fed, -Infinity)
})
