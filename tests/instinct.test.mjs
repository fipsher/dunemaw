import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { galleryFloor } from '../src/frontier.ts'

function setup() {
  const g = new Game(8)
  g.mass = 400
  g.bodyScale = g.naturalSize
  const w = g.world
  w.rank = 5
  w.step(0, 400, 420, 0, 0)
  const den = w.entities.find(
    (e) =>
      e.stage === 5 &&
      e.colony &&
      e.base < 440 &&
      e.home > 300 &&
      e.home < 490 &&
      e.colony.slots.length === 3,
  ).colony
  const residents = w.entities.filter((e) => e.colony === den)
  return { g, w, residents, ...den }
}

test('strong vibrations alert a distant den, then the group settles when the player leaves', () => {
  const { w, x, y, residents } = setup()
  w.step(0.01, x - 127, y, 0.01, 0)
  assert.ok(residents.every((e) => !e.reaction))
  w.step(0.01, x - 127, y, 0.02, 0, 1)
  assert.ok(residents.every((e) => e.reaction.mode === 'alert'))
  for (let i = 1; i <= 180; i++) w.step(1 / 60, x - 185, y, 0.02 + i / 60, 0)
  assert.ok(residents.every((e) => !e.reaction && Math.abs(e.x - e.home) < 10))
})

test('the entrance guard faces the approach, siblings flee, and nest loss cancels defense', () => {
  for (const side of [-1, 1]) {
    const { w, x, y, residents } = setup()
    for (let n = 1; n <= 60; n++) w.step(1 / 60, x + side * 87, y, n / 60, 0)
    const guard = residents[side < 0 ? 0 : 2]
    assert.equal(guard.reaction.mode, 'guard')
    assert.equal(guard.reaction.side, side)
    for (const e of residents.filter((e) => e !== guard)) {
      assert.equal(e.reaction.mode, 'flee')
      assert.ok((e.x - e.home) * side < 0)
      assert.equal(e.y, e.base)
    }
    w.damage.impact(w.galleries, x + 60, galleryFloor(guard) - 3, 3, 1)
    w.step(0.01, x + side * 65, y, 1.01, 0)
    assert.equal(guard.reaction.mode, 'flee')
  }
})

test('a signaled charge bites once, and boosting through the warning counters it', () => {
  for (const boost of [false, true]) {
    const { g, x, y, residents } = setup()
    g.m.teleport(x - 145, y)
    g.lastX = g.m.x
    g.lastY = y
    g.m.speed = g.m.vx = 41
    let warning = 0
    for (let i = 0; i < 360; i++) {
      if (residents[0].reaction?.mode === 'brace') warning++
      g.step(1 / 120, { x: 0.12, y: 0, boost: boost && warning > 28 })
    }
    assert.ok(warning > 28)
    assert.equal(g.health, boost ? 3 : 2.5)
  }
})

test('straight pursuit loses both escapees, a dive catches them at their actual depth', () => {
  for (const dive of [false, true]) {
    const { g, x, y, residents } = setup()
    g.m.teleport(x - 145, y)
    g.lastX = g.m.x
    g.lastY = y
    g.m.speed = g.m.vx = 41
    const runners = residents.slice(1)
    for (let n = 0; n < 630; n++) {
      const t = g.time
      const input =
        !dive || t < 3.05
          ? { x: 0.12, y: 0, boost: false }
          : t < 3.38
            ? { x: 0.35, y: 1, boost: false }
            : { x: 1, y: 0, boost: false }
      g.step(1 / 120, input)
    }
    for (const e of runners) {
      assert.ok(e.passage)
      if (dive) {
        assert.ok(e.dead && e.y > y + 20)
        assert.ok(e.passage.end < e.passage.start + e.passage.duration)
      } else {
        assert.ok(!e.dead && !e.escape && e.x < x && e.x < g.m.x)
        assert.equal(e.y, y)
      }
    }
  }
})

test('destroying the nest blocks new escapes and Pulse can reach a digging animal', () => {
  for (const wreck of [true, false]) {
    const { g, w, x, y, residents } = setup()
    const runner = residents[2]
    if (wreck) w.damage.impact(w.galleries, x + 60, galleryFloor(runner) - 3, 3, 0)
    for (let i = 1; i <= 160; i++) w.step(1 / 120, x - 56, y, i / 120, 0)
    if (wreck) {
      assert.equal(runner.passage, undefined)
    } else {
      assert.ok(runner.escape && runner.y > y + 20)
      g.m.teleport(runner.x, y)
      g.energy = g.skillCost('pulse')
      g.pulse()
      assert.ok(runner.dead)
    }
  }
})
