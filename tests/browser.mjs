import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const server = process.env.URL
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 4179, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu'] })
try {
  const p = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  const tap = async (sel) => p.locator(sel).first().tap({ timeout: 3000 })
  const snap = async (n) => {
    await p.waitForTimeout(300)
    await p.screenshot({ path: '/tmp/crusher-' + n + '.png' })
  }
  await p.goto(process.env.URL || 'http://127.0.0.1:4179/')
  await p.evaluate(() => {
    localStorage.setItem('dunemaw.v2', JSON.stringify({ gems: 9, best: 3570, levels: [1, 0, 0] }))
  })
  await p.reload()
  await p.locator('#buildBadge').getByText('Latest').waitFor({ timeout: 10000 })
  console.log(await p.locator('#buildBadge b').textContent())
  await snap('home')
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 })
  await tap('#forceUpdate')
  await p.getByText('Update complete', { exact: true }).waitFor({ timeout: 50000 })
  await tap('#garage')
  await snap('garage')
  await tap('#talents')
  await snap('talents')
  await tap('[data-node="D1"]')
  await tap('[data-do="plus"]')
  await tap('[data-do="save"]')
  await tap('[data-do="back"]')
  const profile = () => p.evaluate(() => JSON.parse(localStorage.getItem('dunemaw.v3')))
  assert.equal((await profile()).builds[0].ranks.D1, 1)
  assert.equal((await profile()).levels[9], 1)
  await p.evaluate(() => {
    let s = JSON.parse(localStorage.getItem('dunemaw.v3'))
    s.credits = 500
    s.crates = [[{ slot: 0, level: 5, rarity: 2, unique: -1, set: -1, tune: 100, affixes: ['crush'] }]]
    localStorage.setItem('dunemaw.v3', JSON.stringify(s))
  })
  await p.reload()
  await tap('#garage')
  await tap('#upgrades')
  await snap('upgrades')
  await tap('[data-part="1"]')
  assert.equal((await profile()).credits, 490)
  await tap('#toGarage')
  await tap('#crates')
  await tap('[data-loot="0"]')
  await tap('#equipment')
  await tap('[data-gear="item-1"]')
  await tap('[data-gear=wear]')
  assert.equal((await profile()).gear.equipped[0], 1)
  assert.equal((await profile()).crates.length, 0)
  await snap('equipment')
  await tap('[data-gear=exit]')
  await tap('#stations')
  await snap('stations')
  await tap('#toGarage')
  await tap('#back')
  await tap('#start')
  await snap('ready')
  const session = await p.context().newCDPSession(p)
  const touch = async (type, ...touchPoints) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints })
  const pt = (x, y, id = 0) => ({ x, y, id })
  const a = pt(85, 300),
    b = pt(135, 288),
    d = pt(775, 333, 1)
  await touch('touchStart', a)
  await touch('touchMove', b)
  await touch('touchStart', b, d)
  await p.waitForTimeout(210)
  await touch('touchEnd')
  await snap('run')
  for (let i = 0; i < 20; i++) {
    if (await p.locator('.pick').count()) break
    await p.waitForTimeout(100)
  }
  if (await p.locator('.pick').count()) {
    await snap('draft')
    await tap('.pick')
  }
  await tap('#pause')
  await tap('#settings')
  await tap('#sound')
  assert.equal((await profile()).sound, false)
  await tap('#sound')
  assert.equal((await profile()).sound, true)
  await tap('#motion')
  await tap('#back')
  await tap('#resume')
  await tap('#pause')
  await tap('#quit')
  await snap('end')
  await tap('#home')
  await p.setViewportSize({ width: 390, height: 844 })
  await snap('phone')
  await tap('#garage')
  await snap('phoneGarage')
  await tap('#talents')
  await snap('phoneTalents')
  await tap('[data-do=back]')
  await tap('#back')
  await tap('#start')
  await snap('portrait')
  await p.setViewportSize({ width: 1366, height: 768 })
  await snap('large')
  assert.deepEqual(errors, [])
  console.log('Browser smoke test passed')
} finally {
  await browser.close()
  server?.httpServer.close()
}
