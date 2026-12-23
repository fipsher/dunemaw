import { chromium } from 'playwright'
import { createServer } from 'vite'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const server = await createServer({ server: { host: '127.0.0.1', port: 4188, strictPort: true } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu'] })
try {
  const p = await browser.newPage({ viewport: { width: 720, height: 1440 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto('http://127.0.0.1:4188/')
  await p.evaluate(async () => {
    const { drawEntity } = await import('/src/entities.ts')
    const { sprite } = await import('/src/atlas.ts')
    const cv = document.createElement('canvas')
    cv.width = 720
    cv.height = 1440
    const c = cv.getContext('2d')
    const rows = [
      ['grub', 2, 38, 7],
      ['bug', 3, 30, 8],
      ['scorpion', 4, 7, 26],
      ['scorpion', 5, 6.6, 25],
      ['scorpion', 6, 6, 30],
      ['goat', 6, 5.3, 36],
      ['boar', 6, 4, 36],
      ['crab', 7, 3, 44],
      ['rhino', 9, 2, 68],
    ]
    const actors = rows.map(([kind, stage], i) => ({
      kind,
      stage,
      form: i % 4,
      phase: i * 0.7,
      x: 0,
      y: 0,
      vx: 0,
      size: 1,
      r: 10,
    }))
    window.ready = () => !!(sprite('bug') && sprite('scorpion') && sprite('goat'))
    window.frame = (n) => {
      const t = n / 30
      c.fillStyle = '#11191e'
      c.fillRect(0, 0, 720, 1440)
      rows.forEach(([kind, stage, s, speed], i) => {
        const e = actors[i]
        const y = 80 + i * 160
        const v = speed * (0.5 - 0.5 * Math.cos((t * Math.PI) / 2))
        e.x += v / 30
        e.vx = v
        const x = 195 + e.x * s * 0.5
        c.fillStyle = i % 2 ? '#30272a' : '#342b26'
        c.fillRect(0, y - 79, 720, 158)
        const floor = y + (i >= 2 ? s * [0, 0, 10, 10, 10, 11.2, 14, 19, 30][i] : 62)
        if (i >= 2) {
          c.fillStyle = '#805b3b'
          c.fillRect(0, floor, 720, 2)
          for (let dx = -(e.x * s * 0.5) % 40; dx < 720; dx += 40) c.fillRect(dx, floor + 3, 4, 2)
        }
        c.fillStyle = '#d2bda5'
        c.font = 'bold 17px sans-serif'
        c.fillText(
          ['Larva', 'Beetle', 'Jerboa', 'Lizard', 'Stinger', 'Ibex', 'Boar', 'Crab', 'Rhino'][i],
          14,
          y - 54,
        )
        c.save()
        c.translate(x, y)
        c.scale(s, s)
        c.translate(-e.x, 0)
        drawEntity(c, e, t + 1)
        c.restore()
      })
      return cv.toDataURL('image/png').split(',')[1]
    }
  })
  await p.waitForFunction(() => window.ready())
  for (let n = 0; n < 120; n++) {
    const png = Buffer.from(await p.evaluate((n) => window.frame(n), n), 'base64')
    if (process.env.FRAMES || n === 4 || n === 55 || n === 59)
      await writeFile('/tmp/dunegait-' + n + '.png', png)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
