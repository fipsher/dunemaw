import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, save } from '../src/game.ts'
import { stages, requiredSize } from '../src/growth.ts'
import { layers } from '../src/depth.ts'

const dt = 1 / 120
const straight = { x: 1, y: 0, boost: false }
const target = (kind, extra = {}) => ({ id: kind, kind, r: 10, x: 0, y: 40, hp: 1, dead: false, ...extra })

test('all stations open with reachable cells, then insects, then a goat-length worm', () => {
  for (let i = 0; i < layers.length; i++) {
    save.station = i
    const g = new Game(20)
    assert.equal(g.rank, 1)
    assert.ok(g.size * 138 < 7)
    for (let n = 0; n < 800; n++) g.step(dt, straight)
    assert.ok(g.kills >= 2, 'missed launch nest in ' + layers[i].name)
    assert.equal(g.rank, 2)
    assert.ok(g.size * 151 > 24 && g.size * 151 < 34)
  }
  save.station = 0
})
test('survival adds growth only during play and each new run starts small', () => {
  const g = new Game(42)
  g.world.step = () => {}
  g.world.entities = []
  for (let i = 0; i < 26 * 120; i++) g.step(dt, straight)
  assert.equal(g.kills, 0)
  assert.equal(g.rank, 2)
  assert.equal(g.level, 1)
  const mass = g.mass
  g.draft = [0, 1, 2]
  g.step(dt, straight)
  assert.equal(g.mass, mass)
  assert.equal(new Game(42).mass, 0)
})
test('direct hits and blasts respect size, then boost can crush each new prey class', () => {
  for (const [kind, rank, extra] of [
    ['bird', 2],
    ['goat', 2],
    ['truck', 3],
    ['heli', 4],
    ['tank', 5],
    ['train', 5],
    ['mole', 5, { guardian: 1, boss: 'Guardian' }],
    ['factory', 6],
    ['heli', 6, { boss: 'Flying Fortress' }],
  ]) {
    const g = new Game(1)
    const e = target(kind, extra)
    assert.equal(requiredSize(e), rank)
    g.mass = stages[rank - 1].mass - 0.01
    g.hit(e, 1000, 1)
    g.hit(e, 1000)
    assert.equal(e.dead, false, kind)
    g.time += 1
    g.mass = stages[rank - 1].mass
    g.hit(e, g.power(true))
    assert.equal(e.dead, true, kind)
  }
})
test('food accelerates growth, minerals do not, and maximum size is bounded', () => {
  const g = new Game(61)
  g.consume(target('crystal'))
  assert.equal(g.mass, 0)
  g.consume(target('bug'))
  assert.equal(g.mass, 1)
  g.consume(target('bug'))
  g.consume(target('bug'))
  assert.equal(g.rank, 2)
  g.mass = stages.at(-1).mass
  g.consume(target('goat'))
  assert.equal(g.progress, 1)
  assert.equal(g.mass, stages.at(-1).mass)
  assert.equal(g.segments, 12)
  assert.ok(g.power(true) > 38)
})
