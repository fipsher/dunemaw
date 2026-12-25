import test from 'node:test'
import assert from 'node:assert/strict'
import { Body } from '../src/body.ts'
import { Game } from '../src/game.ts'
import { Motion } from '../src/motion.ts'

function length(points, i) {
  const a = points[i - 1],
    b = points[i]
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function strike(speed, hz) {
  const body = new Body()
  const guide = Array.from({ length: 17 }, (_, i) => ({ x: -13 * i, y: 100 }))
  const points = structuredClone(guide)
  const series = []
  for (let n = 0; n < 2 * hz; n++) {
    body.solve(1 / hz, guide, points, 1, n ? 0 : speed, 115)
    series.push(points.slice(1).map((_, i) => 13 - length(points, i + 1)))
  }
  return series
}

test('impact compression is speed dependent, travels rearward and settles at 60 and 120 Hz', () => {
  for (const hz of [60, 120]) {
    const hard = strike(380, hz),
      soft = strike(65, hz)
    const peak = (series, i) => Math.max(...series.map((row) => row[i]))
    assert.ok(peak(hard, 0) > 3 * peak(soft, 0))
    assert.ok(peak(hard, 8) > 0.35)
    assert.ok(hard.findIndex((row) => row[8] > 0.35) > hard.findIndex((row) => row[0] > 0.35))
    assert.ok(hard.flat().every((d) => Math.abs(d) < 2))
    assert.ok(hard.at(-1).every((d) => Math.abs(d) < 0.01))
  }
})

test('unsupported links sag under gravity, then settle on the floor', () => {
  const body = new Body()
  const guide = Array.from({ length: 11 }, (_, i) => ({ x: -13 * i, y: -50 }))
  const points = structuredClone(guide)
  for (let n = 0; n < 60; n++) body.solve(1 / 120, guide, points, 1, 0)
  assert.ok(points.at(-1).y > -47)
  for (let n = 0; n < 120; n++) body.solve(1 / 120, guide, points, 1, 0, -35)
  assert.ok(points.every((p) => Math.abs(p.y + 50) < 0.01))
})

test('directional Boost keeps the drill facing forward and the armor connected', () => {
  const g = new Game(8)
  g.mass = 900
  g.bodyScale = g.naturalSize
  g.world.rank = 10
  const m = g.m
  m.teleport(48, 16688)
  m.speed = m.vx = 133
  let bend = 0
  for (let n = 0; n < 440; n++) {
    const t = g.time
    g.step(1 / 120, {
      x: t < 0.9 ? 1 : t > 2.85 ? 0.95 : 0.82,
      y: t < 0.9 || t > 2.85 ? 0 : -0.77,
      boost: t >= 2.01 && t < 2.09,
    })
    assert.ok(m.points[1].x < m.x)
    const last = m.points.at(-1)
    if (m.landed) bend = Math.max(bend, m.y - last.y)
    for (let i = 1; i < m.points.length; i++) {
      const ratio = length(m.points, i) / (13 * g.size)
      assert.ok(ratio > 0.85 && ratio < 1.15)
    }
  }
  assert.ok(bend > 45)
})

test('teleport resets compression and zero-time preview populates every link', () => {
  const m = new Motion()
  const opts = { size: 1, speed: 1, segments: 12, turn: 1, stamina: 50, free: false }
  const step = (dt) => m.step(dt, { x: 1, y: 0, boost: false }, opts, () => false)
  m.teleport(0, -1)
  m.vy = 320
  step(1 / 120)
  assert.ok(length(m.points, 1) < 13)
  m.teleport(200, 100)
  step(0)
  assert.equal(m.points.length, 13)
  step(1 / 120)
  for (let i = 1; i <= 12; i++) assert.ok(Math.abs(length(m.points, i) - 13) < 0.001)
})
