import { graphics } from '../graphics.ts'
import type { Break } from '../materials.ts'
import { footing } from '../frontier.ts'
import { pool } from '../atmosphere.ts'
import * as T from 'three'
import { modelPass } from '../creaturePass.ts'
import { hatch } from '../fauna.ts'
import { armored } from '../minerals.ts'
import { instance, type Model } from './sculpt.ts'
import { builders } from './roster.ts'
import { skinMaterial } from './material.ts'

import { loadDistant } from './distant.ts'
// A missing optional LOD should never prevent the full renderer from starting.
const distant = await loadDistant().catch(() => undefined)

// Length and ground offset in world units. Floating bodies use their center.
const dimensions: Record<string, [number, number?]> = {
  cell: [2.6],
  grub: [6, 1.18],
  bug: [5.5, 1.08],
  mouse: [40, 10],
  lizard: [44, 10],
  stinger: [31, 10],
  crab: [70, 19],
  goat: [31, 10.6],
  bird: [34, 6],
  boar: [49, 14],
  rhino: [104, 30],
  centipede: [640, 85],
  colossus: [580, 158],
}
function spawn(model: Model) {
  const material = skinMaterial(true)
  const actor = instance(model, material)
  actor.mesh.matrixAutoUpdate = false
  actor.mesh.renderOrder = -4
  return { actor, material, tr: new DOMMatrix(), floor: 0, width: 0, heightScale: 1, lean: 0 }
}
type Slot = ReturnType<typeof spawn>
export function wildlife(scene: T.Scene, c: CanvasRenderingContext2D) {
  let impacts: readonly Break[] = []
  const lowDetail = new WeakSet<object>()
  const reactions = new WeakMap<object, { time: number; value: number; rebound: number }>()
  const pools = new Map<string, { model: Model; small?: T.BufferGeometry; slots: Slot[]; count: number }>()
  const turn = new T.Matrix4().makeRotationFromEuler(new T.Euler(0.12, -0.18, 0))
  modelPass.set(c, (e, t, pose, brace) => {
    const name =
      e.kind === 'scorpion' ? (e.stage === 4 ? 'mouse' : e.stage === 5 ? 'lizard' : 'stinger') : e.kind
    if (!Object.hasOwn(builders, name)) return false
    if (name === 'lizard' && e.young && e.young.age < 2.1) {
      if (!e.escape && !e.refuge && Math.abs(e.home! - e.x) < 8) hatch(c, e, t)
      if (e.young.age < 0) return true
    }
    const size = e.size ?? 1,
      [length, foot] = dimensions[name]
    const tr = c.getTransform()
    const projected = Math.hypot(tr.a, tr.b) * length * size
    const margin = projected * 1.35 + 32
    if (tr.e < -margin || tr.e > c.canvas.width + margin || tr.f < -margin || tr.f > c.canvas.height + margin)
      return true
    let p = pools.get(name)
    if (!p) {
      p = { model: builders[name as keyof typeof builders](), slots: [], count: 0 }
      pools.set(name, p)
    }
    if (p.count === p.slots.length) {
      const slot = spawn(p.model)
      p.slots.push(slot)
      scene.add(slot.actor.mesh)
    }
    const slot = p.slots[p.count++],
      { actor, material } = slot
    slot.width = length * size
    slot.floor = footing[e.kind] ?? (foot ?? (length * p.model.height) / 200) * size
    if (name === 'cell') pool(c, 0, 0, size * 2.7, size * 2.7, '26ffff', 0.74)
    const mode = e.reaction?.mode
    if (mode === 'brace') brace = Math.max(brace, 0.84)
    if (mode === 'charge') brace = 0.08
    if (e.job?.work) brace = 0.8 + 0.6 * Math.sin(t * 19)
    if (e.activity === 'Clash' || e.activity === 'Hunting') brace = 0.9
    if (e.activity === 'Feeding') brace = 0.65 + 0.5 * Math.sin(t * 13)
    if (e.reaction?.hidden) brace = 1.5
    if (t && !e.reaction?.hidden) {
      // A pressure wave arrives later at distant animals. This affects the
      // pose only, never hit tests, navigation or the AI's current activity.
      for (const hit of impacts) {
        const age = t - hit.at
        if (age < 0 || age > 0.58) continue
        const range = hit.r * 4 + slot.width * 0.42
        const d = Math.hypot(e.x - hit.x, e.y - hit.y) / range
        const elapsed = age - d * 0.14
        if (d < 1 && elapsed > 0 && elapsed < 0.44)
          brace = Math.max(brace, (1 - d * d) * Math.sin((Math.PI * elapsed) / 0.44))
      }
      let response = reactions.get(e)
      if (!response || t < response.time || t - response.time > 0.25) {
        response = { time: t, value: brace, rebound: 0 }
        reactions.set(e, response)
      }
      const rate =
        (brace > response.value ? 22 : 11) *
        (name === 'rhino' || name === 'colossus' ? 0.61 : name === 'crab' || name === 'stinger' ? 1.4 : 1)
      const dt = t - response.time
      const change = (brace - response.value) * (1 - Math.exp(-rate * dt))
      response.rebound = response.rebound * Math.exp(-dt * 9) + change
      response.value += change
      response.time = t
      brace = response.value
    }
    const emerge = e.young ? Math.max(0, 1 - e.young.age / 0.44) : 0
    const stance = mode === 'alert' ? 0.09 : mode === 'brace' ? -0.16 : mode === 'flee' ? -0.05 : 0
    const breath = t ? (1 - (pose?.effort ?? 0)) * 0.018 * Math.sin(t * 3 + (e.phase ?? 0)) : 0
    const grounded = foot && name !== 'bird' && !e.caught && !e.escape && !e.reaction?.hidden
    const heavy = name === 'rhino' || name === 'colossus'
    const skitter = name === 'crab' || name === 'stinger' || name === 'centipede'
    const effort = grounded && t ? (pose?.effort ?? 0) : 0
    const phase = pose?.phase ?? 0
    const stride = (heavy ? 0.043 : skitter ? 0.014 : 0.032) * effort * Math.cos(2 * phase)
    // Pivot the weight transfer about the floor, leaving the planted feet in place.
    const lean =
      grounded && t
        ? (skitter ? 0.045 : 0.095) * brace + (heavy ? 0.068 : 0.039) * effort * Math.sin(phase)
        : 0
    if (grounded) {
      const w = slot.width,
        y = slot.floor
      const load = effort * Math.sin(phase)
      pool(c, -0.065 * w, y - 0.013 * w, 0.57 * w, 0.092 * w, '030410', 0.68)
      for (const side of [-1, 1]) {
        const weight = 0.78 + 0.18 * side * load
        pool(c, (side * (skitter ? 0.3 : 0.26) - 0.04) * w, y, 0.235 * w, 0.047 * w, '02020b', weight)
      }
    }
    const recoil = t && !e.reaction?.hidden ? (reactions.get(e)?.rebound ?? 0) : 0
    slot.heightScale = 1 - 0.074 * recoil + breath + stride + stance - 0.12 * brace - 0.44 * emerge
    slot.tr = tr
    // Hysteresis follows the entity, even when pooled draw order changes.
    const small = projected < (lowDetail.has(e) ? 132 : 112) + (1 - graphics.current.detail) * 72
    if (small && distant) {
      lowDetail.add(e)
      p.small ??= distant(name, p.model.geometry)
      actor.mesh.geometry = p.small
    } else {
      lowDetail.delete(e)
      actor.mesh.geometry = p.model.geometry
    }
    const attack = t && (mode === 'charge' || e.activity === 'Hunting' || e.activity === 'Clash')
    slot.lean = lean + (attack ? 0.14 : 0) - (grounded ? 0.18 * recoil : 0)
    actor.mesh.visible = true
    material.color.setHex(armored(e) ? 0x93faff : e.colony?.caldera ? 0xff9560 : 0xffffff)
    material.emissive.setHex(armored(e) ? 0x094054 : e.colony?.caldera ? 0x561303 : 0x000000)
    if (mode === 'brace') material.emissive.setHex(0x632110)
    if (t && (e.guard ?? 0) > t + 0.77) material.emissive.setHex(0x906648)
    material.opacity = c.globalAlpha
    if (material.transparent !== material.opacity < 1) {
      material.transparent = material.opacity < 1
      material.needsUpdate = true
    }
    actor.pose({
      time: t,
      recoil,
      phase: pose?.phase ?? (e.phase ?? 0) + t * 5,
      effort: pose?.effort ?? 0,
      brace: e.reaction?.hidden ? 1 : brace,
      form: e.form ?? 1,
    })
    return true
  })
  return {
    begin(stones: readonly Break[]) {
      impacts = stones
      for (const p of pools.values()) {
        for (let i = 0; i < p.count; i++) p.slots[i].actor.mesh.visible = false
        p.count = 0
      }
    },
    place(camera: T.OrthographicCamera, pixels: number) {
      for (const p of pools.values())
        for (let i = 0; i < p.count; i++) {
          const { actor, tr, width, floor, heightScale, lean } = p.slots[i],
            s = width / (100 * pixels)
          actor.mesh.matrix
            .set(
              tr.a * s,
              (lean * tr.a - tr.c) * s * heightScale,
              0,
              camera.left + (tr.e + tr.c * floor) / pixels,
              -tr.b * s,
              (tr.d - lean * tr.b) * s * heightScale,
              0,
              camera.top - (tr.f + tr.d * floor) / pixels,
              0,
              0,
              Math.hypot(tr.a, tr.b) * s,
              0,
              0,
              0,
              0,
              1,
            )
            .multiply(turn)
          actor.mesh.matrixWorldNeedsUpdate = true
        }
    },
    dispose() {
      modelPass.delete(c)
      for (const p of pools.values()) {
        if (p.small !== p.model.geometry) p.small?.dispose()
        p.model.geometry.dispose()
        for (const { actor, material } of p.slots) {
          scene.remove(actor.mesh)
          actor.dispose()
          material.dispose()
        }
      }
      pools.clear()
    },
  }
}
