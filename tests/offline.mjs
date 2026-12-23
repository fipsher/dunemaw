import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const server = await preview({ preview: { host: '127.0.0.1', port: 4178, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu'] })
try {
  const p = await browser.newPage({ viewport: { width: 812, height: 375 }, hasTouch: true })
  const failures = []
  p.on('pageerror', (e) => failures.push(e.message))
  await p.goto('http://127.0.0.1:4178/')
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 10000 })
  await p.context().setOffline(true)
  await p.reload()
  await p.locator('#start').tap({ timeout: 3000 })
  await p.keyboard.down('ArrowUp')
  await p.waitForTimeout(500)
  await p.keyboard.up('ArrowUp')
  await p.locator('#pause').tap({ timeout: 3000 })
  await p.locator('#quit').tap()
  await p.reload()
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('dunemaw.v2')).runs), 1)
  assert.deepEqual(failures, [])
  console.log('Offline launch and persistence passed')
} finally {
  await browser.close()
  server.httpServer.close()
}
