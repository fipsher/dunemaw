import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { Motion } from '../src/motion.ts'
import { Chasms } from '../src/chasm.ts'

function crossing(boost) {
  const g = new Game(8)
  g.mass = 900
  g.bodyScale = g.naturalSize
  g.world.rank = 10
  g.m.teleport(48, 16688)
  g.m.speed = g.m.vx = 133
  const landings = new Set()
  for (let n = 0; n < 392; n++) {
    const t = g.time
    g.step(1 / 120, {
      x: t < 0.9 ? 1 : t > 2.85 ? 0.95 : 0.82,
      y: t < 0.9 || t > 2.85 ? 0 : -0.77,
      boost: boost && t >= 2.01 && t < 2.09,
    })
    if (g.m.support) landings.add(g.m.support.y)
  }
  return { g, landings: [...landings] }
}

test('the same approach drops past the far shelf without a timed midair Boost', () => {
  const fall = crossing(false),
    jump = crossing(true)
  assert.deepEqual(fall.landings, [16720])
  assert.deepEqual(jump.landings, [16720, 16875])
  assert.ok(fall.g.m.y > 17200)
  assert.ok(!jump.g.m.boosting && jump.g.stamina < jump.g.stats.stamina)
  const w = jump.g.world
  const climbers = w.entities.filter((e) => e.cliff)
  assert.ok(climbers.length >= 4)
  for (const e of climbers) {
    assert.equal(e.x, e.home)
    assert.ok(Math.abs(e.y - e.base) <= 42)
    assert.ok(!w.galleries.includes(e))
  }
})

test('Pulse propagates down a wall after free fall time and stays broken after streaming', () => {
  const gaps = new Chasms()
  gaps.load(23, 23, 0, 8)
  const a = gaps.near(400, 16920)
  const [top, opposite, below] = a.shelves
  gaps.pulse(240, top.y, 30, 1)
  assert.equal(top.breakAt, 1.08)
  assert.equal(opposite.breakAt, Infinity)
  assert.ok(below.breakAt > 2.4 && below.breakAt < 2.7)
  gaps.load(1, 2, 0, 8)
  assert.equal(gaps.active.length, 0)
  gaps.load(23, 23, 0, 8)
  assert.equal(gaps.near(400, 16920).shelves[2].breakAt, below.breakAt)
})

test('thin shelves catch downward sweeps and release when broken', () => {
  const m = new Motion()
  m.teleport(400, 1000)
  m.vx = 0
  m.vy = 420
  const shelf = { root: 350, side: 1, length: 110, y: 1020, breakAt: Infinity }
  const opts = {
    size: 1,
    speed: 1,
    turn: 1,
    segments: 5,
    deep: true,
    free: false,
    stamina: 0,
    shelves: [shelf],
  }
  const step = () => m.step(1 / 30, { x: 0, y: -1, boost: true }, opts, () => false)
  step()
  assert.equal(m.y, 1005)
  assert.equal(m.vy, 0)
  opts.shelves = []
  step()
  assert.ok(m.vy > 0)
  assert.equal(m.boosting, false)
})
