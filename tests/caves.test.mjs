import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, save } from '../src/game.ts'
import { World } from '../src/world.ts'
import { center } from '../src/layout.ts'
import { anchor } from '../src/discoveries.ts'
import { galleryFloor, gallerySpan } from '../src/frontier.ts'
import { layerAt } from '../src/depth.ts'
import { linkFloor } from '../src/chambers.ts'

test('different seeds change the launch sequence and ordinary galleries avoid repeated paintings', () => {
  const launches = new Set(),
    art = new Set(),
    sites = new Set(),
    shapes = new Set()
  let comparisons = 0,
    repeats = 0,
    branches = 0
  for (let seed = 1; seed <= 12; seed++) {
    const w = new World(seed)
    launches.add(
      w.rooms
        .filter((e) => center(e) > 0 && center(e) < 800)
        .map((e) => e.chamber.scene)
        .join(','),
    )
    for (const row of [0, 2, 4, 6, 8, 14, 24]) {
      w.step(0, 400, row * 720 + 360, 0, 0)
      const bands = new Map()
      for (const e of w.rooms) {
        const { height, scene, site } = e.chamber
        const y = galleryFloor(e)
        if (Math.floor(y / 720) !== row) continue
        art.add(scene)
        shapes.add(height)
        if (site) sites.add(site)
        const lane = row === 0 ? [195, 268, 365, 520, 610, 720].findIndex((n) => y < n) : Math.floor(y / 240)
        if (!bands.has(lane)) bands.set(lane, [])
        bands.get(lane).push(e)
      }
      for (const rooms of bands.values()) {
        rooms.sort((a, b) => center(a) - center(b))
        for (let i = 1; i < rooms.length; i++) {
          if (center(rooms[i]) - center(rooms[i - 1]) > 800) continue
          comparisons++
          if (rooms[i].chamber.scene === rooms[i - 1].chamber.scene) repeats++
        }
      }
      const starts = new Set()
      for (const link of w.links) {
        const k = link.x + ':' + (link.y + link.r).toFixed(2)
        if (starts.has(k)) branches++
        starts.add(k)
      }
    }
  }
  assert.equal(launches.size, 12)
  assert.equal(art.size, 28)
  assert.equal(sites.size, 7)
  assert.ok(comparisons > 3000 && repeats / comparisons < 0.01, JSON.stringify({ comparisons, repeats }))
  assert.ok(shapes.size >= 6 && branches > 5)
})

test('height-aware chambers keep a rock margin and links use the painted slope', () => {
  const w = new World(14)
  for (const depth of [390, 2600, 4600, 6400, 13800, 16800]) {
    w.step(0, 3500, depth, 0, 0)
    const rooms = [...new Map(w.galleries.map((e) => [e.colony ?? e.lane ?? e, e])).values()].sort(
      (a, b) => galleryFloor(a) - galleryFloor(b),
    )
    for (const [i, a] of rooms.entries())
      for (const b of rooms.slice(i + 1)) {
        if (Math.abs(center(a) - center(b)) > gallerySpan(a) + gallerySpan(b)) continue
        const gap = galleryFloor(b) - galleryFloor(a)
        assert.ok(
          gap >
            0.21 * gallerySpan(a) * (a.chamber?.height ?? 1) +
              0.58 * gallerySpan(b) * (b.chamber?.height ?? 1),
        )
      }
    for (const l of w.links) {
      const x = l.x + l.dx / 2,
        y = l.y + l.dy / 2
      assert.ok(Math.abs(linkFloor(l, x, y, 0.1) - y - l.r) < 1e-8)
      assert.equal(linkFloor(l, x, y + l.r + 1, 0.1), undefined)
      assert.equal(linkFloor(l, x, y, 3), undefined)
    }
  }
})

function visit(kind) {
  const g = new Game(104)
  g.mass = 800
  g.bodyScale = g.naturalSize
  const w = g.world
  w.rank = 9
  for (const y of [420, 2450, 4550, 6100, 10000]) {
    for (let x = 400; x <= 5200; x += 800) {
      w.step(0, x, y, 0, 0)
      const e = w.rooms.find((e) => e.chamber.site === kind && gallerySpan(e) > 40)
      if (!e) continue
      const p = anchor(e)
      g.layerIndex = layerAt(p.y)
      g.m.teleport(p.x, p.y)
      g.m.vx = g.m.vy = g.m.speed = 0
      return { g, w, e, p }
    }
  }
  assert.fail('No ' + kind)
}

test('healing is saved until needed, then exhausted even after terrain eviction', () => {
  const { g, w, e, p } = visit('spring')
  const id = e.chamber.id
  g.discoveries.step(g)
  assert.ok(!g.discoveries.spent.has(id))
  g.health = 1
  g.discoveries.step(g)
  assert.equal(g.health, 2)
  w.step(0, 19000, p.y, 5, 0)
  w.step(0, p.x, p.y, 10, 0)
  const back = w.rooms.find((r) => r.chamber.id === id)
  assert.ok(back !== e)
  assert.deepEqual(back.chamber, e.chamber)
  g.discoveries.step(g)
  assert.equal(g.health, 2)
})

test('a seam needs boost, a buried cache responds to Pulse and a rig repairs an empty plate', () => {
  const { g } = visit('vein')
  g.discoveries.step(g)
  assert.equal(g.gems, 0)
  g.m.boosting = true
  g.discoveries.step(g)
  g.discoveries.step(g)
  assert.equal(g.gems, 3)
  const { g: b } = visit('vault')
  b.discoveries.pulse(b, 1)
  b.discoveries.pulse(b, 1)
  assert.equal(b.credits, 15)
  const { g: c } = visit('rig')
  c.maxArmor = 1
  c.energy = 10
  c.discoveries.step(c)
  assert.equal(c.armor, 1)
  assert.equal(c.energy, 40)
})

test('the Vault Warden locks a dodgeable target and drops loot once after repeated normal bites', () => {
  const { g, e, p } = visit('warden')
  const before = save.crates.length
  g.discoveries.step(g)
  const hit = g.discoveries.strike
  assert.ok(hit.until > 1)
  g.m.teleport(p.x + hit.r + 10, p.y)
  g.time = hit.until
  g.discoveries.step(g)
  assert.equal(g.health, 3)
  g.m.teleport(p.x, p.y)
  for (let i = 0; i < 20 && !g.discoveries.spent.has(e.chamber.id); i++) {
    g.time += 0.41
    g.discoveries.step(g)
    const hp = g.discoveries.hits.get(e.chamber.id)
    g.discoveries.step(g)
    assert.equal(g.discoveries.hits.get(e.chamber.id), hp)
  }
  assert.equal(g.gems, 6)
  assert.ok(g.discoveries.spent.has(e.chamber.id))
  assert.equal(save.crates.length, before + 1)
})

test('a cave-in breaks real roof sections and a nest strike can be interrupted', () => {
  const { g, w, e } = visit('fault')
  g.discoveries.step(g)
  assert.ok(w.damage.get(e).falls[2] > 0)
  g.time = g.discoveries.strike.until
  g.discoveries.step(g)
  assert.equal(g.health, 2)
  const { g: b } = visit('brood')
  b.discoveries.step(b)
  assert.equal(b.discoveries.strike.kind, 'brood')
  b.discoveries.pulse(b, 1)
  assert.equal(b.discoveries.strike, undefined)
  b.m.boosting = true
  b.discoveries.step(b)
  assert.equal(b.gems, 2)
})
test('fitted opening rooms vary in both dimensions and a floor pass reaches healing and treasure', () => {
  let pickups = 0
  const heights = [],
    widths = []
  for (let seed = 1; seed <= 20; seed++) {
    const g = new Game(seed)
    for (const [row, size] of [
      [0, 0.12],
      [2, 0.25],
      [6, 0.56],
      [14, 1.28],
    ]) {
      g.bodyScale = size
      g.world.step(0, 400, row * 720 + 360, 0, 0)
      for (const e of g.world.rooms) {
        if (center(e) < 0 || center(e) >= 800 || Math.floor(galleryFloor(e) / 720) !== row) continue
        if (row === 0) {
          heights.push(gallerySpan(e) * e.chamber.height)
          widths.push(gallerySpan(e))
        }
        if (!['spring', 'vault'].includes(e.chamber.site)) continue
        g.layerIndex = layerAt(galleryFloor(e))
        g.health = 1
        g.m.teleport(center(e), galleryFloor(e) - 15 * g.size)
        g.discoveries.step(g)
        assert.ok(g.discoveries.spent.has(e.chamber.id), e.chamber.id)
        pickups++
      }
    }
  }
  for (const values of [heights, widths]) {
    values.sort((a, b) => a - b)
    assert.ok(values[Math.floor(values.length * 0.9)] > 2 * values[Math.floor(values.length * 0.1)])
  }
  assert.ok(pickups > 60)
})
