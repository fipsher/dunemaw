import { test } from 'node:test'
import assert from 'node:assert/strict'
import { maturity, segmentCount } from '../src/growth.ts'

test('armor changes at ranks 4 and 9', () => {
  assert.deepEqual([1, 3, 4, 8, 9, 12].map(maturity), [
    'larva', 'larva', 'juvenile', 'juvenile', 'adult', 'adult',
  ])
})

test('the articulated body grows to 26 segments and stays bounded in the Abyss', () => {
  assert.deepEqual([1, 6, 12, 100].map(segmentCount), [7, 15, 26, 26])
  for (let rank = 2; rank <= 12; rank++) {
    const added = segmentCount(rank) - segmentCount(rank - 1)
    assert.ok(added === 1 || added === 2)
  }
})
