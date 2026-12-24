import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { builders } from '../src/wildlife/roster.ts'
import { instance } from '../src/wildlife/sculpt.ts'

for (const [name, build] of Object.entries(builders)) {
  test(name + ' idle, stride, threat and frozen pose', () => {
    const model = build(),
      mat = new T.MeshBasicMaterial(),
      actor = instance(model, mat)
    function pose(time, phase = 0, effort = 0, brace = 0) {
      actor.pose({ time, phase, effort, brace, form: 1 })
      actor.mesh.updateMatrixWorld(true)
      const values = actor.mesh.skeleton.bones.flatMap((b) => b.matrixWorld.toArray())
      assert.ok(values.every(Number.isFinite))
      return values
    }
    const still = pose(0),
      rest = pose(0.2)
    assert.notDeepEqual(rest, pose(0.79))
    const walk = pose(0.75, 1, 1)
    assert.notDeepEqual(rest, walk)
    if (name !== 'cell') assert.notDeepEqual(walk, pose(0.75, 1, 1, 1))
    assert.deepEqual(still, pose(0))
    actor.dispose()
    mat.dispose()
    model.geometry.dispose()
  })
}
