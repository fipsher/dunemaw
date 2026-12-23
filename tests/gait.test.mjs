import { test } from 'node:test'
import assert from 'node:assert/strict'
import { foot, gait } from '../src/gait.ts'

test('stance holds a paw on the floor, then the return stroke lifts it', () => {
  const stride = 15
  const pose = (u) => foot(u * 2 * Math.PI, stride, 3)
  for (const u of [0, 0.15, 0.3, 0.5]) {
    assert.ok(Math.abs(pose(u).x + stride * u - pose(0).x) < 1e-8)
    assert.equal(pose(u).lift, 0)
  }
  assert.ok(pose(0.79).lift > 2.9)
  assert.deepEqual(pose(1), pose(0))
})
test('cycles track distance at different frame rates and ignore resting jitter', () => {
  function step(hz) {
    const e = { x: 0, y: 0, vx: 8, size: 1 }
    const p = gait(e, 1, 16)
    for (let i = 1; i <= hz; i++) {
      e.x = (i * 8) / hz
      gait(e, 1 + i / hz, 16)
    }
    assert.ok(Math.abs(p.phase - Math.PI) < 1e-7)
    e.x -= 0.02
    gait(e, 2.1, 16)
    assert.equal(p.facing, 1)
    e.x -= 1
    gait(e, 2.2, 16)
    assert.equal(p.facing, -1)
    const snapshot = { ...p }
    assert.deepEqual(gait(e, 0, 16), snapshot)
    assert.deepEqual(Object.keys(e), ['x', 'y', 'vx', 'size'])
  }
  step(30)
  step(60)
  step(120)
})
