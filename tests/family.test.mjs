import { test } from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/world.ts'
import { galleryFloor, gallerySpan } from '../src/frontier.ts'

function habitat() {
  const w = new World(8)
  w.rank = 6
  const visit = (time, x = 232, y = 348, dt = 0) => w.step(dt, x, y, time, 0)
  visit(0)
  const family = () => w.galleries.filter((e) => Math.abs(e.colony?.x - 232) < 1 && e.base < 500)
  return { w, visit, family }
}

test('the egg hatches once, grows while unloaded and reaches adult collision size', () => {
  const { visit, family } = habitat()
  const egg = family()[1]
  assert.ok(egg.young.age < 0)
  const { birth, size, radius } = egg.young
  visit(birth + 1)
  assert.ok(egg.young.age > 0 && egg.size < size / 2)
  visit(birth + 2, 8000)
  visit(birth + 12)
  const juvenile = family()[1]
  assert.ok(juvenile !== egg && juvenile.size > egg.size && juvenile.size < size)
  assert.equal(juvenile.young.birth, birth)
  visit(birth + 21)
  assert.equal(juvenile.young, undefined)
  assert.equal(juvenile.r, radius)
  assert.equal(juvenile.colony.child, undefined)
  visit(birth + 22, 8000)
  visit(birth + 25)
  assert.equal(family()[1].size, size)
  assert.equal(family().length, 3)
})

test('a parent intercepts a larger worm while the hatchling runs away', () => {
  const { visit, family } = habitat()
  const [adult, young] = family()
  const x = adult.colony.x
  let charged = false
  for (let n = 0; n < 75; n++) {
    visit(4 + n / 60, x - 72, adult.base, 1 / 60)
    if (adult.reaction?.mode === 'charge' && adult.reaction.protecting) charged = true
  }
  assert.ok(charged)
  assert.ok(young.x > x + 15 && young.reaction.mode === 'flee')
})

test('a rival is driven off while the youngster stays out of the fight', () => {
  const { visit, family } = habitat()
  const [left, young, right] = family()
  for (let n = 1; n < 610; n++) {
    visit(n / 60, 185, 348, 1 / 60)
    assert.equal(young.activity, undefined)
  }
  assert.ok(left.impactAt || right.impactAt)
  assert.ok(family().every((e) => !e.dead && !e.activity))
})

test('an occupied den raises another clutch after a vacancy', () => {
  const { visit, family, w } = habitat()
  const egg = family()[1]
  w.hurt(egg)
  visit(48)
  assert.ok(!egg.dead && egg.young.age < 0 && !egg.arriving)
  const { birth, radius } = egg.young
  visit(49, 8000)
  visit(52)
  assert.equal(family()[1].young.birth, birth)
  visit(80)
  assert.equal(family()[1].r, radius)
})

test('only adults haul debris, flee when threatened, and finish repairs beyond the camera', () => {
  const { visit, family, w } = habitat()
  const [adult, young] = family()
  const x = adult.colony.x,
    floor = galleryFloor(adult)
  w.damage.impact(w.galleries, x, floor - gallerySpan(adult) * 0.44, 2, 0)
  for (let i = 1; i <= 180; i++) {
    visit(3 + i / 60, 232, 348, 1 / 60)
    assert.ok(!young.job)
    if (adult.job?.carrying) break
  }
  assert.ok(adult.job?.carrying)
  visit(6, x - 65, adult.base, 1 / 60)
  assert.ok(!adult.job && adult.reaction)
  for (let n = 1; n <= 780; n++) visit(6 + n / 60, 600, 348, 1 / 60)
  assert.equal(w.damage.get(adult).repairs, 1)
  assert.ok(!w.damage.needsWork(adult))
  visit(20, 8000)
  visit(21)
  assert.equal(w.damage.get(family()[0]).repairs, 1)
  assert.ok(!w.damage.needsWork(family()[0]))
})
