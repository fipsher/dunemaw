import { tiny, species, anatomy, giant } from './frontier.ts'
import { stages, requiredSize } from './growth.ts'
import { unlockSound, soundFrame, silence } from './sound.ts'
import { workLight, finishFrame } from './lighting.ts'
import { registerOffline, refreshOffline, checkBuild } from './update.ts'
import { warning, effects } from './fx.ts'
import './style.css'
import { showTalents } from './talentUI.ts'
import { showGear } from './gearUI.ts'
import { equipped, rarities, colors, slots, stats, format, type Item } from './gear.ts'
import { spent, treeSpent } from './talents.ts'
import { wormGoal, quote, claim, machineStats, locks, rigInfo, saveFailed } from './profile.ts'
import { layers, layerAt } from './depth.ts'
import { abilities } from './game.ts'
import './workshop.css'
import { Game, save, persist, parts, buy, cards, blueprints } from './game.ts'
import { drawWorm } from './worm.ts'
import { drawTerrain } from './terrain.ts'
import { drawEntity, drawCore } from './entities.ts'
const $ = (id: string) => document.getElementById(id)!
const app = $('app'),
  cv = $('scene') as HTMLCanvasElement,
  c = cv.getContext('2d', { alpha: false })!
const paths: Record<string, string> = {
  refresh: 'M20 5V11H14M4 19V13H10M20 11A8 8 0 0 0 5 8M4 13A8 8 0 0 0 19 16',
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
  if (name !== 'game') silence()
  mode = name
  app.innerHTML = html
}
function remaining() {
  return save.level - spent(save.builds[save.active])
}
function home() {
  change(
    'home',
    `<main class="screen home">
 <div class="bar"><div class="stats"><div class="pill">${icon('trophy')}<span>BEST</span>${save.best.toLocaleString()}</div>${wallet()}</div>
 <div class="row"><div class="updateGroup"><div id="buildBadge" role="status"><b></b><small></small></div><button id="forceUpdate" class="secondary" aria-label="Force update" title="Force update">${icon('refresh')}<span>Force update</span></button></div>${button('guide', 'How to play', 'help', 'square')}${button('settings', 'Settings', 'gear', 'square')}</div></div>
 <div class="menu"><div class="eyebrow"><i class="stripe"></i>${blueprints[save.rig]}</div><h1>Dune<span>Maw</span></h1>
 <div class="actions">${button('start', 'Play', 'play', 'action')}${button('garage', 'Garage', 'tool')}
 <button class="home-level" id="talents">LV ${save.level} · ${remaining() ? remaining() + ' talent point' + (remaining() > 1 ? 's' : '') + ' available' : 'Talents'}</button>
 </div></div></main>`,
  )
  void checkBuild()
}
window.addEventListener('online', checkBuild)
window.addEventListener('offline', checkBuild)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) void checkBuild()
})
function header(title: string, id = 'back') {
  return `<div class="bayHead"><div class="row">${button(id, 'Back', 'back', 'square')}<h2>${title}</h2></div><div class="row"><div class="pill gold">₵ ${save.credits.toLocaleString()}</div>${wallet()}</div></div>`
}
function xpBar() {
  const goal = wormGoal(save.level)
  return `<div class="wormXP"><div>Worm level ${save.level} <small>${save.xp.toLocaleString()} / ${goal.toLocaleString()} ${save.level === 50 ? 'crate XP' : 'XP'}</small></div><div><i style="width:${(100 * save.xp) / goal}%"></i></div></div>`
}
let finishes: string[] = []
function updateFinishes() {
  finishes = []
  for (const item of equipped(save.gear)) finishes[item.slot] = colors[item.rarity]
}
function garage() {
  updateFinishes()
  const stats = machineStats()
  const splits = (['D', 'E', 'X'] as const)
    .map((tree) => treeSpent(save.builds[save.active], tree))
    .join(' / ')
  const menu = [
    [
      'talents',
      'Talents',
      'blast',
      remaining() ? remaining() + (remaining() === 1 ? ' point ready' : ' points ready') : splits,
    ],
    ['equipment', 'Equipment', 'shield', save.gear.equipped.filter(Boolean).length + ' / 8 fitted'],
    ['upgrades', 'Upgrades', 'boost', save.levels.reduce((a, b) => a + b, 0) + ' installed'],
    [
      'machines',
      'Machines',
      'gear',
      blueprints.filter((_, i) => save.blueprints & (1 << i)).length + ' / 8 unlocked',
    ],
    ['stations', 'Stations', 'turn', layers[save.station].name],
    [
      save.crates.length ? 'crates' : 'start',
      save.crates.length ? 'Open loot' : 'Play',
      save.crates.length ? 'gem' : 'play',
      save.crates.length ? save.crates.length + ' waiting' : 'Start run',
    ],
  ]
  change(
    'garage',
    `<main class="screen workshop bay">${header('Garage')}
 <section class="bench"><div>${xpBar()}</div><canvas id="display"></canvas>
 <div><h3>${blueprints[save.rig]}</h3><div class="benchStats">${[
   ['Crush', stats.crush],
   ['Drill', stats.drill],
   ['Intake', stats.intake],
   ['Energy', stats.energy],
   ['Armor', stats.armor],
 ]
   .map(([k, v]) => `<div><b>${+Number(v).toFixed(2)}</b>${k}</div>`)
   .join('')}</div></div></section>
 <div class="bayNav">${menu.map(([id, n, k, info]) => `<button id="${id}" class="bayBtn ${id === 'start' || id === 'crates' ? 'hot' : ''}">${icon(k)}<span>${n}<small>${info}</small></span></button>`).join('')}</div></main>`,
  )
}
function talentScreen() {
  const fromHome = mode === 'home'
  change('talents', '<div class="screen" id="host"></div>')
  showTalents(
    $('host'),
    save.level,
    save.builds,
    save.active,
    (builds, active) => {
      save.builds = builds
      save.active = active
      persist()
    },
    fromHome ? home : garage,
  )
}
function equipment() {
  change('equipment', '<div class="screen" id="host"></div>')
  showGear($('host'), save, persist, garage)
}
let qty = 1
function upgrades(scroll = 0) {
  change(
    'upgrades',
    `<main class="screen workshop bay">${header('Upgrades', 'toGarage')}
 <div class="baySub"><span>Permanent · No rank limit</span><div class="row">${[1, 10, Infinity].map((n) => `<button data-qty="${n}" class="${qty === n ? 'chosen' : ''}">${n === Infinity ? 'Max' : '×' + n}</button>`).join('')}</div></div>
 <div class="catalog" id="catalog">${parts
   .map(([name, desc, key], i) => {
     const { cost, n } = quote(i, qty)
     return `<button data-part="${i}" class="purchase" ${!n || cost > save.credits ? 'disabled' : ''}>
 ${icon(key)}<span>${name} <em>R${save.levels[i]}</em><small>${desc} / rank</small></span><b>₵ ${(n ? cost : quote(i, 1).cost).toLocaleString()}${qty === Infinity && n ? '<small>×' + n + '</small>' : ''}</b></button>`
   })
   .join('')}</div></main>`,
  )
  $('catalog').scrollTop = scroll
}
function picker(stations: boolean) {
  const selected = stations ? save.station : save.rig
  change(
    'picker',
    `<main class="screen workshop bay">${header(stations ? 'Stations' : 'Machines', 'toGarage')}
 <div class="baySub">${stations ? 'Defeat a layer guardian to start there' : 'Select a chassis for your next run'}</div>
 <div class="catalog">${(stations ? layers.map((l) => l.name) : blueprints)
   .map((name, i) => {
     const owned = (stations ? save.stations : save.blueprints) & (1 << i)
     return `<button class="purchase ${i === selected ? 'chosen' : ''}" data-${stations ? 'station' : 'rig'}="${i}" ${owned ? '' : 'disabled'}>${icon(stations ? 'turn' : 'gear')}<span>${name}<small>${stations ? layers[i].depth + ' m · ' + layers[i].power + ' drill' : owned ? rigInfo[i] : locks[i]}</small></span><b>${i === selected ? 'Active' : owned ? 'Select' : 'Locked'}</b></button>`
   })
   .join('')}</div></main>`,
  )
}
function safe(s: string) {
  return s.replace(/[<>&]/g, '')
}
function itemText(item: Item) {
  return `<span style="color:${colors[item.rarity]}">${safe(item.name)} · Lv ${item.level}</span>`
}
function crates() {
  change(
    'crates',
    `<main class="screen workshop bay">${header('Choose loot', 'toGarage')}<div class="baySub">Keep one item · ${save.crates.length} unopened</div>
 <div class="catalog">${save.crates[0]
   .map(
     (item, i) =>
       `<button data-loot="${i}" class="purchase"><span>${itemText(item)}<small>${rarities[item.rarity]} · ${slots[item.slot]}</small><small>${Object.entries(
         stats(item),
       )
         .map(([k, v]) => k + ' ' + format(k, v))
         .join(' · ')}</small></span><b>Keep</b></button>`,
   )
   .join('')}</div></main>`,
  )
}
function machine(t: number) {
  const a = $('display') as HTMLCanvasElement
  const w = a.clientWidth,
    h = a.clientHeight,
    s = Math.min(w / 202, h / 98),
    r = Math.min(devicePixelRatio, 2)
  if (a.width !== Math.round(w * r) || a.height !== Math.round(h * r)) {
    a.width = Math.round(w * r)
    a.height = Math.round(h * r)
  }
  const b = a.getContext('2d')!
  b.setTransform(r, 0, 0, r, 0, 0)
  b.clearRect(0, 0, w, h)
  b.translate(w * 0.53, h * 0.51)
  b.scale(s, s)
  drawWorm(
    b,
    Array.from({ length: 10 }, (_, i) => ({
      x: 55 - i * 13,
      y: -14 + Math.pow(i, 1.52) + Math.sin(t * 2 - i * 0.3) * 2,
    })),
    t,
    false,
    false,
    1,
    '',
    save.rig,
    finishes,
    undefined,
    save.reduce,
  )
}
function panel(name: string, title: string, html: string) {
  change(name, `<div class="screen overlay"><section class="panel"><h2>${title}</h2>${html}</section></div>`)
}
async function forceUpdate() {
  panel('update', 'Updating', '<p role="status">Downloading a fresh copy of Dunemaw…</p>')
  let timer = 0
  try {
    const url = await Promise.race([
      refreshOffline(),
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(reject, 45000)
      }),
    ])
    try {
      sessionStorage.setItem('dunemaw.refreshed', '1')
    } catch {}
    location.replace(url.href)
  } catch {
    panel(
      'update',
      'Update failed',
      `<p role="alert">Check your connection and try again. Your saved game is unchanged.</p>${button('forceUpdate', 'Retry', 'refresh', 'action')}${button('home', 'Back', 'back')}`,
    )
  } finally {
    clearTimeout(timer)
  }
}
function settings() {
  panel(
    'settings',
    'Settings',
    `<p>Personal best <b>${save.best}</b> · Longest run <b>${clock(save.record)}</b><br>Runs <b>${save.runs}</b> · Bosses defeated <b>${save.bosses}</b></p>
 ${button('sound', 'Sound ' + (save.sound ? 'on' : 'off'))}${button('motion', 'Reduced motion ' + (save.reduce ? 'on' : 'off'))}${button('guide', 'How to play', 'help')}${button('back', 'Back', 'back', 'action')}`,
  )
}
function guide() {
  panel(
    'guide',
    'Field guide',
    `<p>Drag on the left or use <b>WASD</b>. Steer up to breach. Tap <b>Boost</b> or Space for extra speed and power.</p><p>Each run starts at <b>Size 1</b>. Eat glowing cells, then hunt bugs to unlock goats. Bugs disappear at Size 2. Survival adds slow growth, and bigger meals grow you faster. Larger machines burn more fuel. Batteries restore energy.</p><p>${stages.map((s, i) => '<b>S' + (i + 1) + '</b> ' + s.prey).join(' · ')}. Guardians require S5. Below 1,300 m, dodge the marked lane or boost into the glowing core three times at S6.</p><p>Red S marks the size needed. Green targets are breakable, yellow need boost, red need more size or power. C shows required crushing power. D shows required drilling power.</p>
 <p>Three-card upgrades last one run. Spend worm levels on talents, credits on permanent upgrades, and crystals and salvage on gear. Defeat guardians for deeper starts.</p><p>Skills use <b>E</b> and <b>Q</b>. Press <b>F</b> for your ultimate or charged Frenzy.</p>${button('back', 'Got it', '', 'action')}`,
  )
}
function start() {
  updateFinishes()
  g = new Game(crypto.getRandomValues(new Uint32Array(1))[0])
  active = false
  play()
}
function play() {
  unlockSound()
  change(
    'game',
    `<div class="hud"><div class="bar"><section class="vitals">
 ${['shield', 'bolt'].map((k, i) => `<label class="${i ? 'gold' : 'cyan'}">${icon(k)}<span class="track"><i id="bar${i}"></i></span><b id="num${i}"></b></label>`).join('')}
 <div class="row">LV <span id="level"></span><span class="track"><i id="xp"></i></span></div>
 <div class="row growth"><b id="size"></b><span class="track"><i id="mass"></i></span><span id="nextPrey"></span></div></section>
 <div class="pts"><span id="points"></span><small id="zone"></small></div>
 <div class="row"><div class="pill gem">${icon('gem')}<span id="loot"></span></div>${button('pause', 'Pause', 'pause', 'square')}</div></div>
 <div id="titan"></div><div id="stick"><i></i></div><div id="callout"></div><div id="event"></div>
 <div class="controls">${[
   ['pulse', 'blast', g.build.slots[0]],
   ['second', 'tool', g.build.slots[1]],
   ['boost', 'boost', 'boost'],
   ['rage', 'bolt', g.ultimate || 'rage'],
 ]
   .filter((v) => v[2])
   .map(
     ([id, k, ability]) =>
       `<button id="${id}" data-skill="${ability}" aria-label="${abilities[ability] || ability}" class="round ${id === 'boost' ? 'big' : ''}">${icon(k)}<span></span></button>`,
   )
   .join('')}</div></div>`,
  )

  if (!active)
    g.m.step(
      0,
      input,
      { size: g.size, segments: g.segments, turn: 1, speed: 1, energy: 100, free: false },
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
    `<p>${g.world.biome} · ${clock(g.time)} · ${g.score} pts<br>${layers[layerAt(g.m.y)].name} · ${Math.max(0, Math.floor(g.m.y))} m · Threat ${g.world.threat}/5</p>
 <p>Size ${g.rank} · ${stages[g.rank - 1].prey} ${stages[g.rank] ? '→ ' + stages[g.rank].prey : '· Max'}<br>Crush <b>${g.power().toFixed(1)}</b> · Drill <b>${g.drill.toFixed(1)}</b> · Intake <b>${g.intake.toFixed(2)} m</b><br>Run XP ${Math.floor(g.scrap)} / ${g.goal}</p>
 ${button('resume', 'Resume', 'play', 'action')}${button('settings', 'Settings', 'gear')}${button('quit', 'End run')}`,
  )
}
function over() {
  change(
    'over',
    `<section class="screen overlay"><div class="results">
 <div class="report"><div class="eyebrow">Run complete</div><h2>${g.score.toLocaleString()} pts</h2><p>${clock(g.time)} · Size ${g.rank} · ${g.kills} crushed · ${g.deep} m deep</p>
 ${xpBar()}<h3 class="gold">+${g.wormXP} XP ${save.level > g.startLevel ? '· +' + (save.level - g.startLevel) + ' talent points' : ''}</h3>
 <p>+${g.credits} credits · +${g.gems} crystals · +${g.salvaged} salvage</p>
 ${g.rewards
   .filter((i) => !i.salvaged)
   .map((i) => '<p>' + itemText(i) + '</p>')
   .join('')}
 ${saveFailed ? '<p>Could not save. Check browser storage.</p>' : ''}</div>
 <div class="resultActions">${save.crates.length ? button('crates', 'Open loot (' + save.crates.length + ')', 'gem', 'action') : ''}
 ${button('start', 'Retry', 'play', save.crates.length ? 'secondary' : 'action')}${button('garage', 'Garage', 'tool')}${button('home', 'Home')}</div></div></section>`,
  )
}
function draft() {
  change(
    'draft',
    `<div class="screen overlay draft"><div class="eyebrow"><i class="stripe"></i>Run level ${g.level + 1}</div><h2>${g.level % 5 === 0 ? 'Evolve your rig' : 'Choose an upgrade'}</h2>
 <div class="choices">${g.draft
   .map((i) => {
     const [name, desc, k] = cards[i]
     const rarity =
       i >= 8 && i <= 12
         ? 'Evolution'
         : i === 18
           ? 'Legendary'
           : i === 16 || i === 17
             ? 'Epic'
             : i === 15
               ? 'Rare'
               : i === 6 || i === 7
                 ? 'Uncommon'
                 : 'Common'
     return `<button data-rarity="${rarity}" data-card="${i}" class="pick">${icon(k)}<h3>${name}</h3><p>${desc}</p><strong>${rarity} +</strong></button>`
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
    buy(+b.dataset.part, qty)
    upgrades($('catalog').scrollTop)
    return
  }
  if (b.dataset.qty !== undefined) {
    qty = +b.dataset.qty
    upgrades($('catalog').scrollTop)
    return
  }
  if (b.dataset.rig !== undefined) {
    save.rig = +b.dataset.rig
    persist()
    garage()
    return
  }
  if (b.dataset.station !== undefined) {
    save.station = +b.dataset.station
    persist()
    garage()
    return
  }
  if (b.dataset.loot !== undefined) {
    claim(+b.dataset.loot)
    if (save.crates.length) crates()
    else garage()
    return
  }
  switch (b.id) {
    case 'forceUpdate':
      void forceUpdate()
      break
    case 'equipment':
      equipment()
      break
    case 'talents':
      talentScreen()
      break
    case 'machines':
      picker(false)
      break
    case 'stations':
      picker(true)
      break
    case 'upgrades':
      upgrades()
      break
    case 'toGarage':
      garage()
      break
    case 'crates':
      if (mode === 'over') returnTo = 'over'
      crates()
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
    case 'sound':
      save.sound = !save.sound
      if (save.sound) unlockSound()
      persist()
      settings()
      break
    case 'motion':
      save.reduce = !save.reduce
      persist()
      settings()
      break
    case 'quit':
      g.finish()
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
  unlockSound()
  if (b) {
    if (b.id === 'pause') return
    b.setPointerCapture(e.pointerId)
    active = true
    if (b.id === 'boost') {
      boostId = e.pointerId
      input.boost = true
    } else if (b.dataset.skill === 'rage') g.pulse(true)
    else g.activate(b.dataset.skill || '')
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
  if (!/^(Key[WASDEFQ]|Arrow(Up|Down|Left|Right)|Space)$/.test(e.code)) return
  e.preventDefault()
  unlockSound()
  keys.add(e.code)
  active = true
  if (e.code === 'KeyE') g.activate(g.build.slots[0])
  if (e.code === 'KeyQ') g.activate(g.build.slots[1])
  if (e.code === 'KeyF') g.ultimate ? g.activate(g.ultimate) : g.pulse(true)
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
  const titan = g.world.titan
  text(
    'titan',
    titan && !titan.dead
      ? anatomy(titan).name +
          ' · ' +
          (titan.cooldown
            ? (titan.vx! < 0 ? '← ' : '→ ') + titan.cooldown.toFixed(1) + 's'
            : g.rank < 6
              ? 'Dodge · S6'
              : 'Boost at core · ' + titan.hp + '/3')
      : '',
  )
  text('points', g.score.toLocaleString())
  text(
    'zone',
    (m.y >= layers[1].depth ? layers[layerAt(m.y)].name : g.world.biome).toUpperCase() +
      '  ·  ' +
      clock(g.time),
  )
  text('level', g.level + ' · ' + Math.max(0, Math.floor(m.y)) + 'm')
  text('loot', g.gems)
  for (const [i, n] of [g.armor, g.energy].entries()) {
    $('bar' + i).style.transform = 'scaleX(' + n / (i ? g.stats.energy : g.maxArmor) + ')'
    text('num' + i, Math.ceil(n))
  }
  $('xp').style.transform = 'scaleX(' + Math.min(1, g.scrap / g.goal) + ')'
  text('size', 'SIZE ' + g.rank)
  text('nextPrey', g.micro ? '› Bugs' : stages[g.rank] ? '› ' + stages[g.rank].short : 'MAX')
  $('mass').style.transform = 'scaleX(' + g.progress + ')'
  const goal = g.world.goal
  let meal = ''
  if (g.rank === 1) {
    let nearest = Infinity
    for (const e of g.world.entities) {
      if (e.dead || !tiny(e.kind) || g.micro !== (e.kind === 'cell')) continue
      const d = Math.hypot(e.x - m.x, e.y - m.y)
      if (d < nearest) {
        nearest = d
        meal = ' ' + '→↘↓↙←↖↑↗'[(Math.round((Math.atan2(e.y - m.y, e.x - m.x) * 4) / Math.PI) + 8) % 8]
      }
    }
  }
  let dir = ''
  if (goal) {
    const a = Math.atan2(goal.y - m.y, goal.x - m.x)
    dir = ' →↘↓↙←↖↑↗'[((Math.round((a * 4) / Math.PI) + 8) % 8) + 1]
  }
  text(
    'event',
    titan && g.energy >= 18
      ? ''
      : !active
        ? 'Drag left side to steer'
        : g.energy < 18
          ? 'Low energy! Find food or a battery'
          : g.world.event
            ? g.world.event + '  ' + dir + ' ' + Math.round(Math.hypot(goal!.x - m.x, goal!.y - m.y)) + ' m'
            : g.rank === 1
              ? (g.micro ? 'Feed on glowing cells' : 'Eat bugs to grow') + meal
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
  for (const id of ['pulse', 'second', 'boost', 'rage']) {
    const b = $(id)
    if (!b) continue
    const k = b.dataset.skill!,
      n = k === 'boost' ? m.cooldown : k === 'rage' ? 100 - g.charge : g.cooldowns[k] || 0
    const label =
      n > 0
        ? k === 'rage'
          ? Math.floor(g.charge) + '%'
          : Math.ceil(n) + 's'
        : (abilities[k] || (k === 'rage' ? 'Frenzy' : k)).toUpperCase()
    const total = k === 'boost' ? 3 * g.stats.cooling : k === 'rage' ? 100 : g.skillDuration(k)
    if (n > 0) b.style.setProperty('--ready', Math.round(100 * Math.max(0, 1 - n / total)) + '%')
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
  const portrait = cv.height > cv.width
  const titan = g.world.titan
  const zoom = cam.zoom * Math.max(1, Math.min(9, (0.86 / (g.size + 0.018)) ** 0.81))
  const unit =
      Math.min(cv.height / 376, cv.width / (portrait ? 432 : 396)) *
      zoom *
      (1 - (portrait ? 0.29 : 0.14) * g.encounterView),
    w = cv.width / unit,
    h = cv.height / unit
  const lead = Math.max(-w * 0.22, Math.min(w * 0.22, cam.x - m.x))
  const x = m.x + lead - w / 2 + (save.reduce ? 0 : g.drive.recoilX + shake * 0.29 * Math.sin(g.time * 82)),
    y =
      m.y +
      Math.max(-h * 0.17, Math.min(h * 0.17, cam.y - m.y)) -
      h * (portrait ? 0.46 : 0.5) +
      (save.reduce ? 0 : g.drive.recoilY + shake * 0.32 * Math.sin(g.time * 108))
  c.setTransform(unit, 0, 0, unit, -x * unit, -y * unit)
  drawTerrain(c, g, x, y, w, h)
  workLight(c, g)
  if (titan && !titan.dead) {
    if (titan.cooldown) {
      const half = anatomy(titan).height * 0.4
      c.save()
      c.fillStyle = '#ff523322'
      c.fillRect(x, titan.y - half, w, half * 2)
      c.strokeStyle = '#ff965c'
      c.lineWidth = 3
      c.setLineDash([14, 11])
      c.strokeRect(x - 10, titan.y - half, w + 20, half * 2)
      c.restore()
    }
    drawEntity(c, titan, save.reduce ? 0 : g.time)
  }
  for (const e of g.world.entities) {
    if (giant(e.kind) || (g.rank > 1 && tiny(e.kind)) || (!g.micro && e.kind === 'cell')) continue
    if (e.dead || e.x < x - 100 || e.x > x + w + 100 || e.y < y - 100 || e.y > y + h + 100) continue
    warning(c, e, g)
    const behind =
      titan &&
      !titan.dead &&
      Math.abs(e.x - titan.x) < 260 &&
      Math.abs(e.y - titan.y) < 110 &&
      Math.hypot(e.x - m.x, e.y - m.y) > 130
    if (behind) c.globalAlpha = 0.44
    drawEntity(c, e, save.reduce ? 0 : g.time)
    if (behind) c.globalAlpha = 1
    if (g.rank === 1 && !g.micro && tiny(e.kind) && e.kind !== 'cell') {
      c.beginPath()
      c.moveTo(e.x - 1.3, e.y - 5.5)
      c.lineTo(e.x, e.y - 4.5)
      c.lineTo(e.x + 1.3, e.y - 5.5)
      c.strokeStyle = '#7effaa'
      c.lineWidth = 0.5
      c.stroke()
    }
    const lock = requiredSize(e) > g.rank
    if (titan && Math.hypot(e.x - m.x, e.y - m.y) > 155) continue
    if (
      lock ||
      species(e.kind)?.power ||
      ['tank', 'truck', 'train', 'heli', 'factory', 'mole', 'rock'].includes(e.kind)
    ) {
      const req = g.requirements(e),
        rock = e.kind === 'rock',
        need = rock ? e.power! : req.power
      const now = rock ? g.drillAt(need, false) : g.power(false),
        boost = rock ? g.drillAt(need, true) : g.power(true)
      const intake = g.intake < req.intake
      const col =
        lock || intake || boost < need ? '#ff6861' : now < need || e.kind === 'mole' ? '#ffdc50' : '#7effaa'
      const label = lock
        ? 'S' + requiredSize(e)
        : e.boss
          ? e.hp + ' HP'
          : intake
            ? req.intake + 'm'
            : (rock ? 'D' : 'C') + Math.ceil(need)
      c.fillStyle = '#0a1422e6'
      c.beginPath()
      c.save()
      c.translate(e.x, e.y - e.r)
      const tagScale = Math.max(0.12, Math.min(1.7, cv.width / innerWidth / unit))
      c.scale(tagScale, tagScale)
      c.roundRect(-16, -20, 32, 15, 3)
      c.fill()
      c.fillStyle = col
      c.fillRect(-10, -6, 20, 1)
      c.font = '800 11px "Barlow Condensed",sans-serif'
      c.textAlign = 'center'
      c.fillStyle = col
      c.fillText(label, 0, -9)
      c.restore()
    }
  }
  if (titan && !titan.dead && !titan.cooldown) drawCore(c, titan, g.time, save.reduce)
  c.save()
  if (!save.reduce && g.immune > 0 && Math.sin(g.time * 32) < 0) c.globalAlpha = 0.6
  drawWorm(
    c,
    m.points,
    g.time,
    m.boosting,
    g.heat,
    g.size,
    g.evolution,
    save.rig,
    finishes,
    g.drive,
    save.reduce,
  )
  c.restore()
  effects(c, g)
  const ring = g.ring
  if (ring.t < 0.4) {
    if (!save.reduce) {
      const f = ring.t / 0.4,
        r = ring.r * Math.sqrt(f)
      c.save()
      c.globalAlpha = (1 - f) * 0.75
      const wave = c.createRadialGradient(ring.x, ring.y, 0, ring.x, ring.y, Math.max(1, r))
      wave.addColorStop(0, '#7deaff00')
      wave.addColorStop(0.76, '#7deaff0c')
      wave.addColorStop(1, '#81ffffa1')
      c.fillStyle = wave
      c.fillRect(ring.x - r, ring.y - r, 2 * r, 2 * r)
      c.setLineDash([6, 8])
      c.strokeStyle = '#b8ffff'
      c.lineWidth = 1.6
      c.beginPath()
      c.arc(ring.x, ring.y, 0.84 * r, 0, 2 * Math.PI)
      c.stroke()
      c.restore()
    }
    c.beginPath()
    c.arc(ring.x, ring.y, ring.r * Math.sqrt(ring.t / 0.4), 0, Math.PI * 2)
    c.strokeStyle = 'rgba(102,251,231,' + (1 - ring.t / 0.4) + ')'
    c.lineWidth = 4
    c.stroke()
  }
  for (const p of g.particles) {
    c.save()
    c.translate(p.x, p.y)
    c.scale(1 / zoom, 1 / zoom)
    c.rotate(Math.atan2(p.vy, p.vx))
    c.fillStyle = p.color
    c.globalAlpha = Math.min(1, p.life * 5)
    c.fillRect(0, 0, p.s + Math.min(7, Math.hypot(p.vx, p.vy) * 0.024), p.s * 0.6)
    c.restore()
  }
  finishFrame(c, g)
  if (g.flash > 0 && !save.reduce) {
    c.fillStyle = 'rgba(255,60,24,' + g.flash * 0.35 + ')'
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
    if (active) {
      adapt(dt)
      soundFrame(g)
    }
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
try {
  if (sessionStorage.getItem('dunemaw.refreshed')) {
    sessionStorage.removeItem('dunemaw.refreshed')
    const label = $('forceUpdate').querySelector('span')!
    label.setAttribute('role', 'status')
    label.textContent = 'Update complete'
    setTimeout(() => {
      label.textContent = 'Force update'
    }, 3500)
  }
} catch {}
requestAnimationFrame(loop)
registerOffline().catch(() => {})
