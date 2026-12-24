import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { Materials } from '../src/materials.ts'
import { fracture } from '../src/minerals.ts'

test('sand is supported by the tail, then cascades downhill and closes the passage', () => {
  const m = new Materials(),
    tunnels = new Map([
      ['a', 0],
      ['b', 0],
    ])
  const a = { x: 0, y: 50 },
    b = { x: 4, y: 56 }
  m.cut({ x: -4, y: 50 }, a, 0.5, 'a', false)
  m.cut(a, b, 0.5, 'b', false)
  for (let i = 0; i < 240; i++) m.step(1 / 120, [a], i / 120, tunnels)
  assert.ok(m.sand.every((s) => s.age === 0))
  for (let i = 0; i < 65; i++) m.step(1 / 120, [], 2 + i / 120, tunnels)
  assert.ok(m.sand[0].fill < m.sand[1].fill)
  assert.equal(tunnels.size, 2)
  for (let i = 0; i < 300; i++) m.step(1 / 120, [], 3 + i / 120, tunnels)
  assert.equal(tunnels.size, 0)
  assert.equal(m.sand.length, 0)
})

function run(y, boost = false) {
  const g = new Game(8)
  g.mass = 800
  g.bodyScale = g.naturalSize
  g.m.teleport(94, y)
  g.lastX = 94
  g.lastY = y
  for (let i = 0; i < 72; i++) g.step(1 / 120, { x: 0.43, y: 0, boost })
  return g
}
test('clay resists fresh drilling, releases on retracing and yields more readily to Boost', () => {
  const sand = run(91),
    clay = run(958)
  assert.ok(clay.m.speed < sand.m.speed * 0.87)
  assert.ok(run(958, true).m.speed > run(91, true).m.speed * 0.92)
  clay.m.teleport(113, 958)
  clay.time += 2
  clay.step(1 / 120, { x: 0.43, y: 0, boost: false })
  assert.equal(clay.materials.drag, 0)
})

test('normal impacts weaken a boulder down to its host layer, glancing blows do less', () => {
  const g = new Game(8),
    w = g.world
  w.step(0, 0, 2335, 0, 0)
  const rock = w.entities.find((e) => e.kind === 'rock' && Math.abs(e.y - 2335) <= 30 && e.x > 0)
  assert.ok(rock, 'expected a granite boulder in the first shelf')
  const graze = { ...rock, id: 'graze' }
  g.materials.strike(rock, 140, 1)
  g.materials.strike(graze, 140, 0.1)
  assert.ok(rock.power < graze.power)
  for (let n = 0; n < 4; n++) g.materials.strike(rock, 160, 1)
  assert.equal(rock.power, 60)
  assert.ok(w.blocked(rock.x, rock.y, false, 59))
  assert.ok(!w.blocked(rock.x, rock.y, false, 60))
})

test('Boost carries momentum into shards and accelerates fracture along a seam', () => {
  const g = new Game(8)
  g.world.step(0, 320, 681, 0, 0)
  const [a, b] = g.world.outcrops.filter((e) => e.seam.x === 320 && e.y < 720).sort((a, b) => a.x - b.x)
  g.m.teleport(a.x, a.y)
  g.m.boosting = true
  g.m.speed = 275
  g.m.vx = -275
  fracture(g, a)
  assert.ok(g.fragments[0].energy > 1 && g.fragments[0].drift < 0)
  assert.equal(b.fractureAt, 0.14)
})

test('circling through supported sand reuses the same tunnel and releases it after departure', () => {
  const g = new Game(8)
  g.mass = 800
  g.bodyScale = g.naturalSize
  g.m.teleport(94, 90)
  g.lastX = 94
  g.lastY = 90
  for (let n = 0; n < 3600; n++) {
    g.hunger = 100
    g.health = g.maxHealth
    if (g.draft.length) g.choose(g.draft[0])
    const turn = g.m.angle + 1.6
    g.step(1 / 120, { x: 0.12 * Math.cos(turn), y: 0.12 * Math.sin(turn), boost: false })
  }
  assert.ok(g.materials.sand.length < 120)
  for (let i = 0; i < 360; i++) g.materials.step(1 / 120, [], g.time + i / 120, g.oldTunnels)
  assert.equal(g.materials.sand.length, 0)
})
