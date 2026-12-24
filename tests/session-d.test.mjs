import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Destruction, roofHeight } from '../src/destruction.ts'
import { react } from '../src/instinct.ts'
test('unsupported bridge falls only after both neighbouring sections release', () => {
  const damage = new Destruction()
  const e = { id: 'bridge', kind: 'boar', stage: 5, home: 0, base: 0, roomSpan: 110 }
  for (const x of [-34, 34]) damage.impact([e], x, 14 - 110 * roofHeight(x / 110), 2, 1)
  const { falls } = damage.get(e)
  assert.ok(falls[2] > Math.max(falls[1], falls[3]))
  assert.equal(falls[0], undefined)
  assert.equal(falls[4], undefined)
})
test('distant boost draws one scout, quiet releases it, close danger activates guard', () => {
  const damage = new Destruction()
  const colony = { x: 0, y: 0, stage: 5, slots: ['a', 'b', 'c'] }
  const pack = colony.slots.map((id, k) => ({
    id,
    colony,
    stage: 5,
    kind: 'scorpion',
    x: (k - 1) * 47,
    y: 0,
    home: (k - 1) * 47,
  }))
  const tick = (i, x, v) => pack.forEach((e) => react(e, x, 0, i / 60, 1 / 60, 5, v, pack, damage))
  tick(0, -176, 0)
  assert.ok(pack.every((e) => !e.reaction))
  for (let i = 1; i <= 38; i++) tick(i, -176, 1)
  assert.ok(pack[0].x < -52 && pack[1].x > 0)
  for (let i = 39; i <= 90; i++) tick(i, -176, 0)
  assert.ok(pack.every((e) => !e.reaction))
  for (let i = 91; i <= 127; i++) tick(i, -176, 1)
  for (let i = 128; i <= 160; i++) tick(i, -120, 1)
  assert.equal(pack[0].reaction.mode, 'guard')
  assert.equal(pack[1].reaction.mode, 'flee')
})
import { builders } from '../src/wildlife/roster.ts'
import { instance } from '../src/wildlife/sculpt.ts'
import * as T from 'three'
for (const [name, index] of [
  ['rhino', 6],
  ['boar', 4],
  ['goat', 9],
]) {
  test(name + ' near forefoot holds height in stance and clears the floor on return', () => {
    const model = builders[name](),
      mat = new T.MeshBasicMaterial(),
      actor = instance(model, mat)
    const height = (phase) => {
      actor.pose({ phase: phase * Math.PI * 2, time: 1, effort: 1, brace: 0, form: 1 })
      return actor.mesh.skeleton.bones[index].getWorldPosition(new T.Vector3()).y
    }
    const samples = Array.from({ length: 12 }, (_, i) => height(i * 0.05))
    assert.ok(Math.max(...samples) - Math.min(...samples) < 0.1)
    assert.ok(height(0.78) > samples[0] + 4)
    actor.dispose()
    mat.dispose()
    model.geometry.dispose()
  })
}
