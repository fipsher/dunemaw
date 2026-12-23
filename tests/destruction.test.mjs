import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { galleryFloor, gallerySpan } from '../src/frontier.ts'

function den() {
  const g = new Game(8)
  g.mass = 400
  g.bodyScale = g.naturalSize
  const w = g.world
  w.rank = 5
  w.step(0, 400, 420, 0, 0)
  const e = w.galleries.find((e) => e.colony?.stage === 5 && Math.abs(e.colony.x - 400) < 30 && e.base < 440)
  const x = e.colony.x,
    floor = galleryFloor(e),
    span = gallerySpan(e)
  return { g, w, e, x, floor, span }
}

test('a local roof break changes clearance once and survives chunk eviction only within this run', () => {
  const { w, e, x, floor, span } = den()
  const probe = floor - 0.48 * span
  assert.equal(w.caveFloor(x, probe, 0.14), undefined)
  const hit = () => w.damage.impact(w.galleries, x, floor - 0.44 * span, 2, 0)
  assert.equal(hit(), 1)
  assert.equal(hit(), 0)
  w.step(0, 8000, floor, 5, 0)
  w.step(0, x, floor, 10, 0)
  const back = w.galleries.find((o) => o.id === e.id)
  assert.ok(back && back !== e)
  assert.equal(w.damage.get(back).wrecked, undefined)
  assert.equal(w.caveFloor(x, probe, 0.14), floor)
  assert.equal(w.caveFloor(x + 25, probe, 0.14), undefined)
  assert.equal(den().w.damage.get(e), undefined)
})

test('boosting through a nest breaks it without collapsing the ceiling', () => {
  const { g, w, e, x, floor } = den()
  g.m.teleport(x + 56, floor - 2)
  g.step(1 / 120, { x: 1, y: 0, boost: false })
  assert.equal(w.damage.get(e), undefined)
  g.step(1 / 120, { x: 1, y: 0, boost: true })
  assert.ok(w.damage.get(e)?.wrecked >= 0)
  assert.equal(w.damage.get(e).falls.length, 0)
})

test('Pulse clears the den and nest damage delays repopulation without preventing it', () => {
  const { g, w, e, x, floor } = den()
  g.m.teleport(x, floor - 2)
  g.pulse()
  assert.equal(w.damage.get(e)?.wrecked, 0)
  assert.ok(w.damage.get(e).falls[2] > 0)
  const live = () => w.galleries.filter((o) => o.colony === e.colony && !o.dead)
  assert.equal(live().length, 0)
  w.step(0, x - 100, floor, 60, 0)
  assert.equal(live().length, 0)
  w.step(0, x - 100, floor, 71, 0)
  assert.equal(live().length, 1)
})
