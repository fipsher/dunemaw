import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'

// Fixed camera shots of every stratum and all moving silhouettes without touching a player save.
const server = await createServer({ server: { host: '127.0.0.1', port: 4183, strictPort: true } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu'] })
try {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:4183/')
  await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts'),
      { stages } = await import('/src/growth.ts'),
      { layers } = await import('/src/depth.ts'),
      { drawEntity } = await import('/src/entities.ts'),
      { drawTerrain } = await import('/src/terrain.ts'),
      { drawWorm } = await import('/src/worm.ts'),
      { workLight, finishFrame } = await import('/src/lighting.ts')
    const cv = document.createElement('canvas')
    document.body.replaceChildren(cv)
    cv.width = 844
    cv.height = 390
    const c = cv.getContext('2d')
    window.shot = (index) => {
      const g = new Game(93),
        y = layers[index].depth + 225
      g.bodyScale = 1
      g.m.teleport(0, y)
      g.time = 1.27
      g.m.step(
        0,
        { x: 1, y: 0, boost: false },
        { size: 1, speed: 1, turn: 1, stamina: 50, free: false, deep: true, segments: 10 },
        () => false,
      )
      g.world.step(0, 0, y, 1, 0)
      c.setTransform(1, 0, 0, 1, 360, 195 - y)
      drawTerrain(c, g, -360, y - 195, 844, 390)
      workLight(c, g)
      for (const e of g.world.entities)
        if (Math.abs(e.y - y) < 225 && Math.abs(e.x) < 510) drawEntity(c, e, g.time)
      drawWorm(c, g.m.points, g.time, false, false, 1, '')
      finishFrame(c, g)
    }
    window.rig = (turn, boost) => {
      const g = new Game(31),
        m = g.m
      g.bodyScale = 1
      m.teleport(0, 4400)
      for (let i = 0; i < 100; i++) {
        const a = (turn * i) / 100
        const ignite = boost && i >= 50
        m.step(
          1 / 120,
          { x: Math.cos(a), y: Math.sin(a), boost: ignite },
          { size: 1, speed: 1, turn: 1, stamina: 50, free: false, deep: true, segments: 10 },
          () => false,
        )
        g.drive.step(1 / 120, m.speed, ignite, true)
        g.time += 1 / 120
      }
      const x = m.points[5].x,
        y = m.points[5].y
      c.setTransform(3, 0, 0, 3, 422 - x * 3, 195 - y * 3)
      drawTerrain(c, g, x - 141, y - 65, 282, 130)
      workLight(c, g)
      drawWorm(c, m.points, g.time, m.boosting, false, 1, '', 0, [], g.drive)
      finishFrame(c, g)
    }
    window.growth = () => {
      const g = new Game(93)
      c.setTransform(1, 0, 0, 1, 422, -4205)
      drawTerrain(c, g, -422, 4205, 844, 390)
      for (const [row, index] of [0, 2, 5].entries()) {
        g.mass = stages[index].mass
        g.bodyScale = g.naturalSize
        const y = 4275 + row * 120
        g.m.teleport(205, y)
        g.m.step(
          0,
          { x: 1, y: 0, boost: false },
          { size: g.size, segments: g.segments, turn: 1, speed: 1, stamina: 50, free: false, deep: true },
          () => false,
        )
        workLight(c, g)
        drawWorm(c, g.m.points, 1, false, false, g.size, '')
        c.fillStyle = '#edfffa'
        c.font = '800 20px "Barlow Condensed"'
        c.textAlign = 'left'
        c.fillText('SIZE ' + g.rank, -375, y - 5)
        c.fillStyle = '#84ffd0'
        c.fillText(stages[index].prey, -375, y + 20)
        const kind = ['bug', 'truck', 'factory'][row]
        drawEntity(c, { kind, x: 325, y, r: [10, 19, 38][row], tier: 3, phase: 0 }, 1)
      }
    }
    window.sheet = (t) => {
      c.resetTransform()
      c.fillStyle = '#665042'
      c.fillRect(0, 0, 844, 390)
      const kinds = ['goat', 'bird', 'bug', 'truck', 'tank', 'heli', 'train', 'mole']
      for (const [i, kind] of kinds.entries()) {
        c.save()
        c.translate(106 + (i % 4) * 210, i < 4 ? 110 : 301)
        c.scale(3, 3)
        drawEntity(
          c,
          {
            kind,
            x: 0,
            y: 0,
            phase: 1,
            vx: 46,
            hp: 3,
            r: { train: 21, tank: 20, heli: 19, mole: 28 }[kind] || 10,
          },
          t,
        )
        c.restore()
      }
    }
  })
  await page.waitForFunction(
    async () => {
      const { sprite, geologyArt, bedrockArt } = await import('/src/atlas.ts')
      return (
        geologyArt.naturalWidth &&
        bedrockArt.naturalWidth &&
        [
          'goat',
          'bird',
          'bug',
          'truck',
          'tank',
          'heli',
          'train',
          'mole',
          'factory',
          'guardian',
          'cutter',
          'jacket',
          'engine',
          'nozzle',
          'rock',
          'ore',
        ].every((k) => sprite(k))
      )
    },
    null,
    { timeout: 10000 },
  )
  await page.waitForTimeout(350)
  await page.evaluate(() => window.growth())
  await page.screenshot({ path: '/tmp/dune-growth.png' })
  for (let i = 1; i <= 8; i++) {
    await page.evaluate((i) => window.shot(i), i)
    await page.screenshot({ path: '/tmp/dune-depth-' + i + '.png' })
  }
  for (const [name, turn, boost] of [
    ['boost', -0.6, true],
    ['bend', 3.65, false],
  ]) {
    await page.evaluate(([turn, boost]) => window.rig(turn, boost), [turn, boost])
    await page.screenshot({ path: '/tmp/dune-rig-' + name + '.png' })
  }
  await page.evaluate(() => {
    for (let i = 0; i < 60; i++) window.sheet(i / 60)
  })
  await page.screenshot({ path: '/tmp/dune-sheet.png' })
  assert.deepEqual(errors, [])
  console.log('Rendered all 8 subsurface layers and 60 frames of creatures and vehicles')
} finally {
  await browser.close()
  await server.close()
}
