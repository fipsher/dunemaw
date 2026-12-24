import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { Magma, delay, middle, lavaStep } from '../src/volcano.ts'
import { galleryFloor } from '../src/frontier.ts'

function setup() {
  const g = new Game(8)
  g.mass = 700
  g.bodyScale = g.naturalSize
  g.world.rank = 8
  g.lastX = 555
  g.lastY = 6100
  g.m.teleport(555, 6100)
  g.m.angle = -Math.PI / 2
  g.m.speed = 41
  g.m.vx = 0
  g.m.vy = -41
  g.world.step(0, 555, 6100, 0, 0)
  return g
}
const den = (w) => w.calderas.find((e) => e.colony.x === 555 && e.colony.y === 6010)

test('a breach from below sends both stingers to the rim before the worm takes eruption damage', () => {
  const g = setup()
  const w = g.world,
    e = den(w)
  const guards = w.galleries.filter((a) => a.colony === e.colony)
  assert.equal(guards.length, 2)
  const step = () => g.step(1 / 120, { x: 0, y: -0.12, boost: false })
  for (let i = 0; i < 120; i++) step()
  const lava = w.damage.get(e).lava
  assert.ok(lava.opened > g.time)
  assert.equal(lava.at(0), 0)
  assert.ok(g.health === 3)
  for (const a of guards) assert.equal(a.reaction.mode, 'flee')
  for (let i = 0; i < 250; i++) step()
  assert.ok(g.health <= 2)
  assert.ok(lava.at(0) > 10)
  for (const a of guards) {
    assert.ok(!a.dead)
    assert.ok(Math.abs(a.x - 555) > 85)
  }
})

test('pulse ruptures a shared chamber once and cooled rock persists across eviction', () => {
  const g = setup(),
    w = g.world,
    e = den(w)
  const floor = galleryFloor(e)
  const blast = () => w.damage.impact(w.galleries, 555, floor - 7, 13, 0)
  assert.equal(blast(), 1)
  assert.equal(blast(), 0)
  const lava = w.damage.get(e).lava
  w.step(0, 9500, 6010, 4, 0)
  w.step(0, 555, 6010, 15, 0)
  assert.equal(w.damage.get(den(w)).lava, lava)
  assert.ok(lava.height(0) > 4)
  assert.ok(w.caveFloor(555, floor - 12, 0.34) < floor - 4)
  g.time = 15
  g.m.teleport(555, floor - 4)
  const health = g.health
  lavaStep(g, 1 / 120)
  assert.equal(g.health, health)
  assert.equal(blast(), 0)
})

test('finite melt spreads, pools against rubble, conserves volume and freezes independently of frame rate', () => {
  const lava = new Magma(0),
    other = new Magma(0)
  const room = { falls: [undefined, undefined, 0, 0] }
  const volume = () => lava.depth.reduce((sum, h) => sum + h, 0)
  lava.advance(room, delay + 0.12)
  assert.equal(lava.at(76), 0)
  lava.advance(room, delay + 4)
  assert.ok(lava.at(76) > 0)
  assert.ok(lava.at(-34) > lava.at(34))
  const released = volume()
  for (let n = 0; n < 600; n++) lava.advance(room, 4.5 + n / 60)
  other.advance(room, 30)
  assert.deepEqual(lava.depth, other.depth)
  assert.ok(Math.abs(released - volume()) < 0.01)
  assert.ok(lava.depth.every((h) => h >= 0))
  assert.equal(lava.height(middle * 4), 0)
})
