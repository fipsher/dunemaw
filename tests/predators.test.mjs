import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { encounter } from '../src/growth.ts'

const coast = { x: 1, y: 0, boost: false }
function approach(rank = 2) {
  const g = new Game(3)
  g.kills = 4
  g.mass = (rank - 1) * 100
  g.m.teleport(0, 100)
  for (let i = 0; i < 420 && !g.predators.danger; i++) g.step(1 / 60, coast)
  assert.equal(g.predators.phase, 'aim')
  assert.equal(g.predators.actor.stage, rank + 1)
  assert.equal(g.tremor, undefined)
  return g
}

test('predator locks its lane before lunging and cannot track a sidestep', () => {
  for (const dodge of [false, true]) {
    const g = approach()
    const p = g.predators
    const lane = [p.fromX, p.fromY, p.toX, p.toY]
    assert.ok(p.until - g.time >= 1)
    assert.equal(g.health, 3)
    for (let i = 0; i < 100; i++) g.step(1 / 60, dodge ? { ...coast, x: 0, y: 1 } : coast)
    assert.deepEqual([p.fromX, p.fromY, p.toX, p.toY], lane)
    assert.equal(p.phase, 'recover')
    assert.equal(g.health, dodge ? 3 : 2)
  }
})

test('pulse interrupts the lunge without eating a larger hunter', () => {
  const g = approach()
  const e = g.predators.actor
  g.energy = g.skillCost('pulse')
  g.pulse()
  assert.ok(e.stunnedUntil > g.time)
  for (let i = 0; i < 100; i++) g.step(1 / 60, coast)
  assert.equal(e.dead, false)
  assert.equal(g.health, 3)
})

test('growth reverses the hunt against the same individual at every opening size', () => {
  for (const rank of [2, 3, 4, 5]) {
    const g = approach(rank)
    const e = g.predators.actor
    assert.equal(encounter(e, g.rank), 'duel')
    g.mass = rank * 100
    g.step(1 / 60, coast)
    assert.equal(g.predators.phase, 'prey')
    assert.equal(g.predators.actor, e)
    assert.equal(encounter(e, g.rank), 'hunt')
    assert.equal(g.predators.danger, false)
    g.maxArmor = 1
    const before = g.mass
    g.m.teleport(e.x, e.y)
    g.step(1 / 60, coast)
    assert.ok(e.dead && g.mass > before)
    assert.equal(g.armor, 1)
  }
})

test('the first Iron Mole locks one lane and gives a smaller worm time to escape', () => {
  const g = new Game(12)
  g.mass = 500
  const w = g.world
  w.rank = 6
  for (const t of [30, 95, 160, 225]) w.step(1 / 60, 0, 290, t, 0)
  const e = w.entities.find((e) => e.boss === 'Iron Mole')
  e.x = 90
  e.y = 290
  w.step(1 / 60, 0, 290, 225.1, 0)
  const lane = { ...e.chargeLane }
  assert.ok(lane.start > 226 && lane.x < 0)
  g.time = 225.5
  g.hit(e, 100)
  assert.equal(g.health, 3)
  for (let i = 1; i <= 128; i++) {
    w.step(1 / 60, 0, 370, 225.1 + i / 60, 0)
    if (i === 60) assert.deepEqual(e.chargeLane, lane)
  }
  assert.ok(e.cooldown > 1.8 && e.x < 0)
  assert.equal(e.y, 290)
  assert.equal(e.chargeLane, undefined)
})

const dive = { x: 0, y: 1, boost: false }

function secondStrike() {
  const g = approach(4)
  const p = g.predators
  assert.match(p.alert, /Dodge twice/)
  const first = [p.toX, p.toY]
  for (let i = 0; i < 100 && p.phase === 'aim'; i++) g.step(1 / 60, dive)
  assert.equal(p.phase, 'lunge')
  for (let i = 0; i < 30 && p.phase === 'lunge'; i++) g.step(1 / 60, dive)
  assert.equal(p.phase, 'aim')
  assert.match(p.alert, /Second strike/)
  assert.deepEqual([p.fromX, p.fromY], first)
  assert.ok(p.until - g.time >= 0.8)
  assert.equal(g.health, 3)
  return g
}

test('a missed iguana pounce locks a second dodgeable lane', () => {
  for (const dodge of [false, true]) {
    const g = secondStrike()
    const p = g.predators
    const target = [p.toX, p.toY]
    for (let i = 0; i < 90; i++) g.step(1 / 60, dodge ? { ...coast, x: -1 } : dive)
    assert.deepEqual([p.toX, p.toY], target)
    assert.equal(p.phase, 'recover')
    assert.equal(g.health, dodge ? 3 : 2)
  }
})

test('a successful iguana pounce ends the attack', () => {
  const g = approach(4)
  for (let i = 0; i < 90; i++) g.step(1 / 60, coast)
  assert.equal(g.health, 2)
  assert.equal(g.predators.phase, 'recover')
})

test('growth and an in-range Pulse can interrupt the second strike', () => {
  const g = secondStrike()
  g.mass = 400
  g.step(1 / 60, dive)
  assert.equal(g.predators.phase, 'prey')

  const h = secondStrike()
  const e = h.predators.actor
  for (let i = 0; i < 80 && Math.hypot(e.x - h.m.x, e.y - h.m.y) > h.pulseRadius; i++) h.step(1 / 60, dive)
  assert.equal(h.predators.phase, 'lunge')
  h.energy = h.skillCost('pulse')
  h.pulse()
  assert.ok(e.stunnedUntil > h.time)
  for (let i = 0; i < 30; i++) h.step(1 / 60, dive)
  assert.equal(h.predators.phase, 'recover')
  assert.equal(h.health, 3)
})

test('escaping beyond the iguana’s reach prevents a second pounce', () => {
  const g = approach(4)
  for (let i = 0; i < 90; i++) g.step(1 / 60, { ...dive, y: -1 })
  assert.equal(g.health, 3)
  assert.equal(g.predators.phase, 'recover')
})
test('quiet travel has no timer-based pursuit and noisy packs overlap with distinct roles', () => {
  const g = new Game(1200)
  g.mass = 400
  g.m.teleport(0, 100)
  g.m.speed = 0
  const p = g.predators
  const step = () => {
    g.time += 1 / 60
    p.step(g, 1 / 60)
  }
  for (let i = 0; i < 1800; i++) step()
  assert.equal(p.actor, undefined)
  p.disturb(6)
  step()
  assert.ok(p.pack.length >= 2 && p.pack.length <= 3)
  assert.ok(new Set(p.pack.map((h) => h.role)).size >= 2)
  let overlap = false
  for (let i = 0; i < 150; i++) {
    step()
    if (p.pack.filter((h) => h.danger).length >= 2) overlap = true
  }
  assert.ok(overlap)
  for (const h of p.pack) h.actor.dead = true
  step()
  g.m.boosting = true
  for (let i = 0; i < 1199; i++) step()
  assert.equal(p.actor, undefined)
})
test('creature tracks settle independently from player history and skip teleports', () => {
  const g = new Game(3)
  const e = { kind: 'mole', x: 0, y: 50, r: 10 }
  g.world.entities = [e]
  for (let i = 0; i < 60; i++) {
    g.time += 1 / 60
    e.x += 2
    g.tracks.step(g)
  }
  assert.ok(g.tracks.active.get(e).marks.length > 10)
  e.x = 600
  g.time += 0.1
  g.tracks.step(g)
  assert.equal(g.tracks.active.get(e).marks.length, 1)
  e.dead = true
  g.time += 3.1
  g.tracks.step(g)
  assert.equal(g.tracks.active.size, 0)
  assert.equal(g.oldTunnels.size, 0)
})
