import test from 'node:test'
import assert from 'node:assert/strict'
import { layerAt, layers } from '../src/depth.ts'
import { Game } from '../src/game.ts'
import { World } from '../src/world.ts'
import { Motion } from '../src/motion.ts'

const dt = 1 / 120
const tuning = { size: 1, speed: 1, turn: 1, segments: 12, energy: 100, free: false, deep: true }
const neutral = { x: 0, y: 0, boost: false }
const open = () => false

test('geology boundaries and endless abyss use metres', () => {
  assert.equal(layerAt(-300), 0)
  assert.deepEqual(
    layers.map((l) => l.depth),
    [0, 600, 1300, 2100, 3000, 4100, 5500, 8000, 15000],
  )
  assert.deepEqual(
    layers.map((l) => l.power),
    [10, 20, 35, 60, 100, 160, 250, 400, 600],
  )
  assert.deepEqual(
    layers.map((l) => l.reward),
    [1, 1.5, 2, 3, 5, 8, 12, 20, 30],
  )
  layers.forEach((l, i) => {
    assert.equal(layerAt(l.depth), i)
    assert.equal(layerAt(l.depth - 0.01), Math.max(0, i - 1))
  })
  assert.equal(layerAt(1e8), 8)
})

test('camera, spine and controls remain attached after checkpoint and deep boost', () => {
  const m = new Motion()
  m.teleport(-400, 14999)
  m.angle = Math.PI / 2
  m.extendBoost(1)
  for (let n = 0; n < 100; n++) m.step(dt, neutral, { ...tuning, boostPower: 1.2, cooling: 0.75 }, open)
  assert.ok(m.boosting && m.speed > 300)
  assert.ok(m.y > 15200)
  assert.ok(Math.abs(m.y - m.camera.y) < 100)
  assert.ok(m.points.every((p) => p.y > 14999 && Math.abs(p.x + 400) < 1))
  for (let n = 0; n < 21; n++) m.step(dt, neutral, { ...tuning, cooling: 0.75 }, open)
  assert.ok(!m.boosting && m.cooldown === 0)
})

test('deterministic deep chunk rewards cannot be collected again after streaming out', () => {
  const w = new World(3)
  const jump = (x, y) => w.step(dt, x, y, 0, 0)
  jump(-300, 12300)
  const loot = w.entities.filter((e) => e.kind === 'cache' || e.kind === 'crystal')
  assert.ok(loot.some((e) => e.kind === 'cache'))
  assert.ok(w.entities.some((e) => e.kind === 'mine' || e.kind === 'vent'))
  for (const e of loot) assert.equal(w.hurt(e), true)
  jump(24000, 300)
  jump(-300, 12300)
  assert.ok(!w.entities.some((e) => loot.some((p) => p.id === e.id)))
  for (let i = 0; i < 100; i++) {
    jump(i * 500, 15000 + i * 745)
    assert.ok(w.entities.length < 320)
    assert.ok(!w.entities.some((e) => e.kind === 'battery'))
    assert.equal(new Set(w.entities.map((e) => e.id)).size, w.entities.length)
  }
})

test('guardian requires disturbance, remembers damage and pays once', () => {
  const g = new Game(17)
  const t = g.territories[5]
  const where = { x: 0, y: 4150 }
  const step = () => t.step(dt, g.time, where, g.rank, () => {})
  g.mass = 700
  assert.equal(step(), undefined)
  t.disturb(99)
  assert.equal(step(), undefined)
  t.disturb(1)
  const e = step()
  assert.equal(e.guardian, 5)
  assert.equal(t.pursuit, 0)
  const hit = () => {
    g.time += 1.1
    g.world.step(dt, 0, 4150, g.time, 0)
    g.m.teleport(e.x, e.y)
    g.hit(e, 1)
  }
  hit()
  const remaining = e.combat.hp
  assert.ok(remaining > 0 && remaining < 300)
  g.world.step(dt, 0, 90, g.time, 0)
  assert.equal(step().combat.hp, remaining)
  for (let n = 0; n < 35 && !e.dead; n++) hit()
  assert.ok(t.defeated)
  const credits = g.credits
  t.disturb(100)
  assert.equal(step(), undefined)
  g.consume({ ...e, dead: false, hp: 1 })
  assert.equal(g.credits, credits)
})
test('pursuit, recovery and growth during a chase respect the current size gap', () => {
  const g = new Game(13)
  const t = g.territories[5]
  const step = (rank, dt = 1) => t.step(dt, (g.time += dt), { x: 0, y: 4150 }, rank, () => {})
  t.disturb(100)
  const e = step(5)
  assert.equal(t.pursuit, 29)
  for (let i = 0; i < 29; i++) step(5)
  assert.equal(t.pursuit, 0)
  assert.equal(t.recovery, 30)
  assert.ok(!e.dead && !t.defeated)
  t.disturb(100)
  assert.equal(t.level, 0)
  step(5, 30)
  t.disturb(100)
  const next = step(6)
  assert.equal(next.hp, 3)
  assert.equal(step(7), next)
  assert.equal(t.pursuit, 0)
  assert.equal(g.kills, 0)
})

test('surface rush reachable by starter drill and mines dormant until 45 seconds', () => {
  const w = new World(5)
  w.step(dt, 3400, 40, 30, 0)
  const crystals = w.entities.filter((e) => e.kind === 'crystal' && e.id.startsWith('@'))
  assert.equal(crystals.length, 7)
  assert.ok(crystals.every((e) => e.y > 0 && e.y < 100))
  const shallow = (e) => e.kind === 'mine' && e.y < 100
  assert.ok(!w.entities.some(shallow))
  w.step(dt, 3400, 40, 45, 0)
  assert.ok(w.entities.some(shallow))
})
test('rock checks use effective power once', () => {
  const w = new World(26)
  w.step(dt, -579, 5000, 0, 0)
  const rock = w.entities.find((e) => e.kind === 'rock')
  assert.equal(w.blocked(rock.x, rock.y, true, rock.power - 1), true)
  assert.equal(w.blocked(rock.x, rock.y, false, rock.power), false)
})
