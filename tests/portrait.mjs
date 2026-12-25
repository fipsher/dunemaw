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
        if (id.endsWith('/src/main.ts'))
          return code + '\nwindow.currentRun=()=>g;window.refreshRun=()=>{render();hud()};'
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
  await page.waitForFunction(async () => !!(await import('/src/atlas.ts')).sprite('centipede'))
  await page.waitForTimeout(300)
  assert.equal(await page.locator('#num1').innerText(), '50')
  assert.equal(await page.locator('#num2').innerText(), '0')
  assert.equal(await page.locator('#pulse').getAttribute('aria-disabled'), 'true')
  await page.screenshot({ path: '/tmp/dune-cells.png' })
  for (const [w, h] of [
    [360, 800],
    [390, 844],
    [844, 390],
  ]) {
    await page.setViewportSize({ width: w, height: h })
    const layout = await page.evaluate(() => {
      const bounds = (id) => document.querySelector(id).getBoundingClientRect()
      const stick = bounds('#stick'),
        boost = bounds('#boost'),
        pulse = bounds('#pulse')
      return {
        separate: stick.right < Math.min(boost.left, pulse.left),
        hearts: document.querySelectorAll('#life .heart.full').length,
        bars: [0, 1, 2].map(
          (n) => document.querySelector('#bar' + n).parentElement.getBoundingClientRect().width,
        ),
        status: bounds('.status').width,
        inside: [stick, boost, pulse, bounds('#pause'), bounds('.telemetry')].every(
          (b) => b.left >= 0 && b.top >= 0 && b.bottom <= innerHeight + 1 && b.right <= innerWidth + 1,
        ),
      }
    })
    assert.ok(
      layout.hearts === 3 &&
        layout.inside &&
        layout.separate &&
        layout.status > 80 &&
        layout.bars.every((n) => n > 20),
      JSON.stringify(layout),
    )
  }
  await page.setViewportSize({ width: 390, height: 844 })
  assert.equal(await page.locator('#size').innerText(), 'SIZE 1')
  assert.equal(await page.locator('#phase').innerText(), 'EARLY')
  await page.evaluate(() => {
    const g = window.currentRun()
    g.maxHealth = 5
    g.health = 0.5
    g.maxArmor = 3
    g.armor = 1.5
    window.refreshRun()
  })
  assert.equal(await page.locator('#life .heart.half').count(), 1)
  assert.equal(await page.locator('#life .plate.half').count(), 1)
  await page.screenshot({ path: '/tmp/dune-plates.png' })
  await page.evaluate(() => {
    const g = window.currentRun()
    g.maxHealth = g.health = 3
    g.armor = g.maxArmor = 0
    window.refreshRun()
  })
  await page.evaluate(() => {
    const g = window.currentRun()
    for (let i = 0; i < 320; i++) g.step(1 / 120, { x: 1, y: 0, boost: false })
  })
  await page.evaluate(() => window.refreshRun())
  await page.waitForTimeout(100)
  await page.screenshot({ path: '/tmp/dune-bugs.png' })
  for (const [name, depth, mass] of [
    ['rodents', 39, 350],
    ['lizards', 39, 450],
    ['wildlife', 9, 500],
    ['stonebreaker', 4500, 1000],
    ['magma', 5800, 1100],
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
        if (g.rank < 6) g.world.nest(depth)
        g.world.step(0, 0, depth, g.time, 0)
        if (g.rank === 6) {
          const goat = g.world.entities.find((e) => e.kind === 'goat' && !e.dead)
          if (!goat) throw new Error('No live goat in quarry')
          g.m.teleport(goat.x - 27, depth)
        }
        const t = g.world.titan
        if (t) {
          t.x = 10
          t.y = depth + 240
          g.tracks.active.set(t, {
            width: 90,
            marks: [
              { x: 570, y: t.y, time: g.time - 0.75 },
              { x: t.x, y: t.y, time: g.time },
            ],
          })
          t.cooldown = 0
          g.encounterView = 1
        }
        g.m.camera.zoom = 1 / Math.sqrt(Math.max(0.86, g.size))
        g.m.step(
          0,
          { x: 1, y: 0, boost: false },
          { size: g.size, segments: g.segments, turn: 1, speed: 1, stamina: 50, free: false, deep: true },
          () => false,
        )
      },
      [depth, mass],
    )
    await page.evaluate(() => window.refreshRun())
    await page.waitForTimeout(120)
    await page.screenshot({ path: '/tmp/dune-' + name + '.png' })
    if (depth > 1000) assert.match(await page.locator('#titan').innerText(), /Bite the core|HP/i)
    else if (name === 'wildlife')
      assert.ok(
        await page.evaluate(
          () => !window.currentRun().world.entities.some((e) => ['bug', 'grub', 'cell'].includes(e.kind)),
        ),
      )
  }
  await page.evaluate(() => {
    const g = window.currentRun()
    g.mass = 2300
    g.bodyScale = g.naturalSize
    g.world.titan = undefined
    g.world.entities = []
  })
  await page.evaluate(() => window.refreshRun())
  await page.waitForFunction(() => document.querySelector('#size')?.textContent === 'SIZE 24')
  assert.match(await page.locator('#nextPrey').innerText(), /HUNT · S24/i)
  await page.evaluate(() => {
    const g = window.currentRun()
    g.mass = 200
    g.territory.pursuit = 23
    g.territory.level = 100
    g.world.entities = [
      {
        id: 'guardian:3',
        stage: 6,
        kind: 'mole',
        boss: 'Granite Warden',
        guardian: 3,
        x: g.m.x + 750,
        y: g.m.y,
        r: 30,
        hp: 3,
      },
    ]
  })
  await page.evaluate(() => window.refreshRun())
  await page.waitForFunction(() => document.querySelector('#titan')?.textContent.includes('Escape'))
  assert.match(await page.locator('#titan').innerText(), /23s/i)
  assert.equal(await page.locator('#disturbance').innerText(), '100%')
  await page.evaluate(() => {
    const g = window.currentRun(),
      enemy = g.world.entities[0]
    enemy.x = g.m.x + 72
    enemy.vx = enemy.vy = 0
    enemy.windupUntil = g.time + 0.4
  })
  await page.evaluate(() => window.refreshRun())
  await page.waitForFunction(() => document.querySelector('#titan')?.textContent.includes('Shockwave'))
  await page.screenshot({ path: '/tmp/dune-shockwave.png' })
  // Real movement and carving through solid granite, without a camera fixture.
  await page.evaluate(async () => {
    const g = window.currentRun()
    const { World } = await import('/src/world.ts')
    g.time = 0
    g.territory.pursuit = 0
    g.territory.level = 0
    g.mass = 700
    g.bodyScale = g.naturalSize
    g.encounterView = 0
    g.layerIndex = 3
    g.stats.drill = 120
    g.world = new World(14)
    g.m.teleport(-260, 2450)
    g.lastX = g.m.x
    g.lastY = g.m.y
    g.trails.clear()
    for (let i = 0; i < 260; i++) g.step(1 / 120, { x: 1, y: 0.7 * Math.sin(i / 41), boost: false })
    if (!g.trails.size) throw new Error('No tunnel carved through granite')
  })
  await page.evaluate(() => window.refreshRun())
  await page.waitForTimeout(140)
  await page.screenshot({ path: '/tmp/dune-bore.png' })
  await page.setViewportSize({ width: 320, height: 640 })
  await page.waitForTimeout(120)
  await page.screenshot({ path: '/tmp/dune-small.png' })
  // Check a real transition with the crystal event already running.
  await page.reload()
  await page.locator('#start').tap()
  await page.evaluate(() => {
    const g = window.currentRun()
    while (g.rank === 1 && g.time < 42 && g.health > 0 && !g.draft.length)
      g.step(1 / 120, { x: 1, y: 0, boost: false })
    if (!g.world.event) throw new Error('Crystal event missing at growth')
  })
  await page.keyboard.press('ArrowRight')
  await page.evaluate(() => window.refreshRun())
  await page.waitForFunction(() => document.querySelector('#size').textContent === 'SIZE 2', null, {
    timeout: 3000,
  })
  assert.match(await page.locator('#nextPrey').innerText(), /eat larvae/i)
  assert.doesNotMatch(await page.locator('#event').textContent(), /[0-9]+ m/)
  assert.match(await page.locator('#callout').innerText(), /size 2.*8 segments/i)
  assert.ok(
    await page.evaluate(async () => {
      const { huntingView } = await import('/src/view.ts')
      const g = window.currentRun()
      const { x, y, w, h } = huntingView(g, innerWidth, innerHeight)
      return g.world.entities.some(
        (e) =>
          !e.dead && e.stage === 2 && e.kind === 'grub' && e.x > x && e.x < x + w && e.y > y && e.y < y + h,
      )
    }),
  )
  await page.screenshot({ path: '/tmp/dune-hunt-guide.png' })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
