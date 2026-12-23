import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  talents,
  talentById,
  treeSpent,
  spent,
  newBuild,
  validateBuild,
  refundReason,
  lockReason,
} from '../src/talents.ts'
const make = (ranks, slots = ['pulse', '']) => ({ ranks, slots })
test('all trees have 56 ranks in 18 nodes with 3 prerequisites and 7 gates', () => {
  for (const tree of ['D', 'E', 'X']) {
    const nodes = talents.filter((t) => t.tree === tree)
    assert.equal(nodes.length, 18)
    assert.equal(new Set(nodes.map((t) => t.id)).size, 18)
    assert.equal(
      nodes.reduce((n, t) => n + t.max, 0),
      56,
    )
    assert.equal(nodes.filter((t) => t.requires).length, 3)
    assert.deepEqual([...new Set(nodes.map((t) => t.gate))], [0, 5, 10, 15, 20, 25, 30])
    assert.equal(new Set(nodes.map((t) => t.row * 4 + t.col)).size, 18)
    for (const node of nodes) {
      assert.ok(node.describe(1) && node.describe(node.max))
      if (node.requires) assert.ok(talentById[node.requires].row < node.row)
    }
  }
  assert.equal(talentById.E10.name, 'Magnetic Field')
  assert.equal(talentById.E12.name, 'Overclock')
  assert.equal(talentById.X14.name, 'Deep Dweller')
  assert.equal(talentById.X15.name, 'Ancient Knowledge')
})
test('point budgets and prerequisites are enforced on deserialization', () => {
  assert.deepEqual(validateBuild(undefined, 33), newBuild())
  assert.equal(spent(validateBuild(make({ D1: 9, D2: 5 }), 1)), 1)
  assert.equal(spent(validateBuild(make(Object.fromEntries(talents.map((t) => [t.id, 5]))), 80)), 50)
  assert.deepEqual(validateBuild(make({ D1: 3.3, D2: -5, E9: 3, foo: 7 }), 16), newBuild())
  assert.deepEqual(validateBuild(make({ D1: 4, E1: 3, D4: 3 }), 11), make({ D1: 4, E1: 3 }))
  const build = make({ D1: 5, D2: 5, D6: 2, D9: 1 })
  assert.match(lockReason(build, talentById.D9), /Explosive Appetite/)
  assert.equal(validateBuild(build, 15).ranks.D9, undefined)
  build.ranks.D6++
  assert.equal(treeSpent(validateBuild(build, 15), 'D'), 14)
  assert.match(refundReason(build, 'D6'), /Scrap Shrapnel/)
  assert.match(refundReason(make({ D1: 5, D4: 1 }), 'D1'), /Feeding Frenzy/)
})
test('builds are independent, keep two distinct legal skills and never mutate the original', () => {
  const b = make({ D1: 5, D2: 5, D3: 5, D12: 1 }, ['D12', 'D12'])
  assert.deepEqual(validateBuild(b, 16).slots, ['D12', ''])
  assert.deepEqual(validateBuild(b, 15).slots, ['pulse', ''])
  assert.equal(b.ranks.D12, 1)
  assert.deepEqual(validateBuild(make({}, ['X7', 'D18']), 50), newBuild())
  const a = newBuild(),
    d = newBuild()
  a.ranks.E1 = 1
  a.slots.reverse()
  assert.deepEqual(d, newBuild())
})
test('all ultimates are reachable within level budget with a full prerequisite', () => {
  for (const tree of ['D', 'E', 'X']) {
    const b = newBuild()
    for (const node of talents.filter((t) => t.tree === tree && t.row < 4)) b.ranks[node.id] = node.max
    const ult = talentById[tree + '18']
    assert.equal(lockReason(b, ult), '')
    b.ranks[ult.id] = 1
    assert.ok(validateBuild(b, 50).ranks[ult.id])
    delete b.ranks[ult.requires]
    assert.equal(validateBuild(b, 50).ranks[ult.id], undefined)
  }
})
