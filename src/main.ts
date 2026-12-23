import { warning, effects } from './fx.ts'
import './style.css'
import { Game, save, persist, parts, buy, cards, blueprints } from './game.ts'
import { drawWorm } from './worm.ts'
import { drawTerrain } from './terrain.ts'
import { drawEntity } from './entities.ts'
const $ = (id: string) => document.getElementById(id)!
const app = $('app'),
  cv = $('scene') as HTMLCanvasElement,
  c = cv.getContext('2d', { alpha: false })!
const paths: Record<string, string> = {
  trophy: 'M6 3H18V9C18 17 6 17 6 9ZM6 5H2Q2 11 7 11M18 5H22Q22 11 17 11M12 15V20M7 21H17',
  gear: 'M10 2H14L15 5L19 5L21 9L19 12L21 15L19 19L15 19L14 22H10L9 19H5L3 15L5 12L3 9L5 5H9ZM16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12',
  gem: 'M2 9L7 3H17L22 9L12 21ZM2 9H22M12 21L8 9L12 3L16 9Z',
  tool: 'M14 5L16 3C10 1 7 6 8 11L2 17L7 22L13 16C18 17 23 14 21 8L17 12L12 7Z',
  play: 'M5 2L22 12L5 22Z',
  back: 'M20 12H4M12 4L4 12L12 20',
  pause: 'M7 4V20M17 4V20',
  shield: 'M12 2L21 6V12Q21 18 12 22Q3 18 3 12V6Z',
  boost: 'M3 19L12 11L21 19M3 11L12 3L21 11',
  bolt: 'M14 1L4 14H11L10 23L21 9H13Z',
  turn: 'M20 20V10A8 7 0 0 0 4 10V16M1 12L4 16L8 12',
  magnet: 'M3 3H9V14A3 3 0 0 0 15 14V3H21V14A9 8 0 0 1 3 14ZM3 8H9M15 8H21',
  blast: 'M12 1L15 9L23 12L15 15L12 23L9 15L1 12L9 9Z',
  help: 'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M9 9C9 4 17 6 15 10L12 13V14M12 17V17.2',
}
const icon = (k: string) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${['bolt', 'play'].includes(k) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${k === 'pause' ? 5 : 2}"><path d="${paths[k]}"/></svg>`
const button = (id: string, label: string, k = '', cls = 'secondary') =>
  `<button id="${id}" class="${cls}" aria-label="${label}">${k ? icon(k) : ''}${cls === 'square' ? '' : label}</button>`
const wallet = () => `<div class="pill gem">${icon('gem')}${save.gems}</div>`
const clock = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
let g: Game,
  mode = 'home',
  previous = 'home',
  returnTo = 'home',
  active = false
let acc = 0,
  last = performance.now(),
  joystick = -1,
  ox = 0,
  oy = 0,
  boostId = -1
const input = { x: 0, y: 0, boost: false },
  keys = new Set<string>()
function clear() {
  joystick = boostId = -1
  input.x = input.y = 0
  input.boost = false
  keys.clear()
  acc = 0
}
function change(name: string, html: string) {
  clear()
  mode = name
  app.innerHTML = html
}
function home() {
  change(
    'home',
    `<main class="screen home">
 <div class="bar"><div class="stats"><div class="pill">${icon('trophy')}<span>BEST</span>${save.best.toLocaleString()}</div>${wallet()}</div>
 <div class="row">${button('guide', 'How to play', 'help', 'square')}${button('settings', 'Settings', 'gear', 'square')}</div></div>
 <div class="menu"><div class="eyebrow"><i class="stripe"></i>Quarry Crusher</div><h1>Dune<span>Maw</span></h1>
 <div class="actions">${button('start', 'Play', 'play', 'action')}${button('garage', 'Garage', 'tool')}</div></div></main>`,
  )
}
function garage() {
  change(
    'garage',
    `<main class="screen workshop"><div class="bar"><div class="row">${button('back', 'Back', 'back', 'square')}<h2>Garage</h2></div>${wallet()}</div>
 <canvas id="display"></canvas><div class="machine"><button id="rig"><h3>${blueprints[save.rig]}${save.blueprints > 1 ? ' ›' : ''}</h3></button><p id="shopMsg">${['Defeat bosses for blueprints', '+25 starting armor', '+30% steering', '6s pulse cooldown'][save.rig]}</p></div>
 <div class="shop">${parts
   .map(([name, desc, key], i) => {
     const l = save.levels[i]
     return `<button data-part="${i}" class="part" aria-label="Upgrade ${name}"><div class="row">${icon(key)}<h3>${name}</h3><small>${l === 5 ? 'MAX' : icon('gem') + 5 * (l + 1)}</small></div>
 <p>${desc}</p><div class="ranks">${[0, 1, 2, 3, 4].map((n) => '<i class="' + (n < l ? 'owned' : '') + '"></i>').join('')}</div></button>`
   })
   .join('')}</div></main>`,
  )
}
function machine(t: number) {
  const a = $('display') as HTMLCanvasElement
  const w = a.clientWidth,
    h = a.clientHeight,
    s = Math.min(w / 165, h / 92),
    r = Math.min(devicePixelRatio, 2)
  if (a.width !== Math.round(w * r) || a.height !== Math.round(h * r)) {
    a.width = Math.round(w * r)
    a.height = Math.round(h * r)
  }
  const b = a.getContext('2d')!
  b.setTransform(r, 0, 0, r, 0, 0)
  b.clearRect(0, 0, w, h)
  b.translate(w * 0.47, h * 0.51)
  b.scale(s, s)
  drawWorm(
    b,
    Array.from({ length: 10 }, (_, i) => ({
      x: 54 - i * 12,
      y: -14 + Math.pow(i, 1.52) + Math.sin(t * 2 - i * 0.3) * 2,
    })),
    t,
    false,
    false,
    1.22,
    '',
    save.rig,
  )
}
function panel(name: string, title: string, html: string) {
  change(name, `<div class="screen overlay"><section class="panel"><h2>${title}</h2>${html}</section></div>`)
}
function settings() {
  panel(
    'settings',
    'Settings',
    `<p>Personal best <b>${save.best}</b> · Longest run <b>${clock(save.record)}</b><br>Runs <b>${save.runs}</b> · Bosses defeated <b>${save.bosses}</b></p>
 ${button('motion', 'Reduced motion ' + (save.reduce ? 'on' : 'off'))}${button('guide', 'How to play', 'help')}${button('back', 'Back', 'back', 'action')}`,
  )
}
function guide() {
  panel(
    'guide',
    'Field guide',
    `<p>Drag on the left or use <b>WASD</b> to steer. Aim upward from deep underground to leap. Boost with <b>Space</b> to smash tougher targets.</p>
 <p>Eat wildlife and collect batteries for energy. Empty fuel drains armor. Collect scrap for upgrades and crystals for the garage.</p>
 <p><b>Pulse (E)</b> crushes nearby targets. Chain nine meals or fill <b>Frenzy (F)</b> for five seconds of free boost. Ram the Iron Mole while boosting.</p>${button('back', 'Got it', '', 'action')}`,
  )
}
function start() {
  g = new Game(crypto.getRandomValues(new Uint32Array(1))[0])
  active = false
  play()
}
function play() {
  change(
    'game',
    `<div class="hud"><div class="bar"><section class="vitals">
 ${['shield', 'bolt'].map((k, i) => `<label class="${i ? 'gold' : 'cyan'}">${icon(k)}<span class="track"><i id="bar${i}"></i></span><b id="num${i}"></b></label>`).join('')}
 <div class="row">LV <span id="level"></span><span class="track"><i id="xp"></i></span></div></section>
 <div class="pts"><span id="points"></span><small id="zone"></small></div>
 <div class="row"><div class="pill gem">${icon('gem')}<span id="loot"></span></div>${button('pause', 'Pause', 'pause', 'square')}</div></div>
 <div id="stick"><i></i></div><div id="callout"></div><div id="event"></div>
 <div class="controls">${[
   ['pulse', 'blast'],
   ['boost', 'boost'],
   ['rage', 'bolt'],
 ]
   .map(
     ([id, k]) =>
       `<button id="${id}" aria-label="${id}" class="round ${id === 'boost' ? 'big' : ''}">${icon(k)}<span></span></button>`,
   )
   .join('')}</div></div>`,
  )
  if (!active)
    g.m.step(
      0,
      input,
      { size: g.size, segments: 10, turn: 1, speed: 1, energy: 100, free: false },
      () => false,
    )
  render()
  hud()
}
function pause() {
  if (mode !== 'game') return
  panel(
    'pause',
    'Paused',
    `<p>${g.world.biome} · ${clock(g.time)} · ${g.score} pts<br>Tier ${g.tier} · Threat ${g.world.threat}/5</p>
 ${button('resume', 'Resume', 'play', 'action')}${button('settings', 'Settings', 'gear')}${button('quit', 'End run')}`,
  )
}
function over() {
  panel(
    'over',
    'Run complete',
    `<h3 class="gold">${g.score.toLocaleString()} points</h3><p>${clock(g.time)} · ${g.kills} crushed · <b>+${g.gems} crystals</b></p>
 <div class="actions">${button('start', 'Retry', 'play', 'action')}${button('garage', 'Garage', 'tool')}${button('home', 'Home')}</div>`,
  )
}
function draft() {
  change(
    'draft',
    `<div class="screen overlay draft"><div class="eyebrow"><i class="stripe"></i>Level ${g.level + 1}</div><h2>${g.level % 5 === 0 ? 'Evolve your rig' : 'Choose an upgrade'}</h2>
 <div class="choices">${g.draft
   .map((i) => {
     const [name, desc, k] = cards[i]
     return `<button data-card="${i}" class="pick">${icon(k)}<h3>${name}</h3><p>${desc}</p><strong>INSTALL +</strong></button>`
   })
   .join('')}</div></div>`,
  )
}
function back() {
  if (returnTo === 'pause') {
    mode = 'game'
    pause()
  } else if (returnTo === 'over') over()
  else home()
}
app.onclick = (e) => {
  const b = (e.target as HTMLElement).closest('button')
  if (!b) return
  if (b.dataset.card !== undefined) {
    g.choose(+b.dataset.card)
    play()
    return
  }
  if (b.dataset.part !== undefined) {
    const i = +b.dataset.part,
      l = save.levels[i]
    buy(i)
    garage()
    $('shopMsg').textContent =
      save.levels[i] > l ? parts[i][0] + ' upgraded' : l === 5 ? 'Fully upgraded' : 'Collect more crystals'
    return
  }
  switch (b.id) {
    case 'rig':
      do {
        save.rig = (save.rig + 1) % 4
      } while (!(save.blueprints & (1 << save.rig)))
      persist()
      garage()
      break
    case 'start':
      start()
      break
    case 'pause':
      pause()
      break
    case 'resume':
      play()
      break
    case 'garage':
      returnTo = mode
      garage()
      break
    case 'back':
      if (mode === 'guide' && previous === 'settings') settings()
      else back()
      break
    case 'settings':
      returnTo = mode
      settings()
      break
    case 'guide':
      previous = mode
      if (mode !== 'settings') returnTo = mode
      guide()
      break
    case 'motion':
      save.reduce = !save.reduce
      persist()
      settings()
      break
    case 'quit':
      save.runs++
      save.best = Math.max(save.best, g.score)
      save.record = Math.max(save.record, g.time)
      persist()
      over()
      break
    case 'home':
      home()
  }
}
function move(e: PointerEvent) {
  if (e.pointerId !== joystick || mode !== 'game') return
  const dx = e.clientX - ox,
    dy = e.clientY - oy,
    r = Math.max(52, Math.hypot(dx, dy))
  input.x = dx / r
  input.y = dy / r
  $('stick').firstElementChild!.setAttribute(
    'style',
    `transform:translate(${input.x * 42}px,${input.y * 42}px)`,
  )
  if (Math.hypot(dx, dy) > 6) active = true
}
app.onpointerdown = (e) => {
  if (mode !== 'game') return
  const b = (e.target as HTMLElement).closest('button')
  if (b) {
    if (b.id === 'pause') return
    b.setPointerCapture(e.pointerId)
    active = true
    if (b.id === 'boost') {
      boostId = e.pointerId
      input.boost = true
    } else g.pulse(b.id === 'rage')
  } else if (joystick === -1 && (e.clientX < innerWidth * 0.65 || e.pointerType === 'mouse')) {
    joystick = e.pointerId
    ox = e.clientX
    oy = e.clientY
    app.setPointerCapture(e.pointerId)
    $('stick').style.cssText = `left:${ox}px;top:${oy}px`
    move(e)
  }
}
window.onpointermove = move
window.onpointercancel = window.onpointerup = (e) => {
  if (e.pointerId === joystick) {
    joystick = -1
    input.x = input.y = 0
    $('stick')?.removeAttribute('style')
    $('stick')?.firstElementChild?.removeAttribute('style')
  }
  if (e.pointerId === boostId) {
    boostId = -1
    input.boost = false
  }
}
window.onkeydown = (e) => {
  if (e.repeat) return
  if (e.key === 'Escape') {
    if (mode === 'pause') play()
    else pause()
    return
  }
  if (mode === 'home' && e.code === 'Space') {
    e.preventDefault()
    start()
    return
  }
  if (mode !== 'game') return
  if (!/^(Key[WASDEF]|Arrow(Up|Down|Left|Right)|Space)$/.test(e.code)) return
  e.preventDefault()
  keys.add(e.code)
  active = true
  if (e.code === 'KeyE' || e.code === 'KeyF') g.pulse(e.code === 'KeyF')
}
window.onkeyup = (e) => keys.delete(e.code)
window.onblur = pause
document.onvisibilitychange = () => {
  if (document.hidden) pause()
}
function text(id: string, msg: string | number) {
  const el = $(id)
  if (el.textContent !== String(msg)) el.textContent = String(msg)
}
function hud() {
  const m = g.m
  text('points', g.score.toLocaleString())
  text('zone', g.world.biome.toUpperCase() + '  ·  ' + clock(g.time))
  text('level', g.level + '  ·  T' + g.tier)
  text('loot', g.gems)
  for (const [i, n] of [g.armor, g.energy].entries()) {
    $('bar' + i).style.transform = 'scaleX(' + n / (i ? 100 : g.maxArmor) + ')'
    text('num' + i, Math.ceil(n))
  }
  $('xp').style.transform = 'scaleX(' + Math.min(1, g.scrap / g.goal) + ')'
  const goal = g.world.goal
  let dir = ''
  if (goal) {
    const a = Math.atan2(goal.y - m.y, goal.x - m.x)
    dir = ' →↘↓↙←↖↑↗'[((Math.round((a * 4) / Math.PI) + 8) % 8) + 1]
  }
  text(
    'event',
    !active
      ? 'Drag left side to steer'
      : g.energy < 18
        ? 'Low energy! Find food or a battery'
        : g.world.event
          ? g.world.event +
            '  ' +
            dir +
            ' ' +
            Math.round(Math.hypot(goal!.x - m.x, goal!.y - m.y) / 10) +
            ' m'
          : g.time < 6
            ? 'Eat creatures · Boost to smash'
            : g.world.threat > 1
              ? 'Threat ' + g.world.threat + ' / 5'
              : '',
  )
  text(
    'callout',
    g.frenzy > 0
      ? 'Frenzy  ' + Math.ceil(g.frenzy)
      : g.messageFor > 0
        ? g.message
        : g.combo > 1
          ? g.combo + '×'
          : '',
  )
  for (const [k, n] of [
    ['boost', m.cooldown],
    ['pulse', g.skill],
    ['rage', 100 - g.charge],
  ] as const) {
    const b = $(k),
      label =
        n > 0
          ? k === 'rage'
            ? Math.floor(g.charge) + '%'
            : Math.ceil(n) + 's'
          : k === 'rage'
            ? 'FRENZY'
            : k.toUpperCase()
    b.classList.toggle('dim', n > 0)
    if (b.lastElementChild!.textContent !== label) b.lastElementChild!.textContent = label
  }
}
function resize() {
  const r = quality * Math.min(2, devicePixelRatio, Math.sqrt(2100000 / innerWidth / innerHeight))
  cv.width = innerWidth * r
  cv.height = innerHeight * r
  if (g) render()
}
function render() {
  const m = g.m,
    cam = m.camera,
    shake = save.reduce ? 0 : g.shake
  const unit = Math.min(cv.height / 450, cv.width / 435) * cam.zoom,
    w = cv.width / unit,
    h = cv.height / unit
  const x = cam.x - w / 2 + shake * (Math.random() - 0.5),
    y = cam.y - h / 2 + shake * (Math.random() - 0.5)
  c.setTransform(unit, 0, 0, unit, -x * unit, -y * unit)
  drawTerrain(c, g, x, y, w, h)
  for (const e of g.world.entities) {
    if (e.dead || e.x < x - 100 || e.x > x + w + 100 || e.y < y - 100 || e.y > y + h + 100) continue
    warning(c, e, g)
    drawEntity(c, e, g.time)
    if (e.tier > g.tier + g.mods[8]) {
      c.fillStyle = '#192532'
      c.fillRect(e.x - 11, e.y - e.r - 17, 22, 13)
      c.font = 'bold 10px sans-serif'
      c.textAlign = 'center'
      c.fillStyle = '#ffd540'
      c.fillText('T' + e.tier, e.x, e.y - e.r - 7)
    }
  }
  c.save()
  if (!save.reduce && g.immune > 0 && Math.sin(g.time * 32) < 0) c.globalAlpha = 0.6
  drawWorm(c, m.points, g.time, m.boosting, g.frenzy > 0, g.size, g.evolution, save.rig)
  c.restore()
  effects(c, g)
  const ring = g.ring
  if (ring.t < 0.4) {
    c.beginPath()
    c.arc(ring.x, ring.y, ring.r * Math.sqrt(ring.t / 0.4), 0, Math.PI * 2)
    c.strokeStyle = 'rgba(102,251,231,' + (1 - ring.t / 0.4) + ')'
    c.lineWidth = 4
    c.stroke()
  }
  for (const p of g.particles) {
    c.save()
    c.translate(p.x, p.y)
    c.rotate(p.life * 13)
    c.fillStyle = p.color
    c.globalAlpha = Math.min(1, p.life * 5)
    c.fillRect(0, 0, p.s, p.s * 0.65)
    c.restore()
  }
  if (g.flash > 0 && !save.reduce) {
    c.fillStyle = 'rgba(255,60,24,' + g.flash * 0.65 + ')'
    c.fillRect(x, y, w, h)
  }
}
let stamp = 0
let slowFrames = 0,
  fastFrames = 0,
  lastPaint = 0
let quality = 1
// Keep physics at 120 Hz. Reduce fill rate before capping presentation at 30 Hz.
function adapt(dt: number) {
  if (dt > 0.023) {
    slowFrames++
    fastFrames = 0
  } else if (dt < 0.019) {
    fastFrames++
    slowFrames = Math.max(0, slowFrames - 1)
  }
  const original = quality
  if (slowFrames > 60) {
    quality = Math.max(0.6, quality - 0.2)
    slowFrames = 0
  }
  if (fastFrames > 360) {
    quality = Math.min(1, quality + 0.2)
    fastFrames = 0
  }
  if (quality !== original) resize()
}
function loop(now: number) {
  const dt = Math.max(0, Math.min(0.075, (now - last) / 1000))
  last = now
  if (mode === 'game') {
    const key = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
    const dx = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'),
      dy = key('KeyS', 'ArrowDown') - key('KeyW', 'ArrowUp')
    const cmd = { x: dx || input.x, y: dy || input.y, boost: keys.has('Space') || input.boost }
    if (active) acc += dt
    while (acc >= 1 / 120) {
      acc -= 1 / 120
      g.step(1 / 120, cmd)
    }
    if (active) adapt(dt)
    if (quality > 0.61 || now - lastPaint > 31) {
      render()
      lastPaint = now
    }
    if (g.armor <= 0) over()
    else if (g.draft.length) draft()
    else if (now > stamp) {
      hud()
      stamp = now + 50
    }
  } else if (mode === 'garage') machine(save.reduce ? 0 : now / 1000)
  requestAnimationFrame(loop)
}
window.onresize = resize
resize()
home()
requestAnimationFrame(loop)
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => {})
