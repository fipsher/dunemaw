import { footing, giant, tiny, species, type Frontier } from './frontier.ts'
import { layerAt, layers } from './depth.ts'
export type Kind =
  | Frontier
  | 'goat'
  | 'bird'
  | 'cell'
  | 'bug'
  | 'battery'
  | 'crystal'
  | 'truck'
  | 'tank'
  | 'heli'
  | 'mine'
  | 'rock'
  | 'factory'
  | 'barrel'
  | 'mole'
  | 'shot'
  | 'train'
  | 'cache'
  | 'vent'
export type Entity = {
  id: string
  kind: Kind
  x: number
  y: number
  r: number
  tier: number
  hp: number
  dead: boolean
  vx?: number
  vy?: number
  warn?: number
  home?: number
  base?: number
  cooldown?: number
  life?: number
  phase?: number
  guard?: number
  boss?: string
  vent?: boolean
  burrow?: { x: number; y: number }[]
  guardian?: number
  power?: number
}
const width = 800
const biomes = ['Quarry', 'Farmland', 'Foundry', 'Badlands', 'City', 'Glacier', 'Caldera']
const radii: Record<Kind, number> = {
  grub: 2.6,
  scout: 3,
  scorpion: 12,
  spider: 12,
  boar: 18,
  excavator: 20,
  crab: 26,
  hover: 24,
  rhino: 38,
  saw: 39,
  walker: 59,
  centipede: 76,
  colossus: 143,
  goat: 11,
  bird: 10,
  cell: 1.3,
  bug: 2.5,
  battery: 11,
  crystal: 9,
  truck: 19,
  tank: 20,
  heli: 19,
  mine: 12,
  rock: 35,
  factory: 38,
  barrel: 12,
  mole: 28,
  shot: 6,
  train: 21,
  cache: 15,
  vent: 16,
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(v, b))
function rng(s: number) {
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let a = Math.imul(s ^ (s >>> 15), 1 | s)
    a ^= a + Math.imul(a ^ (a >>> 7), 61 | a)
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296
  }
}
function zone(i: number) {
  const n = biomes.length
  return ((Math.floor((i + 2) / 4) % n) + n) % n
}
function create(id: string, kind: Kind, x: number, y = -radii[kind], tier = 1): Entity {
  return {
    id,
    kind,
    x,
    y,
    r: radii[kind],
    tier,
    power: kind === 'rock' ? Math.ceil(layers[layerAt(y)].power * 1.2) : undefined,
    hp: kind === 'mole' ? 3 : 1,
    dead: false,
    home: x,
    base: y,
    vx: 0,
    vy: 0,
  }
}

export class World {
  entities: Entity[] = []
  rank = 1
  micro = true
  titan?: Entity
  private feeding = false
  private nextPocket = 1
  private nextTitan = 8
  galleries: Entity[] = []
  threat = 1
  biome = biomes[0]
  event = ''
  goal: { x: number; y: number } | null = null
  private seed: number
  private chunks = new Map<string, Entity[]>()
  private guardians = new Map<number, Entity>()
  private center = NaN
  private first = NaN
  private last = NaN
  private removed = new Set<string>()
  private targets: Entity[] = []
  private actors: Entity[] = []
  private serial = 0
  private wave = 0
  private nextEvent = 30
  private expires = 0
  private nextPatrol = 15
  private nextMetro = 0
  private patrols = 0
  private calmUntil = 0
  private clock = 0
  private lastX = 0
  private dir = 1

  private cacheMultiplier: number
  constructor(seed: number, cacheBonus = 0) {
    this.cacheMultiplier = 1 + clamp(cacheBonus, 0, 0.5)
    this.seed = seed
    this.load(0, 40)
  }

  // Spawn once per run at the chosen launch station, outside streamed chunks.
  nest(y: number) {
    this.feeding = true
    this.load(0, y)
    // Keep the first feeding lane clear, including after chunk eviction.
    for (const e of this.entities) {
      if (e.kind === 'rock' && e.x < 180 + e.r && e.x > -e.r - 12 && Math.abs(e.y - y) < e.r + 15) {
        e.dead = true
        this.removed.add(e.id)
      }
    }
    // A ribbon of cells runs through the first pocket in either direction.
    for (const side of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const cell = this.spawn('cell', side * (8 + i * 9), y)
        cell.phase = i * 1.7
        cell.life = 15
      }
    for (let i = 0; i < 12; i++) {
      const angle = i * 2.4
      const cell = this.spawn('cell', Math.cos(angle) * (14 + i), y + Math.sin(angle) * (19 + i))
      cell.phase = angle
      cell.life = 15
    }
    // Branches give players who turn away from the straight lane a second route.
    for (const angle of [
      Math.PI,
      Math.PI / 2,
      Math.PI * 0.25,
      Math.PI * 0.75,
      -Math.PI * 0.13,
      -Math.PI * 0.87,
    ]) {
      for (let j = 0; j < 7; j++) {
        const d = 32 + j * 10
        const e = this.spawn(
          j < 3 ? 'cell' : j % 2 ? 'grub' : 'bug',
          d * Math.cos(angle),
          y + d * Math.sin(angle),
        )
        e.phase = j + angle
        e.life = 25
      }
    }
    for (let i = 0; i < 3; i++) {
      const bug = this.spawn(i === 1 ? 'grub' : 'bug', 57 + 21 * i, y)
      bug.phase = i * 2
      bug.life = 24
    }
  }

  // A chunk owns its moving inhabitants. Only destroyed IDs outlive evicted chunks.
  private generate(i: number) {
    const roll = rng(this.seed ^ Math.imul(i, 0x9e3779b1)),
      left = i * width,
      area = zone(i)
    const list: Entity[] = []
    function put(k: Kind, x: number, y?: number, tier?: number) {
      const e = create(i + ':' + list.length, k, left + x, y, tier)
      e.phase = roll() * Math.PI * 2
      list.push(e)
      return e
    }
    const start = i === 0 || i === -1
    const herd = i === 0 ? 90 : i === -1 ? 580 : 60 + roll() * 90
    if (area === 4) {
      for (const x of [65, 170, 276]) put('factory', x, undefined, x === 170 ? 4 : 2)
      put('truck', 526)
      put('truck', 735)
    } else for (let n = 0; n < (area === 1 ? 5 : 3); n++) put('goat', herd + 38 * n)
    const spot = i === -1 ? 230 : 380
    put('truck', spot)
    put('barrel', spot + 68)
    if (i !== -1) {
      if (area === 2 || area === 4 || roll() < 0.38) {
        const tier = area === 2 ? 4 + Math.floor(roll() * 3) : 3
        const facility = put('factory', 630, undefined, tier)
        facility.r += 4 * (tier - 3)
        facility.base = facility.y = -facility.r
      } else put('truck', 620)
    }
    for (let n = 0; n < 3; n++) put('bird', 255 + 48 * n, -98 - roll() * 40)
    if (start || i % 3 === 0)
      put('battery', start ? (i === 0 ? 230 : 534) : 300 + roll() * 150, 72 + roll() * 18)
    // Keep an open rail corridor at y=350 and fuel on all three hunting layers.
    for (let row = 0; row < 3; row++) {
      const depth = [114, 284, 520][row] + roll() * 58
      const bx = 35 + roll() * 340
      // Stagger feeding grounds so a straight line cannot sustain a run.
      if ((i + row) % 2 === 0)
        for (let n = 0; n < 3; n++) put('bug', bx + n * 35, depth + 10 * Math.sin(n + row))
      if (row && (((i + row) % 4) + 4) % 4 === 1) put('battery', 600 + roll() * 120, depth)
      const ore = 45 + roll() * 490
      for (let n = 0; n <= row; n++) put('crystal', ore + n * 38, [193, 410, 675][row] + roll() * 10)
    }
    for (let n = 0; n < 3; n++) {
      const r = put('rock', 115 + n * 260 + roll() * 45, 248, 2 + (n % 2))
      r.r = 26 + roll() * 10
      put('rock', 70 + n * 260 + roll() * 90, 495, 3 + Math.floor(roll() * 3)).r = 32 + roll() * 15
    }
    put('mine', 575, 206)
    put('mine', 730, 655)
    if (!start) {
      put('mine', 510, 50)
      if (area === 3) put('mine', 240, 380)
    }
    if (area === 5) {
      // Alternating fuel pockets and mine clusters reward a precise slalom.
      for (let j = 0; j < 4; j++) {
        const cx = 84 + j * 187,
          cy = j % 2 ? 421 : 170
        put('battery', cx, cy)
        put('mine', cx + 68, cy - 36)
        put('crystal', cx + 36, cy + 21)
      }
    }
    if (area === 6) {
      for (const cx of [180, 535]) {
        const vent = put('vent', cx, 648)
        vent.vent = true
        vent.cooldown = 1.6 + roll() * 2
        for (let j = -1; j < 2; j++) put('crystal', cx + j * 37, 545 - Math.abs(j) * 8)
      }
    }
    if (!start && roll() < 0.075 * this.cacheMultiplier) put('cache', 490, 365 + roll() * 65)
    if (!start) put('crystal', 95 + roll() * 125, 48)
    const nestX = i === 0 ? 460 : 270 + roll() * 240
    const nestY = i === 0 ? 78 : 135 + roll() * 50
    if (start || i % 2 !== 0) for (let n = 0; n < 3; n++) put('bug', nestX + 36 * n, nestY + 8 * Math.sin(n))
    put('scout', 310, -55)
    put(i % 2 ? 'spider' : 'scorpion', 215, 155)
    if (i % 5 === 0) put(i % 2 ? 'boar' : 'excavator', 470, i % 2 ? -14 : -15)
    else put('excavator', 470, 155)
    put(i % 3 ? 'crab' : 'hover', 470, i % 3 ? 288 : -160)
    if (!start) put('saw', 640, 413)
    return list.filter((e) => !this.removed.has(e.id))
  }

  // Every deep chunk contains a winding line of ore, food, a fuel pocket,
  // and a heavier seam hiding more valuable salvage.
  private deepChunk(col: number, row: number) {
    const roll = rng(this.seed ^ Math.imul(col, 0x9e3779b1) ^ Math.imul(row, 0x85ebca6b))
    const list: Entity[] = []
    const put = (kind: Kind, x: number, y: number) => {
      const e = create('d' + row + ':' + col + ':' + list.length, kind, col * width + x, row * 720 + y)
      e.phase = roll() * Math.PI * 2
      list.push(e)
      return e
    }
    const pocket = layerAt(row * 720 + 360)
    for (let n = 0; n < 3; n++) {
      const offset = 240 * n,
        vein = 60 + roll() * 435,
        h = offset + 42 + roll() * 40
      for (let j = 0; j < (pocket === 5 ? 5 : 3); j++) put('crystal', vein + 34 * j, h + 13 * Math.sin(j + n))
      put('battery', n % 2 ? 54 + roll() * 220 : 510 + roll() * 200, offset + 160)
      const rock = put('rock', n % 2 ? 520 + roll() * 190 : 55 + roll() * 130, offset + 175)
      rock.r = 24 + roll() * 20
      const hazard = put(pocket === 6 || roll() < 0.24 ? 'vent' : 'mine', 350 + roll() * 90, offset + 180)
      hazard.cooldown = 2 + roll() * 3
    }
    const den = 210 + roll() * 60
    for (let n = 0; n < 3; n++) put(n === 1 ? 'grub' : 'bug', den + 34 * n, 400 + 12 * Math.sin(n))
    if (roll() < (pocket === 7 ? 0.24 : 0.12) * this.cacheMultiplier) put('cache', 590 + roll() * 115, 470)
    // Separate hunting lanes between the ore seams and the rock shelves.
    put(col % 2 ? 'scorpion' : 'spider', 255 + roll() * 80, 110)
    put(col % 2 ? 'spider' : 'scorpion', 628 + roll() * 90, 337)
    put('excavator', 155, 330)
    put('crab', 410, 245)
    const floor = layerAt(row * 720 + 547)
    put(floor === 6 ? 'rhino' : floor >= 3 && (row + col) % 3 === 0 ? 'walker' : 'saw', 550, 547)
    return list.filter((e) => !this.removed.has(e.id))
  }

  private guardLayer(x: number, y: number) {
    const index = layerAt(y)
    if (!index) return
    let guardian = this.guardians.get(index)
    if (!guardian) {
      guardian = create('guardian:' + index, 'mole', x + this.dir * 295, layers[index].depth + 65)
      guardian.guardian = index
      guardian.boss = 'Guardian'
      guardian.hp = 3 + Math.floor(index / 4)
      guardian.r = 30 + index
      this.guardians.set(index, guardian)
    }
    if (guardian.dead) return
    if (Math.hypot(x - guardian.x, y - guardian.y) > 950) {
      guardian.x = x + this.dir * 395
      guardian.y = y
    }
    this.entities.push(guardian)
  }

  private load(x: number, y: number) {
    const i = Math.floor(x / width)
    this.biome = biomes[zone(i)]
    const first = Math.max(0, Math.floor((y - 680) / 720)),
      last = Math.max(0, Math.floor((y + 680) / 720))
    if (i !== this.center || first !== this.first || last !== this.last) {
      this.center = i
      this.first = first
      this.last = last
      const keep = new Set<string>()
      for (let row = first; row <= last; row++)
        for (let j = i - 1; j <= i + 1; j++) {
          const key = row + ':' + j
          keep.add(key)
          if (!this.chunks.has(key))
            this.chunks.set(key, row === 0 ? this.generate(j) : this.deepChunk(j, row))
        }
      for (const key of this.chunks.keys()) if (!keep.has(key)) this.chunks.delete(key)
    }
    this.entities.length = 0
    this.galleries.length = 0
    for (const chunk of this.chunks.values())
      for (const e of chunk) {
        if (e.base! > 0 && footing[e.kind] && Math.abs(e.base! - y) < 900) this.galleries.push(e)
        if (e.dead || (this.rank > 1 && tiny(e.kind)) || Math.abs(e.y - y) > 730) continue
        if (e.kind === 'mine' && e.y < 100 && this.clock < 45) continue
        this.entities.push(e)
      }
    this.guardLayer(x, y)
    for (const e of this.actors)
      if (!e.dead && !(this.rank > 1 && tiny(e.kind)) && (this.micro || e.kind !== 'cell'))
        this.entities.push(e)
  }

  blocked(x: number, y: number, boost: boolean, power: number) {
    // Older callers supplied a 1..6 tier; modern callers already include boost in power.
    const available = power >= 1 && power <= 6 ? layers[power - 1 + Number(boost)].power * 1.2 : power
    return this.entities.some(
      (e) =>
        e.kind === 'rock' &&
        !e.dead &&
        (e.power ?? 0) > available &&
        (e.x - x) ** 2 + (e.y - y) ** 2 < (e.r + 10) ** 2,
    )
  }

  hurt(e: Entity) {
    if (e.dead || (e.guard ?? 0) > this.clock) return false
    if (--e.hp > 0) {
      e.guard = this.clock + 1
      e.vx = -(e.vx || 100)
      if (e.kind === 'mole') e.vy = -((e.vy ?? 0) + 40)
      if (this.targets.includes(e)) this.track()
      return false
    }
    e.dead = true
    if (!e.id.startsWith('@')) this.removed.add(e.id)
    if (e.boss) this.calmUntil = this.clock + 25
    if (this.targets.includes(e)) this.track()
    return true
  }

  private spawn(kind: Kind, x: number, y?: number, tier = 1) {
    const e = create('@' + this.serial++, kind, x, y, tier)
    this.actors.push(e)
    return e
  }
  private track() {
    const next = this.targets.find((e) => !e.dead)
    if (!next) {
      this.targets = []
      this.event = ''
      this.goal = null
      return
    }
    this.goal = { x: next.x, y: next.y }
    const labels: Partial<Record<Kind, string>> = {
      crystal: 'Crystal rush',
      truck: 'Fuel convoy',
      train: 'Metro heist',
    }
    this.event =
      (next.boss ?? labels[next.kind]) +
      ' · ' +
      (next.boss ? next.hp + ' HP' : this.targets.filter((e) => e.dead).length + '/' + this.targets.length)
  }
  private encounter(x: number, y: number) {
    const side = this.dir
    const type = this.wave < 4 ? this.wave : Math.floor(this.wave / 2 - 2) % 3
    this.wave++
    const boss =
      this.wave === 4
        ? 'Iron Mole'
        : this.wave > 4 && this.wave % 2 === 0
          ? ['Iron Mole', 'Flying Fortress', 'Armored Express'][(this.wave / 2 - 2) % 3]
          : undefined
    this.nextEvent = this.clock + 65
    this.expires = this.clock + (boss ? 55 : 32)
    const index = layerAt(y)
    const rushDepth =
      index === 0 ? 88 : clamp(y, layers[index].depth + 28, (layers[index + 1]?.depth ?? Infinity) - 28)
    if (y >= 710) {
      if (boss) {
        const e = this.spawn('mole', x + side * 490, y + 48)
        e.boss = 'Iron Mole'
        e.hp = 4
        this.targets.push(e)
      } else {
        for (let j = 0; j < 7; j++)
          this.targets.push(
            this.spawn('crystal', x + side * (490 + 34 * j), rushDepth + Math.sin(j) * (index ? 18 : 6)),
          )
      }
      return
    }
    if (boss) {
      const offset = x + side * 490
      const e =
        boss === 'Iron Mole'
          ? this.spawn('mole', offset, 248)
          : boss === 'Flying Fortress'
            ? this.spawn('heli', offset, -110, 2)
            : this.spawn('train', offset, 350, 2)
      e.boss = boss
      e.r = e.kind === 'mole' ? 28 : 34
      e.hp = Math.min(6, 3 + Math.floor((this.wave - 4) / 4))
      e.vx = e.kind === 'train' ? side * 105 : -side * 112
      this.targets.push(e)
      return
    }
    const total = [7, 3, 4][type]
    for (let n = 0; n < total; n++) {
      const a = x + side * (490 + n * [36, 100, 55][type])
      const e =
        type === 0
          ? this.spawn('crystal', a, rushDepth + (index ? 14 : 6) * Math.sin(n))
          : type === 1
            ? this.spawn('truck', a)
            : this.spawn('train', a, 350)
      e.vx = side * [0, 55, 91][type]
      this.targets.push(e)
    }
  }

  private fire(e: Entity, dt: number, x: number, y: number) {
    const dx = x - e.x,
      dy = y - e.y,
      d = Math.hypot(dx, dy)
    const ready = d < 465 && (e.kind === 'train' || species(e.kind) ? Math.abs(dy) < 175 : y < 130)
    e.cooldown = ready ? (e.cooldown ?? 2.3) - dt : 1.75
    e.warn = clamp(1 - e.cooldown, 0, 1)
    if (e.cooldown > 0 || d < 55) return
    const shot = this.spawn('shot', e.x, e.y)
    shot.vx = (dx * 235) / d
    shot.vy = (dy * 235) / d
    shot.life = 2
    e.cooldown = e.boss ? 2.1 : 4.3 - this.threat * 0.35
    e.warn = 0
  }
  private crossing(x: number, y: number) {
    const t = this.titan
    const volcanic = layerAt(y) === 6
    if (
      t &&
      (t.dead ||
        (t.kind === 'colossus') !== volcanic ||
        y < 1300 ||
        Math.abs(t.y - y) > 650 ||
        Math.abs(t.x - x) > 1300)
    ) {
      t.dead = true
      this.titan = undefined
      this.nextTitan = this.clock + (t.hp <= 0 ? 42 : 16)
    }
    if (this.titan || this.clock < this.nextTitan || y < 1300) return
    const borer = !volcanic
    const e = this.spawn(borer ? 'centipede' : 'colossus', x + this.dir * 570, y)
    e.vx = -this.dir * (borer ? 104 : 80)
    e.hp = 3
    e.cooldown = 2.4
    e.life = 50
    this.titan = e
  }
  step(dt: number, x: number, y: number, time: number, score: number) {
    this.clock = time
    if (Math.abs(x - this.lastX) > 0.01) this.dir = Math.sign(x - this.lastX)
    this.lastX = x
    this.threat =
      time < this.calmUntil ? 1 : 1 + Math.min(4, Math.floor(time / 75 + Math.min(1, score / 5000)))
    if (time >= this.expires) for (const e of this.targets) e.dead = true
    if (time >= this.nextEvent) {
      this.targets = []
      this.encounter(x, y)
    }
    if (time >= this.nextPatrol && time >= this.calmUntil && y < 710) {
      const kind = this.threat >= 2 && this.patrols % 2 ? 'heli' : 'tank'
      this.patrols++
      const tier = kind === 'heli' ? 1 : Math.max(2, this.threat)
      const e = this.spawn(kind, x + this.dir * 485, kind === 'heli' ? -133 : -20, tier)
      if (kind === 'tank') {
        e.r += 3 * (tier - 2)
        e.base = e.y = -e.r
      }
      e.life = 25
      this.nextPatrol = time + 29 - 3 * this.threat
    }
    if (y < 710 && zone(Math.floor(x / width)) === 4 && time >= this.nextMetro) {
      for (let i = 0; i < 4; i++) {
        const car = this.spawn('train', x + this.dir * (560 + i * 55), 350)
        car.vx = -this.dir * 125
        car.life = 12
      }
      this.nextMetro = time + 14
    }
    this.crossing(x, y)
    // Keep a small pocket within steering distance if the player leaves the nest.
    if (this.feeding && this.rank === 1 && y >= 0 && time >= this.nextPocket) {
      this.nextPocket = time + 1
      const nearby = this.actors.some(
        (e) =>
          !e.dead && tiny(e.kind) && (e.kind === 'cell') === this.micro && Math.hypot(e.x - x, e.y - y) < 30,
      )
      if (!nearby) {
        for (let j = 0; j < 8; j++) {
          const a = (j * Math.PI) / 4
          const food = this.spawn(
            this.micro ? 'cell' : j % 2 ? 'grub' : 'bug',
            x + Math.cos(a) * 20,
            Math.max(4, y + Math.sin(a) * 20),
          )
          food.phase = a
          food.life = 5
        }
      }
    }
    this.actors = this.actors.filter(
      (e) =>
        !e.dead &&
        !(tiny(e.kind) && (this.rank > 1 || (!this.micro && e.kind === 'cell'))) &&
        !(e.kind === 'train' && e.life !== undefined && Math.abs(e.x - x) > 2200),
    )
    this.load(x, y)
    for (const e of this.entities) {
      const dx = x - e.x,
        dy = y - e.y,
        dist = Math.hypot(dx, dy)
      const phase = e.phase ?? 0
      if (e.life !== undefined && (e.life -= dt) <= 0) {
        e.dead = true
        continue
      }
      if (giant(e.kind) || e.kind === 'mole') {
        const trail = (e.burrow ??= [])
        const last = trail.at(-1),
          step = e.kind === 'mole' ? 8 : 28
        const d = last ? Math.hypot(last.x - e.x, last.y - e.y) : 0
        if (d > step * 5) trail.length = 0
        if (!last || d >= step) {
          trail.push({ x: e.x, y: e.y })
          if (trail.length > 19) trail.shift()
        }
      }
      if (giant(e.kind)) {
        e.cooldown = Math.max(0, e.cooldown! - dt)
        if (!e.cooldown) {
          e.x += e.vx! * dt
          e.y = e.base! + 12 * Math.sin(time * 1.6)
          if (Math.abs(e.x - x) > 640 && (e.x - x) * e.vx! > 0) {
            e.vx = -e.vx!
            e.burrow = []
            e.base = y
            e.y = y
            e.cooldown = 2.4
          }
        }
        continue
      }
      if (tiny(e.kind) && e.id.startsWith('@')) {
        e.y = e.base! + Math.sin(time * 2 + phase) * (e.kind === 'cell' ? 0.65 : 1.8)
        continue
      }
      const spec = species(e.kind)
      if (spec) {
        const air = e.kind === 'scout' || e.kind === 'hover'
        const pace = air ? 1.8 : spec.power ? 0.54 : 1.04
        const reach = e.kind === 'grub' ? 6 : air ? 70 : 38
        e.vx = (e.home! + reach * Math.sin(time * pace + phase) - e.x) * 2
        e.x += e.vx * dt
        if (footing[e.kind]) e.y += (e.base! - e.y) * dt * 2
        else
          e.y +=
            (e.base! + (air ? 17 : e.kind === 'grub' ? 2 : 0) * Math.sin(time * 3 + phase) - e.y) * dt * 2
        if (e.kind === 'hover' || e.kind === 'walker') this.fire(e, dt, x, y)
        continue
      }
      switch (e.kind) {
        case 'goat':
          e.vx =
            dist < (this.rank <= 2 ? 56 : 135)
              ? -Math.sign(dx) * (this.rank <= 2 ? 28 : 46)
              : clamp((e.home! - e.x) * 0.8, -18, 18)
          e.x = clamp(e.x + e.vx * dt, e.home! - 95, e.home! + 95)
          break
        case 'bird':
        case 'bug': {
          // Follow the animation target softly so the intake can pull prey off course.
          const follow = 1 - Math.exp(-3 * dt)
          e.vx = (e.home! + 22 * Math.sin(time * 1.6 + phase * 0.21) - e.x) * 3
          e.x += (e.vx * follow) / 3
          e.y += (e.base! + 8 * Math.sin(time * 2.7 + phase) - e.y) * follow
          break
        }
        case 'mine':
          if (e.y >= 1000 && dist < 235) {
            e.cooldown = (e.cooldown ?? 3) - dt
            e.warn = clamp(1 - e.cooldown, 0, 1)
            if (e.cooldown <= 0) {
              const shot = this.spawn('shot', e.x, e.y)
              shot.vx = (dx * 180) / Math.max(1, dist)
              shot.vy = (dy * 180) / Math.max(1, dist)
              shot.life = 1.6
              e.cooldown = 4
            }
          }
          break
        case 'vent':
          if (dist > 400) break
          e.cooldown = e.cooldown! - dt
          e.warn = clamp(1 - e.cooldown, 0, 1)
          if (e.cooldown <= 0) {
            for (const vx of [-44, 0, 44]) {
              const ember = this.spawn('shot', e.x, e.y - 16)
              ember.vx = vx
              ember.vy = -210
              ember.life = 3.35
            }
            e.cooldown = 4.6
          }
          break
        case 'tank':
        case 'heli':
          if ((e.guard ?? 0) <= time) e.vx = e.boss ? clamp(dx, -190, 190) : clamp(dx * 0.75, -92, 92)
          e.x += e.vx! * dt
          if (e.kind === 'heli') e.y = e.base! + (e.boss ? 50 : 20) * Math.sin(time)
          this.fire(e, dt, x, y)
          break
        case 'mole':
          if ((e.guard ?? 0) <= time) {
            const pursuit = dist > 430 ? 225 : 120
            const angle = Math.atan2(Math.max(28, y) - e.y, dx)
            e.vx = (e.vx ?? 0) + (pursuit * Math.cos(angle) - (e.vx ?? 0)) * dt * 3
            e.vy = (e.vy ?? 0) + (pursuit * Math.sin(angle) - (e.vy ?? 0)) * dt * 3
          }
          e.x += e.vx! * dt
          e.y = clamp(
            e.y + e.vy! * dt,
            e.guardian ? layers[e.guardian].depth + 22 : 28,
            e.guardian ? (layers[e.guardian + 1]?.depth ?? Infinity) - 22 : Infinity,
          )
          break
        case 'shot':
        case 'train':
        case 'truck':
          if (e.kind === 'train' && e.boss) {
            if (Math.abs(dx) > 610) e.vx = Math.sign(dx) * 150
            this.fire(e, dt, x, y)
          }
          e.x += (e.vx ?? 0) * dt
          e.y += (e.vy ?? 0) * dt
          break
      }
    }
    if (this.targets.length) this.track()
  }
}
