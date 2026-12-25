import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { stageFor } from '../src/growth.ts'
import { meal } from '../src/metabolism.ts'

// Storage is isolated because earning a crystal persists the profile immediately.
const data = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  },
})
const { Game, save, load } = await import('../src/game.ts')
beforeEach(() => {
  data.clear()
  Object.assign(save, load())
})

// Inject only the relevant ranks. Tree gating is exercised separately in talents.test.mjs.
function arena(ranks, slots = ['pulse', '']) {
  save.builds[0] = { ranks, slots }
  const game = new Game(2309)
  // Keep the real motion, collisions, threat damage and kill handling. Silence random spawns.
  game.world.entities = []
  game.world.step = () => {}
  return game
}
function target(kind, x = 0, y = 40) {
  return { id: '@' + kind, kind, x, y, r: 10, tier: 1, hp: 1, dead: false }
}
function advance(g, ticks, input = { x: 0, y: 0, boost: false }) {
  for (let i = 0; i < ticks; i++) g.step(1 / 120, input)
}
function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-6, `expected ${expected}, received ${actual}`)
}

test('Hydraulic Ram requires an equipped slot, expires, and cannot be recast during cooldown', () => {
  const g = arena({ D12: 1, E12: 1 }, ['D12', 'pulse'])
  g.activate('E12')
  assert.equal(g.on('E12'), false)
  const normal = g.crush
  g.activate('D12')
  near(g.crush, normal * 3)
  g.damage(1)
  assert.equal(g.health, 3)
  advance(g, 100)
  near(g.crush, normal)
  g.activate('D12')
  assert.equal(g.on('D12'), false)
  near(g.cooldowns.D12, 18 - 100 / 120)
  g.damage(1)
  near(g.health, 2)
})
test('World Eater runs outside the two slots and keeps its ultimate cooldown through a Frenzy reset', () => {
  const g = arena({ D18: 1, E17: 1 })
  const intake = g.intake,
    power = g.crush
  assert.equal(g.ultimate, 'D18')
  g.activate('D18')
  near(g.intake, 2 * intake)
  near(g.crush, power * 3)
  g.activate('pulse')
  g.rage()
  assert.equal(g.cooldowns.pulse, 0)
  assert.equal(g.cooldowns.D18, 120)
  advance(g, 961)
  near(g.intake, intake)
  near(g.crush, power)
})
test('Feeding Frenzy and Endless Carnage advance and extend the same combo', () => {
  const g = arena({ D4: 3, D16: 1 })
  g.mass = stageFor(6).mass
  for (let i = 0; i < 5; i++) g.consume(target('goat'))
  assert.equal(g.frenzy, 0)
  g.consume(target('goat'))
  near(g.frenzy, 5)
  g.consume(target('goat'))
  near(g.frenzy, 5.5)
})
test('Growing Hunger scales every 25 kills and caps at 60 percent', () => {
  const g = arena({ D13: 5 })
  g.mass = stageFor(5).mass
  g.kills = 24
  near(g.intake, 1)
  g.consume(target('bird'))
  near(g.intake, 1.06)
  g.kills = 375
  near(g.intake, 1.6)
})
test('Steel Crusher changes machine thresholds and scrap fragments fire when a machine dies', () => {
  const g = arena({ D5: 5, D9: 1, E4: 3 })
  g.mass = stageFor(8).mass
  const truck = target('truck')
  g.energy = 40
  g.world.entities = [truck]
  near(g.requirements(truck).power, 14 * 0.65)
  advance(g, 1)
  assert.equal(truck.dead, true)
  assert.equal(g.shards.length, 6)
  near(g.energy, 46 + meal(8, 8, true).energy + 5 / 120)
})
test('Shield has a separate cooldown and only repeated damage grants repair scrap', () => {
  const g = arena({ E11: 2, E5: 5, E2: 5 })
  g.damage(1, 'mine')
  near(g.energy, 90)
  near(g.health, 3)
  advance(g, 61)
  g.damage(1, 'mine')
  near(g.armor, 1)
  advance(g, 121)
  g.damage(1, 'mine')
  near(g.armor, 0)
  near(g.repairScrap, 25)
  advance(g, 121)
  g.damage(1, 'shot')
  near(g.health, 2)
  near(g.repairScrap, 25)
})
test('Emergency Reserve and Failsafe Protocol work once each, then death ends the run', () => {
  const g = arena({ E7: 1, E14: 2 })
  g.energy = 0
  advance(g, 1)
  near(g.energy, 35)
  g.energy = 0
  advance(g, 1)
  near(g.energy, 5 / 120)
  near(g.health, 3)
  g.energy = 80
  g.damage(3)
  advance(g, 1)
  near(g.health, 1)
  near(g.immune, 4)
  assert.equal(save.runs, 0)
  advance(g, 481)
  g.damage(3)
  advance(g, 1)
  assert.equal(save.runs, 1)
})
test('Overclock temporarily multiplies output and doubles energy cost', () => {
  const g = arena({ E12: 1, E1: 5 }, ['pulse', 'E12'])
  g.activate('E12')
  near(g.crush, 15)
  near(g.drill, 17.5)
  advance(g, 120)
  near(g.energy, 100 - 10 - 6)
  advance(g, 601)
  near(g.crush, 10)
  near(g.drill, 10)
})
test('meal bonuses stack, coolant skips ultimates, excess energy converts to armor', () => {
  const g = arena({ E3: 5, X5: 5, E13: 5, E16: 1, X18: 1 })
  g.energy = 35
  g.activate('pulse')
  g.activate('X18')
  near(g.energy, 15)
  g.consume(target('cell', 0, 120))
  near(g.energy, 15 + 1.8 * 1.75 * 1.5)
  near(g.cooldowns.pulse, 9.55)
  near(g.cooldowns.X18, 120)
  g.energy = 98
  g.maxArmor = 1
  g.repairScrap = 48
  g.fuel(6)
  near(g.armor, 0)
  g.fuel(1)
  near(g.armor, 0.5)
})
test('Repair Drones scale per rank and restore armor independently of Self Repair', () => {
  const g = arena({ E15: 5 })
  assert.equal(g.drones.length, 5)
  g.maxArmor = 1
  g.repairScrap = 35
  advance(g, 1201)
  near(g.armor, 0.5)
})
test('Perfect Efficiency suspends hunger drain and accelerates skill recovery', () => {
  const g = arena({ E18: 1 })
  g.mass = stageFor(6).mass
  g.activate('pulse')
  for (let i = 0; i < 10; i++) g.consume(target('goat'))
  assert.equal(g.perfect, 6)
  near(g.hunger, 100)
  near(g.energy, 100)
  advance(g, 120)
  near(g.energy, 100)
  near(g.hunger, 100)
  near(g.cooldowns.pulse, 8.5)
})
test('Charge rejects airborne casts and breaks eligible rock underground, while Scanner times out', () => {
  const g = arena({ X7: 1, X10: 1 }, ['X7', 'X10'])
  g.activate('X7')
  assert.ok(g.on('X7'))
  g.m.teleport(0, -5)
  g.activate('X10')
  assert.equal(g.cooldowns.X10, undefined)
  g.m.teleport(0, 40)
  const soft = { ...target('rock', 10), power: 14 },
    hard = { ...target('rock', 15), power: 17 }
  g.world.entities = [soft, hard]
  g.activate('X10')
  assert.equal(soft.dead, true)
  assert.equal(hard.dead, false)
  assert.equal(g.cooldowns.X10, 25)
  g.world.entities = []
  advance(g, 1201)
  assert.equal(g.on('X7'), false)
})
test('Earth Breaker crosses otherwise inaccessible strata and has a 120s cooldown', () => {
  const g = arena({ X18: 1 })
  assert.equal(g.ultimate, 'X18')
  g.mass = stageFor(8).mass
  g.activate('X18')
  assert.equal(g.cooldowns.X18, 120)
  advance(g, 240, { x: 0, y: 1, boost: false })
  assert.ok(g.deep > 600)
  near(g.health, 3)
})
test('Mineral Yield and Crystal Resonance affect crystals, then the temporary drill bonus expires', () => {
  const g = arena({ X9: 3, X13: 5 })
  for (let i = 0; i < 4; i++) g.consume(target('crystal'))
  near(g.drill, 14.5)
  assert.equal(g.gems, 4)
  g.consume(target('crystal', 0, 1300))
  assert.equal(g.gems, 9)
  advance(g, 1441)
  near(g.drill, 10)
})
test('Geological Knowledge rewards steady drilling, Diamond Coating applies to hard material only', () => {
  const g = arena({ X1: 5, X4: 3 })
  near(g.drillAt(10), 10)
  near(g.drillAt(20), 13)
  advance(g, 361)
  near(g.drillAt(10), 14)
  near(g.drillAt(20), 18.2)
})
test('Master Prospector adds one choice to recovered caches', () => {
  const g = arena({ X17: 1 })
  g.consume(target('cache'))
  assert.equal(save.crates.length, 1)
  assert.equal(save.crates[0].length, 4)
})
