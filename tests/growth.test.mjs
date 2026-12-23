import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { Game, save, load } from '../src/game.ts'
import { encounter, requiredSize, stageFor, weakPoint, stageAt, visibleAt } from '../src/growth.ts'
import { layers, arrivalAt, abyssBand } from '../src/depth.ts'

const dt = 1 / 60
const straight = { x: 1, y: 0, boost: false }
const target = (kind, extra = {}) => ({ id: kind, kind, r: 10, x: 0, y: 40, hp: 1, dead: false, ...extra })
beforeEach(() => Object.assign(save, load()))
test('food, not time or pickups, grows the worm', () => {
  const g = new Game(12)
  g.world.step = () => {}
  g.world.entities = []
  for (let n = 0; n < 60 * 30; n++) g.step(dt, straight)
  for (const kind of ['battery', 'crystal', 'rock', 'barrel']) g.consume(target(kind))
  assert.equal(g.mass, 0)
  for (let n = 0; n < 15; n++) g.consume(target('cell'))
  assert.equal(g.progress, 0.5)
  assert.equal(g.rank, 1)
  for (let n = 0; n < 15; n++) g.consume(target('cell'))
  assert.equal(g.rank, 2)
  assert.equal(g.progress, 0)
  assert.equal(new Game(12).mass, 0)
})
test('unassisted growth crosses the 600m barrier and later drill gates', () => {
  const g = new Game(4)
  for (let i = 1; i < layers.length; i++) {
    g.mass = stageFor(i + 1).mass
    assert.ok(g.drill < layers[i].power)
    g.mass = stageFor(i + 2).mass
    assert.equal(g.drill, layers[i].power)
  }
  g.mass = stageFor(3).mass
  g.m.teleport(0, 594)
  for (let i = 0; i < 60; i++) g.step(dt, { x: 0, y: 1, boost: false })
  assert.ok(g.deep > 600)
})
test('one stage above requires three separate accurate strikes even with huge power', () => {
  const g = new Game(42),
    e = target('goat')
  g.mass = stageFor(5).mass
  assert.equal(encounter(e, g.rank), 'duel')
  g.hit(e, 1e9, 1)
  g.consume(e)
  assert.ok(!e.dead)
  g.m.boosting = true
  g.hit(e, 1e9)
  assert.ok(!e.strikes)
  for (let i = 1; i <= 3; i++) {
    const p = weakPoint(e)
    g.time += 1.2
    g.m.teleport(p.x, p.y)
    g.m.boosting = true
    g.hit(e, 0)
    g.hit(e, 0)
    assert.equal(e.strikes, i)
    assert.equal(e.dead, i === 3)
  }
  assert.equal(g.kills, 1)
  const normal = new Game(1)
  normal.mass = stageFor(5).mass
  normal.consume(target('bird'))
  assert.ok(g.mass > normal.mass)
})
test('escape targets resist contact, blast, chain, shards, magnets and forced consumption', () => {
  for (const kind of ['goat', 'truck', 'tank', 'heli', 'walker', 'mole', 'colossus', 'centipede']) {
    const g = new Game(1)
    const e = target(kind)
    g.mass = stageFor(requiredSize(e) - 2).mass
    const mass = g.mass
    g.world.entities = [e]
    g.mods[9] = 1
    g.m.boosting = true
    g.timer.D18 = 10
    g.hit(e, 1e9)
    g.blast(500)
    g.hit(e, 1e9, 3)
    g.shards.push({ x: 0, y: 40, vx: 0, vy: 0, life: 1 })
    g.contacts(dt)
    g.consume(e)
    assert.ok(e.stunnedUntil > 0)
    assert.deepEqual(
      [e.dead, e.hp, g.mass, g.kills, g.wormXP, g.gems, g.rewards.length],
      [false, 1, mass, 0, 0, 0, 0],
      kind,
    )
  }
})
test('endless growth retains a fixed food chain per region', () => {
  const g = new Game(55)
  for (const rank of [12, 13, 14, 20, 50, 100]) {
    g.mass = stageFor(rank).mass
    const y = 15000 + (rank - 10) * abyssBand + 600
    assert.equal(arrivalAt(y), rank)
    assert.equal(stageAt(g.mass), rank)
    assert.ok(Number.isFinite(g.naturalSize + g.crush + g.progress))
    assert.ok(g.segments <= 26)
    g.world.rank = rank
    g.world.step(0, 0, y, 0, 0)
    const prey = g.world.entities.filter((e) => e.stage === rank && e.kind === 'crab')
    assert.ok(prey.length)
    const first = prey[0]
    g.world.step(0, 5000, y + 5000, 0, 0)
    g.world.step(0, 0, y, 0, 0)
    assert.equal(g.world.entities.find((e) => e.id === first.id)?.stage, rank)
    for (let i = 0; i < 75; i++) g.consume(target('crab', { stage: rank }))
    assert.equal(g.rank, rank + 1)
  }
  const e = target('crab', { stage: 14 })
  assert.deepEqual(
    [12, 13, 14].map((r) => encounter(e, r)),
    ['escape', 'duel', 'hunt'],
  )
  assert.equal(visibleAt(e, 20), false)
})
test('a station launch and its free meals give no permanent rewards', () => {
  for (let index = 1; index < layers.length; index++) {
    save.station = index
    const g = new Game(123)
    const before = g.mass
    for (const e of g.world.entities.filter((e) => e.starter)) g.consume(e)
    assert.ok(g.mass > before)
    g.time = 15
    g.finish()
    assert.deepEqual([g.wormXP, g.credits, g.gems, g.rewards.length], [0, 0, 0, 0])
  }
})
test('new tunnels raise disturbance but retracing them does not', () => {
  const g = new Game(125)
  for (let i = 0; i < 2; i++) {
    for (let n = 0; n < 200; n++) {
      g.m.teleport(n * 12, 650)
      g.carve()
    }
    assert.ok(Math.abs(g.territories[1].level - 36) < 1e-6)
  }
  assert.equal(g.territories[2].level, 0)
})
test('a warning precedes a counterattack and leaving its radius avoids damage', () => {
  for (const escape of [true, false]) {
    const g = new Game(12)
    const e = target('goat')
    g.mass = 400
    g.world.entities = [e]
    const p = weakPoint(e)
    g.m.teleport(p.x, p.y)
    g.m.boosting = true
    g.hit(e, 0)
    assert.ok(e.windupUntil > g.time)
    if (escape) g.m.teleport(45, 40)
    g.time = e.windupUntil + 0.01
    g.contacts(dt)
    assert.equal(g.armor, escape ? 100 : 88)
  }
})
