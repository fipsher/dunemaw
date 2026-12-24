import { foot } from '../gait.ts'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Model, Motion, Point } from './sculpt.ts'

// The quarry is lazy-loaded. Vite emits a hashed game asset and inlines
// the same GLB in the offline inspection build.
async function readAsset(url: URL): Promise<ArrayBuffer> {
  if (url.protocol === 'file:' && typeof window === 'undefined') {
    // The Node geometry tests have no Vite asset server.
    const { process } = globalThis as typeof globalThis & {
      process: { getBuiltinModule(name: 'fs/promises'): { readFile(url: URL): Promise<Uint8Array> } }
    }
    const { readFile } = process.getBuiltinModule('fs/promises')
    return new Uint8Array(await readFile(url)).buffer
  }
  const response = await fetch(url)
  if (!response.ok) throw Error('Missing creature GLB')
  return response.arrayBuffer()
}
function rotate(name: string, m: Motion) {
  const stride = m.effort * Math.sin(m.phase)
  const head = -0.19 * (m.recoil ?? 0) + 0.055 * Math.sin(m.phase) - 0.3 * m.brace
  if (name === 'Nape') return head * 0.55
  if (name === 'Skull') return head * 0.45
  if (name === 'Tail') return stride * 0.22 + 0.15 * Math.sin(3 * m.time)
  if (!/^[FH][LR][012]$/.test(name)) return 0
  const d = (name.startsWith('HL') || name.startsWith('FR') ? 1 : -1) * stride
  const lift = 0.41 * Math.max(0, d)
  return [0.32 * d, -lift, -0.32 * d + lift][Number(name[2])]
}
// All exported bones share the same rest orientation. Use the existing
// actor pool's translation-only bind pose and keep Blender's vertex weights.
export async function fromBlender(url: URL) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await readAsset(url), '')
  gltf.scene.updateMatrixWorld(true)
  const parts: T.BufferGeometry[] = []
  let skeleton: T.Skeleton | undefined
  gltf.scene.traverse((node) => {
    const o = node as T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>
    if (!o.isSkinnedMesh) return
    skeleton = o.skeleton
    const g = o.geometry,
      count = g.attributes.position.count
    const finish = new Float32Array(count)
    finish.fill(o.material.roughness < 0.25 ? 0.82 : o.material.roughness < 0.5 ? 0.38 : 0)
    g.setAttribute('finish', new T.BufferAttribute(finish, 1))
    const rough = o.material.userData.finish
    if (rough !== undefined) finish.fill(rough < 0 || rough > 1 ? rough : Math.max(0, (0.8 - rough) * 1.32))
    const color = g.attributes.color
    const rgb = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      rgb[i * 3] = color.getX(i)
      rgb[i * 3 + 1] = color.getY(i)
      rgb[i * 3 + 2] = color.getZ(i)
    }
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    if (g.getAttribute('_heat')) {
      const heat = g.getAttribute('_heat')
      for (let i = 0; i < count; i++) if (heat.getX(i) > 0.01) finish[i] = -2.6 * heat.getX(i)
      g.deleteAttribute('_heat')
    }
    parts.push(g)
  })
  if (!skeleton || !parts.length) throw Error('Missing skin in ' + url.pathname.slice(-50))
  const rig = gltf.scene.getObjectByName('Rig')?.userData
  const flying = !!rig && skeleton.bones.some((b) => b.name.endsWith('_Gaze'))
  const motion: Record<string, [number, number, number, 'x' | 'y' | 'z']> | undefined =
    rig && JSON.parse(rig.motion)
  const bones = skeleton.bones
  // Keep the imported scene graph out of pooled actors. The callbacks only
  // retain immutable motion parameters, never a GLTF skeleton or its buffers.
  const joints: Model['joints'] = bones.map((bone) => ({
    origin: bone.getWorldPosition(new T.Vector3()).toArray() as Point,
    parent: bones.indexOf(bone.parent as T.Bone),
    pose: jointPose(bone.name, motion?.[bone.name.slice(0, 4)], flying),
  }))
  if (rig && bones.some((bone) => !motion?.[bone.name.slice(0, 4)])) throw Error('Incomplete rig metadata')
  // Three-link hooves in the imported quadrupeds share a planar bind pose.
  // Run after the hip and knee channels, when the ankle is evaluated.
  for (const [i, b] of bones.entries()) {
    if (!/(Foot|Pastern|^[FH][LR]2)$/.test(b.name)) continue
    const ankle = joints[i],
      knee = joints[ankle.parent],
      hip = joints[knee.parent]
    const [x, y, z] = ankle.origin
    const [u, v] = hip.origin
    const [a, h] = knee.origin
    const upper = Math.hypot(a - u, h - v),
      lower = Math.hypot(x - a, y - h)
    const rest = Math.atan2(h - v, a - u),
      bend = Math.atan2(y - h, x - a) - rest
    const stride = b.name.endsWith('Pastern') ? 61 : b.name.endsWith('Foot') ? 42.3 : 44.9
    const offset = u > 0 === z > 0 ? 0 : Math.PI
    const pose = ankle.pose
    ankle.pose = (bone, m) => {
      pose?.(bone, m)
      const shin = bone.parent!,
        thigh = shin.parent!
      thigh.scale.z = 1
      if (!m.time || !m.effort) return
      const step = foot(m.phase + offset + Math.PI * 2, stride, 6.4)
      const dy = y - v + step.lift
      // Shorten the reach before lifting a planted hoof off the floor.
      const reach = Math.sqrt(Math.max(0, (upper + lower) ** 2 - dy * dy))
      const dx = T.MathUtils.clamp(x - u + step.x, -reach, reach)
      const angle =
        Math.sign(bend || 1) *
        Math.acos(
          T.MathUtils.clamp(
            (dx * dx + dy * dy - upper * upper - lower * lower) / (2 * upper * lower),
            -0.998,
            0.998,
          ),
        )
      const swing =
        Math.atan2(dy, dx) - Math.atan2(lower * Math.sin(angle), upper + lower * Math.cos(angle)) - rest
      const weight = m.effort * (1 - 0.5 * Math.min(1, m.brace))
      thigh.rotation.z += weight * (swing - thigh.rotation.z)
      shin.rotation.z += weight * (angle - bend - shin.rotation.z)
      bone.rotation.z += weight * (-swing - angle + bend - bone.rotation.z)
      thigh.scale.z += 0.072 * weight * (1 - step.lift / 6.4)
    }
  }
  const geometry = mergeGeometries(parts)
  if (!geometry) throw Error('Incompatible creature primitives')
  geometry.computeBoundingSphere()
  const height = rig?.height ?? 54
  // Actors only animate bones. Share immutable vertex data with the template
  // and give each renderer its own disposable geometry and bounds.
  return (): Model => {
    const shared = new T.BufferGeometry()
    for (const [name, attribute] of Object.entries(geometry.attributes)) shared.setAttribute(name, attribute)
    shared.setIndex(geometry.index)
    shared.boundingSphere = geometry.boundingSphere!.clone()
    return { geometry: shared, joints, height }
  }
}

function jointPose(
  name: string,
  params: [number, number, number, 'x' | 'y' | 'z'] | undefined,
  flying: boolean,
) {
  if (!params)
    return (b: T.Bone, m: Motion) => {
      b.rotation.z = rotate(name, m)
      if (m.time && name === 'Skull') b.rotation.z += 0.042 * Math.sin(3.2 * m.time) * (1 - m.effort)
    }
  const [amp, phase, brace, axis] = params
  const wing = flying && axis === 'x'
  const jaw = /_(Bite|Gnash|Jaw|Crush|Mandible|Sickle|Pincer[LR]|Chela|Fang)$/.test(name)
  const feel = /_(Venom|Antenna|Ear|Feeler|Tip|Lash|Scut|Fan|Caudal[0-9]+|Tergite|Fold)$/.test(name)
  const knee = /(?:Knee|Shin[0-9]?[LR]?|Tibia|Elbow)$/.test(name) && !flying
  const neck = /_(Neck|Nape|Withers|Poll|Ram|Skull|Brow|Gaze|Cephalon|Crane)$/.test(name)
  const delay = Number(name.match(/Caudal([0-9]+)/)?.[1] ?? 0) * 0.35
  const pulse = name.endsWith('_Pulse'),
    barb = name.includes('_Barb')
  return (b: T.Bone, m: Motion) => {
    const flap = wing && m.time !== 0
    const beat = m.time * 6.4
    const base = flap ? beat + 0.23 * Math.sin(beat) : m.phase
    const strength = flap ? 0.8 : m.effort
    b.rotation[axis] = amp * Math.sin(base + phase) * strength + brace * m.brace
    if (m.time) {
      const rest = 1 - m.effort
      const recoil = m.recoil ?? 0
      if (neck) b.rotation[axis] -= 0.18 * recoil
      if (jaw) b.rotation[axis] += brace * 0.53 * recoil
      if (feel || barb)
        b.rotation[axis] +=
          0.17 * Math.sin(base + phase - delay - 0.65) * m.effort - 0.26 * recoil * Math.cos(delay)
      if (knee) {
        // Compress recovery into the swing half and leave stance nearly straight.
        const lift = Math.max(0, Math.sin(base + phase))
        b.rotation[axis] += amp * m.effort * (0.54 * lift * lift - 0.13)
      }
      if (neck) b.rotation[axis] += 0.036 * Math.sin(m.time * 3.1 + phase) * rest - 0.035 * m.brace
      if (feel) b.rotation[axis] += amp * (0.43 + 0.31 * rest) * Math.sin(3.9 * m.time + phase)
      if (jaw) {
        const snap = Math.pow(0.5 + 0.5 * Math.sin(m.time * 10 + phase), 3)
        b.rotation[axis] += brace * ((0.09 + 0.84 * m.brace) * snap - 0.34 * m.brace)
      }
    }
    if (pulse) {
      const size = 0.05 * Math.sin(4 * m.time + m.phase)
      b.scale.set(1 - size, 1 + size, 1 - size)
    }
    if (barb && m.time) b.rotation[axis] += 0.11 * Math.sin(3 * m.time + phase)
  }
}
