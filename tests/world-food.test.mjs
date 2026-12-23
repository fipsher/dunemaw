import { test } from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/world.ts'
import { Game } from '../src/game.ts'
import { save, load } from '../src/profile.ts'
import { arrivalAt, arrivalStage, layers, abyssBand, layerAt } from '../src/depth.ts'
import { meal } from '../src/metabolism.ts'

const living = new Set(['cell', 'grub', 'bug', 'scorpion', 'crab', 'rhino'])

test('20 seeds per station have a reachable first bite within five seconds', () => {
  for (let index = 0; index < layers.length; index++) {
    for (let seed = 1; seed <= 20; seed++) {
      Object.assign(save, load(), { station: index, stations: (1 << (index + 1)) - 1 })
      const g = new Game(seed)
      const nest = g.world.entities.filter((e) => e.starter)
      assert.equal(nest.length, 8)
      const reach = Math.max(...nest.map((e) => Math.abs(e.x)))
      assert.ok(
        !g.world.entities.some(
          (e) =>
            ['cache', 'crystal', 'rock', 'mine', 'vent'].includes(e.kind) &&
            Math.abs(e.x) <= reach &&
            Math.abs(e.y - g.m.y) < 30,
        ),
      )
      const start = g.mass
      assert.equal(g.rank, index + 1)
      for (let i = 0; i < 300 && g.mass === start; i++) g.step(1 / 60, { x: 1, y: 0, boost: false })
      assert.ok(g.mass > start, 'station ' + index + ' seed ' + seed)
    }
  }
})

// Survey the open lanes independently of steering skill. Only count actual
// living targets once. Terrain, prey stage and the meal formula are all live.
test('20 seeds offer enough matching prey to grow before every drill barrier', () => {
  for (let index = 0; index < layers.length; index++) {
    for (let seed = 1; seed <= 20; seed++) {
      const w = new World(seed)
      const start = layers[index].depth + (index ? 28 : 40)
      w.rank = index + 1
      w.nest(start)
      for (let rank = index + 1; rank <= Math.max(2, arrivalStage(index)); rank++) {
        w.rank = rank
        const seen = new Set()
        let nutrition = 0
        const y = index ? Math.ceil((start - 92) / 240) * 240 + 112 : rank === 2 ? 77 : 40
        const step = rank === 1 ? 60 : 400
        for (let x = 0; x <= 32000 && nutrition < 1; x += step) {
          w.step(0, x, y, 0, 0)
          for (const e of w.entities) {
            if (e.dead || !living.has(e.kind) || e.stage !== rank || seen.has(e.id)) continue
            if (
              layerAt(e.y) !== index ||
              Math.abs(e.y - y) > 18 ||
              w.blocked(e.x, e.y, false, layers[index].power)
            )
              continue
            seen.add(e.id)
            nutrition += meal(rank, e.stage, false).mass
          }
        }
        assert.ok(nutrition >= 1, 'station ' + index + ' seed ' + seed + ' stage ' + rank)
      }
    }
  }
})

test('Abyss bands overlap and remember kills and local sizes across eviction', () => {
  const w = new World(982)
  const depth = (rank) => layers.at(-1).depth + (rank - 10 + 0.5) * abyssBand
  const visit = (rank) => {
    w.rank = rank
    const y = depth(rank)
    assert.equal(arrivalAt(y), rank)
    w.step(0, 0, y, 0, 0)
    const prey = w.entities.filter((e) => living.has(e.kind))
    assert.ok(prey.some((e) => e.stage === rank - 1))
    assert.ok(prey.some((e) => e.stage === rank + 1))
    assert.ok(prey.every((e) => Number.isFinite(e.x + e.y + e.r) && e.r > 0))
    return prey.filter((e) => e.stage === rank)
  }
  const initial = visit(14)
  assert.deepEqual(new Set(initial.map((e) => e.kind)), new Set(['scorpion', 'crab', 'rhino']))
  const victim = initial.shift()
  assert.ok(w.hurt(victim))
  for (const rank of [12, 13, 20, 50, 100]) assert.ok(visit(rank).length)
  w.rank = 20
  w.step(0, 0, depth(14), 0, 0)
  assert.ok(!w.entities.some((e) => living.has(e.kind)))
  assert.deepEqual(visit(14), initial)
})

test('world leaves guardian control to the game and pauses stunned attackers', () => {
  const w = new World(388)
  w.step(0, 0, 15200, 0, 0)
  assert.ok(!w.entities.some((e) => e.guardian))
  const guardian = {
    id: 'guardian:8',
    guardian: 8,
    kind: 'mole',
    x: 10,
    y: 15200,
    vx: 90,
    vy: 0,
    r: 45,
    hp: 3,
    dead: false,
  }
  w.activeGuardian = guardian
  const walker = w.entities.find((e) => e.kind === 'walker')
  walker.stunnedUntil = 3
  const positions = [guardian.x, walker.x]
  w.step(0.1, 0, 15200, 2, 0)
  assert.ok(w.entities.includes(guardian))
  assert.deepEqual([guardian.x, walker.x], positions)
  w.activeGuardian = undefined
  w.step(0.1, 0, 15200, 3.1, 0)
  assert.ok(!w.entities.includes(guardian))
  assert.notEqual(walker.x, positions[1])
})

test('late phase brings a single group without changing the existing population', () => {
  for (let stage = 1; stage <= 12; stage++) {
    const w = new World(202)
    w.rank = stage
    const y =
      stage < 3 ? 40 : stage <= 10 ? layers[stage - 2].depth + 160 : 15000 + (stage - 10) * abyssBand + 160
    w.step(0, 0, y, 0, 0)
    const before = w.entities.map((e) => [e.id, e.variant, e.stage])
    w.late = true
    w.step(0, 0, y, 1, 0)
    assert.deepEqual(
      w.entities.filter((e) => !e.latePack).map((e) => [e.id, e.variant, e.stage]),
      before,
    )
    const pack = w.entities.filter((e) => e.latePack)
    assert.ok(pack.length > 0)
    for (const e of pack) {
      assert.ok(e.form >= 2 && e.stage === stage && living.has(e.kind))
      w.hurt(e)
    }
    w.step(0, 0, y, 2, 0)
    assert.ok(!w.entities.some((e) => e.latePack))
  }
})

test('ordinary surface targets are about 70 percent sparser than Build 11', () => {
  // Matched seeds 1..20, one complete 28-chunk biome cycle each. Build 11
  // had 5,620 ordinary surface animals and machines, excluding explosive barrels.
  let count = 0
  for (let seed = 1; seed <= 20; seed++) {
    const w = new World(seed)
    for (let i = -14; i < 14; i++) {
      w.step(0, i * 800, 40, 0, 0)
      count += w.entities.filter(
        (e) => e.y < 0 && e.x >= i * 800 && e.x < (i + 1) * 800 && e.kind !== 'barrel',
      ).length
    }
  }
  assert.ok(count >= 5620 * 0.25 && count <= 5620 * 0.35)
})

test('tremors scatter nearby prey within the gallery floor', () => {
  const w = new World(12)
  w.step(0, 0, 3200, 0, 0)
  const prey = w.entities.find((e) => e.kind === 'scorpion' && e.y > 3000)
  w.alarm = true
  for (let i = 0; i < 60; i++) w.step(1 / 60, prey.home - 12, prey.base, i / 60, 0)
  assert.ok(prey.x > prey.home + 35 && prey.x <= prey.home + 38)
  assert.equal(prey.y, prey.base)
})

test('named forms have distinct scales and preserve hazard and guardian defaults', async () => {
  const { families, specialize, defaultStage } = await import('../src/roster.ts')
  const { requiredSize, visibleAt } = await import('../src/growth.ts')
  const names = new Set()
  for (const kind of Object.keys(families)) {
    assert.ok(defaultStage(kind) > 0)
    for (const stage of kind === 'scorpion' ? [4, 5, 6] : [defaultStage(kind)]) {
      const radii = new Set()
      for (let form = 0; form < 4; form++) {
        const e = specialize({ kind, r: 1 }, form / 4, stage)
        assert.equal(requiredSize(e), stage)
        names.add(e.variant)
        radii.add(e.r)
      }
      assert.equal(radii.size, 4)
    }
  }
  assert.equal(names.size, 100)
  assert.equal(requiredSize({ kind: 'mole', guardian: 5 }), 8)
  for (const kind of ['mine', 'battery', 'rock', 'cache', 'shot', 'vent', 'crystal']) {
    assert.equal(defaultStage(kind), undefined)
    assert.equal(requiredSize({ kind }), 1)
    assert.ok(visibleAt({ kind }, 100))
  }
})
