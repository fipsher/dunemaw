// Run with node tests/profile.mjs. Measure CPU submission, not GPU completion.
// Instrument the dev server only so production frames never pay for timers.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({
  server: { host: '127.0.0.1' },
  plugins: [
    {
      name: 'profile-render',
      enforce: 'pre',
      transform(code, id) {
        if (!id.endsWith('/src/main.ts')) return
        return code
          .replace('crypto.getRandomValues(new Uint32Array(1))[0]', '82371')
          .replace(
            'function paint(c: CanvasRenderingContext2D, three?: Quarry) {',
            'function paint(c: CanvasRenderingContext2D, three?: Quarry) { const start = performance.now()',
          )
          .replace(
            '  drawTerrain(c, g, x, y, w, h, !!three)',
            `
          drawTerrain(c, g, x, y, w, h, !!three)
          const terrainMs = performance.now() - start`,
          )
          .replace(
            /(function paint\([^)]*\) \{[\s\S]*?)\n\}/,
            '$1\n window.framesDrawn.push([terrainMs, performance.now() - start])\n}',
          )
      },
    },
  ],
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  await server.listen()
  const page = await browser.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    window.framesDrawn = []
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.click('#start')
  await page.waitForTimeout(1000)
  async function sample(ms) {
    await page.evaluate(() => {
      window.framesDrawn.length = 0
    })
    await page.waitForTimeout(ms)
    return page.evaluate(() => window.framesDrawn)
  }
  const idle = await sample(1800)
  console.log('Idle draws in 1.8 s', idle.length)
  await page.keyboard.down('ArrowDown')
  const frames = await sample(3000)
  assert.deepEqual(errors, [])
  assert.ok(frames.length && frames.every((frame) => frame.every(Number.isFinite)))
  console.log('Active draws in 3 s', frames.length)
  for (const [i, label] of ['Setup + terrain', 'Total render'].entries()) {
    const times = frames.map((frame) => frame[i]).sort((a, b) => a - b)
    const mean = times.reduce((a, b) => a + b, 0) / times.length
    console.log(
      label,
      'mean ms',
      mean.toFixed(3),
      'p95 ms',
      times[Math.floor(times.length * 0.95)].toFixed(3),
    )
  }
} finally {
  await browser.close()
  await server.close()
}
