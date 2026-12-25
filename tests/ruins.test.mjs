import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { save } from '../src/profile.ts'
import { Temple, templeSite } from '../src/ruins.ts'

function approach() {
  const g = new Game(8)
  g.mass = 800
  g.bodyScale = g.naturalSize
  g.world.rank = 9
  g.m.teleport(58, 8985)
  g.lastX = 58
  g.lastY = 8985
  g.m.speed = g.m.vx = 41
  g.world.step(0, 58, 8985, 0, 0)
  return g
}
function advance(g, seconds) {
  while (g.time < seconds) {
    g.step(1 / 120, { x: 0.12, y: 0, boost: false })
    if (g.draft.length) g.choose(g.draft[0])
  }
}
const temple = (g) => g.world.ruins.active.find((h) => h.x === 400 && h.floor === 8994)

test('a temple has a clear middle lane and the worm rides its visible floor', () => {
  const g = approach(),
    h = temple(g)
  assert.equal(templeSite(0, 11, 8), false)
  assert.equal(templeSite(0, 24, 8), false)
  assert.ok(!g.world.entities.some((e) => h.inside(e.x, e.y)))
  assert.equal(g.world.caveFloor(400, 8985, g.size), 8994)
  advance(g, 0.7)
  assert.equal(h.awake, undefined)
  advance(g, 1.3)
  assert.equal(h.broken[0], h.awake)
  assert.ok(h.gy < -36)
  assert.equal(h.looted, undefined)
  advance(g, 3.2)
  assert.ok(g.health <= 2)
  assert.equal(h.shot.hit, true)
  assert.equal(h.broken[h.vault], undefined)
})

test('Pulse disables the active guardian and exposes a single persistent ancient cache', () => {
  const g = approach(),
    h = temple(g)
  const count = save.crates.length
  advance(g, 4.03)
  g.energy = g.skillCost('pulse')
  g.pulse()
  const scrap = g.scrap
  assert.ok(h.disabled > 0)
  assert.equal(h.broken[h.vault], g.time)
  assert.equal(save.crates.length, count)
  advance(g, 5.6)
  assert.equal(save.crates.length, count + 1)
  assert.equal(g.scrap, scrap + 12)
  assert.ok(h.looted > h.disabled)
  const paid = h.looted
  g.world.step(0, 8100, 8985, 8, 0)
  assert.equal(temple(g), undefined)
  g.world.step(0, 513, 8985, 10, 0)
  g.m.teleport(513, 8985)
  g.time = 10
  temple(g).update(g, 1 / 120)
  assert.equal(temple(g).looted, paid)
  assert.equal(temple(g).disabled, h.disabled)
  assert.equal(save.crates.length, count + 1)
})

test('a locked beam breaks intervening masonry and spares a worm in cover', () => {
  const g = approach()
  const h = new Temple(0, 12, 8)
  g.m.teleport(600, 8985)
  g.time = 4
  h.wake(0)
  h.gy = -100
  h.shot = { start: 3, x: 0, y: -100, target: 200, hit: false }
  h.update(g, 1 / 120)
  assert.equal(h.broken[2], 4)
  assert.equal(h.shot.target, 113)
  assert.equal(g.health, g.maxHealth)
  assert.equal(h.impact(513, 8985, 8, 5), 0)
})

test('a blast can awaken a dormant guardian but cannot disable it on that same strike', () => {
  const g = approach(),
    h = temple(g)
  g.m.teleport(400, 8985)
  g.blast(140)
  assert.equal(h.awake, 0)
  assert.equal(h.disabled, undefined)
  assert.equal(h.looted, undefined)
})
