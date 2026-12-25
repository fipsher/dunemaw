import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { Game, isRemedy, save, load } from '../src/game.ts'
import { quote } from '../src/profile.ts'
import { weakPoint } from '../src/growth.ts'

beforeEach(() => Object.assign(save, load()))
const coast = { x: 1, y: 0, boost: false }

test('existing shell ranks grant discrete plates and hearts, with no purchases past the cap', () => {
  for (const [rank, hearts, plates] of [
    [0, 3, 0],
    [1, 3, 1],
    [4, 3, 2],
    [8, 4, 2],
    [12, 4, 3],
    [16, 5, 3],
    [90, 5, 3],
  ]) {
    save.levels[0] = rank
    const g = new Game(4)
    assert.deepEqual([g.health, g.armor], [hearts, plates])
    assert.equal(quote(0, 100).n, Math.max(0, 16 - rank))
  }
})

test('the largest overlapping attack counts once and spills through broken plates', () => {
  save.levels[0] = 1
  const g = new Game(4)
  g.rage()
  g.damage(0.5, 'rock')
  assert.deepEqual([g.health, g.armor], [3, 0.5])
  g.damage(1, 'ambush')
  g.damage(2, 'shockwave')
  g.damage(2, 'shockwave')
  assert.deepEqual([g.health, g.armor], [2, 0])
  for (let i = 0; i < 91; i++) g.step(1 / 120, coast)
  g.damage(1, 'mine')
  assert.equal(g.health, 1)
  g.repair(100)
  assert.deepEqual([g.health, g.armor], [1, 1])
})

test('a lunge hits through boost unless the drill strikes the core', () => {
  for (const core of [false, true]) {
    const g = new Game(3)
    g.kills = 4
    g.mass = 100
    g.m.teleport(0, 100)
    for (let i = 0; i < 500 && g.predators.phase !== 'lunge'; i++) g.step(1 / 60, coast)
    const hunter = g.predators.actor
    const p = weakPoint(hunter)
    g.m.teleport(core ? p.x : hunter.x - hunter.r, p.y)
    g.m.boosting = true
    g.hit(hunter, 1)
    assert.equal(g.health, core ? 3 : 2)
    assert.ok(hunter.combat.hp < hunter.combat.max)
    assert.equal(g.predators.phase, 'recover')
  }
})

test('a passing creature warns at a fixed point before its half-heart counter', () => {
  const g = new Game(2)
  const grub = { id: 'test', kind: 'grub', stage: 2, x: 0, y: 40, r: 3, hp: 1 }
  g.world.entities = [grub]
  g.contacts(0)
  assert.equal(g.health, 3)
  assert.ok(grub.windupUntil >= 0.8)
  grub.x += 40
  g.time = grub.windupUntil
  g.contacts(0)
  assert.equal(g.health, 2.5)
  assert.equal(grub.counter, undefined)
})

test('ordinary meals leave health alone, pink prey heal one heart once', () => {
  const g = new Game(2)
  g.mass = 100
  g.health = 1
  const prey = Array.from({ length: 200 }, (_, i) => ({
    id: 'c:' + i,
    kind: 'grub',
    stage: 2,
    x: 0,
    y: 40,
    r: 3,
    hp: 1,
  }))
  const remedy = prey.find(isRemedy)
  g.consume(prey.find((e) => !isRemedy(e)))
  assert.equal(g.health, 1)
  g.consume(remedy)
  g.consume(remedy)
  assert.equal(g.health, 2)
})

test('deep fissures use the marked long axis and leave the side clear', () => {
  for (const side of [false, true]) {
    const g = new Game(8)
    g.mass = 600
    g.time = 10
    g.nextTremor = 9
    g.m.teleport(0, 100)
    g.m.speed = g.m.vx = 50
    g.m.vy = 0
    g.faults()
    const f = g.tremor
    assert.ok(f.length > 2 * f.r && f.lead >= 1.2)
    g.m.teleport(f.x + (side ? 0 : 1.5 * f.r), f.y + (side ? 1.5 * f.r : 0))
    g.time = f.until
    g.faults()
    assert.equal(g.health, side ? 3 : 2)
  }
})

test('a final-phase guardian gives 1.4 seconds to leave its two-heart shockwave', () => {
  for (const escape of [true, false]) {
    const g = new Game(44)
    const t = g.territories[3]
    g.mass = 500
    g.m.teleport(0, 2510)
    t.disturb(100)
    const step = (time) => t.step(1 / 120, time, g.m, g.rank, () => {})
    const boss = step(0)
    step(2)
    boss.hp = 1
    step(3)
    g.m.teleport(boss.x + boss.r * 2, boss.y)
    step(5.3)
    assert.ok(boss.heavy)
    assert.ok(Math.abs(boss.windupUntil - 6.7) < 1e-6)
    g.world.entities = [boss]
    g.time = 6.6
    g.contacts(0)
    assert.equal(g.health, 3)
    if (escape) g.m.teleport(boss.x + boss.r * 3, boss.y)
    g.time = 6.71
    step(g.time)
    g.contacts(0)
    assert.equal(g.health, escape ? 3 : 1)
  }
})

test('a deep mine fires along its warned line even after a sidestep', () => {
  const w = new Game(7).world
  w.rank = 8
  const mine = w.spawn('mine', 0, 2400)
  mine.cooldown = 1
  w.step(0.1, 100, 2400, 1, 0)
  assert.deepEqual(mine.aim, { x: 1, y: 0 })
  for (let i = 1; i <= 11; i++) w.step(0.1, 0, 2500, 1 + i / 10, 0)
  assert.ok(w.entities.some((e) => e.kind === 'shot' && e.vx === 180 && e.vy === 0))
  assert.equal(mine.aim, undefined)
})
