import { DigTracks } from '../src/tracks.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/world.ts'
import { layerAt, layers } from '../src/depth.ts'
import { footing } from '../src/frontier.ts'

test('surface wildlife and aircraft stay out of mines, underground crawlers stand on gallery floors', () => {
  const w = new World(74)
  const seen = new Set()
  for (const layer of layers)
    for (let i = -15; i <= 15; i++) {
      const x = i * 800,
        y = layer.depth + 150
      for (let n = 0; n < 6; n++) w.step(1 / 30, x, y, n / 30, 0)
      for (const e of w.entities) {
        seen.add(e.kind)
        if (['boar', 'goat', 'bird', 'scout', 'hover', 'truck', 'tank', 'heli', 'factory'].includes(e.kind))
          assert.ok(e.y < 0, e.kind)
        if (e.kind === 'rhino') assert.ok(layerAt(e.y) === 6 || (layerAt(e.y) === 8 && e.stage >= 11))
        if (e.y > 0 && footing[e.kind]) {
          assert.ok(w.galleries.includes(e))
          assert.equal(e.y, e.base)
          assert.ok(Math.abs(e.x - e.home) < 40)
        }
      }
    }
  for (const kind of ['boar', 'excavator', 'scorpion', 'saw', 'walker', 'spider', 'rhino', 'hover'])
    assert.ok(seen.has(kind), kind)
})
test('repeat crossings match the rock layer, travel through it and leave a bounded trail', () => {
  for (const y of [1450, 2920, 4700, 6000, 8600, 15100]) {
    const w = new World(99)
    for (const time of [12, 90]) {
      w.step(0, 0, y, time, 0)
      const titan = w.titan
      assert.equal(titan.kind, layerAt(y) === 6 ? 'colossus' : 'centipede')
      const tracks = new DigTracks()
      for (let i = 1; i <= 360; i++) {
        w.step(1 / 60, 0, y, time + i / 60, 0)
        tracks.step({ world: w, time: time + i / 60, m: { x: 0, y } })
      }
      const marks = tracks.active.get(titan).marks
      assert.ok(marks.length > 5 && marks.length <= 140 && marks[0].time >= time + 3)
      w.step(0, 0, 45, time + 7, 0)
      assert.equal(w.titan, undefined)
    }
  }
})
