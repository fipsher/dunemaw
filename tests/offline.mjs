import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
let release = 'old'
const html = await readFile('dist/index.html', 'utf8')
const sw = await readFile('dist/sw.js', 'utf8')
const server = await preview({
  plugins: [
    {
      name: 'simulate-release',
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          const path = req.url.split('?')[0]
          if (path === '/version.json') {
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ build: release === 'old' ? '11' : '12' }))
          } else if (path === '/sw.js') {
            res.setHeader('Content-Type', 'application/javascript')
            res.end(sw.replace('dunemaw-', 'dunemaw-' + release + '-'))
          } else if (path === '/' || path === '/index.html') {
            res.setHeader('Content-Type', 'text/html')
            res.setHeader('Cache-Control', 'max-age=3600')
            res.end(
              html
                .replace(/data-build="[^"]+"/, release === 'old' ? 'data-build="11"' : 'data-build="12"')
                .replace('<html ', '<html data-release="' + release + '" '),
            )
          } else if (path === '/icon.svg' && release === 'broken') {
            res.statusCode = 503
            res.end()
          } else next()
        })
      },
    },
  ],
  preview: { host: '127.0.0.1', port: 4178, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu'] })
try {
  const p = await browser.newPage({ viewport: { width: 812, height: 375 }, hasTouch: true })
  const failures = []
  p.on('pageerror', (e) => failures.push(e.message))
  await p.goto('http://127.0.0.1:4178/')
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 10000 })
  const badge = p.locator('#buildBadge')
  await badge.getByText('Latest').waitFor({ timeout: 4000 })
  assert.equal(await badge.locator('b').textContent(), 'Build 11')
  await p.context().setOffline(true)
  await p.reload()
  await badge.getByText('Offline').waitFor({ timeout: 4000 })
  await p.evaluate(async () => {
    for (const name of [
      'geology',
      'bedrock',
      'centipede',
      'fleet',
      'fauna',
      'borers',
      'horizon',
      'crusher',
      'frontier',
    ]) {
      const img = new Image()
      img.src = './art/' + name + '.webp'
      await img.decode()
    }
  })
  await p.locator('#start').tap({ timeout: 3000 })
  await p.keyboard.down('ArrowUp')
  await p.waitForTimeout(500)
  await p.keyboard.up('ArrowUp')
  await p.locator('#pause').tap({ timeout: 3000 })
  await p.locator('#quit').tap()
  await p.reload()
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('dunemaw.v3')).runs), 1)
  const save = () => p.evaluate(() => localStorage.getItem('dunemaw.v3'))
  const before = await save()
  const tap = () => p.locator('#forceUpdate').tap({ timeout: 3000 })
  assert.equal(await p.locator('html').getAttribute('data-release'), 'old')
  release = 'new'
  await p.context().setOffline(false)
  await badge.getByText('Update available').waitFor({ timeout: 4000 })
  assert.equal(await badge.locator('b').textContent(), 'Build 11')
  await p.context().setOffline(true)
  await tap()
  await p.waitForSelector('[role=alert]', { timeout: 8000 })
  await p.context().setOffline(false)
  release = 'broken'
  await tap()
  await p.waitForSelector('[role=alert]', { timeout: 8000 })
  assert.equal(await save(), before)
  release = 'new'
  await tap()
  await p.waitForSelector('html[data-release=new] #start', { timeout: 10000 })
  assert.equal(await save(), before)
  await badge.getByText('Latest').waitFor({ timeout: 4000 })
  assert.equal(await badge.locator('b').textContent(), 'Build 12')
  await p.context().setOffline(true)
  await p.reload()
  await p.waitForSelector('html[data-release=new] #start', { timeout: 5000 })
  assert.equal(await save(), before)
  assert.deepEqual(failures, [])
  console.log('Offline launch, failed update, retry and save persistence passed')
} finally {
  await browser.close()
  server.httpServer.close()
}
