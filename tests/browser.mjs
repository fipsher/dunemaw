import { chromium } from 'playwright'
import assert from 'node:assert/strict'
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
  await p.goto(process.env.URL || 'http://127.0.0.1:8080/')
  await p.evaluate(() => {
    localStorage.setItem('dunemaw', JSON.stringify({ gems: 9, best: 3570, levels: [1, 0, 0] }))
  })
  await p.reload()
  await snap('home')
  await tap('#garage')
  await snap('garage')
  await tap('[data-part="1"]')
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('dunemaw.v2')).gems), 4)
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
  await tap('#motion')
  await tap('#back')
  await tap('#resume')
  await tap('#pause')
  await tap('#quit')
  await snap('end')
  await tap('#home')
  await p.setViewportSize({ width: 390, height: 844 })
  await snap('phone')
  await tap('#start')
  await snap('portrait')
  await p.setViewportSize({ width: 1366, height: 768 })
  await snap('large')
  assert.deepEqual(errors, [])
  console.log('Browser smoke test passed')
} finally {
  await browser.close()
}
