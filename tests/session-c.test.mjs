import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { builders } from '../src/wildlife/roster.ts'
import { distantMeshes } from '../src/wildlife/distant.ts'
import { Materials } from '../src/materials.ts'
const data = await readFile(new URL('../src/wildlife/distant.bin', import.meta.url))
await MeshoptDecoder.ready
const distant = distantMeshes(new Uint8Array(data).buffer)
for (const [name, build] of Object.entries(builders)) {
  test(name + ' distant mesh keeps the original skin and valid triangle indices', () => {
    const full = build().geometry
    const small = distant(name, full)
    assert.equal(small.index.count % 3, 0)
    assert.ok(small.index.count < full.index.count * 0.5 && small.index.count > 0)
    assert.ok(small.index.array.every((v) => v < full.attributes.position.count))
    for (const key of Object.keys(full.attributes)) assert.equal(small.attributes[key], full.attributes[key])
    small.computeBoundingBox()
    full.computeBoundingBox()
    assert.ok(small.boundingBox.equals(full.boundingBox))
    small.dispose()
    full.dispose()
  })
}
test('fracture marks have a bounded history separate from flying chips', () => {
  const m = new Materials()
  for (let i = 0; i < 30; i++) m.fracture({ x: i, y: 3200, r: 23 }, i, 0, 180)
  m.step(1 / 120, [], 34, new Map())
  assert.equal(m.stones.length, 0)
  assert.equal(m.scars.length, 24)
  assert.equal(m.scars[0].x, 6)
})
