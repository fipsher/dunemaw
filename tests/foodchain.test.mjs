import { test } from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/world.ts'

function habitat(hz = 60) {
  const w = new World(8)
  w.rank = 5
  let tick = 0
  // Remain in the shallow layer, outside both the hearing and actor radii.
  function advance(seconds, x = 400, y = 40) {
    for (let n = 0; n < Math.round(seconds * hz); n++) w.step(1 / hz, x, y, ++tick / hz, 0)
  }
  advance(0.5)
  const find = (name, x, y) =>
    w.galleries.find((e) => e.variant === name && Math.abs(e.home - x) < 1 && Math.abs(e.base - y) < 1)
  return {
    w,
    advance,
    hunter: find('Spiny iguana', 571, 400),
    prey: find('Rock rat', 508, 324),
    rival: find('Spiny iguana', 669, 560),
    defender: find('Gecko', 605, 573),
  }
}

test('outside the player view, a hunter travels to prey, makes contact and leaves a persistent vacancy', () => {
  for (const hz of [30, 60, 120]) {
    const { w, advance, hunter, prey } = habitat(hz)
    advance(1.7)
    assert.equal(hunter.activity, 'Stalking')
    assert.ok(hunter.y < hunter.base && hunter.y > prey.base)
    advance(1.25)
    assert.equal(hunter.activity, 'Hunting')
    assert.ok(!prey.dead)
    advance(1)
    assert.equal(hunter.activity, 'Feeding')
    assert.ok(prey.dead && Math.hypot(prey.x - hunter.x, prey.y - hunter.y) <= 12)
    assert.ok(w.galleries.some((e) => e.colony === prey.colony && !e.dead))
    advance(3)
    assert.equal(hunter.activity, undefined)
    assert.equal(hunter.y, hunter.base)
    advance(0.1, 8000)
    advance(0.1)
    assert.equal(w.galleries.find((e) => e.id === prey.id).dead, true)
  }
})
test('a rival takes the entrance and pushes the defender back without killing it', () => {
  const { advance, rival, defender } = habitat()
  advance(2)
  assert.equal(rival.activity, 'Challenging')
  assert.equal(defender.activity, 'Defending')
  advance(2)
  assert.equal(rival.activity, 'Claimed')
  assert.ok(!defender.dead && defender.x < defender.home)
  assert.equal(rival.y, defender.base)
  assert.ok(Math.abs(rival.x - defender.colony.x) < 70)
  advance(0.1, defender.colony.x, defender.base)
  assert.equal(rival.activity, 'Returning')
  assert.ok(defender.reaction || defender.escape)
})
test('a worm approaching during a hunt breaks the pursuit before contact', () => {
  const { advance, hunter, prey } = habitat()
  advance(2.7)
  advance(0.1, prey.colony.x, prey.base)
  assert.equal(hunter.activity, 'Returning')
  assert.ok(!prey.dead && prey.reaction)
  advance(3)
  assert.ok(!prey.dead && !hunter.activity)
})
test('a last survivor is left alone and an interrupted hunt cleans up all roles', () => {
  const { w, advance, hunter, prey } = habitat()
  for (const e of w.galleries) if (e !== prey && e.colony === prey.colony) w.hurt(e)
  advance(5)
  assert.ok(!prey.dead)
  const active = habitat()
  active.advance(1.7)
  active.w.hurt(active.hunter)
  active.advance(0.1)
  assert.ok(!active.prey.dead)
  assert.ok(active.w.galleries.filter((e) => e.colony === active.prey.colony).every((e) => !e.activity))
})
