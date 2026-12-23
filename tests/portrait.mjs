import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'

// Expose the run only on this private test server, never in the published bundle.
const server = await createServer({
  server: { host: '127.0.0.1', port: 4186, strictPort: true },
  plugins: [
    {
      name: 'portrait-fixture',
      transform(code, id) {
        if (id.endsWith('/src/main.ts')) return code + '\nwindow.currentRun=()=>g;'
      },
    },
  ],
})
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu'] })
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:4186/')
  await page.locator('#start').tap()
  await page.waitForFunction(async () => !!(await import('/src/atlas.ts')).sprite('leviathan'))
  await page.waitForTimeout(300)
  await page.screenshot({ path: '/tmp/dune-cells.png' })
  await page.evaluate(() => {
    const g = window.currentRun()
    for (let i = 0; i < 320; i++) g.step(1 / 120, { x: 1, y: 0, boost: false })
  })
  await page.waitForTimeout(100)
  await page.screenshot({ path: '/tmp/dune-bugs.png' })
  for (const [name, depth, mass] of [
    ['wildlife', 9, 3],
    ['angler', 4500, 145],
    ['magma', 5800, 145],
  ]) {
    await page.evaluate(
      async ([depth, mass]) => {
        const g = window.currentRun()
        const { World } = await import('/src/world.ts')
        g.world = new World(14)
        g.trails.clear()
        g.particles = []
        g.messageFor = 0
        g.mass = mass
        g.bodyScale = g.naturalSize
        g.m.teleport(depth < 100 ? 55 : 0, depth)
        g.time = 10
        g.world.rank = g.rank
        g.world.step(0, 0, depth, g.time, 0)
        const t = g.world.titan
        if (t) {
          t.x = 10
          t.y = depth + 240
          t.cooldown = 0
          g.encounterView = 1
        }
        g.m.camera.zoom = 1 / Math.sqrt(Math.max(0.86, g.size))
        g.m.step(
          0,
          { x: 1, y: 0, boost: false },
          { size: g.size, segments: g.segments, turn: 1, speed: 1, energy: 100, free: false, deep: true },
          () => false,
        )
      },
      [depth, mass],
    )
    await page.waitForTimeout(120)
    await page.screenshot({ path: '/tmp/dune-' + name + '.png' })
    if (depth > 1000) assert.match(await page.locator('#titan').innerText(), /3\/3/)
    else
      assert.ok(
        await page.evaluate(
          () => !window.currentRun().world.entities.some((e) => ['bug', 'grub', 'scout'].includes(e.kind)),
        ),
      )
  }
  await page.setViewportSize({ width: 320, height: 640 })
  await page.waitForTimeout(120)
  await page.screenshot({ path: '/tmp/dune-small.png' })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
