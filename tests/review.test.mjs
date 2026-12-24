import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { World } from '../src/world.ts'
import { Territory } from '../src/territory.ts'
import { stageFor } from '../src/growth.ts'
import { huntingView } from '../src/view.ts'

test('shared dens and uneven shelves regenerate across eviction', () => {
  const w = new World(82371)
  w.rank = 9
  const survey = () => {
    w.step(0, 0, 6100, 0, 0)
    const sites = w.galleries.filter((e) => !e.colony)
    assert.ok(sites.some((e) => e.lane))
    assert.ok(new Set(sites.map((e) => Math.floor((e.base % 240) / 12))).size >= 6)
    return sites.map((e) => [e.id, e.home, e.base, e.lane?.x]).sort()
  }
  const first = survey()
  const den = w.galleries.find((e) => e.lane?.id)
  const { id, x, y } = den.lane
  assert.ok(w.damage.impact([den], x, y, 90, 1) > 0)
  const damage = w.damage.get(den)
  w.step(0, 16000, 6000, 0, 0)
  assert.deepEqual(survey(), first)
  for (const actor of w.galleries.filter((e) => e.lane?.id === id)) assert.equal(w.damage.get(actor), damage)
})
test('guardian commits its charge, pauses on plate loss and speeds up in phase three', () => {
  const t = new Territory(3)
  t.disturb(100)
  const step = (time, x = 0) => t.step(1 / 120, time, { x, y: 2510 }, 6, () => {})
  const boss = step(0)
  step(2)
  const v = boss.vx
  step(2.2, 400)
  assert.equal(boss.vx, v)
  const x = boss.x
  boss.hp = 2
  step(2.3)
  assert.equal(boss.windupUntil, undefined)
  assert.equal(boss.x, x)
  boss.hp = 1
  step(3)
  step(5.3)
  assert.ok(Math.abs(boss.vx) > Math.abs(v))
})
test('pulse interrupts a telegraphed boss attack without skipping its armor', () => {
  const g = new Game(121)
  g.mass = stageFor(6).mass
  g.m.teleport(0, 2510)
  const t = g.territories[3]
  t.disturb(100)
  const step = (time) => t.step(1 / 120, time, g.m, 6, () => {})
  const boss = step(0)
  step(2)
  g.time = 2
  g.world.entities = [boss]
  g.blast(250)
  assert.equal(boss.windupUntil, undefined)
  assert.equal(boss.hp, 3)
  assert.equal(boss.vx, 0)
})
test('first molt increases projected thickness in both orientations', () => {
  const g = new Game(4)
  for (const [w, h] of [
    [844, 390],
    [390, 844],
  ]) {
    const thickness = (rank) => {
      g.mass = stageFor(rank).mass
      g.bodyScale = g.naturalSize
      return g.size * huntingView(g, w, h).unit
    }
    assert.ok(thickness(2) > 1.25 * thickness(1))
  }
})
