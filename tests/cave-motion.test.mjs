import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Motion } from '../src/motion.ts'
import { Game } from '../src/game.ts'
import { galleryFloor } from '../src/frontier.ts'

test('entering a real den drops the worm to its painted floor, including the tail', () => {
  const g = new Game(8)
  g.mass = 400
  g.bodyScale = g.naturalSize
  g.world.rank = 5
  g.world.step(0, 400, 420, 0, 0)
  const resident = g.world.galleries.find(
    (e) => e.colony?.stage === 5 && Math.abs(e.colony.x - 400) < 30 && e.base < 440,
  )
  const { x, y } = resident.colony
  g.m.teleport(x - 55, y)
  g.m.speed = g.m.vx = 40
  g.lastX = g.m.x
  g.lastY = y
  const floor = galleryFloor(resident)
  let impacts = 0
  for (let i = 0; i < 180; i++) {
    g.step(1 / 120, { x: 0.12, y: 0, boost: false })
    if (g.m.landed) impacts++
    assert.ok(g.m.y <= floor)
  }
  assert.equal(impacts, 1)
  for (const point of g.m.points) assert.ok(Math.abs(point.y + 15 * g.size - floor) < 0.05)
  assert.equal(g.m.vy, 0)
})

test('coasting, jumping and boring down use the same floor at different tick rates', () => {
  for (const hz of [60, 120]) {
    const m = new Motion()
    m.teleport(0, 80)
    const step = (x, y) =>
      m.step(
        1 / hz,
        { x, y, boost: false },
        { caveFloor: 100, size: 0.2, speed: 0.4, turn: 1, energy: 100, free: false, segments: 6 },
        () => false,
      )
    for (let i = 0; i < hz; i++) step(0, 0)
    assert.equal(m.y, 97)
    step(0, -1)
    assert.ok(m.vy < 0)
    for (let i = 0; i < hz; i++) step(1, 0)
    assert.equal(m.y, 97)
    for (let i = 0; i < hz / 2; i++) step(0, 1)
    assert.ok(m.y > 100)
  }
})
