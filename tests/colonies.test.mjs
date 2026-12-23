import { test } from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/world.ts'

test('resident groups offer a choice at each growth stage without requiring a drill upgrade', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const world = new World(seed)
    for (const [rank, depth] of [
      [2, 80],
      [3, 150],
      [4, 310],
      [5, 430],
    ]) {
      world.rank = rank
      world.step(0, 400, depth, 0, 0)
      const dens = new Map()
      for (const e of world.entities) {
        if (!e.colony || e.stage !== rank || Math.abs(e.colony.y - depth) > 30) continue
        if (e.colony.x < 200 || e.colony.x > 600) continue
        assert.ok(!world.blocked(e.x, e.y, false, 10))
        dens.set(e.colony, (dens.get(e.colony) ?? 0) + 1)
      }
      assert.ok(dens.size >= 2)
      for (const count of dens.values()) assert.ok(count >= 2 && count <= 3)
    }
  }
})

test('colony members scatter from a hunter, return home, and remain eaten across chunk eviction', () => {
  const world = new World(12)
  world.rank = 4
  world.step(0, 0, 310, 0, 0)
  const member = world.entities.find((e) => e.colony && e.stage === 4 && e.base > 300)
  const group = world.entities.filter((e) => e.colony === member.colony)
  const { x, y } = member.colony
  const left = group.at(0)
  const right = group.at(-1)
  for (let i = 0; i < 60; i++) world.step(1 / 60, x, y, i / 60, 0)
  assert.ok(left.x < left.home - 10 && right.x > right.home + 10)
  assert.ok(group.every((e) => e.y === e.base))
  world.hurt(left)
  for (let i = 0; i < 120; i++) world.step(1 / 60, x - 120, y, 1 + i / 60, 0)
  assert.ok(Math.abs(right.x - right.home) < 7)
  world.step(0, 8000, y, 4, 0)
  world.step(0, x, y, 5, 0)
  assert.ok(!world.entities.some((e) => e.id === left.id))
  assert.deepEqual(world.entities.find((e) => e.id === right.id).colony, member.colony)
})

test('a size six worm can continue hunting underground below the lizard dens', () => {
  const w = new World(14)
  w.rank = 6
  w.step(0, 320, 604, 1, 0)
  const den = w.entities.filter((e) => e.colony && e.stage === 6 && Math.abs(e.x - 320) < 65)
  assert.equal(den.length, 2)
  assert.ok(den.every((e) => e.y > 600 && e.y < 720 && w.galleries.includes(e)))
})
