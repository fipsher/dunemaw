import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { lairSite } from '../src/abyss.ts'

function approach(side = 1) {
  const g = new Game(8)
  g.mass = 900
  g.bodyScale = g.naturalSize
  g.world.rank = 10
  g.lastX = 400 - side * 359
  g.lastY = 15501
  g.m.teleport(g.lastX, g.lastY)
  g.m.angle = side === 1 ? 0 : Math.PI
  g.m.vx = 41 * side
  g.m.speed = 41
  g.world.step(0, g.lastX, g.lastY, 0, 0)
  return g
}
function advance(g, end, x = 0.12, y = 0) {
  while (g.time < end) {
    g.step(1 / 120, { x, y, boost: false })
    if (g.draft.length) g.choose(g.draft[0])
  }
}
test('Abyss lairs replace a shelf below the station and retain a solid floor', () => {
  const g = approach(),
    a = g.world.abyss.active[0]
  assert.ok(!lairSite(0, 18, 8))
  assert.equal(g.world.caveFloor(400, 15501, g.size), 15515)
  assert.ok(!g.world.entities.some((e) => a.inside(e.x, e.y)))
  g.world.step(0, 400, 15501, 12, 0)
  assert.equal(g.world.titan, undefined)
})
test('a silent worm does not wake the hunter, boost transmits stronger vibrations', () => {
  const g = approach(),
    a = g.world.abyss.active[0]
  g.m.speed = 0
  for (let i = 0; i < 240; i++) a.update(g, 1 / 120)
  assert.equal(a.phase, 'sleep')
  g.m.boosting = true
  for (let i = 0; i < 20; i++) a.update(g, 1 / 120)
  assert.equal(a.phase, 'listen')
})
test('the jaws telegraph the strike and bite once from either direction', () => {
  for (const side of [1, -1]) {
    const g = approach(side),
      a = g.world.abyss.active[0]
    advance(g, 1.9, 0.12 * side)
    assert.equal(a.side, side)
    assert.equal(a.phase, 'stalk')
    advance(g, 2.95, 0.12 * side)
    assert.ok(a.gape > 0.28)
    assert.ok(g.health === 3)
    advance(g, 4.2, 0.12 * side)
    assert.equal(a.phase, 'retreat')
    assert.ok(g.health === 2)
    advance(g, 6.6, 0.12 * side)
    assert.equal(a.phase, 'retreat')
  }
})
test('Pulse interrupts the lunge and a dive avoids the teeth without spending Pulse', () => {
  const g = approach()
  advance(g, 2.89)
  const a = g.world.abyss.active[0]
  assert.equal(a.repel(a.x - 350, a.floor, 10, g.time), false)
  g.energy = g.skillCost('pulse')
  g.pulse()
  assert.equal(a.phase, 'stunned')
  advance(g, 4)
  assert.ok(g.health === 3)
  const dive = approach()
  advance(dive, 2.89)
  advance(dive, 3.8, 0.1, 0.3)
  assert.ok(dive.m.y > 15515)
  assert.ok(dive.health === 3)
})
