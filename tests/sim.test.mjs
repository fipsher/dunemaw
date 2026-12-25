import { beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { stageFor, requiredSize } from '../src/growth.ts'
import { World } from '../src/world.ts'
import { Motion } from '../src/motion.ts'

// Never read a developer's real browser save or Node's local storage.
const storage = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  },
})
globalThis.window = globalThis
globalThis.matchMedia = () => ({ matches: false })
const { Game, buy, load, save } = await import('../src/game.ts')
const { quote, runGoal, wormGoal } = await import('../src/profile.ts')
beforeEach(() => {
  storage.clear()
  Object.assign(save, load())
})

const dt = 1 / 120
const neutral = { x: 0, y: 0, boost: false }
const open = () => false
const tuning = { size: 1, segments: 10, turn: 1, speed: 1, free: false, energy: 100 }
function drive(m, ticks, input = {}, block = open, opts = {}) {
  for (let i = 0; i < ticks; i++) m.step(dt, { ...neutral, ...input }, { ...tuning, ...opts }, block)
}
function target(kind, id = kind) {
  return { id, kind, x: 0, y: 40, r: 10, tier: 1, hp: 1, dead: false }
}

test('migrates the pixel prototype save, extends the garage and prefers the new save', () => {
  const legacy = JSON.stringify({ best: 900, gems: 50, levels: [2, 3, 4], sound: false })
  storage.set('dunemaw', legacy)
  Object.assign(save, load())
  assert.deepEqual(save.levels, [0, 0, 0, 0, 3, 0, 0, 0, 0, 2, 4, 0, 0, 0, 0])
  save.credits = 40
  buy(0)
  assert.equal(storage.get('dunemaw'), legacy)
  const restored = load()
  assert.equal(restored.best, 900)
  assert.equal(restored.gems, 50)
  assert.equal(restored.credits, 30)
  assert.equal(restored.sound, false)
  assert.deepEqual(restored.levels, [1, 0, 0, 0, 3, 0, 0, 0, 0, 2, 4, 0, 0, 0, 0])
  assert.ok(storage.has('dunemaw.v3'))
})

test('bad save data falls back safely, legacy rank limits and bulk purchases respect funds', () => {
  storage.set('dunemaw.v2', '{')
  assert.deepEqual(load(), save)
  storage.set('dunemaw.v2', JSON.stringify({ gems: -3, levels: [9, -2] }))
  const clean = load()
  assert.equal(clean.gems, 0)
  assert.deepEqual(clean.levels, [0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0])
  buy(0)
  assert.equal(save.levels[0], 0)
  save.gems = 100
  assert.equal(buy(0), false)
  save.credits = 100
  assert.deepEqual(quote(0, Infinity), { cost: 98, n: 5 })
  assert.equal(buy(0, 6), false)
  assert.equal(buy(0, Infinity), true)
  assert.equal(save.levels[0], 5)
  assert.equal(save.credits, 2)
  assert.equal(save.gems, 100)
  save.credits = 40
  assert.equal(buy(0), true)
  assert.equal(load().levels[0], 6)
  assert.equal(new Game(0).armor, 2)
})

test('joystick turns through a full reversal, coasts and keeps the spine connected', () => {
  const m = new Motion()
  drive(m, 120)
  const before = m.x
  drive(m, 120, { x: -1 })
  assert.ok(m.vx < -150)
  assert.ok(m.x < before)
  const left = m.x
  drive(m, 60)
  assert.ok(m.x < left - 70)
  assert.equal(m.points.length, 11)
  for (let i = 1; i < m.points.length; i++) {
    const a = m.points[i - 1],
      b = m.points[i]
    const distance = Math.hypot(a.x - b.x, a.y - b.y)
    assert.ok(distance > 12 && distance <= 13.001)
  }
})

test('boost launches higher than a normal breach and stays active while held with fuel', () => {
  const dive = (boost) => {
    const m = new Motion()
    m.y = 100
    m.angle = -Math.PI / 2
    let min = m.y
    for (let i = 0; i < 300; i++) {
      drive(m, 1, { boost: boost && i < 84 })
      min = Math.min(min, m.y)
    }
    assert.ok(m.y > 0)
    return min
  }
  assert.ok(dive(true) < dive(false) - 40)
  const m = new Motion()
  drive(m, 1, { boost: true }, open, { energy: 0 })
  assert.equal(m.boosting, false)
  drive(m, 90, { boost: true })
  assert.equal(m.boosting, true)
  drive(m, 1)
  assert.equal(m.boosting, false)
  assert.equal(m.cooldown, 0)
  drive(m, 370)
  drive(m, 1, { boost: true })
  assert.equal(m.boosting, true)
})

test('blocked rock, boost drilling power and bedrock collisions work at high speed', () => {
  const w = new World(14)
  const rock = w.entities.find((e) => e.kind === 'rock' && e.y < 600)
  assert.equal(w.blocked(rock.x, rock.y, false, 10), true)
  assert.equal(w.blocked(rock.x, rock.y, true, 13.5), false)
  assert.equal(w.blocked(rock.x, rock.y, false, 12), false)
  w.hurt(rock)
  assert.equal(w.blocked(rock.x, rock.y, false, 10), false)
  const m = new Motion()
  drive(m, 25, { boost: true }, (x) => x > 30)
  assert.ok(m.x <= 30 && m.vx < 0)
  const bottom = new Motion()
  bottom.y = 715
  bottom.angle = Math.PI / 2
  drive(bottom, 10, { boost: true })
  assert.ok(bottom.y < 715 && bottom.vy < 0)
})

test('seeded chunks in both directions persist destroyed targets across eviction', () => {
  const w = new World(515)
  assert.deepEqual(w.entities, new World(515).entities)
  assert.notDeepEqual(w.entities, new World(516).entities)
  const ids = w.entities.map((e) => e.id)
  const victim = w.entities.find((e) => e.kind === 'crystal')
  w.hurt(victim)
  for (const x of [-12000, 12000, 0]) w.step(dt, x, 40, 1, 0)
  assert.deepEqual(
    w.entities.map((e) => e.id),
    ids.filter((id) => id !== victim.id),
  )
  assert.equal(new Set(ids).size, ids.length)
  assert.equal(w.biome, 'Quarry')
})

test('threat scales to five, enemies telegraph before firing, shots expire', () => {
  const w = new World(42)
  assert.equal(w.threat, 1)
  w.step(dt, 0, 0, 48, 100)
  const enemy = w.entities.find((e) => e.kind === 'tank' || e.kind === 'heli')
  assert.ok(enemy)
  let warned = false,
    shot
  for (let i = 1; i <= 480; i++) {
    w.step(dt, 0, 0, 48 + i * dt, 100)
    if (enemy.warn > 0) warned = true
    shot = w.entities.find((e) => e.kind === 'shot')
    if (shot) break
  }
  assert.ok(warned && shot)
  for (let i = 1; i <= 260; i++) w.step(dt, 0, 0, 52 + i * dt, 100)
  assert.equal(shot.dead, true)
  w.step(dt, 0, 0, 301, 100)
  assert.equal(w.threat, 5)
})

test('time-limited events rotate and Iron Mole requires three separate hits', () => {
  const w = new World(9)
  for (const [t, name] of [
    [30, 'Crystal rush'],
    [95, 'Fuel convoy'],
    [160, 'Metro heist'],
    [225, 'Iron Mole'],
  ]) {
    w.step(dt, 0, 40, t, 0)
    assert.ok(w.event.includes(name))
    assert.ok(Number.isFinite(w.goal.x + w.goal.y))
    if (t < 225) {
      w.step(dt, 0, 40, t + 33, 0)
      assert.equal(w.goal, null)
      assert.equal(w.event, '')
    }
  }
  const boss = w.entities.find((e) => e.kind === 'mole')
  assert.equal(w.hurt(boss), false)
  assert.equal(w.hurt(boss), false)
  assert.equal(boss.hp, 2)
  w.step(dt, 0, 40, 226.1, 0)
  assert.equal(w.hurt(boss), false)
  w.step(dt, 0, 40, 227.2, 0)
  assert.equal(w.hurt(boss), true)
  assert.equal(w.hurt(boss), false)
  assert.equal(w.goal, null)
  w.step(dt, 0, 40, 228, 0)
  assert.equal(w.threat, 1)
})

test('scrap triggers a three-choice pause, retains overflow and grants a fifth-level evolution', () => {
  const g = new Game(123)
  g.scrap = g.goal + 3
  g.time = 60 - 1.5 * dt
  g.step(dt, neutral)
  assert.equal(g.draft.length, 0)
  g.step(dt, neutral)
  assert.equal(new Set(g.draft).size, 3)
  const t = g.time
  g.choose(-1)
  g.step(dt, { ...neutral, boost: true })
  assert.equal(g.time, t)
  const pick = g.draft[0]
  g.choose(pick)
  assert.equal(g.mods[pick], 1)
  assert.equal(g.level, 2)
  assert.equal(g.scrap, 3)
  g.level = 5
  g.scrap = g.goal
  g.time = t + 75 - 1.5 * dt
  g.step(dt, neutral)
  assert.equal(g.draft.length, 0)
  g.step(dt, neutral)
  assert.equal(new Set(g.draft).size, 3)
  assert.ok(g.draft.every((i) => i >= 8 && i <= 12))
  const evolution = g.draft[0]
  g.choose(evolution)
  assert.equal(g.mods[evolution], 1)
  assert.equal(g.rank, 1)
  assert.ok(g.evolution)
  if (evolution === 10) assert.equal(g.charge, 100)
  g.charge = 100
  g.world.entities.length = 0 // Isolate spending the charge from rewards for blast kills.
  g.pulse(true)
  assert.equal(g.charge, 0)
  assert.ok(g.frenzy > 0)
})

test('food, nine-bite frenzy, post-hit immunity and persistent crystal credits', () => {
  const g = new Game(15)
  g.mass = stageFor(6).mass
  g.energy = 0
  for (let i = 0; i < 9; i++) g.consume(target('goat', 'g' + i))
  assert.ok(Math.abs(g.energy - 16.2) < 1e-6)
  assert.equal(g.frenzy, 5)
  g.damage(1)
  assert.equal(g.health, 2)
  g.frenzy = 0
  g.damage(1)
  g.damage(1)
  assert.equal(g.health, 2)
  const gem = target('crystal')
  g.consume(gem)
  g.consume(gem)
  assert.equal(load().gems, 1)
  assert.equal(g.gems, 1)
})

test('failure records score and duration once and retry clears run-only upgrades', () => {
  const g = new Game(15)
  g.hunger = 0
  g.health = 0.5
  g.exposure = 0.4999
  g.score = 930
  g.mods[0] = 2
  g.step(dt, neutral)
  assert.equal(g.health, 0)
  g.step(dt, neutral)
  const saved = load()
  assert.equal(saved.best, 930)
  assert.equal(saved.runs, 1)
  assert.equal(saved.record, dt)
  const fresh = new Game(16)
  assert.equal(fresh.mods[0], 0)
  assert.equal(fresh.energy, 100)
  assert.equal(fresh.health, 3)
})

test('vortex pulls flying and underground prey off their normal flight paths', () => {
  const g = new Game(123)
  g.mass = stageFor(5).mass
  g.bodyScale = g.naturalSize
  g.mods[9] = 1
  const prey = g.world.entities.filter((e) => e.kind === 'bird').slice(0, 1)
  prey.push(g.world.entities.find((e) => e.kind === 'bug' && !e.id.startsWith('@') && requiredSize(e) === 3))
  for (const e of g.world.entities) if (!prey.includes(e)) e.dead = true
  for (const e of prey) {
    e.x = e.home = 5
    e.y = e.base = 100
  }
  for (let i = 0; i < 50; i++) g.step(dt, neutral)
  for (const e of prey) assert.equal(e.dead, true)
})

test('defeating the Iron Mole heals the rig and credits a single persistent bounty', () => {
  const g = new Game(11)
  g.health = 1
  for (const time of [30, 95, 160, 225]) g.world.step(dt, 0, 40, time, 0)
  const boss = g.world.entities.find((e) => e.kind === 'mole')
  g.mass = stageFor(requiredSize(boss)).mass
  g.consume(boss)
  for (const time of [226.1, 227.2]) {
    g.world.step(dt, 0, 40, time, 0)
    g.consume(boss)
  }
  g.consume(boss)
  assert.equal(g.health, 2)
  assert.equal(g.kills, 1)
  assert.equal(load().bosses, 1)
  assert.equal(load().gems, 15)
})

test('all seven zones wrap and later events escalate to air and train bosses', () => {
  const w = new World(88)
  const regions = []
  for (let i = 0; i < 8; i++) {
    w.step(dt, 3200 * i, 40, i, 0)
    regions.push(w.biome)
  }
  assert.deepEqual(regions, [
    'Quarry',
    'Farmland',
    'Foundry',
    'Badlands',
    'City',
    'Glacier',
    'Caldera',
    'Quarry',
  ])
  for (let i = 0; i <= 7; i++) {
    w.step(dt, 0, 20, 30 + 65 * i, 10)
    if (i === 5 || i === 7)
      assert.equal(w.entities.find((e) => e.boss)?.boss, i === 5 ? 'Flying Fortress' : 'Armored Express')
  }
})
test('blueprints persist across runs and equip a permanent rig bonus', () => {
  const g = new Game(123)
  g.mass = stageFor(7).mass
  g.consume({ ...target('mole'), boss: 'Iron Mole' })
  assert.equal(load().blueprints, 3)
  save.rig = 1
  assert.equal(new Game(123).armor, 2)
})
test('sustained steering through multiple day cycles retains finite motion and a bounded active world', () => {
  const g = new Game(42)
  for (let tick = 0; tick < 120 * 360; tick++) {
    if (g.draft.length) g.choose(g.draft[0])
    // Keep the simulated player alive during the streaming stress test.
    g.health = g.maxHealth
    g.energy = g.hunger = 100
    g.step(dt, { x: 0.9, y: Math.sin(tick / 170) * 0.35, boost: tick % 530 === 0 })
    if (tick % 120 === 0) {
      assert.ok(Number.isFinite(g.m.x + g.m.y))
      assert.ok(g.world.entities.length < (g.m.y < 600 ? 400 : 320), String(g.world.entities.length))
      assert.ok(g.particles.length <= 150)
    }
  }
  assert.ok(g.time > 359)
})

test('run goals scale independently from permanent worm XP, deposited once on death', () => {
  assert.deepEqual([1, 2, 3, 5, 10, 20].map(runGoal), [50, 120, 225, 600, 3200, 20000])
  assert.deepEqual([1, 2, 3, 5, 10, 20].map(wormGoal), [700, 1200, 1800, 3000, 6000, 16000])
  const g = new Game(123)
  g.mass = stageFor(6).mass
  for (let i = 0; i < 21; i++) g.consume(target('goat', 'g' + i))
  assert.equal(g.wormXP, 105)
  save.xp = 600
  assert.equal(save.level, 1)
  assert.equal(save.credits, 0)
  g.finish()
  g.finish()
  const restored = load()
  assert.equal(restored.level, 2)
  assert.equal(restored.xp, 5)
  assert.equal(restored.credits, 42)
  assert.equal(restored.runs, 1)
  assert.equal(new Game(456).level, 1)
})

test('hunger starvation causes gradual heart loss after starter reserves expire', () => {
  const g = new Game(51)
  g.world.entities = []
  g.world.step = () => {} // Isolate starvation from replenishing food pockets.
  for (let i = 0; i < 120 * 90 && g.health > 0; i++) g.step(dt, neutral)
  assert.equal(g.energy, 100)
  assert.equal(g.hunger, 0)
  assert.equal(g.health, 0)
  assert.equal(g.kills, 0)
  assert.ok(g.time > 85 && g.time < 90)
  assert.equal(load().runs, 1)
})

test('drilling power gates geology and a first descent bonus only fires once', () => {
  const descend = (ranks) => {
    save.levels[3] = ranks
    const g = new Game(97)
    g.mass = stageFor(1).mass
    g.world.entities = []
    g.world.step = () => {}
    g.bodyScale = g.naturalSize
    g.m.teleport(0, 593)
    g.m.angle = Math.PI / 2
    for (let i = 0; i < 140; i++) g.step(dt, { ...neutral, y: 1 })
    return g
  }
  const starter = descend(0)
  assert.equal(starter.drill, 10)
  assert.equal(starter.deep, 599)
  assert.equal(starter.wormXP, 0)
  const upgraded = descend(20)
  assert.equal(upgraded.drill, 20)
  assert.ok(upgraded.deep >= 600)
  assert.equal(upgraded.wormXP, 500)
  upgraded.finish()
  assert.equal(load().deepest, upgraded.deep)
  assert.equal(descend(20).wormXP, 0)
})

test('boost raises crushing power enough to consume a truck in one impact', () => {
  for (const boost of [false, true]) {
    const g = new Game(5)
    g.mass = stageFor(8).mass
    const truck = target('truck')
    g.world.entities = [truck]
    g.world.step = () => {}
    assert.equal(g.requirements(truck).power, 14)
    assert.equal(g.power(boost), boost ? 16 : 10)
    g.step(dt, { ...neutral, boost })
    assert.equal(truck.dead, boost)
  }
})

test('ordinary machines have a small drop chance even with an empty inventory', () => {
  const g = new Game(5)
  g.mass = stageFor(8).mass
  g.roll = () => 0.041
  g.consume(target('truck', 't1'))
  assert.equal(g.rewards.length, 0)
  g.roll = () => 0.039
  g.consume(target('truck', 't2'))
  assert.equal(g.rewards.length, 1)
  g.mass = stageFor(9).mass
  g.roll = () => 0.079
  g.consume(target('tank', 't3'))
  assert.equal(g.rewards.length, 2)
  g.roll = () => 0.081
  g.consume(target('tank', 't4'))
  assert.equal(g.rewards.length, 2)
})

test('surface caches stay out of opening chunks and barrel blast range', () => {
  let count = 0
  for (let seed = 1; seed <= 100; seed++) {
    const w = new World(seed)
    for (const i of [-1, 0, 1, 2, 3, 4, 5]) {
      const caches = w.generate(i).filter((e) => e.kind === 'cache')
      if (i === -1 || i === 0) assert.equal(caches.length, 0)
      for (const cache of caches) assert.ok(cache.y >= 365 && cache.y < 600)
      count += caches.length
    }
  }
  assert.ok(count > 10 && count < 65)
})
