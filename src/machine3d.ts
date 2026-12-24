import { maturity } from './growth.ts'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Game } from './game.ts'

const pi = Math.PI
const iron = '#252333',
  seal = '#100f16',
  steel = '#9b9891',
  chrome = '#ece6d5',
  bronze = '#9c5935'
const enamel = '#ffffff'

// Meshes are built once. Merge the stationary details of each subassembly,
// keeping the paint, steel and instrument lenses on separate materials.
type Finish = 'metal' | 'paint' | 'glass' | 'heat'
type Materials = Record<Finish, T.MeshStandardMaterial | T.MeshBasicMaterial>
class Assembly {
  parts: Record<Finish, T.BufferGeometry[]> = { metal: [], paint: [], glass: [], heat: [] }

  put(geo: T.BufferGeometry, color: string, finish: Finish = 'metal') {
    const data = geo.index ? geo.toNonIndexed() : geo
    const rgb = new T.Color(color)
    const values = new Float32Array(data.attributes.position.count * 3)
    // Bake cavity shading into the underside of each manufactured part.
    const pos = data.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const shade =
        finish === 'glass' || finish === 'heat'
          ? 1
          : 0.52 + 0.48 * T.MathUtils.smoothstep(pos.getY(i), -12, 9)
      values[3 * i] = rgb.r * shade
      values[3 * i + 1] = rgb.g * shade
      values[3 * i + 2] = rgb.b * shade
    }
    data.setAttribute('color', new T.BufferAttribute(values, 3))
    this.parts[finish].push(data)
  }

  // The axis of the machine is +X. A profile lists axial position and radius.
  lathe(color: string, profile: number[][], finish: Finish = 'metal', segments = 20) {
    this.put(
      new T.LatheGeometry(
        profile.map(([x, r]) => new T.Vector2(r, x)),
        segments,
      ).rotateZ(-pi / 2),
      color,
      finish,
    )
  }
  ring(color: string, x: number, r: number, wire: number, finish: Finish = 'metal') {
    this.put(new T.TorusGeometry(r, wire, 6, 24).rotateY(pi / 2).translate(x, 0, 0), color, finish)
  }
  rod(color: string, x: number, y: number, z: number, length: number, r: number, finish: Finish = 'metal') {
    this.put(new T.CylinderGeometry(r, r, length, 8).rotateZ(-pi / 2).translate(x, y, z), color, finish)
  }
  block(
    color: string,
    x: number,
    y: number,
    z: number,
    l: number,
    w: number,
    h: number,
    finish: Finish = 'metal',
    roll = 0,
  ) {
    this.put(new T.BoxGeometry(l, w, h).rotateX(roll).translate(x, y, z), color, finish)
  }
  bolt(x: number, y: number, z: number, r = 0.86) {
    this.put(new T.CylinderGeometry(r * 1.35, r * 1.35, 0.55, 10).rotateX(pi / 2).translate(x, y, z), seal)
    this.put(new T.CylinderGeometry(r, r, 0.76, 6).rotateX(pi / 2).translate(x, y, z + 0.23), chrome)
    this.block(iron, x, y, z + 0.64, r, 0.26, 0.08)
  }
  // Bevels catch the key light at grazing angles, even on the smallest plates.
  plate(color: string, outline: number[][], z: number, h: number, finish: Finish = 'paint', bevel = 0.4) {
    const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)))
    this.put(
      new T.ExtrudeGeometry(shape, {
        depth: h,
        bevelSegments: 1,
        bevelSize: bevel,
        bevelThickness: bevel,
      }).translate(0, 0, z),
      color,
      finish,
    )
  }
  bake(materials: Materials, capacity: number, parent: T.Object3D) {
    const meshes: T.InstancedMesh[] = []
    for (const key of Object.keys(this.parts) as Finish[]) {
      const parts = this.parts[key]
      if (!parts.length) continue
      const geometry = mergeGeometries(parts)
      const mesh = new T.InstancedMesh(geometry, materials[key], capacity)
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.count = 0
      parent.add(mesh)
      meshes.push(mesh)
    }
    return {
      start() {
        for (const mesh of meshes) mesh.count = 0
      },
      place(matrix: T.Matrix4) {
        for (const mesh of meshes) mesh.setMatrixAt(mesh.count++, matrix)
      },
      finish() {
        for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true
      },
      dispose() {
        for (const mesh of meshes) {
          mesh.geometry.dispose()
          mesh.dispose()
        }
      },
    }
  }
}

function casing(marked: boolean) {
  const a = new Assembly()
  a.lathe(iron, [
    [-5, 0],
    [-5, 11],
    [-4.5, 12.4],
    [4.4, 12.4],
    [5, 11],
    [5, 0],
  ])
  a.lathe(
    enamel,
    [
      [-4.35, 11.8],
      [-3.9, 13],
      [-2.8, 13.7],
      [2.5, 13.7],
      [3.9, 12.7],
      [4.1, 11.8],
    ],
    'paint',
  )
  a.ring(steel, 4.35, 11.85, 0.64)
  a.ring(bronze, -4.5, 11.75, 0.54)
  for (const s of [-1, 1]) {
    a.plate(
      iron,
      [
        [-4, s * 4],
        [4, s * 4],
        [4, s * 9],
        [1, s * 12],
        [-4, s * 11],
      ],
      8.1,
      2.4,
      'metal',
    )
    a.plate(
      enamel,
      [
        [-3.6, s * 5],
        [3.1, s * 5],
        [3.1, s * 8],
        [0.8, s * 11],
        [-3.2, s * 10],
      ],
      9,
      2.6,
    )
    a.rod(iron, 0, s * 10.4, 10.8, 7.3, 1.3)
    a.rod(steel, 0, s * 10.4, 11.5, 6, 0.74)
    a.rod(bronze, 1.7, s * 10.4, 11.5, 1.3, 0.96)
    a.rod(chrome, 0, s * 7.9, 12.3, 4, 0.34)
    a.bolt(-2, s * 6.8, 12, 0.7)
  }
  a.plate(
    iron,
    [
      [-3.6, -4.7],
      [2, -4.7],
      [3.7, -3],
      [3.7, 3],
      [2, 4.7],
      [-3.6, 4.7],
    ],
    12,
    1.8,
    'metal',
  )
  // Overhanging shoulder guards protect each ram. Leave the opposite side
  // open for the hydraulic return and the inspection hatch.
  a.plate(
    iron,
    [
      [-5, 7],
      [4, 7],
      [5, 11],
      [2, 14],
      [-4, 13],
    ],
    8,
    2,
    'metal',
  )
  a.plate(
    enamel,
    [
      [-4, 9],
      [3, 9],
      [4, 11],
      [1, 13],
      [-4, 12.5],
    ],
    10,
    1,
  )
  a.bolt(-2, 11, 11.6, 0.65)
  a.block(steel, 0, -12, 7, 8, 2, 1)
  a.rod(iron, 0, -9, 12, 10, 1.25)
  a.rod(chrome, 0, -9, 12.8, 8, 0.52)
  a.rod(bronze, 2, -9, 12.5, 2, 1.2)
  if (marked) {
    for (let i = -1; i <= 1; i++) {
      a.block(bronze, 0, 2.6 * i, 14.35, 6.8, 1.9, 0.6)
      a.block('#ff8121', 0, 2.6 * i, 14.8, 5, 1.05, 0.64, 'heat')
    }
  } else {
    a.plate(
      enamel,
      [
        [-3, -4],
        [1.6, -4],
        [3, -2.5],
        [3, 2.5],
        [1.6, 4],
        [-3, 4],
      ],
      13.5,
      0.9,
    )
    for (let i = -1; i <= 1; i++)
      a.plate(
        iron,
        [
          [-2, 2.1 * i - 1.6],
          [2, 2.1 * i - 0.3],
          [2, 2.1 * i + 0.7],
          [-2, 2.1 * i - 0.6],
        ],
        14.9,
        0.16,
        'metal',
        0.05,
      )
    a.rod(chrome, 0, 3.8, 14.8, 4.7, 0.28)
    a.block(bronze, -2, -1.7, 14.92, 0.5, 2.4, 0.28)
    a.bolt(1, -2.1, 14.9, 0.55)
    a.bolt(-1, 2.1, 14.9, 0.55)
  }
  return a
}

function coupling() {
  const a = new Assembly()
  // Stretch the accordion and telescoping chrome rails between adjacent pins.
  a.lathe(
    seal,
    [
      [-6.5, 0],
      [-6.5, 9.3],
      [6.5, 9.3],
      [6.5, 0],
    ],
    'metal',
    12,
  )
  for (const x of [-3, -1, 1, 3]) a.ring('#49434a', x, 9.7, 0.74)
  for (const s of [-1, 1]) {
    a.rod(chrome, 0, 7.2 * s, 8.5, 13, 1.04)
    a.rod(bronze, -3.3, 7.2 * s, 8.5, 6.4, 1.55)
    a.rod(steel, -0.7, 7.2 * s, 8.5, 1.2, 1.8)
    a.rod(iron, 0, 3.8 * s, 10, 13, 1)
    a.rod(steel, 0, 3.8 * s, 10.8, 12, 0.45)
  }
  return a
}

function tail() {
  const a = new Assembly()
  a.lathe(iron, [
    [-18, 0],
    [-18, 6],
    [-14, 7],
    [-5, 12],
    [0, 11],
    [0, 0],
  ])
  a.lathe(
    enamel,
    [
      [-14, 6.8],
      [-12.5, 8.5],
      [-6, 11.9],
      [-5, 11.5],
    ],
    'paint',
  )
  for (const s of [-1, 1]) {
    a.plate(
      iron,
      [
        [-14, s * 3],
        [-5, s * 6],
        [-5, s * 2],
        [-14, s * 1],
      ],
      7,
      1,
      'metal',
    )
    a.bolt(-9, s * 3, 9)
  }
  a.plate(
    enamel,
    [
      [-13, -2],
      [-5, -4],
      [-5, 4],
      [-13, 2],
    ],
    8,
    1.5,
  )
  a.rod(iron, -9, 0, 10, 7, 0.83)
  a.rod(steel, -9, 0, 10.8, 7, 0.44)
  for (const s of [-1, 1]) {
    const path = new T.CatmullRomCurve3([
      new T.Vector3(-15, 2 * s, 6),
      new T.Vector3(-11, 3 * s, 9),
      new T.Vector3(-8, 4 * s, 10),
      new T.Vector3(-4, 5 * s, 12),
    ])
    a.put(new T.TubeGeometry(path, 10, 0.88, 8, false), iron)
    a.rod(steel, -8, 4 * s, 10.6, 3, 0.65)
    a.rod(bronze, -6.5, 4 * s, 10.9, 0.8, 0.93)
    a.plate(
      iron,
      [
        [-12, s * 5],
        [-5, s * 9],
        [-6, s * 6],
        [-11, s * 4],
      ],
      6,
      1.3,
      'metal',
    )
  }
  a.ring(steel, -14, 7, 0.8)
  a.ring(bronze, -17, 5.9, 0.6)
  a.rod(chrome, -18, 0, 0, 1.3, 4, 'heat')
  for (const s of [-1, 1]) a.rod(steel, -9, s * 4, 8.6, 7, 0.8)
  return a
}

// The fins ride individual sleeves so the outside of a turn can open up.
function coolingFins() {
  const a = new Assembly()
  for (const s of [-1, 1]) {
    a.plate(
      iron,
      [
        [-5, 9 * s],
        [4, 9 * s],
        [3, 14 * s],
        [-9, 19 * s],
        [-6, 13 * s],
      ],
      5,
      3,
      'metal',
    )
    a.plate(
      enamel,
      [
        [-4, 10 * s],
        [3, 10 * s],
        [2, 13 * s],
        [-7, 17.5 * s],
        [-4, 13 * s],
      ],
      8,
      1.3,
    )
    a.plate(
      steel,
      [
        [-7, 17.5 * s],
        [2, 13 * s],
        [1.7, 14 * s],
        [-8, 18.3 * s],
      ],
      9,
      0.6,
      'metal',
      0.12,
    )
    a.bolt(-1, 11.8 * s, 10, 0.75)
    a.rod(iron, -1, 9 * s, 13, 9, 1.4)
    a.rod('#ff8222', -2, 9 * s, 14, 4, 0.65, 'heat')
  }
  return a
}

// Adult shoulder modules carry a heavy ram, two rake plates and a geared hub.
function shoulder() {
  const a = new Assembly()
  for (const s of [-1, 1]) {
    a.plate(
      iron,
      [
        [-5, 4 * s],
        [5, 4 * s],
        [6, 13 * s],
        [1, 17 * s],
        [-12, 21 * s],
        [-7, 14 * s],
      ],
      7,
      3,
      'metal',
    )
    a.plate(
      enamel,
      [
        [-4, 6 * s],
        [4, 6 * s],
        [5, 12 * s],
        [-1, 16 * s],
        [-9, 18.5 * s],
        [-5, 13 * s],
      ],
      10,
      1.5,
    )
    a.plate(
      steel,
      [
        [-10, 19 * s],
        [0, 15.5 * s],
        [5, 12 * s],
        [4, 14 * s],
        [-1, 17 * s],
        [-12, 20.5 * s],
      ],
      11.4,
      0.7,
      'metal',
    )
    a.rod(iron, 0, 9 * s, 13.2, 12, 2)
    a.rod(chrome, 0, 9 * s, 14, 10, 1.5)
    a.rod(bronze, 3, 9 * s, 14, 4, 1.9)
    a.bolt(-2, 13 * s, 12.1, 0.95)
  }
  for (const [r, z, color] of [
    [6.2, 14, iron],
    [5.3, 15, steel],
    [4.3, 16, seal],
    [2.5, 17, bronze],
  ] as const)
    a.put(new T.CylinderGeometry(r, r, 1.3, 12).rotateX(pi / 2).translate(0, 0, z), color)
  a.bolt(0, 0, 18, 1.6)
  for (let i = 0; i < 8; i++) {
    const t = (i * pi) / 4
    a.block('#ff7918', 3.65 * Math.cos(t), 3.65 * Math.sin(t), 16.7, 0.88, 0.88, 0.35, 'heat')
  }
  return a
}

function jawGuard() {
  const a = new Assembly()
  for (const s of [-1, 1]) {
    const outline = [
      [-14, 16],
      [-6, 22],
      [10, 26],
      [28, 22],
      [17, 18],
      [1, 16],
    ]
    a.plate(
      iron,
      outline.map(([x, y]) => [x, y * s]),
      8,
      5,
      'metal',
    )
    a.plate(
      enamel,
      [
        [-12, 17 * s],
        [-5, 21 * s],
        [9, 24.5 * s],
        [19, 22 * s],
        [8, 19 * s],
      ],
      13,
      1.7,
    )
    a.plate(
      steel,
      [
        [10, 25 * s],
        [30, 21 * s],
        [17, 19 * s],
        [8, 20 * s],
        [19, 22 * s],
      ],
      14,
      1.3,
      'metal',
    )
    a.rod(iron, 0, s * 19.4, 16, 15, 1.6)
    a.rod(chrome, 0, s * 19.4, 17, 13, 0.85)
    a.rod(bronze, -6, s * 19.4, 17, 5, 1.5)
    a.bolt(7, s * 22, 15.4, 1.05)
    a.bolt(-11, s * 17, 15, 0.9)
  }
  return a
}

function tailFork() {
  const a = new Assembly()
  for (const s of [-1, 1]) {
    a.plate(
      iron,
      [
        [0, 5 * s],
        [-9, 8 * s],
        [-30, 15 * s],
        [-16, 15 * s],
        [-4, 13 * s],
      ],
      5,
      3,
      'metal',
    )
    a.plate(
      enamel,
      [
        [-3, 7 * s],
        [-13, 10 * s],
        [-24, 14 * s],
        [-13, 13.8 * s],
        [-5, 12 * s],
      ],
      8,
      1.2,
    )
    a.plate(
      steel,
      [
        [-30, 15 * s],
        [-16, 14 * s],
        [-11, 10 * s],
      ],
      9,
      0.7,
      'metal',
    )
    a.rod('#ff640b', -13, s * 10, 10, 7, 0.55, 'heat')
    a.bolt(-6, s * 10, 10, 0.84)
  }
  return a
}

function housing() {
  const a = new Assembly()
  a.lathe(iron, [
    [-27, 0],
    [-27, 14],
    [-22, 16],
    [-16, 17],
    [-12, 20],
    [0, 21],
    [8, 18],
    [9, 0],
  ])
  for (let i = 0; i < 5; i++) a.ring(i % 2 ? seal : steel, -25 + i * 1.6, 14 + i * 0.55, 0.85)
  a.lathe(
    enamel,
    [
      [-19, 15],
      [-17, 18],
      [-13, 19],
      [-6, 21],
      [1, 21.5],
      [7, 19],
      [9, 17],
    ],
    'paint',
    40,
  )
  a.ring(iron, -14, 18.6, 1.3)
  a.ring(steel, -13.6, 19.1, 0.48)
  for (const s of [-1, 1]) {
    const plate = (points: number[][], z: number, h: number, col = enamel, mat: Finish = 'paint') =>
      a.plate(
        col,
        points.map(([x, y]) => [x, y * s]),
        z,
        h,
        mat,
        0.48,
      )
    plate(
      [
        [-22, 8],
        [-14, 6],
        [1, 5],
        [6, 14],
        [-3, 20],
        [-15, 18],
        [-22, 13],
      ],
      10,
      4,
      iron,
      'metal',
    )
    plate(
      [
        [-20, 10],
        [-13, 7],
        [2, 9],
        [3, 15],
        [-6, 19],
        [-16, 16],
      ],
      14,
      2,
    )
    plate(
      [
        [-20, 6],
        [-9, 3],
        [2, 7],
        [-2, 11],
        [-16, 10],
      ],
      15,
      3,
      seal,
      'metal',
    )
    a.rod(steel, -12, s * 7.7, 18.6, 13, 1.2)
    a.rod(iron, -6, s * 7.7, 18.6, 8, 2.1)
    a.rod(bronze, -10, s * 7.7, 18.6, 1.6, 2.25)
    a.rod(chrome, -14, s * 7.7, 18.8, 5, 0.88)
    a.rod(iron, -5, s * 14, 16, 13, 2.7)
    a.rod(steel, -4, s * 14, 16, 8, 2.2)
    a.rod('#fff0ae', -0.5, s * 14, 17, 3.8, 2, 'glass')
    a.bolt(-14, s * 13, 16.7, 1.12)
    a.bolt(-18, s * 9, 17.9, 0.85)
  }
  a.plate(
    iron,
    [
      [-23, -4],
      [-14, -7],
      [4, -6],
      [5, 6],
      [-14, 7],
      [-23, 4],
    ],
    16,
    4,
    'metal',
  )
  a.plate(
    enamel,
    [
      [-21, -3],
      [-13, -5],
      [2, -4],
      [2, 4],
      [-13, 5],
      [-21, 3],
    ],
    20,
    1.7,
  )
  for (let i = 0; i < 5; i++) a.block(seal, -15 + 2.25 * i, 0, 22.3, 1.15, 6, 0.45)
  a.bolt(-18.5, 0, 22.2, 1.1)
  for (const s of [-1, 1]) {
    const tube = (coords: number[][], col: string, r: number) =>
      a.put(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(coords.map(([x, y, z]) => new T.Vector3(x, y * s, z))),
          20,
          r,
          8,
          false,
        ),
        col,
      )
    tube(
      [
        [-22, 10, 14],
        [-21, 9, 19],
        [-17, 7, 21],
        [-9, 7, 22],
        [-7, 6, 22],
        [-4, 6, 23],
      ],
      iron,
      1.42,
    )
    tube(
      [
        [-20, 10, 15],
        [-19, 8.5, 19],
        [-16, 7.4, 21.7],
        [-9, 7.4, 22.8],
        [-6, 7, 22.8],
      ],
      steel,
      0.45,
    )
    a.rod(bronze, -6, 6.8 * s, 22.5, 4, 1.7)
    a.rod(chrome, -8.5, 6.8 * s, 22.5, 1, 1.7)
    a.rod(iron, -4, 6.8 * s, 22.5, 1, 1.9)
    a.bolt(-15.8, s * 4.2, 22, 0.58)
    a.bolt(-4, s * 3.1, 22, 0.58)
    a.plate(
      iron,
      [
        [-10, 16 * s],
        [-6, 20 * s],
        [5, 18 * s],
        [12, 14 * s],
        [2, 12 * s],
      ],
      14,
      2,
      'metal',
    )
    a.plate(
      enamel,
      [
        [-8, 16 * s],
        [-5, 19 * s],
        [5, 17 * s],
        [10, 14 * s],
        [1, 13 * s],
      ],
      16,
      1.6,
    )
    a.rod(iron, 0, s * 15.3, 18.3, 9, 1.7)
    a.rod('#ffde93', 1, s * 15.3, 19.5, 5, 0.95, 'glass')
  }
  for (let i = 0; i < 5; i++) {
    a.block(steel, -15 + 2.25 * i, 0.2, 22.6, 0.3, 5.3, 0.28)
    a.block('#ff8c17', -15 + 2.25 * i, 0, 22.6, 0.5, 2, 0.22, 'heat')
  }
  for (const s of [-1, 1]) {
    a.plate(
      enamel,
      [
        [-18, 9 * s],
        [-6, 9 * s],
        [-3, 14 * s],
        [-10, 17 * s],
        [-18, 14 * s],
      ],
      17,
      1.9,
    )
    for (let i = 0; i < 3; i++)
      a.plate(
        iron,
        [
          [-16 + i * 3, 10 * s],
          [-15 + i * 3, 10 * s],
          [-12 + i * 3, 14 * s],
          [-13 + i * 3, 14 * s],
        ],
        19,
        0.24,
        'metal',
        0.12,
      )
    a.rod(iron, -5, s * 13, 19, 7, 2.3)
    a.rod('#ffdb80', -4, s * 13, 20, 4, 1.5, 'heat')
  }
  for (const [y, r, h, col] of [
    [17, 3.5, 5, iron],
    [21, 2.2, 5, steel],
    [23, 2.9, 1.5, iron],
  ] as const)
    a.put(new T.CylinderGeometry(r, r, h, 12).rotateZ(0.27).translate(-14 - (y - 17) * 0.27, y, 4), col)
  return a
}
function crown() {
  const a = new Assembly()
  a.lathe(
    iron,
    [
      [-14, 0],
      [-14, 15],
      [-9, 20],
      [-3, 21],
      [0, 20],
      [1, 18],
      [0, 15],
      [-9, 12],
      [-11, 0],
    ],
    'metal',
    48,
  )
  a.lathe(
    enamel,
    [
      [-12, 17],
      [-10, 20],
      [-7, 21.6],
      [-3, 21],
      [-2, 20],
    ],
    'paint',
    48,
  )
  a.ring(iron, -9.6, 20.2, 0.86)
  a.ring(chrome, -9.3, 20.6, 0.34)
  for (let i = 0; i < 16; i++) {
    const t = (i * pi) / 8,
      cy = Math.cos(t),
      sz = Math.sin(t)
    for (const [x, r, col, l, w, h] of [
      [-5.8, 21.4, iron, 5.6, 1.25, 4.7],
      [-5.8, 22.1, seal, 4.2, 0.6, 3.8],
      [-7.6, 22.5, steel, 1, 0.65, 4.2],
      [-4.5, 22.4, bronze, 0.6, 0.5, 4.1],
    ] as const)
      a.block(col, x, cy * r, sz * r, l, w, h, 'metal', t)
    a.rod(iron, 1.6, cy * 19.4, sz * 19.4, 3.9, 1.15)
    a.rod(steel, 3.8, cy * 19.4, sz * 19.4, 1.1, 0.94)
  }
  a.ring(seal, -2, 20, 1.2)
  a.ring(steel, -1, 20, 0.75)
  a.ring(chrome, 0.2, 18.7, 0.45)
  a.ring(bronze, 0.5, 16.7, 1.3)
  for (let j = 0; j < 4; j++) a.ring(j % 2 ? bronze : iron, -2 - j * 2, 14 - j * 0.64, 0.94)
  a.rod('#681509', -7, 0, 0, 2, 12, 'heat')
  a.ring('#ff6b05', -4, 7.6, 0.65, 'heat')
  a.rod('#ff5603', -5, 0, 0, 1.3, 5.6, 'heat')
  for (let j = 0; j < 24; j++) {
    const t = (j * pi) / 12
    a.rod(j % 2 ? steel : seal, 1.2, 18 * Math.cos(t), 18 * Math.sin(t), 1.2, 0.73)
    a.block(j % 3 ? iron : bronze, -5, 10 * Math.cos(t), 10 * Math.sin(t), 5, 4, 1.9, 'metal', t + 0.32)
  }
  return a
}

// A second, independently driven race carries the recessed crushing blocks.
function crusher() {
  const a = new Assembly()
  a.ring(iron, -2, 11.6, 1.65)
  for (let j = 0; j < 12; j++) {
    const t = (j * pi) / 6,
      y = Math.cos(t),
      z = Math.sin(t)
    a.block(steel, -1, 10.6 * y, 10.6 * z, 5, 4, 3.8, 'metal', t + 0.32)
    a.block('#ff6513', 1.55, 9.3 * y, 9.3 * z, 1, 1.25, 2.4, 'heat', t + 0.32)
  }
  return a
}

const toothCount = 9
const bearingTilt = T.MathUtils.degToRad(28)

function jaw() {
  const a = new Assembly()
  a.block(iron, 1, 16, 0, 5, 4, 8)
  a.rod(bronze, 1.8, 18, 0, 4.2, 1.5)
  a.rod(steel, 4.1, 18, 0, 1.2, 1)
  a.rod(seal, 4.9, 18, 0, 0.7, 0.56)
  // Hexagonal sections sweep forward, then hook inward. Hardened cutting
  // facets narrow toward the point and the back retains a thick steel spine.
  const sections = [
    [1, 15.1, 0, 2.7, 4.8],
    [4.1, 14.4, 0.15, 2.35, 3.9],
    [8.2, 12.4, 0.75, 1.5, 2.55],
    [11.7, 10.1, 1.55, 0.81, 1.25],
    [13.4, 6.7, 2.6, 0, 0],
  ].map(([x, y, z, h, w]) =>
    Array.from({ length: 6 }, (_, j) => {
      const t = (j * pi) / 3
      return [x, y + h * Math.cos(t), z + w * Math.sin(t)]
    }),
  )
  for (let j = 0; j < 6; j++) {
    const k = (j + 1) % 6
    const vertices: number[] = [],
      uv: number[] = []
    for (let i = 1; i < sections.length; i++) {
      const a = sections[i - 1],
        b = sections[i]
      vertices.push(...a[j], ...a[k], ...b[j], ...b[j], ...a[k], ...b[k])
      uv.push(0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1)
    }
    const face = new T.BufferGeometry()
    face.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    face.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    face.computeVertexNormals()
    a.put(face, ['#817b74', '#bbb4a7', '#655a54', bronze, '#6d6a64', '#bdb4a6'][j])
  }
  return a
}

// Broad studio reflections separated by dark bands make polished edges readable
// against the ochre world. Only the metal sees the environment.
function reflections() {
  const data = new Uint16Array(128 * 64 * 4)
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 128; x++) {
      const strip = (y > 40 && y < 48) || (y > 19 && y < 24 && x < 94)
      const v = strip ? 2.6 : y > 37 ? 0.32 : y < 16 ? 0.16 : 0.025
      const index = 4 * (x + y * 128)
      for (const [i, n] of [v * (y > 32 ? 1 : 0.78), v * 0.9, v * (y > 32 ? 0.78 : 1.28), 1].entries())
        data[index + i] = T.DataUtils.toHalfFloat(n)
    }
  const tex = new T.DataTexture(data, 128, 64, T.RGBAFormat, T.HalfFloatType)
  tex.mapping = T.EquirectangularReflectionMapping
  tex.needsUpdate = true
  return tex
}

function scratches() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#eee'
  ctx.fillRect(0, 0, 256, 256)
  const rand = (n: number) => Math.abs(Math.sin(n * 38.67) * 3623) % 1
  for (let i = 0; i < 4400; i++) {
    const x = rand(i) * 256,
      y = rand(i + 5000) * 256
    ctx.fillStyle = i % 4 ? '#24171487' : '#fff9'
    ctx.fillRect(x, y, i % 17 ? 1.8 : 15, 0.6 + rand(i + 7) * 1.6)
  }
  // Scraped seams, exposed primer and dark oil streaks at panel edges.
  for (let i = 0; i < 270; i++) {
    const x = rand(i + 9) * 256,
      y = rand(i + 33) * 256
    ctx.fillStyle = i % 4 ? '#2214098c' : '#fff'
    ctx.fillRect(x, y, rand(i + 972) * 7 + 1, rand(i + 32) * 5)
  }
  const tex = new T.CanvasTexture(c)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  return tex
}

export function machine(scene: T.Scene) {
  const env = reflections(),
    wear = scratches()
  const metal = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.8,
    roughness: 0.31,
    envMap: env,
    map: wear,
  })
  const paint = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.32,
    roughness: 0.48,
    envMap: env,
    envMapIntensity: 0.32,
    map: wear,
  })
  // Keep the wear pattern in component space so it moves with each plate.
  // Areas of missing enamel expose silver substrate independent of rig tint.
  const condition = { value: new T.Vector2() }
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.condition = condition
    shader.vertexShader =
      'varying float serial; varying vec3 panelPosition;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n panelPosition = position; serial=fract(abs(instanceMatrix[3].z)*3.819);',
      )
    shader.fragmentShader =
      'uniform vec2 condition; varying float serial; varying vec3 panelPosition;\n' + shader.fragmentShader
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec2 uvWear=(panelPosition.xy+panelPosition.z*vec2(.21,.41))*.023;
      float wear=texture2D(map,uvWear).r;
      float pits=texture2D(map,uvWear*1.6).g;
      float grime=texture2D(map,uvWear*.34).g;
      float damage=condition.x*(.52+.72*serial);
      float gouge=abs(fract(panelPosition.x*.16+panelPosition.y*.045+serial+grime*.36)-.5);
      float score=(1.-smoothstep(.015,.078,gouge))*smoothstep(.22,.69,damage);
      float chip=1.-smoothstep(.46+.33*damage,.69+.26*damage,grime);
      chip=max(chip,score);
      diffuseColor.rgb=mix(diffuseColor.rgb*(.1+.97*wear)*(.3+.8*pits)*(.43+.64*grime),mix(vec3(.21,.16,.12),vec3(.105,.091,.088),damage),chip);
      diffuseColor.rgb+=score*vec3(.28,.24,.21)*wear;
      float ruptured=smoothstep(.46,.79,damage);
      float hotSeam=1.-smoothstep(.42,1.42,abs(panelPosition.x+2.6+serial*2.7));
      diffuseColor.rgb*=1.-.52*ruptured;
      totalEmissiveRadiance+=vec3(.79,.069,.004)*condition.y*
        ((.19+damage)*(.045+chip*.52)+hotSeam*(.12+ruptured*.91));

    `,
    )
  }
  const glass = new T.MeshBasicMaterial({ vertexColors: true })
  const heat = new T.MeshBasicMaterial({ vertexColors: true })
  const mats = { metal, paint, glass, heat }
  const collar = casing(false).bake(mats, 32, scene),
    vent = casing(true).bake(mats, 32, scene)
  const joint = coupling().bake(mats, 32, scene),
    nozzle = tail().bake(mats, 1, scene)
  const hood = housing().bake(mats, 1, scene),
    rim = crown().bake(mats, 1, scene),
    inner = crusher().bake(mats, 1, scene),
    teeth = jaw().bake(mats, toothCount, scene)
  const fins = coolingFins().bake(mats, 10, scene),
    shoulders = shoulder().bake(mats, 6, scene)
  const guard = jawGuard().bake(mats, 1, scene),
    fork = tailFork().bake(mats, 1, scene)
  const parts = [collar, vent, joint, nozzle, hood, rim, inner, teeth, fins, shoulders, guard, fork]
  const frame = new T.Object3D(),
    rotor = new T.Object3D(),
    hook = new T.Object3D()
  const lamp = new T.PointLight(0xff7b28, 530, 48)
  scene.add(lamp)
  const core = new T.SpriteMaterial({
    color: 0xff5510,
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
  const lens = document.createElement('canvas')
  lens.width = lens.height = 64
  const ctx = lens.getContext('2d')!,
    gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, 'white')
  gradient.addColorStop(0.35, '#ffffff75')
  gradient.addColorStop(1, '#ffffff00')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  core.map = new T.CanvasTexture(lens)
  const flare = new T.Sprite(core)
  const jet = new T.Mesh(
    new T.PlaneGeometry(1, 1).translate(-0.5, 0, 0),
    new T.ShaderMaterial({
      uniforms: { phase: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float phase;
      varying vec2 vUv;
      void main(){
        float x=vUv.x;
        float y=abs(vUv.y-.5+.026*sin(phase+x*17.)*(1.-x));
        float r=y/(.05+.19*x);
        float heat=exp(-r*r*2.)*smoothstep(.15,.83,x);
        vec3 col=mix(vec3(1.,.092,.002),vec3(1.,.93,.64),heat);
        gl_FragColor=vec4(col,exp(-r*r*.8)*smoothstep(0.,.5,x));
        #include <colorspace_fragment>
      }`,
    }),
  )
  scene.add(flare, jet)

  function update(g: Game, angle: number, rig: number, finishes: string[], reduce: boolean) {
    const { size, drive, m } = g,
      head = m.points[0]
    const stage = maturity(g.rank)
    const adult = stage === 'adult'
    const hot = m.boosting || g.heat
    const damage = 1 - T.MathUtils.clamp((g.health + g.armor) / (g.maxHealth + g.maxArmor), 0, 1)
    const temp = g.heat ? 1 : drive.pressure * 0.72
    condition.value.set(damage, temp)
    heat.color.setRGB(1 + 0.85 * temp, 1 + 0.42 * temp, 1)
    paint.color.set(
      finishes[1] ??
        finishes[0] ??
        ['#ffac12', '#e4edf5', '#35bcdf', '#ee4726', '#46eac6', '#ae81ed', '#fd6822', '#5294fc'][rig] ??
        '#ffac12',
    )
    glass.color.set(hot ? '#ff8b16' : '#a2edff')
    const flash = !reduce && g.immune > 0 && Math.sin(g.time * 32) < 0
    metal.emissive.set(flash ? '#799cb3' : '#000000')
    paint.emissive.copy(metal.emissive)
    for (const p of parts) p.start()
    for (let i = m.points.length - 1; i > 0; i--) {
      const p = m.points[i],
        prev = m.points[i - 1],
        rear = m.points[i + 1] ?? p
      const dx = (prev.x - p.x) / size,
        dy = (p.y - prev.y) / size
      const r = Math.min(1, 0.67 + (m.points.length - i) * 0.14) * (i < 3 ? 1.33 : i % 3 === 0 ? 1.2 : 1.26)
      frame.position.set((p.x - head.x) / size + dx / 2, (head.y - p.y) / size + dy / 2, -i * 0.18)
      frame.rotation.set(0, 0, Math.atan2(dy, dx))
      frame.scale.set(Math.hypot(dx, dy) / 13, r, r)
      frame.updateMatrix()
      joint.place(frame.matrix)
      // A plate rides the bisector; rails follow the actual endpoint span.
      const heading = Math.atan2(rear.y - prev.y, prev.x - rear.x)
      const flex = reduce ? 0 : Math.sin(heading - frame.rotation.z)
      // Bank each sleeve about its own longitudinal axis, after yaw.
      frame.rotation.set(T.MathUtils.clamp(flex * 1.65, -0.26, 0.26), 0, heading, 'ZYX')
      frame.position.set((p.x - head.x) / size, (head.y - p.y) / size, -i * 0.18)
      frame.scale.x = i < 3 ? 1.2 : 1.12
      if (!reduce) {
        frame.translateX(drive.offset(i) * 0.58)
        frame.scale.x *= 1 - Math.min(0.09, Math.abs(flex) * 0.48)
      }
      // Damage bends individual sleeves away from the rail. The rail
      // itself stays attached and the jaws retain the approved angle.
      const dent = damage * damage * Math.sin(i * 12.98)
      frame.rotateZ(0.106 * dent)
      frame.scale.y *= 1 - 0.14 * Math.abs(dent)
      frame.updateMatrix()
      const sleeve = i % 3 === 0 ? vent : collar
      sleeve.place(frame.matrix)
      if (adult && (i === 3 || i === 5 || i === 9 || i === 15)) {
        frame.scale.y *= 1.08 + temp * 0.12
        frame.updateMatrix()
        shoulders.place(frame.matrix)
      } else if (stage !== 'larva' && i >= 3 && i % 3 === 0 && i < m.points.length - 2) {
        frame.scale.y *= stage === 'juvenile' ? 1.04 + temp * 0.09 : 1 + temp * 0.14
        frame.updateMatrix()
        fins.place(frame.matrix)
      }
      if (i === m.points.length - 1) {
        nozzle.place(frame.matrix)
        if (adult) fork.place(frame.matrix)
        jet.visible = hot
        jet.position.set(-18, 0, 1).applyMatrix4(frame.matrix)
        jet.rotation.z = frame.rotation.z
        jet.scale.set(29 + drive.pressure * 24, 23, 1)
        jet.material.uniforms.phase.value = reduce ? 0 : g.time * 37
      }
    }
    frame.scale.setScalar(1)
    frame.position.set(0, 0, 4)
    frame.rotation.set(0, 0, angle)
    frame.updateMatrix()
    hood.place(frame.matrix)
    if (adult) guard.place(frame.matrix)
    // Tilt the bearing toward the viewer so its inner face remains visible.
    rotor.position.set(14 - (reduce ? 0 : 1.45 * drive.load), 0, 20)
    const roll = reduce ? 0 : drive.spin
    rotor.rotation.set(roll, -bearingTilt, 0, 'YXZ')
    rotor.updateMatrix()
    rotor.matrix.premultiply(frame.matrix)
    rim.place(rotor.matrix)
    // Cancel the outer roll and turn the crusher at twice its speed in reverse.
    hook.rotation.set(-3 * roll, 0, 0)
    hook.position.setScalar(0)
    hook.updateMatrix()
    inner.place(hook.matrix.premultiply(rotor.matrix))
    for (let i = 0; i < toothCount; i++) {
      const a = (i * 2 * pi) / toothCount
      // Rotate around the hinge at (1,16), keeping the pivot fixed.
      // Opposite cutters close together, with a shorter stroke under load.
      const stroke = reduce
        ? 0
        : Math.sin(2 * roll + 2 * a) * (0.105 + 0.064 * drive.pressure) - 0.1 * drive.load
      const pitch = 0.09 + stroke
      const lateral = Math.sin(0.09) - Math.sin(pitch) + 16 * (Math.cos(0.09) - Math.cos(pitch))
      hook.position.set(
        1.3 + Math.cos(0.09) - Math.cos(pitch) + 16 * (Math.sin(pitch) - Math.sin(0.09)),
        lateral * Math.cos(a),
        lateral * Math.sin(a),
      )
      hook.rotation.set(a, 0, pitch)
      hook.updateMatrix()
      teeth.place(hook.matrix.premultiply(rotor.matrix))
    }
    for (const p of parts) p.finish()
    lamp.position.set(30, 0, 32).applyMatrix4(frame.matrix)
    lamp.intensity = (hot ? 410 : 150) + drive.pressure * 80
    flare.position.set(0, 0, 0).applyMatrix4(rotor.matrix)
    flare.position.z = 58
    flare.scale.setScalar(hot ? 55 : 30)
    core.opacity = reduce ? 0.4 : 0.59 + 0.1 * Math.sin(drive.spin * 3) + drive.pressure * 0.3
  }
  function dispose() {
    for (const p of parts) p.dispose()
    for (const mat of Object.values(mats)) mat.dispose()
    env.dispose()
    wear.dispose()
    jet.geometry.dispose()
    jet.material.dispose()
    core.map?.dispose()
    core.dispose()
  }
  return { update, dispose }
}
