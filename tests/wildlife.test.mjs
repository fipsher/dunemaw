import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { builders } from '../src/wildlife/roster.ts'
import { instance } from '../src/wildlife/sculpt.ts'

for (const [name, build] of Object.entries(builders))
  test(name + ' has a volumetric, deforming skin', () => {
    const model = build(),
      g = model.geometry
    const mat = new T.MeshStandardMaterial(),
      actor = instance(model, mat)
    assert.ok(actor.mesh.isSkinnedMesh)
    assert.ok(model.joints.length >= 3)
    g.computeBoundingBox()
    const size = g.boundingBox.getSize(new T.Vector3())
    assert.ok(size.z > size.x * 0.1)
    for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite))
    assert.ok(g.index.array.every((v) => v < g.attributes.position.count))
    assert.ok(g.attributes.skinIndex.array.every((v) => v < model.joints.length))
    const w = g.attributes.skinWeight
    for (let i = 0; i < w.count; i++)
      assert.ok(Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) < 1e-5)
    const points = []
    for (const phase of [0, 1.3, 4.7]) {
      actor.pose({ phase, time: phase, form: 1, effort: 1, brace: phase === 0 ? 1 : 0 })
      actor.mesh.updateMatrixWorld(true)
      const frame = []
      for (let i = 0; i < w.count; i += 13) {
        const v = actor.mesh.getVertexPosition(i, new T.Vector3())
        assert.ok(Number.isFinite(v.length()) && v.length() < 150)
        frame.push(v)
      }
      points.push(frame)
    }
    assert.ok(points[0].some((v, i) => v.distanceTo(points[1][i]) > 0.1))
    actor.dispose()
    mat.dispose()
    g.dispose()
  })

test('Blender boar preserves blended skin and a movable neck', () => {
  const model = builders.boar()
  const weights = model.geometry.attributes.skinWeight
  let blended = 0
  for (let i = 0; i < weights.count; i++) if (weights.getY(i) > 0) blended++
  assert.ok(blended > weights.count / 2)
  const material = new T.MeshStandardMaterial()
  const item = instance(model, material)
  function muzzleHeight(brace) {
    item.pose({ phase: 0, effort: 0, time: 0, form: 1, brace })
    item.mesh.updateMatrixWorld(true)
    const p = model.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      if (p.getX(i) > 47) return item.mesh.getVertexPosition(i, new T.Vector3()).y
    }
    assert.fail('Missing muzzle')
  }
  assert.ok(muzzleHeight(0) - muzzleHeight(1) > 4)
  item.dispose()
  model.geometry.dispose()
  material.dispose()
})
