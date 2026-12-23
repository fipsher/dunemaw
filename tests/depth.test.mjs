import test from 'node:test'
import assert from 'node:assert/strict'
import { layerAt, layers } from '../src/depth.ts'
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
  assert.ok(!m.boosting && m.cooldown > 2 && m.cooldown <= 2.25)
})

test('deterministic deep chunk rewards cannot be collected again after streaming out', () => {
  const w = new World(1)
  const jump = (x, y) => w.step(dt, x, y, 0, 0)
  jump(-300, 12300)
  const loot = w.entities.filter((e) => e.kind === 'cache' || e.kind === 'crystal' || e.kind === 'battery')
  assert.ok(loot.some((e) => e.kind === 'cache'))
  assert.ok(w.entities.some((e) => e.kind === 'mine' || e.kind === 'vent'))
  for (const e of loot) assert.equal(w.hurt(e), true)
  jump(24000, 300)
  jump(-300, 12300)
  assert.ok(!w.entities.some((e) => loot.some((p) => p.id === e.id)))
  for (let i = 0; i < 100; i++) {
    jump(i * 500, 15000 + i * 745)
    assert.ok(w.entities.length < 200)
    assert.ok(w.entities.some((e) => e.kind === 'battery'))
    assert.equal(new Set(w.entities.map((e) => e.id)).size, w.entities.length)
  }
})

test('guardian damage survives a change of layer and a defeated guardian stays gone', () => {
  const w = new World(17)
  const find = () => w.entities.find((e) => e.guardian === 5)
  w.step(dt, 0, 4150, 1, 0)
  const boss = find()
  assert.equal(boss.boss, 'Guardian')
  const hp = boss.hp
  assert.ok(!w.hurt(boss))
  w.step(dt, 0, 90, 2, 0)
  assert.equal(find(), undefined)
  w.step(dt, 9000, 5400, 3, 0)
  assert.equal(find().hp, hp - 1)
  for (let i = 0; i < hp - 1; i++) {
    w.step(dt, 9000, 5400, 4 + i * 1.1, 0)
    w.hurt(find())
  }
  w.step(dt, 0, 4150, 10, 0)
  assert.equal(find(), undefined)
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
