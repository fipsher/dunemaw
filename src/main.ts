import { discoveries } from './discoveryView.ts'
import type { Quarry } from './quarry3d.ts'
import { artRevision, graphics, intersects } from './graphics.ts'
import { fissure, rubble, fractureScars } from './materialView.ts'
import { drawChasms } from './chasmView.ts'
import { feeders } from './feedingView.ts'
import { night, drawAbyss, fangs } from './abyssView.ts'
import { drawRuins } from './ruinView.ts'
import { splinters, sockets } from './mineralView.ts'
import { armored } from './minerals.ts'
import { capX } from './forest.ts'
import { forestLayer } from './forestView.ts'
import { illumination } from './atmosphere.ts'
import { species, anatomy, giant, galleryFloor, gallerySpan } from './frontier.ts'
import type { Entity } from './world.ts'
import { maturity, stageFor, requiredSize, visibleAt, encounter, weakPoint } from './growth.ts'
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
import { huntingView } from './view.ts'
import { drawPredators } from './predators.ts'
import { huntTarget, foodName, searchHint } from './hunt.ts'
import { abilities, isOrganic, isRemedy } from './game.ts'
import './workshop.css'
import { Game, save, persist, parts, buy, cards, blueprints } from './game.ts'
import { drawWorm } from './worm.ts'
import { drawTerrain, drawGalleries } from './terrain.ts'
import { drawEntity } from './entities.ts'
const $ = (id: string) => document.getElementById(id)!
const app = $('app'),
  cv = $('scene') as HTMLCanvasElement,
  c = cv.getContext('2d', { alpha: false })!
const paths: Record<string, string> = {
  meal: 'M6 17A7 7 0 0 1 4 8C8 3 14 6 21 2C21 13 18 21 7 18M3 22L15 10',
  quake: 'M1 12H5L8 4L12 21L16 7L19 12H23',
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
  resetMeters()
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
 <div class="menu"><div class="eyebrow"><i class="stripe"></i>${blueprints[save.rig]} · S${save.station + 1}</div><h1>Dune<span>Maw</span></h1>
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
    [
      'stations',
      'Stations',
      'turn',
      layers.filter((_, i) => save.stations & (1 << i)).length +
        ' / ' +
        layers.length +
        ' · ' +
        layers[save.station].name,
    ],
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
   ['Hearts', stats.health],
   ['Plates', stats.armor],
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
 <div class="baySub"><span>${parts.filter((_, i) => quote(i, 1).n && quote(i, 1).cost <= save.credits).length} / ${parts.length} affordable</span><div class="row">${[1, 10, Infinity].map((n) => `<button data-qty="${n}" class="${qty === n ? 'chosen' : ''}">${n === Infinity ? 'Max' : '×' + n}</button>`).join('')}</div></div>
 <div class="catalog" id="catalog">${parts
   .map(([name, desc, key], i) => {
     const { cost, n } = quote(i, qty)
     if (i === 0 && !quote(i, 1).n)
       return `<button class="purchase" disabled>${icon(key)}<span>Shell <em>MAX</em><small>5 hearts · 3 plates</small></span></button>`
     return `<button data-part="${i}" class="purchase" ${!n || cost > save.credits ? 'disabled' : ''}>
 ${icon(key)}<span>${name} <em>R${save.levels[i]} → ${save.levels[i] + (n || 1)}</em><small>${desc} / rank${i === 0 ? ' · ' + machineStats().rating + ' now · Plates at 3/12/36 · Hearts at 24/48' : ''}</small></span><b>₵ ${(n ? cost : quote(i, 1).cost).toLocaleString()}${qty === Infinity && n ? '<small>×' + n + '</small>' : ''}</b></button>`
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
     return `<button class="purchase ${i === selected ? 'chosen' : ''}" data-${stations ? 'station' : 'rig'}="${i}" ${owned ? '' : 'disabled'}>${icon(stations ? 'turn' : 'gear')}<span>${name}<small>${stations ? layers[i].depth + ' m · Size ' + (i + 1) + ' · ' + layers[i].power + ' drill' : owned ? rigInfo[i] : locks[i]}</small></span><b>${i === selected ? 'Active' : owned ? 'Select' : 'Locked'}</b></button>`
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
 ${rendererOptions()}${button('sound', 'Sound ' + (save.sound ? 'on' : 'off'))}${button('motion', 'Reduced motion ' + (save.reduce ? 'on' : 'off'))}${button('guide', 'How to play', 'help')}${button('back', 'Back', 'back', 'action')}`,
  )
}
function guide() {
  panel(
    'guide',
    'Field guide',
    `<p>Drag the left side to steer or use <b>WASD</b>. Steer up to breach. Hold Boost or Space to accelerate. Release to coast. Skills use E and Q, and F activates your ultimate or charged Frenzy.</p>
    <p><b>One life.</b> A red attack costs a heart. Smaller impacts cost half. Blue plates break first. Find pink crosses on prey to heal, or beat a boss for one heart and full plates. Each 50 repair scrap patches half a plate.</p>
    <p><b>Cave finds.</b> Pink springs heal one heart. Boost into marked seams for crystals or break a brood nest for food. Touch abandoned rigs for energy and repairs. Pass near chests to loot them. Dodge red circles and bite the Vault Warden’s eye for gear.</p>
    <p><b>Food</b> prevents starvation. Eat organic prey for food and growth. Machines yield scrap and energy. Energy recovers after 1.5s. Boost starts at 10 energy. Release after exhaustion. Skills cost 10.</p>
    <p>Double green chevrons mark the richest prey in a colony. Hunt larvae in the roots and insects in the fungi. A green ripple points toward distant prey. Cross red paths sideways. Pulse during a guardian warning to interrupt it, then bite the marked core. Grow and eat the hunter to repair a plate. Boost through the gold core or steer clear of the charge. Frenzy increases speed and power but you can still take hits.</p>
    <p><b>Hunt</b> the green chevrons. Your jaws bite automatically on contact. Gold weak points and boosting increase damage. Loud digging and kills can attract packs. Dodge overlapping attacks or use Pulse. Against larger threats, boost on contact to repel them and escape.</p>
    <p>Food packs migrate in during the late phase of each size. Eat to advance through twelve sizes and beyond. Larger worms drill harder material. Improve the drill in the garage to reach deeper layers sooner.</p>
    <p>Drilling and kills disturb each layer. When the meter fills, its guardian wakes. Outrun a stronger guardian for 30s to escape. Only defeating the guardian unlocks its station. Avoid the striped lane before a giant crosses.</p>
    <p>Run upgrades reset after each hunt. Spend worm levels on talents, credits on permanent upgrades, and crystals and salvage on equipment.</p>${button('back', 'Got it', '', 'action')}`,
  )
}
function start() {
  updateFinishes()
  g = new Game(crypto.getRandomValues(new Uint32Array(1))[0])
  active = false
  mealTarget = undefined
  play()
}
function play() {
  unlockSound()
  change(
    'game',
    `<div class="hud" data-reduce="${save.reduce}">
 <div class="instruments"><section class="vitals">
 <div id="life" role="img"></div>
 ${['meal', 'bolt'].map((k, i) => `<label class="meter-${k}">${icon(k)}<span class="meterName">${['Food', 'Energy'][i]}</span><span class="track"><i id="bar${i}"></i></span><b id="num${i}"></b></label>`).join('')}
 </section>
 <section class="status">
 <div class="stepName"><b id="size"></b><small id="pct"></small><span id="phase"></span></div>
 <span class="track"><i id="mass"></i></span>
 <div id="nextPrey"></div>
 </section>${button('pause', 'Pause', 'pause', 'square')}</div>
 <section class="telemetry"><span id="zone"></span><span id="points"></span><div class="rumble">${icon('quake')}<span class="track"><i id="noise"></i></span><b id="disturbance"></b></div></section>
 <div class="levelLine"><span id="level"></span><span class="track"><i id="xp"></i></span><span id="loot"></span></div>
 <div id="titan"></div>
<div id="stick"><i></i></div><div id="callout" role="status" aria-atomic="true"></div><div id="event"></div>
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
 <p>Size ${g.rank} · ${maturity(g.rank)} · ${g.segments} segments<br>${stageFor(g.rank).prey} → ${stageFor(g.rank + 1).short}<br>Crush <b>${g.power().toFixed(1)}</b> · Drill <b>${g.drill.toFixed(1)}</b> · Intake <b>${g.intake.toFixed(2)} m</b><br>Run XP ${Math.floor(g.scrap)} / ${g.goal}</p>
 ${rendererOptions()}${button('resume', 'Resume', 'play', 'action')}${button('settings', 'Settings', 'gear')}${button('quit', 'End run')}`,
  )
}
function over() {
  change(
    'over',
    `<section class="screen overlay"><div class="results">
 <div class="report"><div class="eyebrow">Run complete · ${maturity(g.rank)} · ${g.segments} segments${g.health <= 0 && g.lastHarm ? ' · Lost to ' + g.lastHarm : ''}</div><h2>${g.score.toLocaleString()} pts</h2><p>${clock(g.time)} · Size ${g.rank} · ${g.kills} crushed · ${g.deep} m deep</p>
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
     return `<button data-rarity="${rarity}" data-card="${i}" class="pick" data-evolution="${rarity === 'Evolution'}">${icon(k)}<h3>${name}</h3><p>${desc}</p><strong>${rarity} +</strong></button>`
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
  if (b.dataset.renderer) {
    void selectRenderer(b.dataset.renderer as RendererMode)
    return
  }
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
  if (
    mode === 'game' &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.altKey &&
    ['Digit1', 'Digit2', 'Digit3'].includes(e.code)
  ) {
    void selectRenderer((['canvas', 'three', 'compare'] as const)[Number(e.code.at(-1)) - 1])
    return
  }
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
let mealTarget: Entity | undefined
let localMeal = false
function alertMolt(g: Game) {
  return (
    g.hunger < 25 || g.frenzy > 0 || g.pursuit > 0 || (g.messageFor > 0 && !g.message.startsWith('Size '))
  )
}
function hud() {
  const m = g.m
  const depth = Math.max(0, Math.floor(m.y))
  const cavern = g.world.galleries.some(
    (e) => e.colony?.prism && Math.abs(e.colony.x - m.x) < gallerySpan(e) && Math.abs(e.colony.y - m.y) < 38,
  )
  const habitat =
    depth < 24
      ? g.world.biome
      : depth < 110
        ? 'Root beds'
        : depth < 190
          ? 'Fungi'
          : depth < 410
            ? 'Fossil beds'
            : 'Rust dens'
  text('points', g.score.toLocaleString() + ' pts')
  text(
    'zone',
    (g.world.abyss.feeders.some((f) => f.inside(m.x, m.y))
      ? 'Living Abyss'
      : layerAt(m.y) === 7
        ? 'Ancient Ruins'
        : layerAt(m.y) === 6
          ? 'Volcanic Depths'
          : cavern
            ? 'Crystal Caverns'
            : g.inForest
              ? 'Fungal Forest'
              : m.y >= layers[1].depth
                ? layers[layerAt(m.y)].name
                : habitat) +
      ' · ' +
      depth.toLocaleString() +
      ' m',
  )
  text('level', 'LV ' + g.level)
  text('loot', '◆ ' + g.gems)
  const life = $('life')
  const description = g.health + '/' + g.maxHealth + ' hearts, ' + g.armor + '/' + g.maxArmor + ' plates'
  if (life.getAttribute('aria-label') !== description) {
    life.setAttribute('aria-label', description)
    const row = (type: string, value: number, max: number) =>
      Array.from(
        { length: max },
        (_, i) => `<i class="${type} ${value >= i + 1 ? 'full' : value > i ? 'half' : 'empty'}"></i>`,
      ).join('')
    life.innerHTML = row('heart', g.health, g.maxHealth) + row('plate', g.armor, g.maxArmor)
    life.classList.toggle('critical', g.health <= 1 && !g.armor)
  }
  for (const [i, n] of [g.hunger, g.energy].entries()) {
    const fraction = Math.max(0, Math.min(1, n / [100, g.stats.energy][i]))
    $('bar' + i).style.transform = 'scaleX(' + fraction + ')'
    $('bar' + i)
      .closest('label')!
      .classList.toggle('critical', fraction < 0.2)
    text('num' + i, Math.max(0, Math.ceil(n)))
  }
  $('xp').style.transform = 'scaleX(' + Math.min(1, g.scrap / g.goal) + ')'
  text('size', 'SIZE ' + g.rank)
  text('pct', Math.floor(100 * g.progress) + '%')
  const molting = g.time - g.moltAt < 2.6
  $('size').closest('section')!.classList.toggle('molting', molting)
  $('callout').classList.toggle('molt', molting && !alertMolt(g))
  text('phase', g.progress >= 0.5 ? 'LATE' : 'EARLY')
  mealTarget = huntTarget(g, mealTarget)
  text(
    'nextPrey',
    g.rank <= 6
      ? 'Eat ' + ['cells', 'larvae', 'insects', 'rodents', 'lizards', 'wildlife'][g.rank - 1]
      : 'Hunt · S' + g.rank,
  )
  $('mass').style.transform = 'scaleX(' + g.progress + ')'
  $('noise').style.transform = 'scaleX(' + Math.max(0, Math.min(1, g.disturbance / 100)) + ')'
  $('noise').parentElement!.parentElement!.classList.toggle('danger', g.disturbance >= 75)
  text('disturbance', Math.floor(g.disturbance) + '%')
  const goal = g.world.goal
  const arrow = (dx: number, dy: number) =>
    '→↘↓↙←↖↑↗'[(Math.round((Math.atan2(dy, dx) * 4) / Math.PI) + 8) % 8]
  let threat: Entity | undefined,
    danger = Infinity
  for (const e of g.world.entities) {
    if (e.dead || !visibleAt(e, g.rank)) continue
    const d = Math.hypot(e.x - m.x, e.y - m.y)
    if (
      e.stage !== undefined ||
      species(e.kind) ||
      e.boss ||
      e.kind === 'cell' ||
      e.kind === 'bug' ||
      e.kind === 'goat' ||
      e.kind === 'bird'
    ) {
      if ((e.boss || e.guardian || giant(e.kind) || (e.windupUntil ?? 0) > g.time) && d < danger) {
        threat = e
        danger = d
      }
    }
  }
  const boss =
    g.world.entities.find((e) => e.guardian && !e.dead) ??
    (g.world.titan && !g.world.titan.dead ? g.world.titan : threat)
  const dodge =
    boss?.guardian && boss.vx === 0 && boss.vy === 0
      ? boss.heavy
        ? 'Heavy shockwave · 2 hearts!'
        : 'Shockwave!'
      : 'Dodge!'
  let alert = ''
  if (boss) {
    const type = encounter(boss, g.rank)
    const name =
      boss.boss || boss.variant || (giant(boss.kind) ? anatomy(boss).name : boss.boss || 'Guardian')
    const action = boss.chargeLane
      ? 'Dodge sideways!'
      : (boss.windupUntil ?? 0) > g.time
        ? dodge
        : boss.cooldown && giant(boss.kind)
          ? 'Crossing ' + boss.cooldown.toFixed(1) + 's'
          : type === 'escape'
            ? 'Repel & flee'
            : type === 'hunt' && !giant(boss.kind) && !boss.guardian
              ? boss.hp + ' HP'
              : boss.combat
                ? boss.combat.hp + ' HP'
                : 'Bite the core'
    alert = arrow(boss.x - m.x, boss.y - m.y) + ' ' + name + ' · ' + action
  }
  if (g.pursuit > 0) {
    const response =
      (boss?.windupUntil ?? 0) > g.time
        ? dodge
        : (boss?.stunnedUntil ?? 0) > g.time
          ? 'Stunned'
          : 'Boost to repel'
    alert =
      (boss ? arrow(boss.x - m.x, boss.y - m.y) + ' ' : '') +
      'Escape · ' +
      Math.ceil(g.pursuit) +
      's · ' +
      response
  }
  if (!alert || (g.predators.danger && !g.pursuit)) alert = g.predators.alert
  if (g.tremor && !g.pursuit)
    alert = g.tremor.length > g.tremor.r ? 'Fissure · Turn sideways!' : 'Ground rupture · Turn or boost!'
  if (g.discoveries.strike) alert = g.discoveries.hint
  const abyss = g.world.abyss.near(m.x, m.y)
  const pulseReady = g.build.slots.includes('pulse') && !g.cooldowns.pulse && g.energy >= 10
  const dangerCue =
    abyss && (abyss.phase === 'coil' || abyss.phase === 'snap') && !pulseReady
      ? 'Dive below the floor!'
      : abyss?.cue
  const gap = g.world.chasms.near(m.x, m.y)
  const cue =
    gap &&
    (m.support
      ? 'Ledge cracking!'
      : !m.boosting && !m.exhausted && g.energy >= 10
        ? 'Aim + Boost to cross'
        : '')
  text('titan', cue || g.world.abyss.feeders.find((f) => f.near(m.x, m.y))?.cue || dangerCue || alert)
  const bar = boss?.combat
  const warden = g.discoveries.wardenHealth
  const ratio =
    warden !== undefined
      ? warden / 180
      : bar && boss && (boss.guardian || giant(boss.kind) || boss.boss)
        ? bar.hp / bar.max
        : undefined
  $('titan').style.backgroundImage =
    ratio === undefined ? '' : 'linear-gradient(90deg,#ff6049 ' + Math.round(ratio * 100) + '%, #4f3443 0)'
  $('titan').style.backgroundSize = '100% 4px'
  $('titan').style.backgroundPosition = 'bottom'
  $('titan').style.backgroundRepeat = 'no-repeat'
  let hint = ''
  if (!active) hint = 'Drag left side to steer'
  else if (g.pursuit > 0) hint = 'Keep moving · Escape'
  else if (g.discoveries.hint && !g.discoveries.strike && !g.predators.danger && !g.tremor)
    hint = g.discoveries.hint
  else if (!boss?.chargeLane && !g.predators.danger && !g.tremor && mealTarget) {
    const dx = mealTarget.x - m.x,
      dy = mealTarget.y - m.y
    if (g.hunger < 25) hint = 'Low food · ' + foodName(mealTarget) + ' ' + arrow(dx, dy)
    else if (g.rank === 2 && g.progress < 0.35 && !alert) hint = 'Hunt larvae ' + arrow(dx, dy)
    else if (g.rank > 6)
      hint = 'Eat ' + foodName(mealTarget) + ' ' + arrow(dx, dy) + ' ' + Math.round(Math.hypot(dx, dy)) + ' m'
    else if (g.rank === 6 && !localMeal && mealTarget.y > 600 && m.y < 600) hint = 'Dive ↓ · Stinger dens'
    else if (g.time < 5) hint = 'Eat prey marked in green'
    else if (
      g.rank === 2 &&
      g.progress < 0.25 &&
      localMeal &&
      !alert &&
      mealTarget.colony &&
      mealTarget.form === 3
    )
      hint = 'Double chevrons · More food'
    else if (!localMeal && Math.abs(dy) > Math.abs(dx))
      hint = (dy > 0 ? 'Dive ↓' : 'Rise ↑') + ' · ' + foodName(mealTarget)
  } else if (!alert && !mealTarget) hint = searchHint(g)
  $('event').classList.toggle('tracking', active && !g.pursuit)
  text('event', hint)
  const sideGoal =
    goal && !alert && g.rank >= 3 && g.hunger > 30 && g.world.event
      ? g.world.event + ' ' + arrow(goal.x - m.x, goal.y - m.y)
      : ''
  text(
    'callout',
    molting && !alertMolt(g)
      ? 'Size ' + g.rank + ' · ' + maturity(g.rank) + ' · ' + g.segments + ' segments'
      : g.frenzy > 0
        ? 'Frenzy  ' + Math.ceil(g.frenzy)
        : g.messageFor > 0
          ? g.message
          : g.combo > 1
            ? g.combo + '×'
            : sideGoal,
  )
  for (const id of ['pulse', 'second', 'boost', 'rage']) {
    const b = $(id)
    if (!b) continue
    const k = b.dataset.skill!,
      n = k === 'boost' ? 0 : k === 'rage' ? 100 - g.charge : g.cooldowns[k] || 0
    const label =
      k === 'boost'
        ? m.exhausted
          ? 'RELEASE'
          : m.boosting || g.energy < 10
            ? Math.floor(g.energy) + ' ⚡'
            : 'BOOST'
        : n > 0
          ? k === 'rage'
            ? Math.floor(g.charge) + '%'
            : Math.ceil(n) + 's'
          : (abilities[k] || (k === 'rage' ? 'Frenzy' : k)).toUpperCase()
    const total = k === 'rage' ? 100 : g.skillDuration(k)
    if (n > 0) b.style.setProperty('--ready', Math.round(100 * Math.max(0, 1 - n / total)) + '%')
    const low =
      k === 'boost'
        ? (m.exhausted || g.energy < (m.boosting ? 1 : 10)) &&
          g.perfect <= g.time &&
          g.frenzy <= 0 &&
          !g.on('D18')
        : k !== 'rage' && g.energy < 10
    b.setAttribute('aria-disabled', String(n > 0 || low))
    b.classList.toggle('dim', n > 0)
    b.classList.toggle('low', low && n <= 0)
    if (b.lastElementChild!.textContent !== label) b.lastElementChild!.textContent = label
  }
}
// Keep telegraphs in CSS pixels independent of zoom, resolution and device scale.
function combatCues(
  c: CanvasRenderingContext2D,
  visible: Entity[],
  px: number,
  left: number,
  top: number,
  w: number,
  h: number,
) {
  const pulse = save.reduce ? 0 : Math.sin(g.time * 7)
  const dist = (e: Entity) => Math.hypot(e.x - g.m.x, e.y - g.m.y)
  visible.sort((a, b) => dist(a) - dist(b))
  let hunt = 0,
    labels = 0
  const placed: { x: number; y: number }[] = []
  function label(x: number, y: number, msg: string, color: string) {
    if (
      g.predators.danger &&
      g.predators.actor &&
      Math.hypot(x - g.predators.actor.x, y - g.predators.actor.y) < g.predators.actor.r + 40 * px
    )
      return
    if (labels >= 2 || placed.some((p) => Math.abs(p.x - x) < 112 * px && Math.abs(p.y - y) < 22 * px)) return
    if (joystick !== -1 && Math.hypot((x - left) / px - ox, (y - top) / px - oy) < 115) return
    if (x < left + 35 * px || x > left + w - 35 * px || y < top + 118 * px || y > top + h * 0.68) return
    placed.push({ x, y })
    labels++
    c.save()
    c.translate(x, y)
    c.scale(px, px)
    c.font = '800 13px "Barlow Condensed",sans-serif'
    c.textAlign = 'center'
    const r = c.measureText(msg).width / 2 + 6
    c.fillStyle = '#061322ee'
    c.beginPath()
    c.roundRect(-r, -9, r * 2, 18, 4)
    c.fill()
    c.fillStyle = color
    c.fillText(msg, 0, 4)
    c.restore()
  }
  for (const hall of g.world.ruins.active) {
    if (hall.disabled !== undefined || hall.awake === undefined || !hall.inside(g.m.x, g.m.y)) continue
    const distance = Math.hypot(g.m.x - hall.x - hall.gx, g.m.y - hall.floor - hall.gy)
    if (
      g.energy >= 10 &&
      distance <= g.pulseRadius + 23 &&
      !g.cooldowns.pulse &&
      g.build.slots.includes('pulse') &&
      g.time - hall.awake >= 0.7
    )
      label(hall.x + hall.gx, hall.floor + hall.gy - 39, 'PULSE TO DISABLE', '#83f4ff')
  }
  for (const e of g.world.forests) {
    const den = e.colony!,
      bed = den.grove!
    const age = g.time - bed.release
    if (age < -0.78 || age > 0.42) continue
    const scale = gallerySpan(e) / 110
    label(
      den.x + capX(bed.violet) * bed.direction * scale,
      galleryFloor(e) - 36 * scale,
      'TOXIC SPORES',
      '#cfff66',
    )
  }
  for (const e of visible) {
    const stunned = (e.stunnedUntil ?? 0) > g.time
    const warning = (e.windupUntil ?? 0) > g.time
    const type = encounter(e, g.rank)
    const danger = type === 'escape'
    const duel = !danger && (type === 'duel' || e.hunter || e.guardian || giant(e.kind))
    const hue = stunned
      ? '#a7eeff'
      : warning || danger
        ? '#ff6655'
        : duel
          ? '#ffda51'
          : isOrganic(e)
            ? '#80ffad'
            : '#81eaff'
    const y = e.y - e.r * (e.kind === 'goat' ? 1.55 : 1) - 8 * px
    if (e.kind === 'rock') {
      if (e.power && g.drillAt(e.power) < e.power) label(e.x, y, 'D ' + e.power, '#f1bb91')
      continue
    }
    if (e.reaction?.hidden && !warning) continue
    if (e.combat && !e.dead) {
      const width = (e.guardian || giant(e.kind) ? 108 : 42) * px
      c.fillStyle = '#1b1017'
      c.fillRect(e.x - width / 2 - px, y - 28 * px, width + 2 * px, 7 * px)
      c.fillStyle = '#ff6655'
      c.fillRect(e.x - width / 2, y - 27 * px, (width * e.combat.hp) / e.combat.max, 5 * px)
    }
    if (e.kind === 'mine' || e.kind === 'shot' || e.kind === 'vent') {
      c.save()
      c.strokeStyle = '#ff7256'
      c.lineWidth = 1.6 * px
      c.setLineDash([4 * px, 3 * px])
      c.beginPath()
      c.arc(e.x, e.y, e.r + (e.kind === 'vent' ? 15 : 21 * g.size), 0, Math.PI * 2)
      c.stroke()
      c.restore()
      continue
    }
    if (type === 'hunt' && isRemedy(e) && g.health < g.maxHealth) {
      c.save()
      c.translate(e.x, y - 12 * px)
      c.scale(px, px)
      c.fillStyle = '#45172e'
      c.beginPath()
      c.arc(0, 0, 8, 0, 2 * Math.PI)
      c.fill()
      c.fillStyle = '#ff98b1'
      c.fillRect(-5, -1.7, 10, 3.4)
      c.fillRect(-1.7, -5, 3.4, 10)
      c.restore()
    }
    if (
      e.colony?.caldera &&
      !e.escape &&
      !e.activity &&
      !stunned &&
      !danger &&
      !duel &&
      e.reaction?.mode !== 'brace' &&
      e.reaction?.mode !== 'charge'
    ) {
      label(e.x, y - 18 * px, e.reaction?.mode === 'flee' ? 'FLEEING' : 'EMBER STINGER', '#ffbb76')
      continue
    }
    if (
      !warning &&
      armored(e) &&
      !duel &&
      !danger &&
      !e.escape &&
      !e.activity &&
      !e.reaction?.protecting &&
      e.reaction?.mode !== 'brace' &&
      e.reaction?.mode !== 'charge'
    ) {
      label(e.x, y - 18 * px, 'CRYSTAL ARMOR', '#92eaff')
      continue
    }
    if (e.chargeLane || (e === g.predators.actor && g.predators.danger)) continue
    if (e === g.predators.actor && g.predators.phase === 'prey') {
      label(e.x, y - 18 * px, g.armor < g.maxArmor ? 'HUNT · +1 PLATE' : 'HUNT', hue)
    }
    if (!warning && !duel && !danger && (e.x < left || e.x > left + w || y < top || y > top + h)) continue
    if (!warning && !danger && !duel && !stunned && !e.escape) {
      const protecting = e.reaction?.protecting || (e.colony?.child && e.activity === 'Defending')
      const stage = e.young
        ? e.young.age < 0
          ? 'INCUBATING'
          : e.young.age < 7
            ? e.stage === 5
              ? 'HATCHLING'
              : 'NEWBORN'
            : 'JUVENILE'
        : g.time - (e.maturedAt ?? -Infinity) < 2
          ? 'ADULT'
          : undefined
      const role =
        stage ??
        (protecting && e.reaction?.mode !== 'recover'
          ? 'PROTECTING YOUNG'
          : e.job
            ? e.job.carrying
              ? 'REBUILDING'
              : 'CLEARING'
            : undefined)
      if (role && e.reaction?.mode !== 'brace' && e.reaction?.mode !== 'charge') {
        label(e.x, y - 16 * px, role, stage ? '#9affd6' : '#ffce87')
        continue
      }
    }
    if (!warning && e.activity && e.activity !== 'Returning' && !duel && !danger && !stunned) {
      if (
        e.activity !== 'Fleeing' &&
        e.activity !== 'Defending' &&
        e.activity !== 'Retreating' &&
        (e.activity !== 'Clash' || e.passage?.crossing)
      )
        label(e.x, y - 16 * px, e.activity.toUpperCase(), e.activity === 'Claimed' ? '#ffdc72' : '#ffb478')
      continue
    }
    if (!warning && g.rank <= 6 && !duel && !danger && e.stage && e.stage < g.rank && g.hunger >= 25) continue
    if (!warning && !duel && !danger && hunt++ >= 5) continue
    c.save()
    c.translate(e.x, y)
    c.scale(px, px)
    c.strokeStyle = '#0a1525'
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.beginPath()
    if (stunned) {
      c.moveTo(-2, -3)
      c.lineTo(-2, 3)
      c.moveTo(2, -3)
      c.lineTo(2, 3)
    } else if (danger || warning) {
      c.moveTo(0, -8)
      c.lineTo(-8, 5)
      c.lineTo(8, 5)
      c.closePath()
    } else if (!duel) {
      c.moveTo(-4, -2)
      c.lineTo(0, 1.5)
      c.lineTo(4, -2)
      if (e.colony && e.form === 3) {
        c.moveTo(-4, -7)
        c.lineTo(0, -3.5)
        c.lineTo(4, -7)
      }
    }
    c.lineWidth = 4
    c.stroke()
    c.strokeStyle = hue
    c.lineWidth = 2
    c.stroke()
    if (danger || warning) {
      c.fillStyle = hue
      c.fill()
      c.fillStyle = '#26131f'
      c.fillRect(-1, -3, 2, 4)
      c.fillRect(-1, 2, 2, 2)
    }
    c.restore()
    if (warning) {
      c.save()
      c.strokeStyle = '#ff5a47'
      c.lineWidth = 2 * px
      c.beginPath()
      if (e.guardian && e.vx === 0 && e.vy === 0) {
        const radius = e.r * 2.7
        c.arc(e.x, e.y, radius, 0, Math.PI * 2)
        c.fillStyle = e.heavy ? '#ff204566' : '#ff402639'
        c.fill()
        c.stroke()
        c.beginPath()
        c.strokeStyle = '#ffb351'
        c.setLineDash([6 * px, 4 * px])
        c.arc(
          e.x,
          e.y,
          radius *
            (save.reduce ? 0.92 : Math.max(0.05, 1 - (e.windupUntil! - g.time) / (e.heavy ? 1.4 : 0.85))),
          0,
          Math.PI * 2,
        )
      } else if (e.guardian) {
        c.lineCap = 'round'
        c.lineWidth = (e.r + 21 * g.size) * 2
        c.strokeStyle = '#ff452027'
        c.moveTo(e.x, e.y)
        c.lineTo(e.x + (e.vx ?? 0) * 0.85, e.y + (e.vy ?? 0) * 0.85)
        c.stroke()
        c.setLineDash([9 * px, 5 * px])
        c.lineWidth = 2 * px
        c.strokeStyle = '#ff8750'
        c.beginPath()
        c.moveTo(e.x, e.y)
        c.lineTo(e.x + (e.vx ?? 0) * 0.85, e.y + (e.vy ?? 0) * 0.85)
      } else {
        const p = e.counter ?? weakPoint(e)
        c.arc(p.x, p.y, e.counter?.r ?? Math.max(16, e.r * 1.6), 0, 2 * Math.PI)
        c.fillStyle = '#ff5a4729'
        c.fill()
      }
      c.stroke()
      c.restore()
    }
    if (duel && !stunned) {
      const p = weakPoint(e),
        r = Math.max(p.r, 7 * px)
      c.save()
      c.translate(p.x, p.y)
      c.scale(px, px)
      const a = r / px + 1 + pulse * 0.7
      c.beginPath()
      c.moveTo(-a, 0)
      c.lineTo(0, -a)
      c.lineTo(a, 0)
      c.lineTo(0, a)
      c.closePath()
      c.fillStyle = '#472a12c0'
      c.fill()
      c.strokeStyle = '#251829'
      c.lineWidth = 5
      c.stroke()
      c.strokeStyle = hue
      c.lineWidth = 2.4
      c.stroke()
      c.fillStyle = hue
      c.beginPath()
      c.arc(0, 0, 3, 0, Math.PI * 2)
      c.fill()
      c.restore()
      if (!e.guardian && !giant(e.kind) && (dist(e) < g.size * 430 || e.strikes || warning))
        label(e.x, y - 8 * px, warning ? 'DODGE' : 'BITE', hue)
    } else if ((stunned || danger) && !giant(e.kind) && !e.guardian)
      label(e.x, y - 20 * px, stunned ? 'STUNNED' : 'ESCAPE · S' + requiredSize(e), hue)
    else if (e.escape?.crossing && !e.escape.crossing.returnTrip)
      label(e.x, y - 16 * px, 'FLEEING', '#ffda51')
    else if (e.escape && !e.escape.crossing && hunt === 1)
      label(e.x, y - 16 * px, 'DIG TO INTERCEPT', '#ffc55b')
    else if (e.reaction?.mode === 'brace' || e.reaction?.mode === 'charge')
      label(e.x, y - 16 * px, 'BOOST TO COUNTER', '#ff9860')
    else if (e.reaction?.mode === 'alert' && hunt === 1) label(e.x, y - 16 * px, 'ALERT', '#ffda51')
    else if (e.reaction?.mode === 'guard') label(e.x, y - 16 * px, 'NEST GUARD', '#ffda51')
    else if (hunt === 1 && g.rank > 1 && e.variant && !danger && !stunned) {
      const req = g.requirements(e)
      const need =
        req.intake > g.intake
          ? req.intake + 'm'
          : req.power > g.power(false)
            ? 'C ' + Math.ceil(req.power)
            : ''
      label(e.x, y - 16 * px, need || e.variant, need ? '#ffcd68' : hue)
    }
  }
}
type RendererMode = 'canvas' | 'three' | 'compare'
let rendererMode: RendererMode = 'canvas'
let quarry: Quarry | undefined
let selection = 0
let detailZoom = false
let viewWidth = innerWidth
let paintedRevision = -1
let sampleStart = 0,
  samples = 0,
  canvasMs = 0,
  threeMs = 0
const renderBar = document.createElement('div')
renderBar.id = 'renderStats'
renderBar.hidden = true
document.body.append(renderBar)

function rendererOptions() {
  return `<div class="renderOptions" role="group" aria-label="Renderer">
    ${(['canvas', 'three', 'compare'] as const).map((id, i) => `<button data-renderer="${id}" aria-pressed="${rendererMode === id}">${['Canvas 2D', 'Three.js 2.5D', 'Compare'][i]}</button>`).join('')}
  </div>`
}
function resetMeters() {
  sampleStart = samples = canvasMs = threeMs = 0
  renderBar.hidden = mode !== 'game' || rendererMode !== 'compare'
  renderBar.innerHTML = `<b>Canvas 2D</b><span>CPU · ms/frame</span><b>Three.js 2.5D</b><button aria-label="Toggle comparison zoom" aria-pressed="${detailZoom}">${detailZoom ? '2.5×' : '1×'}</button>`
  renderBar.querySelector('button')!.onclick = () => {
    detailZoom = !detailZoom
    resetMeters()
    render()
  }
}
function fallback() {
  void selectRenderer('canvas')
  const note = document.createElement('div')
  note.id = 'renderError'
  note.setAttribute('role', 'status')
  note.textContent = '3D unavailable · Using Canvas 2D'
  document.body.append(note)
  setTimeout(() => note.remove(), 4500)
}
async function selectRenderer(next: RendererMode) {
  const request = ++selection
  if (next !== 'canvas' && !quarry) {
    try {
      const { createQuarry } = await import('./quarry3d.ts')
      if (request !== selection) return
      quarry = createQuarry(fallback)
    } catch (error) {
      if (request !== selection) return
      console.warn('Three.js could not start', error)
      fallback()
      return
    }
  }
  if (next === 'canvas') {
    quarry?.dispose()
    quarry = undefined
  }
  rendererMode = next
  document.body.dataset.renderer = next
  document.querySelectorAll<HTMLButtonElement>('button[data-renderer]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.renderer === next))
  })
  resize()
}
function resize() {
  const compare = rendererMode === 'compare'
  const stacked = compare && innerHeight >= innerWidth
  viewWidth = compare && !stacked ? innerWidth / 2 : innerWidth
  const viewHeight = (innerHeight - (compare ? 32 : 0)) / (stacked ? 2 : 1)
  const budget = matchMedia('(pointer:coarse)').matches ? 1350000 : 2100000
  const r =
    graphics.current.scale *
    Math.min(2, devicePixelRatio, Math.sqrt(budget / (compare ? 2 : 1) / viewWidth / viewHeight))
  cv.width = Math.max(1, viewWidth * r)
  cv.height = Math.max(1, viewHeight * r)
  quarry?.resize(cv.width, cv.height)
  resetMeters()
  if (g) render()
}
function render() {
  paintedRevision = artRevision
  if (!quarry) return paint(c)
  if (rendererMode === 'three') return paint(quarry.source, quarry)
  // Time independent complete pipelines. Neither draw advances simulation.
  const start = performance.now()
  paint(c)
  const middle = performance.now()
  paint(quarry.source, quarry)
  const end = performance.now()
  if (!active || mode !== 'game') return
  if (!sampleStart) {
    sampleStart = end
    return
  }
  canvasMs += middle - start
  threeMs += end - middle
  samples++
  if (end - sampleStart >= 750) {
    renderBar.children[0].textContent = 'Canvas 2D · ' + (canvasMs / samples).toFixed(2)
    renderBar.children[1].textContent = Math.round((1000 * samples) / (end - sampleStart)) + ' FPS · CPU ms'
    renderBar.children[2].textContent = 'Three.js 2.5D · ' + (threeMs / samples).toFixed(2)
    sampleStart = end
    samples = canvasMs = threeMs = 0
  }
}
function paint(c: CanvasRenderingContext2D, three?: Quarry) {
  const m = g.m,
    titan = g.world.titan
  const { x, y, w, h, unit, zoom } = huntingView(
    g,
    cv.width,
    cv.height,
    g.shake,
    save.reduce,
    rendererMode === 'compare' && detailZoom ? 2.5 : 1,
  )
  const px = w / viewWidth
  const view = { left: x, top: y, right: x + w, bottom: y + h }
  c.setTransform(unit, 0, 0, unit, -x * unit, -y * unit)
  drawTerrain(c, g, x, y, w, h, !!three)
  if (three) {
    c = three.beginActors(g.materials.stones)
    fractureScars(c, g, view, save.reduce)
    drawGalleries(c, g, x, y, w, h, true)
  }
  night(c, g, x, y, w, h)
  drawAbyss(c, g, x, y, w, h, save.reduce)
  feeders(c, g, x, y, w, h, save.reduce)
  drawRuins(c, g, x, y, w, h, save.reduce, false, !!three)
  drawChasms(c, g, save.reduce, three ? x + w * 0.5 : undefined)
  workLight(c, g, !!three)
  sockets(c, g.world.outcrops, view)
  if (!save.reduce) rubble(c, g, view)
  if (titan && !titan.dead) {
    if (titan.cooldown) {
      const half = anatomy(titan).height * 0.4
      c.save()
      c.fillStyle = '#ff523322'
      c.fillRect(x, titan.y - half, w, half * 2)
      c.strokeStyle = '#ff965c'
      c.lineWidth = 2 * px
      c.setLineDash([14 * px, 11 * px])
      c.strokeRect(x - 10, titan.y - half, w + 20, half * 2)
      c.beginPath()
      c.rect(x, titan.y - half, w, half * 2)
      c.clip()
      c.strokeStyle = '#ff81332e'
      c.lineWidth = 9 * px
      c.setLineDash([])
      c.beginPath()
      for (let dx = x - 2 * half; dx < x + w; dx += 24 * px) {
        c.moveTo(dx, titan.y + half)
        c.lineTo(dx + 2 * half, titan.y - half)
      }
      c.stroke()
      c.restore()
    }
    drawEntity(c, titan, save.reduce ? 0 : g.time, undefined, m, !!three)
  }
  const visible: Entity[] = []
  const pickups: Entity[] = []
  for (const e of g.world.entities) {
    if (e.dead || giant(e.kind) || !visibleAt(e, g.rank)) continue
    const margin = e.counter
      ? Math.max(e.counter.r + Math.hypot(e.counter.x - e.x, e.counter.y - e.y), e.r * 2.2)
      : e.aim
        ? 288
        : e.kind === 'vent'
          ? 230
          : e.chargeLane
            ? 240
            : e.guardian && (e.windupUntil ?? 0) > g.time
              ? Math.max(e.r * 3, 360)
              : Math.max(8, e.r * 2.2)
    if (e.x < x - margin || e.x > x + w + margin || e.y < y - margin || e.y > y + h + margin) continue
    if (e.kind === 'crystal' || e.kind === 'cache') {
      pickups.push(e)
      continue
    }
    if (e.chargeLane && (e.stunnedUntil ?? 0) <= g.time) {
      c.save()
      c.beginPath()
      c.moveTo(e.x, e.y)
      c.lineTo(e.chargeLane.x, e.chargeLane.y)
      c.lineWidth = 2 * (e.r + 21 * g.size)
      c.strokeStyle = '#ff452849'
      c.stroke()
      c.setLineDash([6 * px, 5 * px])
      c.lineWidth = 2 * px
      c.strokeStyle = '#ff7650'
      c.stroke()
      c.restore()
    }
    warning(c, e, g)
    const dim =
      !e.cliff && !e.forager && m.y >= 15000 && !e.boss && !e.guardian && e.kind !== 'shot' && !e.chargeLane
    if (dim)
      c.globalAlpha = 0.14 + 0.86 * Math.min(1, Math.max(0, (348 - Math.hypot(m.x - e.x, m.y - e.y)) / 172))
    const behind =
      !e.guardian &&
      titan &&
      !titan.dead &&
      Math.abs(e.x - titan.x) < 260 &&
      Math.abs(e.y - titan.y) < 110 &&
      Math.hypot(e.x - m.x, e.y - m.y) > 130
    if (behind) c.globalAlpha = 0.44
    const predator = g.predators
    const attack =
      e === predator.actor && predator.danger
        ? {
            angle: Math.atan2(predator.toY - predator.fromY, predator.toX - predator.fromX),
            brace:
              predator.phase === 'aim' && !save.reduce ? 1 - (predator.until - g.time) / predator.windup : 0,
          }
        : undefined
    const rise =
      (e.colony || e.chamber) && !e.refuge && !e.escape
        ? g.world.damage.rise(e, e.x, save.reduce && !e.colony?.caldera ? Infinity : g.time)
        : 0
    if (rise) {
      c.save()
      c.translate(0, -rise)
    }
    if (e.caught) {
      c.save()
      c.translate(e.x, e.y)
      c.rotate(save.reduce ? 0 : 0.23 * Math.sin(g.time * 16))
      const scale = Math.min(1, Math.max(0.08, (e.y - e.base! + 147) / 32))
      c.scale(scale, scale)
      c.translate(-e.x, -e.y)
    }
    drawEntity(c, e, save.reduce || (e.stunnedUntil ?? 0) > g.time ? 0 : g.time, attack, m, !!three)
    if (e.kind === 'rock') fissure(c, e, g)
    if (e.caught) c.restore()
    if (rise) c.restore()
    if (dim) c.globalAlpha = 1
    if (behind) c.globalAlpha = 1
    else if (
      !e.caught &&
      (e.stage ||
        e.boss ||
        e.kind === 'rock' ||
        e.kind === 'cell' ||
        e.kind === 'mine' ||
        e.kind === 'vent' ||
        e.kind === 'shot')
    )
      visible.push(e)
  }
  forestLayer(c, g, x, y, w, h, save.reduce, false)
  for (const item of pickups) drawEntity(c, item, save.reduce ? 0 : g.time, undefined, m, !!three)
  if (titan && !titan.dead && !titan.cooldown) visible.push(titan)
  if (three) {
    c = three.draw(g, { x, y, w, h, unit, zoom }, save.rig, finishes, save.reduce)
  } else {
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
  }
  fangs(c, g, save.reduce)
  feeders(c, g, x, y, w, h, save.reduce, true)
  if (!save.reduce) splinters(c, g.fragments, g.time, view)
  forestLayer(c, g, x, y, w, h, save.reduce, true)
  illumination(c, g, save.reduce)
  drawRuins(c, g, x, y, w, h, save.reduce, true)
  effects(c, g)
  const age = g.time - g.moltAt
  if (age < 1.6 && !save.reduce) {
    c.save()
    c.strokeStyle = '#ffdd75'
    c.lineWidth = 1.4 * px
    for (const [i, p] of m.points.entries()) {
      const f = age - i / Math.max(1, m.points.length - 1)
      if (f < 0 || f > 0.58) continue
      c.globalAlpha = 0.78 * (1 - f / 0.58)
      c.beginPath()
      c.arc(p.x, p.y, (14 + 24 * f) * g.size, 0, Math.PI * 2)
      c.stroke()
    }
    c.restore()
  }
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
      wave.addColorStop(0.99, '#81ffffa1')
      wave.addColorStop(1, '#81ffff00')
      c.fillStyle = wave
      c.fillRect(ring.x - r, ring.y - r, 2 * r, 2 * r)
      if (graphics.current.detail > 0.5) {
        c.strokeStyle = '#f8ffff'
        c.lineWidth = 1.2
        c.beginPath()
        for (let i = 0; i < 24; i++) {
          const a = (i * Math.PI) / 12
          c.moveTo(ring.x + r * Math.cos(a), ring.y + r * Math.sin(a))
          const tail = r * (0.9 - 0.18 * Math.cos(23 * i))
          c.lineTo(ring.x + tail * Math.cos(a), ring.y + tail * Math.sin(a))
        }
        c.stroke()
      }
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
    if (!intersects(view, p.x, p.y, (2 * p.s + 7) / zoom)) continue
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
  discoveries(c, g, px, x, y, w, h, save.reduce)
  drawPredators(c, g, px)
  combatCues(c, visible, px, x, y, w, h)
  localMeal = visible.some(
    (e) =>
      e.stage === g.rank &&
      isOrganic(e) &&
      e.x > x + 10 * px &&
      e.x < x + w - 10 * px &&
      e.y > y + 110 * px &&
      e.y < y + h * 0.72 &&
      (joystick === -1 || Math.hypot((e.x - x) / px - ox, (e.y - y) / px - oy) > 80),
  )
  if (
    active &&
    !visible.some((e) => e.chargeLane) &&
    !g.pursuit &&
    !g.tremor &&
    !g.predators.danger &&
    (!localMeal || g.rank > 6 || g.hunger < 25) &&
    mealTarget &&
    !mealTarget.dead &&
    g.world.entities.includes(mealTarget)
  )
    drawTrailMarker(c, mealTarget, px)
  if (g.tremor) {
    const f = g.tremor
    c.save()
    c.translate(f.x, f.y)
    c.rotate(f.angle)
    c.fillStyle = '#ff331437'
    c.strokeStyle = '#ff6249'
    c.lineWidth = 2 * px
    c.beginPath()
    c.ellipse(0, 0, f.length, f.r, 0, 0, Math.PI * 2)
    c.fill()
    c.stroke()
    c.setLineDash([5 * px, 4 * px])
    c.strokeStyle = '#ffe897'
    c.beginPath()
    const remaining = Math.min(1, Math.max(0, (f.until - g.time) / f.lead))
    c.ellipse(0, 0, f.length * remaining, f.r * remaining, 0, 0, Math.PI * 2)
    c.stroke()
    c.restore()
  }
  if (g.flash > 0 && !save.reduce) {
    c.fillStyle = 'rgba(255,60,24,' + g.flash * 0.35 + ')'
    c.fillRect(x, y, w, h)
  }
}
// Keep a short bearing pointer beside the head even when the meal is
// beyond the narrow phone viewport. Brackets identify the exact target.
function drawTrailMarker(c: CanvasRenderingContext2D, e: Entity, px: number) {
  const m = g.m,
    dx = e.x - m.x,
    dy = e.y - m.y,
    d = Math.hypot(dx, dy)
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.translate(e.x, e.y)
  const radius = Math.max(14 * px, e.r * 1.25 + 3 * px)
  c.beginPath()
  for (let n = 0; n < 4; n++) {
    const a = (n * Math.PI) / 2 + 0.34
    c.moveTo(radius * Math.cos(a), radius * Math.sin(a))
    c.arc(0, 0, radius, a, a + 0.88)
  }
  c.strokeStyle = '#051e1dec'
  c.lineWidth = 4 * px
  c.stroke()
  c.strokeStyle = '#88ffb6'
  c.lineWidth = 2 * px
  c.stroke()
  if (d > radius + 48 * px) {
    c.translate(-dx, -dy)
    c.rotate(Math.atan2(dy, dx))
    c.scale(px, px)
    if (g.rank <= 6) {
      // Directional vibration fades out as soon as a food patch is visible.
      for (let i = 0; i < 2; i++) {
        const phase = save.reduce ? 0.3 : (g.time * 1.25 + i / 2) % 1
        c.beginPath()
        c.arc(0, 0, 36 + phase * 19 + i * (save.reduce ? 6 : 0), -0.27, 0.27)
        c.globalAlpha = 1 - phase
        c.strokeStyle = '#08231c'
        c.lineWidth = 5
        c.stroke()
        c.strokeStyle = '#83ffc0'
        c.lineWidth = 2.5
        c.stroke()
      }
      c.restore()
      return
    }
    const start = Math.min(80, Math.max(38, (23 * g.size) / px + 10))
    if (d / px > start + radius / px + 10) {
      c.translate(start, 0)
      c.beginPath()
      c.moveTo(-7, -8)
      c.lineTo(9, 0)
      c.lineTo(-7, 8)
      c.lineTo(-3, 0)
      c.closePath()
      c.lineWidth = 4
      c.strokeStyle = '#062324'
      c.stroke()
      c.fillStyle = '#88ffb6'
      c.fill()
    }
  }
  c.restore()
}
let stamp = 0
let lastPaint = 0,
  lastGarage = -Infinity
function loop(now: number) {
  const dt = Math.max(0, Math.min(0.075, (now - last) / 1000))
  last = now
  if (mode === 'game' && !active) {
    // play() paints once. Late image loads and the asynchronous relief bake
    // are the only changes until input. Resize paints synchronously.
    if (paintedRevision !== artRevision) render()
  } else if (mode === 'game') {
    const key = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
    const dx = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'),
      dy = key('KeyS', 'ArrowDown') - key('KeyW', 'ArrowUp')
    const cmd = { x: dx || input.x, y: dy || input.y, boost: keys.has('Space') || input.boost }
    acc += dt
    while (acc >= 1 / 120) {
      acc -= 1 / 120
      g.step(1 / 120, cmd)
    }
    const previous = graphics.current
    graphics.sample(dt)
    soundFrame(g)
    if (previous.scale !== graphics.current.scale) {
      resize()
      lastPaint = now
    } else if (now - lastPaint >= graphics.current.interval) {
      render()
      lastPaint = now
    }
    if (g.health <= 0) over()
    else if (g.draft.length) draft()
    else if (now > stamp) {
      hud()
      stamp = now + 50
    }
  } else if (mode === 'garage' && !document.hidden && now - lastGarage >= (save.reduce ? 500 : 1000 / 30)) {
    machine(save.reduce ? 0 : now / 1000)
    lastGarage = now
  }
  requestAnimationFrame(loop)
}
window.onresize = resize
resize()
home()
const requestedRenderer = new URLSearchParams(location.search).get('renderer')
if (requestedRenderer === 'three' || requestedRenderer === 'compare') void selectRenderer(requestedRenderer)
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
