import { test } from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/world.ts'

function clearDen() {
  const w = new World(1)
  w.rank = 5
  w.step(0, 400, 420, 0, 0)
  const den = w.entities.find(
    (e) => e.stage === 5 && e.colony && e.base < 440 && Math.abs(e.home - 400) < 50,
  ).colony
  const residents = () => w.entities.filter((e) => e.colony?.x === den.x && !e.dead)
  const visit = (time, dx = 0) => w.step(0, den.x + dx, den.y, time, 0)
  assert.equal(residents().length, 3)
  for (const e of residents()) assert.ok(w.hurt(e))
  return { w, den, residents, visit }
}

test('empty chambers survive streaming and growth, including the original floor and nest', () => {
  const { w, den, residents, visit } = clearDen()
  visit(1, 8000)
  w.rank = 10
  visit(5)
  assert.deepEqual(w.galleries.find((e) => e.colony?.x === den.x).colony, den)
  assert.equal(residents().length, 0)
  w.rank = 5
  visit(36)
  assert.equal(residents().length, 0)
})

test('scavengers enter separately from the tunnel, settle and survive chunk eviction', () => {
  const { w, den, residents, visit } = clearDen()
  visit(46, -100)
  assert.equal(residents().length, 1)
  const scout = residents()[0]
  assert.equal(scout.stage, 4)
  assert.ok(scout.x > scout.home)
  for (let n = 1; n <= 120; n++) w.step(1 / 120, den.x - 100, den.y, 46 + n / 120, 0)
  assert.ok(scout.x < den.x + 60)
  visit(54, -100)
  assert.deepEqual(
    residents().map((e) => e.stage),
    [4, 4],
  )
  visit(60, -100)
  assert.deepEqual(
    residents().map((e) => e.stage),
    [4, 4, 5],
  )
  const forms = () => residents().map((e) => [e.id, e.variant, e.r, e.stage])
  const before = forms()
  visit(61, 8000)
  visit(62, -100)
  assert.deepEqual(forms(), before)
  assert.ok(residents().every((e) => e.colony.stage === 5))
})

test('no arrival in the jaws of the worm or during an alarm', () => {
  const { w, residents, visit } = clearDen()
  visit(47, 64)
  assert.equal(residents().length, 0)
  w.alarm = true
  visit(56, -100)
  assert.equal(residents().length, 0)
  w.alarm = false
  visit(61, -100)
  assert.ok(residents().length > 0)
})

test('mines retain their floor without resurrecting destroyed equipment', () => {
  const w = new World(14)
  w.step(0, 260, 174, 0, 0)
  const rig = w.entities.find((e) => e.kind === 'spider')
  assert.ok(w.hurt(rig))
  w.step(0, 8500, 174, 12, 0)
  w.step(0, 260, 174, 84, 0)
  assert.ok(w.galleries.some((e) => e.id === rig.id))
  assert.ok(!w.entities.some((e) => e.id === rig.id))
})

test('den occupants approach from outside instead of spawning as a group when danger passes', () => {
  const { w, residents, visit } = clearDen()
  w.alarm = true
  visit(82, -90)
  w.alarm = false
  visit(83, -90)
  assert.equal(residents().length, 1)
  assert.ok(residents()[0].arriving)
  visit(88, -90)
  assert.equal(residents().length, 2)
})

test('temporary packs leave the floor intact without respawning starter rewards', () => {
  const w = new World(14)
  w.rank = 5
  w.nest(414)
  w.step(0, 0, 414, 0, 0)
  const starter = w.entities.find((e) => e.starter)
  w.hurt(starter)
  w.step(0, 8000, 414, 10, 0)
  w.step(0, 0, 414, 99, 0)
  assert.ok(w.galleries.includes(starter))
  assert.ok(!w.entities.includes(starter))
})

test('root and fungal pockets remain while their inhabitants recover', () => {
  const w = new World(25)
  for (const stage of [2, 3]) {
    const site = w.pockets.find((e) => e.stage === stage)
    const { x, y } = site.colony
    w.step(0, x, y, 0, 0)
    const members = w.entities.filter((e) => e.colony === site.colony)
    assert.ok(members.length >= 2)
    for (const e of members) w.hurt(e)
    w.step(0, x, y, 20, 0)
    assert.ok(w.pockets.includes(site))
    assert.ok(site.dead)
    w.step(0, x + 85, y, 34, 0)
    assert.ok(w.entities.some((e) => e.colony === site.colony))
  }
})
