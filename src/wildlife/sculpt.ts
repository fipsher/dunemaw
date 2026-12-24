import { bakeOcclusion } from './occlusion.ts'
import * as T from 'three'

// Rest-space coordinates. +X is the nose, +Y is up. One indexed skin per
// animal. Each cross-section can name a different joint for smooth flexion.
export type Point = [number, number, number]
type Ring = [number, number, number, number, number?, number?]
export type Motion = {
  recoil?: number
  phase: number
  effort: number
  time: number
  brace: number
  form: number
}
type Joint = { origin: Point; parent: number; pose?: (bone: T.Bone, m: Motion) => void }
export type Model = { geometry: T.BufferGeometry; joints: Joint[]; height: number }
const { sin, cos, PI } = Math
export const sides = [-1, 1]
export const ink = 0x17121c,
  ivory = 0xffe6ad,
  ember = 0xff6008

export class Sculpt {
  private positions: number[] = []
  private colors: number[] = []
  private surfaces: number[] = []
  private weights: number[] = []
  private bones: number[] = []
  private triangles: number[] = []
  private joints: Joint[] = [{ origin: [0, 0, 0], parent: -1 }]
  joint(origin: Point, pose: Joint['pose'], parent = 0) {
    return this.joints.push({ origin, parent, pose }) - 1
  }
  // Finish codes: negative for luminous tissue, positive for polished cuticle.
  private vertex(
    x: number,
    y: number,
    z: number,
    rgb: T.Color,
    shade: number,
    finish: number,
    bone: number,
    b2 = bone,
    mix = 0,
  ) {
    this.positions.push(x, y, z)
    this.colors.push(rgb.r * shade, rgb.g * shade, rgb.b * shade)
    this.surfaces.push(finish)
    this.bones.push(bone, b2, 0, 0)
    this.weights.push(1 - mix, mix, 0, 0)
  }
  private connect(start: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = start + i,
        b = start + ((i + 1) % n)
      this.triangles.push(a, b, a + n, b, b + n, a + n)
    }
  }
  // Variable elliptical sweeps with a parallel-transport frame. The first
  // and last rings are capped. Variable radii shape the muscle bellies.
  tube(color: number, rings: Ring[], bone = 0, finish = 0, n = 12, steps = 2, ridges = 0) {
    const rgb = new T.Color(color)
    const points = rings.map(([x, y, z]) => new T.Vector3(x, y, z))
    const path = new T.CatmullRomCurve3(points)
    const count = (rings.length - 1) * steps
    const start = this.positions.length / 3
    let across = new T.Vector3(0, 0, 1)
    for (let i = 0; i <= count; i++) {
      const k = Math.min(rings.length - 2, Math.floor(i / steps)),
        f = i / steps - k
      const a = rings[k],
        b = rings[k + 1]
      const pos = path.getPoint(i / count),
        axis = path.getTangent(i / count)
      if (Math.abs(across.dot(axis)) > 0.999) across = new T.Vector3(0, 1, 0)
      const up = across.clone().cross(axis).normalize()
      across = axis.clone().cross(up).normalize()
      const v = a[3] * (1 - f) + b[3] * f,
        u = (a[4] ?? a[3]) * (1 - f) + (b[4] ?? b[3]) * f
      for (let j = 0; j < n; j++) {
        const angle = (2 * PI * j) / n
        const wave = 1 + ridges * (0.56 * cos(5 * angle + i * 0.21) + 0.44 * sin(3 * angle - i * 0.75))
        const ny = cos(angle),
          nz = sin(angle)
        const p = pos
          .clone()
          .addScaledVector(up, v * ny * wave)
          .addScaledVector(across, u * nz * wave)
        const facing = up.y * ny + across.y * nz
        const shade =
          finish < 0 ? 1 : (0.78 + 0.22 * facing) * (p.z < 0 ? 0.77 : 1) * (0.97 + 0.03 * sin(i * 7 + j * 31))
        this.vertex(p.x, p.y, p.z, rgb, shade, finish, a[5] ?? bone, b[5] ?? bone, f)
      }
      if (i) this.connect(start + (i - 1) * n, n)
    }
    const last = start + count * n
    for (let i = 1; i < n - 1; i++)
      this.triangles.push(start, start + i + 1, start + i, last, last + i, last + i + 1)
  }
  oval(
    c: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    bone = 0,
    finish = 0,
    tilt = 0,
    n = 12,
  ) {
    const rgb = new T.Color(c),
      start = this.positions.length / 3
    const steps = Math.max(5, Math.round(n * 0.68))
    for (let i = 0; i <= steps; i++) {
      const t = PI * (i / steps - 0.5),
        a = rx * sin(t)
      for (let j = 0; j < n; j++) {
        const phi = (2 * PI * j) / n,
          b = ry * cos(t) * cos(phi),
          d = rz * cos(t) * sin(phi)
        this.vertex(
          x + a * cos(tilt) - b * sin(tilt),
          y + a * sin(tilt) + b * cos(tilt),
          z + d,
          rgb,
          finish < 0 ? 1 : (0.78 + (0.22 * b) / ry) * (z < 0 ? 0.75 : 1),
          finish,
          bone,
        )
      }
      if (i) this.connect(start + (i - 1) * n, n)
    }
  }
  // Ridged, asymmetric convex plates with a narrow polished bevel.
  scute(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    thick: number,
    angle = 0,
    bone = 0,
    finish = 0.65,
  ) {
    const rgb = new T.Color(c),
      side = z < 0 ? -1 : 1
    const shape = [
      [-1, 0],
      [-0.48, -0.77],
      [0.36, -1],
      [1, -0.28],
      [0.74, 0.64],
      [0.08, 1],
      [-0.62, 0.69],
    ]
    const start = this.positions.length / 3
    for (const [scale, lift, value] of [
      [0.84, -0.32, 0.32],
      [1, 0, 0.61],
      [0.88, 0.41, 1.62],
      [0.74, 0.61, 0.58],
      [0.45, 0.82, 0.91],
      [0.028, 1, 0.97],
    ]) {
      for (const [u, v] of shape) {
        const dx = (u * scale + 0.12 * lift) * w,
          dy = (v * scale + 0.14 * lift) * h
        this.vertex(
          x + dx * cos(angle) - dy * sin(angle),
          y + dx * sin(angle) + dy * cos(angle),
          z + side * thick * lift,
          rgb,
          value * (1 + 0.21 * v) * (side > 0 ? 1 : 0.72),
          finish,
          bone,
        )
      }
    }
    const end = this.triangles.length
    for (let i = 0; i < 5; i++) this.connect(start + i * 7, 7)
    for (let i = 1; i < 6; i++)
      this.triangles.push(start, start + i + 1, start + i, start + 35, start + 35 + i, start + 36 + i)
    if (side < 0)
      for (let i = end; i < this.triangles.length; i += 3) {
        const t = this.triangles[i]
        this.triangles[i] = this.triangles[i + 1]
        this.triangles[i + 1] = t
      }
  }
  eye(x: number, y: number, z: number, r: number, bone: number, color = 0xffb53a) {
    const s = Math.sign(z)
    this.oval(ink, x, y, z, 1.37 * r, r, r * 0.75, bone, 0.38, 0.15, 14)
    this.oval(
      color,
      x + 0.18 * r,
      y + 0.04 * r,
      z + s * 0.43 * r,
      0.93 * r,
      0.78 * r,
      r * 0.46,
      bone,
      -0.56,
      0.12,
      14,
    )
    this.oval(ink, x + 0.38 * r, y, z + s * 0.82 * r, 0.29 * r, 0.58 * r, 0.14 * r, bone, 0.72)
    this.oval(
      0xfff6cf,
      x + 0.09 * r,
      y + 0.31 * r,
      z + s * 0.92 * r,
      0.24 * r,
      0.23 * r,
      0.13 * r,
      bone,
      -1,
      0,
      7,
    )
  }
  build(height: number): Model {
    const g = new T.BufferGeometry()
    for (const [name, data, size] of [
      ['position', this.positions, 3],
      ['color', this.colors, 3],
      ['finish', this.surfaces, 1],
      ['skinWeight', this.weights, 4],
    ] as const)
      g.setAttribute(name, new T.Float32BufferAttribute(data, size))
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.bones, 4))
    g.setIndex(this.triangles)
    g.computeVertexNormals()
    bakeOcclusion(g)
    g.computeBoundingSphere()
    return { geometry: g, joints: this.joints, height }
  }
}

export function instance(model: Model, material: T.Material) {
  const mesh = new T.SkinnedMesh(model.geometry, material)
  const bones = model.joints.map(() => new T.Bone())
  model.joints.forEach(({ parent, origin }, i) => {
    const b = bones[i]
    b.position.set(...origin)
    if (parent >= 0) b.position.sub(new T.Vector3(...model.joints[parent].origin))
    ;(bones[parent] ?? mesh).add(b)
  })
  mesh.bind(new T.Skeleton(bones))
  mesh.frustumCulled = false
  return {
    mesh,
    pose(m: Motion) {
      // Specialization affects build as well as overall world size.
      bones[0].scale.set(1, 1 + 0.035 * (m.form - 1), 1 + 0.09 * (m.form - 1))
      model.joints.forEach(({ pose }, i) => pose?.(bones[i], m))
    },
    dispose() {
      mesh.skeleton.dispose()
    },
  }
}
