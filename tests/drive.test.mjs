import test from 'node:test'
import assert from 'node:assert/strict'
import { stageFor } from '../src/growth.ts'
import { Drive } from '../src/drive.ts'
import { Game } from '../src/game.ts'
const dt = 1 / 120
function step(d, n, boost = false) {
  for (let i = 0; i < n; i++) d.step(dt, boost ? 275 : 155, boost, true)
}
test('rotor winds up and coasts down without a phase jump', () => {
  const d = new Drive()
  step(d, 120)
  const rpm = d.rpm,
    phase = d.spin
  step(d, 1, true)
  assert.ok(d.rpm > rpm && d.rpm < rpm + 10)
  assert.ok(Math.abs(d.spin - phase) < 0.15)
  step(d, 70, true)
  const peak = d.rpm
  step(d, 1)
  assert.ok(d.rpm > rpm && d.rpm < peak)
  step(d, 200)
  assert.ok(Math.abs(d.rpm - rpm) < 1)
  assert.ok(d.pressure < 0.001)
})
test('impacts transfer from head to couplers, suppress repeated hits, and settle', () => {
  const d = new Drive()
  d.strike(1, Math.PI / 2)
  d.strike(0.5, 0)
  assert.equal(d.impact, 1)
  step(d, 2)
  assert.ok(d.recoilY > 1 && Math.abs(d.recoilX) < 0.01)
  assert.ok(Math.abs(d.offset(0)) > Math.abs(d.offset(5)))
  step(d, 15)
  assert.ok(Math.abs(d.offset(5)) > Math.abs(d.offset(0)))
  step(d, 180)
  assert.ok(Math.abs(d.recoilY) < 0.001 && Math.abs(d.offset(5)) < 0.001)
})
test('direct impacts load the drill, distant blast kills do not alter handling', () => {
  const g = new Game(1)
  g.mass = stageFor(8).mass
  const truck = g.world.entities.find((e) => e.kind === 'truck')
  const points = structuredClone(g.m.points)
  g.hit(truck, 100, 1)
  assert.ok(truck.dead)
  assert.equal(g.drive.impact, 0)
  g.hit({ ...truck, dead: false, id: 'contact', hp: 1 }, 100)
  assert.equal(g.drive.impact, 1)
  assert.deepEqual(g.m.points, points)
})
test('a fast dive drives more suspension travel than a gentle landing', () => {
  function land(speed) {
    const g = new Game(123)
    g.m.teleport(0, -0.2)
    g.m.vy = speed
    g.m.vx = 0
    g.m.angle = Math.PI / 2
    for (let i = 0; i < 3; i++) g.step(dt, { x: 0, y: 0, boost: false })
    return g.drive
  }
  const hard = land(220),
    gentle = land(60)
  assert.ok(gentle.recoilY > 0)
  assert.ok(hard.recoilY > gentle.recoilY * 2)
})
