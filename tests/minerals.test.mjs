import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { armored } from '../src/minerals.ts'
import { galleryFloor } from '../src/frontier.ts'

function cavern() {
  const g = new Game(8)
  g.mass = 500
  g.bodyScale = g.naturalSize
  g.world.rank = 6
  g.lastX = 172
  g.lastY = 681
  g.m.teleport(172, 681)
  g.m.camera.zoom = 1 / Math.sqrt(0.86)
  g.m.speed = g.m.vx = 41
  return g
}

test('crossing the cavern fractures a vein in sequence and pays once across revisits', () => {
  const g = cavern()
  const breaks = new Set()
  for (let i = 0; i < 390; i++) {
    g.step(1 / 120, { x: 0.12, y: 0, boost: false })
    if (g.draft.length) g.choose(g.draft[0])
    for (const f of g.fragments) if (!f.armor) breaks.add(f)
  }
  const events = [...breaks]
  assert.deepEqual(
    events.map((f) => f.x),
    [266, 320, 374],
  )
  for (let i = 1; i < 3; i++) assert.ok(Math.abs(events[i].at - events[i - 1].at - 0.38) < 0.01)
  assert.equal(g.gems, 6)
  g.world.step(0, 8000, 681, 8, 0)
  g.world.step(0, 320, 681, 9, 0)
  const ore = g.world.outcrops.filter((e) => e.seam.x === 320 && e.seam.y < 720)
  assert.equal(ore.length, 3)
  for (const e of ore) {
    assert.ok(e.dead)
    g.consume(e)
  }
  assert.equal(g.gems, 6)
})

test('a normal bite strips armor and the same adult stays vulnerable after reloading the chunk', () => {
  const g = cavern()
  const w = g.world
  w.step(0, 320, 681, 0, 0)
  const guard = w.galleries.find((e) => e.colony?.x === 320 && armored(e))
  g.consume(guard)
  assert.ok(!guard.dead && !armored(guard))
  assert.equal(g.kills, 0)
  w.step(0, 8000, 681, 1, 0)
  w.step(0, 320, 681, 2, 0)
  const returned = w.galleries.find((e) => e.id === guard.id)
  assert.notEqual(returned, guard)
  assert.ok(!armored(returned))
  g.time = 2
  g.consume(returned)
  assert.ok(returned.dead)
})

test('the deeper five-crystal seam is anchored to the guardians’ floor', () => {
  const w = cavern().world
  w.rank = 7
  w.step(0, 320, 4586, 0, 0)
  const ore = w.outcrops.filter((e) => e.seam.y === 4586 && e.seam.x >= 0 && e.seam.x < 800)
  assert.equal(ore.length, 5)
  const guard = w.galleries.find((e) => e.colony === ore[0].seam && armored(e))
  for (const e of ore) assert.equal(e.y + e.r, galleryFloor(guard))
})
