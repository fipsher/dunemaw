import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { galleryFloor, gallerySpan } from '../src/frontier.ts'
import { roomArt } from '../src/destruction.ts'
import { plume, rootX, spores } from '../src/forest.ts'

function habitat() {
  const g = new Game(8)
  g.mass = 500
  g.bodyScale = g.naturalSize
  g.world.rank = 6
  g.world.step(0, 595, 325, 0, 0)
  return g
}

test('forest rooms share one emitter per colony and survive streaming after the residents die', () => {
  const { world: w } = habitat()
  const chamber = () => w.forests.find((e) => Math.abs(e.colony.x - 595) < 1)
  const e = chamber()
  assert.equal(roomArt(e), 'forest')
  assert.equal(w.forests.length, new Set(w.forests.map((o) => o.colony)).size)
  assert.ok(w.forests.some((o) => o.colony.grove.violet))
  for (const animal of w.galleries) if (animal.colony === e.colony) w.hurt(animal)
  w.step(0, 8000, 325, 5, 0)
  assert.equal(chamber(), undefined)
  w.step(0, 595, 325, 10, 0)
  assert.ok(chamber().dead)
  assert.equal(roomArt(chamber()), 'forest')
})

test('spores warn before release and only hit once inside the moving cloud on either side', () => {
  for (const violet of [false, true]) {
    const g = habitat()
    const e = g.world.forests.find((e) => e.colony.grove.violet === violet && e.x > 510 && e.x < 660)
    const den = e.colony,
      bed = den.grove,
      s = gallerySpan(e) / 110
    g.m.teleport(den.x, den.y)
    spores(g)
    assert.ok(g.inForest && bed.release > g.time)
    assert.equal(plume(g.time - bed.release, violet), undefined)
    const p = plume(1, violet)
    g.time = bed.release + 1
    const x = den.x + p.x * s * bed.direction
    g.m.teleport(x, galleryFloor(e) + 1)
    spores(g)
    assert.equal(g.health, 3)
    g.m.teleport(x, galleryFloor(e) + p.y * s)
    spores(g)
    assert.equal(g.health, 2.5)
    g.immune = 0
    spores(g)
    assert.equal(g.health, 2.5)
    assert.equal(plume(3.7, violet), undefined)
  }
})

test('Pulse disperses a live spore cloud before exposure', () => {
  const g = habitat()
  g.m.teleport(595, 325)
  spores(g)
  const bed = g.world.forests.find((e) => Math.abs(e.colony.x - 595) < 1).colony.grove
  g.time = bed.release + 1
  assert.ok(plume(g.time - bed.release))
  g.energy = g.skillCost('pulse')
  g.pulse()
  assert.equal(plume(g.time - bed.release), undefined)
  spores(g)
  assert.equal(g.health, 3)
})

test('lizards shelter in opposite roots as the worm passes above and emerge after it leaves', () => {
  const g = habitat()
  g.m.teleport(468, 375)
  g.m.speed = g.m.vx = 41
  const residents = g.world.galleries.filter((e) => Math.abs(e.colony?.x - 571) < 1)
  const walk = (seconds) => {
    for (let i = 0; i < seconds * 120; i++) g.step(1 / 120, { x: 0.12, y: 0, boost: false })
  }
  walk(2)
  const hidden = residents.filter((e) => e.reaction?.hidden)
  assert.equal(hidden.length, 2)
  for (const e of hidden) assert.ok(Math.abs(Math.abs(e.x - e.colony.x) - (gallerySpan(e) * rootX) / 110) < 4)
  walk(4)
  assert.ok(hidden.every((e) => !e.dead && !e.reaction?.hidden))
})
