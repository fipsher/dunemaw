import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { meal } from '../src/metabolism.ts'
import { stageFor } from '../src/growth.ts'
import { Game } from '../src/game.ts'
import { save, load } from '../src/profile.ts'

beforeEach(() => Object.assign(save, load()))
function arena() {
  const g = new Game(123)
  g.world.entities = []
  g.world.step = () => {}
  return g
}
function tick(g, seconds, boost = false) {
  for (let i = 0; i < Math.round(seconds * 120); i++) g.step(1 / 120, { x: 1, y: 0, boost })
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} != ${b}`)

test('equal-rank nutrition sustains one catch every four seconds and penalizes farming small prey', () => {
  for (const rank of [3, 6, 9, 13, 38]) {
    const food = meal(rank, rank, false),
      metal = meal(rank, rank, true)
    assert.ok(food.food >= 9)
    assert.ok(metal.energy > food.energy)
    near(metal.food, food.food * 0.25)
    near(metal.mass, food.mass * 0.25)
    assert.ok(meal(rank, rank - 1, false).mass <= food.mass * 0.25)
    assert.ok(meal(rank, rank - 2, false).food <= food.food * 0.1)
    assert.ok(meal(rank, rank + 1, false).mass > food.mass)
  }
  assert.equal(meal(9, 6, false).mass, 0)
})
test('meal counts reach planned milestones at one cell per second then one matched catch every four seconds', () => {
  const seconds = [0, 30, 60, 120, 180, 300, 420, 600, 780, 1020, 1320, 1620]
  let elapsed = 0
  for (let rank = 1; rank <= seconds.length; rank++) {
    const bites = Math.round(1 / meal(rank, rank, false).mass)
    elapsed += bites * (rank === 1 ? 1 : 4)
    assert.ok(Math.abs(elapsed - (seconds[rank] ?? 1920)) < 4)
  }
})
test('a starving rig dies with full energy and cannot grow from waiting', () => {
  const g = arena()
  tick(g, 60)
  near(g.mass, 0)
  near(g.hunger, 10)
  near(g.armor, 100)
  near(g.energy, 100)
  tick(g, 10)
  near(g.hunger, 0)
  assert.ok(g.armor > 80 && g.armor < 85)
  tick(g, 20)
  near(g.armor, 0)
  assert.ok(g.time > 85 && g.time < 88)
})
test('automatic recharge never triggers Cold Fusion, even at capacity', () => {
  save.builds[0].ranks.E16 = 1
  const g = arena()
  g.energy = 0
  g.armor = 50
  tick(g, 1)
  near(g.energy, 6)
  tick(g, 20)
  near(g.energy, 100)
  near(g.armor, 50)
  g.fuel(5)
  near(g.armor, 52)
})
test('boost costs energy independently of hunger, efficient engines spend less', () => {
  for (const rank of [0, 5]) {
    save.builds[0].ranks.E1 = rank
    const g = arena()
    tick(g, 0.5, true)
    near(g.energy, 100 - 15 * (1 - rank * 0.05))
    near(g.hunger, 100 - 0.75)
  }
})
test('feeding and batteries replenish different resources', () => {
  const g = arena()
  g.mass = stageFor(6).mass
  g.hunger = 20
  g.energy = 20
  const target = { x: 0, y: 40, r: 9, tier: 1, hp: 1, dead: false }
  g.consume({ ...target, kind: 'battery', id: 'battery' })
  near(g.hunger, 20)
  near(g.energy, 38)
  g.consume({ ...target, kind: 'goat', id: 'goat' })
  near(g.hunger, 30)
  near(g.energy, 41)
})
test('a deep checkpoint can sustain an active hunt without automatic pressure death', () => {
  save.station = 8
  save.stations = 257
  const g = arena()
  for (let i = 0; i < 30; i++) {
    // Sidestep the marked impact before continuing the pressure test.
    for (let frame = 0; frame < 480; frame++) {
      g.step(1 / 120, { x: 1, y: g.tremor ? 1 : 0, boost: false })
    }
    g.hunger = Math.min(100, g.hunger + meal(g.rank, g.rank, false).food)
  }
  near(g.time, 120)
  near(g.armor, g.maxArmor)
  near(g.hunger, 100)
})

test('existing efficiency gear and talent ranks remain effective after loading a pre-hunger profile', () => {
  const snapshot = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const saved = {
    level: 5,
    levels: Array.from({ length: 15 }, (_, i) => (i === 9 ? 10 : 0)),
    builds: [{ ranks: { E1: 5 }, slots: ['pulse', ''] }],
    gear: {
      equipped: [0, 0, 0, 1],
      inventory: [{ id: 1, slot: 3, level: 5, rarity: 1, tune: 100, affixes: ['efficiency'] }],
    },
  }
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => (key === 'dunemaw.v3' ? JSON.stringify(saved) : null) },
  })
  try {
    Object.assign(save, load())
    const g = arena()
    assert.equal(g.t('E1'), 5)
    assert.ok(g.stats.efficiency > 5 / 105)
    near(g.hunger, 100)
    tick(g, 0.5, true)
    near(g.energy, g.stats.energy - 15 * 0.75 * (1 - g.stats.efficiency))
    near(g.hunger, 99.25)
  } finally {
    if (snapshot) Object.defineProperty(globalThis, 'localStorage', snapshot)
    else delete globalThis.localStorage
  }
})
