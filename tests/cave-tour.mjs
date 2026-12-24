import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'

// Expose the run only on this private test server, never in the published bundle.
const server = await createServer({
  server: { host: '127.0.0.1', port: 4193, strictPort: true },
  plugins: [
    {
      name: 'cave-tour',
      transform(code, id) {
        if (id.endsWith('/src/main.ts'))
          return code + '\nwindow.currentRun=()=>g;window.refreshRun=()=>{render();hud()};'
      },
    },
  ],
})
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:4193/')
  await page.locator('#start').tap()
  await page.waitForFunction(async () => !!(await import('/src/atlas.ts')).sprite('centipede'))
  await page.waitForTimeout(300)
  await page.waitForFunction(
    () => performance.getEntriesByType('resource').filter((r) => r.name.includes('vaults')).length === 4,
  )
  for (const [name, y, rank] of [
    ['burrows', 420, 5],
    ['granite', 2400, 7],
    ['crystals', 4500, 8],
    ['warden', 6500, 9],
    ['ruins', 9900, 10],
    ['abyss', 18900, 11],
  ]) {
    await page.evaluate(
      async ([name, y, rank]) => {
        const g = window.currentRun()
        const { World } = await import('/src/world.ts')
        const { anchor } = await import('/src/discoveries.ts')
        const { galleryFloor, gallerySpan } = await import('/src/frontier.ts')
        g.world = new World(471)
        g.mass = 100 * (rank - 1)
        g.bodyScale = g.naturalSize
        g.layerIndex = (await import('/src/depth.ts')).layerAt(y)
        g.world.rank = rank
        g.time = 1
        let room
        for (let x = 1200; x <= 9200; x += 800) {
          g.world.step(0, x, y, 1, 0)
          room = g.world.rooms.find(
            (e) =>
              Math.abs(galleryFloor(e) - y) < 180 &&
              gallerySpan(e) > 48 &&
              e.chamber.scene < 24 &&
              (name !== 'warden' || e.chamber.site === 'warden'),
          )
          if (room) break
        }
        if (!room) throw Error('Missing ' + name)
        const p = anchor(room)
        g.m.teleport(p.x - p.span * 0.52, p.y)
        g.m.camera.zoom = 1
        g.discoveries.strike = undefined
        g.world.titan = undefined
        g.discoveries.step(g)
        window.refreshRun()
      },
      [name, y, rank],
    )
    await page.waitForTimeout(180)
    await page.screenshot({ path: '/tmp/rooms-' + name + '.png' })
    if (name === 'warden') {
      await page.keyboard.press('2')
      await page.waitForSelector('#quarry3d')
      await page.waitForTimeout(700)
      await page.screenshot({ path: '/tmp/rooms-warden3d.png' })
      await page.keyboard.press('1')
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
