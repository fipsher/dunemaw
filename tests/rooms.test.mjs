import { test } from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/world.ts'
import { center } from '../src/layout.ts'
import { galleryFloor, gallerySpan } from '../src/frontier.ts'
import { layers } from '../src/depth.ts'

function separated(w) {
  const rooms = new Map()
  for (const e of w.galleries) {
    const key = e.colony ?? e.lane ?? e
    const x = center(e),
      y = galleryFloor(e),
      span = gallerySpan(e)
    if (rooms.has(key)) {
      assert.equal(rooms.get(key).span, span)
      continue
    }
    for (const r of rooms.values()) {
      const horizontal = Math.abs(x - r.x) > span + r.span
      const vertical = y > r.y ? y - r.y > 0.58 * span + 0.21 * r.span : r.y - y > 0.58 * r.span + 0.21 * span
      assert.ok(horizontal || vertical, JSON.stringify({ x, y, span, r }))
    }
    rooms.set(key, { x, y, span })
  }
}

test('cave artwork leaves rock between rooms at launch, migration and streamed boundaries', () => {
  for (const seed of [1, 8, 12, 25]) {
    for (const [i, layer] of layers.entries()) {
      const w = new World(seed)
      w.rank = i + 1
      const y = layer.depth + 28
      w.nest(y)
      w.step(0, 0, y, 0, 0)
      separated(w)
      w.late = true
      w.step(0, 0, y, 1, 0)
      separated(w)
      w.step(0, 8100, y, 2, 0)
      separated(w)
    }
  }
})

test('a lizard crosses into a neighboring den and returns home once both rooms are quiet', () => {
  const w = new World(12)
  w.rank = 5
  w.step(0, 400, 420, 0, 0)
  const den = w.galleries.find(
    (e) => e.colony?.stage === 5 && Math.abs(center(e) - 400) < 30 && e.base < 440,
  ).colony
  const runner = w.galleries.find((e) => e.id === den.slots.at(-1))
  const neighbor = w.galleries.find(
    (e) => e.colony?.stage === 5 && Math.abs(center(e) - 570) < 30 && e.base < 440,
  )
  for (let i = 1; i <= 180; i++) w.step(1 / 60, den.x - 45, den.y, i / 60, 0)
  assert.ok(runner.refuge)
  assert.ok(Math.abs(runner.x - center(neighbor)) < gallerySpan(neighbor))
  assert.equal(runner.y, neighbor.base)
  assert.equal(runner.colony, den)
  for (let i = 181; i <= 600; i++) w.step(1 / 60, den.x, den.y + 160, i / 60, 0)
  assert.ok(!runner.refuge && !runner.escape)
  assert.ok(Math.abs(runner.x - runner.home) < 10)
  assert.equal(w.entities.filter((e) => e.id === runner.id).length, 1)
})
