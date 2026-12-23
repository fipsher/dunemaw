import test from 'node:test'
import assert from 'node:assert/strict'
import {
  newGear,
  loadGear,
  lootOptions,
  drop,
  keep,
  stats,
  equip,
  bonuses,
  dismantle,
  enhance,
  reroll,
  rerollCost,
  cost,
  value,
  slots,
} from '../src/gear.ts'
function rng(seed = 41) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
}
const wallet = () => ({ gear: newGear(), gems: 500, salvage: 10000 })
test('depth bands, rarity bonus, source minimums and affix counts', () => {
  const g = newGear(),
    roll = rng()
  for (const [d, min, max] of [
    [0, 1, 10],
    [600, 5, 15],
    [1300, 10, 25],
    [2100, 20, 40],
    [3000, 35, 60],
    [4100, 50, 80],
    [5500, 70, 110],
    [8000, 100, 150],
    [15000, 150, 200],
  ]) {
    for (const item of lootOptions(g, d, 3, 0.3, roll, 80)) {
      assert.ok(item.rarity >= 3)
      assert.ok(item.level >= min && item.level <= max)
      assert.equal(item.affixes.length, item.rarity)
      assert.equal(new Set(item.affixes).size, item.rarity)
      assert.equal(item.affixes.includes(Object.keys(stats(item))[0]), false)
    }
  }
  assert.equal(lootOptions(g, 1, 0, 0, () => 0, 1, 1)[0].rarity, 1)
  assert.equal(lootOptions(g, 1, 5, 0, () => 0.9999, 1, 1)[0].rarity, 5)
  assert.deepEqual(g, newGear())
})
test('draft alternatives are distinct, actual choices bypass auto salvage and cannot be kept twice', () => {
  const g = newGear()
  g.auto = 2
  const choices = lootOptions(g, 0, 0, 0, () => 0, 8)
  assert.equal(new Set(choices.map((i) => i.slot)).size, slots.length)
  keep(g, choices[0])
  keep(g, choices[0])
  const item = drop(g, 0, 0, 0, () => 0)
  keep(g, item)
  assert.equal(item.salvaged, true)
  assert.equal(g.salvage, 5)
  assert.deepEqual(g.inventory, [choices[0]])
  const rareSet = drop(
    g,
    0,
    0,
    0,
    (() => {
      let first = true
      return () => (first ? ((first = false), 0.9) : 0)
    })(),
  )
  assert.equal(rareSet.rarity, 2)
  assert.equal(rareSet.set, 0)
  assert.ok(g.inventory.includes(rareSet))
})
test('salvage and reroll transactions never spend on a blocked action', () => {
  const w = wallet(),
    g = w.gear
  const i = drop(g, 400, 3, 0, rng())
  const first = stats(i),
    key = Object.keys(first)[0]
  const original = i.affixes[0],
    price = rerollCost(i)
  assert.equal(
    reroll(w, i, 0, () => 0),
    true,
  )
  assert.notEqual(i.affixes[0], original)
  assert.equal(w.gems, 500 - price)
  for (let n = 0; n < 10; n++) {
    const before = w.salvage
    const bill = cost(i)
    assert.ok(enhance(w, i))
    assert.equal(w.salvage, before - bill)
  }
  assert.ok(Math.abs(stats(i)[key] - first[key] * 1.5) < 1e-8)
  assert.equal(enhance(w, i), false)
  i.locked = true
  assert.equal(
    reroll(w, i, 0, () => 0),
    false,
  )
  assert.equal(dismantle(w, i), false)
  i.locked = false
  i.favorite = true
  assert.equal(dismantle(w, i), false)
  i.favorite = false
  equip(g, i)
  assert.equal(dismantle(w, i), false)
  g.loadouts[0] = g.equipped.slice()
  equip(g, i)
  assert.equal(dismantle(w, i), false)
  g.loadouts[0] = []
  const before = w.salvage
  assert.equal(dismantle(w, i), true)
  assert.equal(dismantle(w, i), false)
  assert.equal(w.salvage, before + value(i))
  assert.equal(w.gems, 500 - price)
})
test('set tiers, unique flags, depth power and loadout persistence', () => {
  const g = newGear(),
    items = lootOptions(g, 15000, 3, 0, () => 0, 8)
  for (const i of items.slice(0, 6)) {
    keep(g, i)
    equip(g, i)
  }
  assert.ok(bonuses(g).armor >= 18 && bonuses(g).reach >= 4)
  assert.ok(bonuses(g).drill > 100)
  const roll = rng(4)
  const unique = lootOptions(g, 15000, 5, 1, roll, 400).filter((i) => i.unique >= 0)
  for (const i of unique) {
    keep(g, i)
    equip(g, i)
  }
  const b = bonuses(g)
  assert.equal(b.maw, 1)
  assert.equal(b.singularity, 1)
  assert.equal(b.cooldown, 0.25)
  g.loadouts[0] = g.equipped.slice()
  const restored = loadGear(JSON.parse(JSON.stringify(g)))
  assert.deepEqual(restored, g)
  assert.deepEqual(bonuses(restored), b)
})
test('invalid saved IDs and duplicate or foreign-slot references are removed', () => {
  const g = newGear(),
    i = drop(g, 5, 0, 0, () => 0)
  equip(g, i)
  g.inventory.push({ ...i }, null)
  g.equipped[1] = i.id
  g.loadouts[2] = [99]
  const clean = loadGear(g)
  assert.equal(clean.inventory.length, 1)
  assert.equal(clean.equipped[1], 0)
  assert.equal(clean.loadouts[2][0], 0)
  assert.deepEqual(loadGear(null), newGear())
})
