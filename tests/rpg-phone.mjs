import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const server = await createServer({ server: { host: '127.0.0.1', port: 4196, strictPort: true } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ isMobile: true, hasTouch: true })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  await p.goto('http://127.0.0.1:4196/')
  await p.evaluate(async () => {
    const { save } = await import('/src/game.ts')
    save.gear.inventory = Array.from({ length: 42 }, (_, j) => ({
      id: j + 1,
      slot: j % 8,
      level: j + 1,
      rarity: j % 6,
      tune: 100,
      set: -1,
      enhance: j % 3,
      name: 'Iron drive ' + (j + 1),
      affixes: ['crush'],
      unique: -1,
    }))
    save.gear.equipped = [1, 2, 3, 4, 5, 6, 7, 8]
  })
  await p.locator('#garage').tap()
  await p.locator('#equipment').tap()
  const tap = (key) => p.locator('[data-gear="' + key + '"]').tap({ timeout: 3000 })
  for (const [width, height] of [
    [360, 800],
    [390, 844],
    [430, 932],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(200)
    await p.screenshot({ path: '/tmp/gear-' + width + '.png' })
    assert.equal(await p.locator('.socketBar button').count(), 8)
    assert.ok(await p.locator('.rack-store').evaluate((e) => e.scrollWidth <= e.clientWidth + 1))
    await tap('item-42')
    await p.screenshot({ path: '/tmp/compare-' + width + '.png' })
    await tap('wear')
    assert.equal(await p.evaluate(async () => (await import('/src/game.ts')).save.gear.equipped[1]), 42)
    await tap('item-2')
    await tap('wear')
    await tap('socket-1')
    assert.equal(await p.locator('[role=dialog]').count(), 0)
    assert.equal(await p.locator('.bagGrid button').count(), 6)
    await tap('all')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
