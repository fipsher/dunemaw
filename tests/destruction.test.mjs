import { trajectory } from '../src/debris.ts'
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
  g.energy = g.skillCost('pulse')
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

test('loose rock accelerates, rebounds with less energy and comes to rest', () => {
  const at = (t) => trajectory(40, 6, 0.3, t)
  const { fall } = at(0)
  assert.equal(at(0).y, -40)
  assert.ok(Math.abs(at(fall / 2).y + 30) < 1e-8)
  assert.ok(Math.abs(at(fall).y) < 1e-8)
  assert.ok(Math.abs(at(fall * 1.3).y + 3.6) < 1e-8)
  assert.ok(at(2).landed)
  assert.deepEqual(at(2), at(Infinity))
  assert.ok(at(2).x > at(fall).x && at(2).x < 12)
})

test('two strikes undermine the overhang and leave a raised floor after eviction', () => {
  const { w, e, x, floor, span } = den()
  const roof = floor - 0.44 * span
  w.damage.impact(w.galleries, x - (34 * span) / 110, roof, 2, 0)
  w.damage.impact(w.galleries, x, roof, 2, 0.12)
  const { falls } = w.damage.get(e)
  assert.ok(falls[1] < falls[2] && falls[2] < falls[3])
  assert.equal(falls[4], undefined)
  assert.equal(w.damage.rise(e, x, 0.4), 0)
  assert.ok(w.damage.unstable(e, 0.2))
  w.step(0, 8000, floor, 5, 0)
  w.step(0, x, floor, 12, 0)
  const back = w.galleries.find((o) => o.id === e.id)
  assert.ok(!w.damage.unstable(back, 12))
  assert.ok(w.damage.rise(back, x, 12) > 2)
  assert.equal(w.caveFloor(x, floor - 8, 0.14), floor - w.damage.rise(back, x, 12))
})

test('boost over a populated roof sends some mice into cover and others to a neighboring den', () => {
  const g = new Game(8)
  g.mass = 500
  g.bodyScale = g.naturalSize
  g.world.rank = 6
  g.m.teleport(395, 305)
  g.m.speed = g.m.vx = 41
  const residents = () => g.world.galleries.filter((e) => Math.abs(e.colony?.x - 476) < 1)
  let fled = false,
    dug = false
  for (let n = 0; n < 640; n++) {
    g.step(1 / 120, { x: 0.12, y: 0, boost: g.m.x > 416 && g.m.x < 503 })
    if (g.draft.length) g.choose(g.draft[0])
    fled ||= residents().some((e) => e.escape?.crossing)
    dug ||= residents().some((e) => e.escape?.sheltering)
  }
  assert.ok(fled && dug)
  assert.equal(residents().length, 3)
  assert.ok(residents().every((e) => !e.dead && !e.escape?.sheltering && !e.reaction?.collapse))
  assert.ok(g.world.damage.get(residents()[0]).falls.filter(Boolean).length >= 3)
})
