import { Sculpt, sides, ink, ivory, ember, type Point } from './sculpt.ts'
const { sin, cos } = Math
function limb(
  a: Sculpt,
  parent: number,
  s: number,
  x: number,
  y: number,
  z: number,
  reach: number,
  r: number,
  c: number,
  phase: number,
) {
  const thigh = a.joint(
    [x, y, z * s],
    (b, m) => {
      b.rotation.y = 0.36 * s * sin(m.phase + phase) * m.effort
    },
    parent,
  )
  const u = x + reach * 0.67,
    v = y * 1.15,
    h = s * (z + y * 0.75)
  const shin = a.joint(
    [u, v, h],
    (b, m) => {
      b.rotation.x = s * 0.47 * Math.max(0, cos(m.phase + phase)) * m.effort
    },
    thigh,
  )
  a.tube(
    c,
    [
      [x, y, z * s, r],
      [x + reach * 0.29, v, h * 0.78, r * 1.3],
      [u, v, h, r * 0.7],
    ],
    thigh,
    0.72,
    8,
  )
  a.oval(ink, u, v, h, r, r, r, shin, 0.52, 0, 8)
  a.tube(
    c,
    [
      [u, v, h, r * 0.66],
      [x + reach, y * 0.79, h * 1.1, r],
      [x + reach, y * 0.31, h * 1.18, r * 0.44],
    ],
    shin,
    0.7,
    9,
    2,
    0.07,
  )
  a.tube(
    0xffbb60,
    [
      [x + reach, y * 0.38, h * 1.17, r * 0.55],
      [x + reach, y * 0.19, h * 1.19, r * 0.42],
      [x + reach + 3, 0, h * 1.21, 0.06],
    ],
    shin,
    0.51,
    7,
  )
}
function claw(a: Sculpt, s: number, x: number, y: number, z: number, k: number, c: number, trim: number) {
  const arm = a.joint([x, y, z * s], (b, m) => {
    b.rotation.y = s * (0.11 * sin(m.phase) - 0.3 * m.brace)
    b.rotation.z = 0.08 * cos(m.time * 4 + s)
  })
  const p = (u: number, v: number, w: number, r: number): [number, number, number, number] => [
    x + u * k,
    y + v * k,
    s * (z + w * k),
    r * k,
  ]
  a.tube(c, [p(0, 0, 0, 3), p(4, 4, 8, 4), p(9, 0, 13, 3)], arm, 0.67)
  a.tube(
    c,
    [p(7, 0, 12, 2), p(14, 0, 15, 7), p(20, -1, 15, 5), p(25, -4, 14, 2), p(29, -3, 13, 0.1)],
    arm,
    0.68,
    15,
    3,
    0.1,
  )
  a.scute(trim, x + 15 * k, y, s * (z + 21 * k), 4 * k, 3 * k, k, 0.25, arm)
  for (let j = 0; j < 3; j++) {
    a.tube(
      trim,
      [p(11 + j * 3, -1, 20, 1), p(13 + j * 3, -2, 21, 1.2), p(15 + j * 3, -4, 20, 0.14)],
      arm,
      0.7,
      7,
    )
    a.tube(c, [p(9 + j * 2, 2, 16, 2), p(7 + j * 2, 7, 18, 0.1)], arm, 0.78, 8)
  }
  const finger = a.joint(
    [x + 17 * k, y + 3 * k, s * (z + 14 * k)],
    (b, m) => {
      b.rotation.z = 0.21 * sin(m.time * 4) - 0.27 * m.brace
    },
    arm,
  )
  a.tube(
    trim,
    [p(15, 3, 14, 2), p(20, 6, 14, 3), p(26, 5, 14, 1.8), p(30, 2, 13, 0.06)],
    finger,
    0.54,
    12,
    3,
    0.06,
  )
  for (let i = 0; i < 4; i++)
    a.tube(ivory, [p(20 + i * 1.6, 5, 14, 1), p(21 + i * 1.6, 2 + (i % 2), 14, 0.06)], finger, 0.4, 6)
}
export function stinger() {
  const a = new Sculpt(),
    red = 0xff4015,
    steel = 0x94869e
  a.tube(
    ink,
    [
      [-35, 17, 0, 2],
      [-25, 16, 0, 7],
      [-2, 17, 0, 8, 11],
      [18, 17, 0, 7],
      [24, 17, 0, 2],
    ],
    0,
    0.4,
  )
  for (let i = 0; i < 7; i++) {
    const x = -29 + 7 * i
    a.oval(steel, x, 18, 0, 6, 8, 10, 0, 0.72, 0.15)
    for (const s of sides) {
      a.scute(red, x, 17, s * 9, 4, 4, 2, 0.2)
      a.tube(
        ivory,
        [
          [x, 23, s * 5, 2],
          [x - 4, 29, s * 8, 0.06],
        ],
        0,
        0.45,
        7,
      )
      if (i % 2 === 0) limb(a, 0, s, x, 14, 7, x * 0.38, 1.9, red, i * 1.55 + s * 1.57)
    }
  }
  for (const s of sides) {
    claw(a, s, 16, 17, 5, 1.08, red, 0xff884e)
    a.oval(red, 17, 20, s * 5, 6, 6, 4)
    a.eye(18, 24, s * 8, 2, 0)
  }
  let parent = 0
  const arc: Point[] = [
    [-31, 18, 0],
    [-39, 21, 0],
    [-45, 28, 0],
    [-47, 37, 0],
    [-45, 46, 0],
    [-39, 53, 0],
    [-31, 57, 0],
    [-22, 57, 0],
    [-14, 53, 0],
  ]
  for (let i = 1; i < arc.length; i++) {
    const [x, y, z] = arc[i],
      prev = arc[i - 1]
    parent = a.joint(
      prev,
      (b, m) => {
        b.rotation.z = 0.018 * sin(m.time * 3 + i * 0.3) - 0.066 * m.brace
      },
      parent,
    )
    a.oval(red, ...prev, 3.8, 3.8, 3.8, parent, 0.62)
    a.tube(
      steel,
      [
        [...prev, 2.4],
        [(x + prev[0]) / 2, (y + prev[1]) / 2, z, 4.6],
        [x, y, z, 2.6],
      ],
      parent,
      0.8,
      10,
      2,
      0.11,
    )
  }
  a.tube(
    red,
    [
      [-18, 56, 0, 3],
      [-13, 53, 0, 5],
      [-10, 48, 0, 3],
    ],
    parent,
    0.6,
  )
  a.tube(
    ember,
    [
      [-11, 50, 0, 3],
      [-10, 45, 0, 2],
      [-14, 40, 0, 0.08],
    ],
    parent,
    -0.55,
  )
  return a.build(62)
}

export function crab() {
  const a = new Sculpt(),
    blue = 0x17a5af,
    shine = 0x37c8d1,
    gold = 0xe6a13d
  a.oval(0x613e28, -6, 19, 0, 29, 10, 23, 0, 0.62, 0, 20)
  a.tube(
    blue,
    [
      [-39, 23, 0, 1],
      [-29, 24, 0, 9, 16],
      [-13, 26, 0, 12, 24],
      [4, 25, 0, 11, 22],
      [19, 22, 0, 6, 15],
      [23, 21, 0, 1],
    ],
    0,
    0.73,
    19,
    4,
    0.09,
  )
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const x = -27 + 10 * i,
        z = 16 + 5 * sin(i)
      limb(a, 0, s, x, 18, z - 4, -20 + i * 8, 3.8, blue, i * 2.7 + s)
      a.scute(gold, x, 24, s * z, 8, 6, 4, 0.17)
      a.scute(shine, x, 26, s * (z + 1), 8, 5.5, 4, 0.24)
      a.tube(
        blue,
        [
          [x + 2, 29, s * (z - 6), 4],
          [x - 3, 33, s * (z - 4), 3],
          [x - 9, 38, s * z, 0.1],
        ],
        0,
        0.67,
        8,
        2,
        0.15,
      )
      for (let j = 0; j < 3; j++)
        a.oval(gold, x + j * 2 - 3, 27 + (j % 2), s * (z + 5), 0.84, 0.93, 0.8, 0, 0.7, 0, 7)
    }
    for (let i = 0; i < 5; i++) {
      const x = -29 + 8 * i,
        y = 31 + 4 * sin(i * 0.67)
      a.scute(0x075065, x, y, s * 10, 8, 4, 5, 0.24)
      a.scute(0x29b5c3, x, y + 1, s * 11, 7, 4, 5, 0.27)
      a.tube(
        gold,
        [
          [x, y, s * 12, 2],
          [x - 3, y + 3, s * 13, 1.8],
          [x - 6, y + 6, s * 14, 0.1],
        ],
        0,
        0.8,
        8,
        2,
        0.14,
      )
    }
    claw(a, s, 12, 14, 9, 1.33, blue, gold)
    a.tube(
      blue,
      [
        [12, 21, s * 9, 3],
        [19, 28, s * 12, 2],
        [22, 31, s * 13, 2.4],
      ],
      0,
      0.56,
    )
    a.oval(ink, 22, 31, s * 13, 3.6, 3.6, 3.6, 0, 0.76)
    a.eye(23, 31, s * 15, 2.5, 0)
    a.tube(
      gold,
      [
        [19, 20, s * 5, 2],
        [24, 18, s * 4, 2.4],
        [25, 15, s * 2, 0.1],
      ],
      0,
      0.56,
    )
  }
  return a.build(40)
}

export function bug() {
  const a = new Sculpt(),
    blue = 0x009bff,
    copper = 0xce6418
  a.oval(ink, -10, 17, 0, 31, 11, 15, 0, 0.24)
  a.oval(copper, 12, 21, 0, 14, 14, 16, 0, 0.72, -0.2, 18)
  const h = a.joint([18, 19, 0], (b, m) => {
    b.rotation.z = -0.23 * m.brace + 0.08 * sin(m.phase)
  })
  a.oval(0x632513, 27, 19, 0, 11, 10, 12, h, 0.6)
  for (const s of sides) {
    const wing = a.joint([4, 27, s * 2], (b, m) => {
      b.rotation.y = s * 0.14 * m.brace
      b.rotation.z = -0.14 * m.brace
    })
    a.tube(
      blue,
      [
        [-46, 18, s * 2, 1],
        [-38, 23, s * 6, 7, 6],
        [-25, 27, s * 8, 12, 10],
        [-8, 28, s * 8, 13, 11],
        [4, 25, s * 7, 8, 7],
        [7, 22, s * 6, 2],
      ],
      wing,
      0.86,
      18,
      4,
      0.03,
    )
    for (let i = 0; i < 4; i++)
      a.tube(
        i === 0 ? ivory : 0x45dcff,
        [
          [-43, 20, s * 5, 0.25],
          [-31, 22 + i * 4, s * (15 - i), 0.87],
          [-11, 22 + i * 5, s * (18 - i), 0.82],
          [2, 22 + i * 3, s * (14 - i), 0.22],
        ],
        wing,
        0.8,
        6,
        3,
      )
    a.scute(0xf39b27, 11, 22, s * 14, 7, 10, 4, -0.23)
    for (let i = 0; i < 3; i++)
      limb(a, 0, s, -23 + i * 19, 15, 10, -16 + i * 13, 2.1, copper, i * 3 + s * 1.57)
    a.eye(28, 21, s * 11, 3.3, h, 0x81edff)
    a.tube(
      0xffbf4f,
      [
        [30, 17, s * 6, 3],
        [39, 16, s * 10, 3.4],
        [47, 20, s * 7, 2.4],
        [51, 26, s * 3, 0.08],
      ],
      h,
      0.66,
      11,
      3,
      0.1,
    )
    a.tube(
      copper,
      [
        [28, 26, s * 5, 1.3],
        [34, 35, s * 12, 1],
        [43, 38, s * 17, 0.45],
      ],
      h,
      0.53,
      7,
    )
    a.oval(0xffb835, 43, 38, s * 17, 2, 1, 1, h, 0.48)
  }
  return a.build(42)
}

export function grub() {
  const a = new Sculpt()
  for (let i = 0; i < 9; i++) {
    const x = -39 + 8.4 * i,
      u = sin(i * 0.36),
      y = 10 + 6 * u,
      r = 7 + 6 * u
    const j = a.joint([x, y, 0], (b, m) => {
      b.position.y = y + 2 * m.effort * sin(i * 0.69 - m.phase)
      b.scale.x = 1 + 0.09 * cos(i * 0.69 - m.phase)
    })
    a.oval(0x995525, x - 3, y, 0, 6, r * 0.92, r * 0.92, j, 0.18)
    a.oval(i % 2 ? 0xffdb94 : 0xf6be71, x, y, 0, 7, r, r, j, 0.19, 0, 15)
    for (const s of sides) {
      a.oval(0x692f19, x, y, s * r, 1.8, 2, 1, j, 0.46)
      a.oval(ember, x + 0.2, y, s * (r + 0.7), 1, 1.2, 0.6, j, -0.67)
      if (i > 5) limb(a, j, s, x, 9, 6, 2, 1.25, 0x904120, i * 2 + s)
      else a.oval(0xb45820, x, 5, s * 5, 3.8, 4, 3, j, 0.23)
      a.tube(
        0xffedb5,
        [
          [x, y + r * 0.66, s * r * 0.56, 1.5],
          [x - 3, y + r + 3, s * r * 0.74, 0.1],
        ],
        j,
        0.21,
        6,
      )
    }
  }
  const h = a.joint([29, 12, 0], (b, m) => {
    b.rotation.z = 0.19 * sin(m.phase) - 0.3 * m.brace
  })
  a.oval(0xa32d0b, 36, 12, 0, 10, 10, 10, h, 0.62, 0.18, 18)
  for (const s of sides) {
    a.eye(40, 14, s * 8, 2, h)
    a.tube(
      ivory,
      [
        [40, 10, s * 5, 3],
        [47, 9, s * 7, 2.1],
        [51, 12, s * 4, 0.08],
      ],
      h,
      0.58,
    )
  }
  return a.build(31)
}

export function cell() {
  const a = new Sculpt()
  const pulse = a.joint([0, 47, 0], (b, m) => {
    const u = 0.048 * sin(m.time * 4 + m.phase)
    b.scale.set(1 - u, 1 + u, 1 - u)
    b.rotation.y = 0.21 * sin(m.time * 2)
  })
  a.oval(0x08627a, 0, 47, 0, 40, 43, 37, pulse, 2.5, 0, 32)
  for (let i = 0; i < 32; i++) {
    const t = i * 0.19635,
      x = cos(t),
      y = sin(t),
      r = 2 + (i % 3)
    const j = a.joint(
      [x * 38, 47 + y * 42, 0],
      (b, m) => {
        b.rotation.z = 0.38 * sin(i + m.time * 4)
      },
      pulse,
    )
    a.tube(
      0x50ffe7,
      [
        [x * 36, 47 + y * 40, 0, 3],
        [x * 42, 47 + y * 46, 0, 2],
        [x * (42 + r), 47 + y * (45 + r), 3, 0.25],
      ],
      j,
      -0.56,
      7,
    )
    for (const s of sides)
      a.oval(i % 3 ? 0x4eddda : ivory, x * 29, 47 + y * 31, s * 25, r, r, r, pulse, -0.6, 0, 7)
  }
  return a.build(94)
}

export function centipede() {
  const a = new Sculpt(),
    blue = 0x284977,
    copper = 0xc76c27
  for (let i = 0; i < 15; i++) {
    const x = -44 + i * 5.45,
      y = 15 + 2 * sin(i * 0.2),
      k = 0.75 + 0.25 * sin(i * 0.159)
    const segment = a.joint([x, y, 0], (b, m) => {
      const wave = m.phase * 0.65 - i * 0.47
      b.position.z = 2.5 * sin(wave)
      b.position.y = y + 0.58 * sin(wave * 2)
      b.rotation.y = -0.2 * cos(wave)
    })
    a.oval(0x301c21, x, y, 0, 4.7, 6 * k, 9 * k, segment, 0.3, 0, 10)
    a.oval(blue, x, y + 2, 0, 4.2, 6 * k, 9.3 * k, segment, 0.77, 0, 12)
    for (const s of sides) {
      limb(a, segment, s, x, y - 3, 6 * k, (i - 8) * 0.41, 1.12, copper, i * 0.82 + s * 1.57)
      for (let j = 0; j < 3; j++) {
        a.scute(
          [0x29304c, 0x354971, 0x5279a4][j],
          x - j * 0.46,
          y - 3 + j * 2.6,
          s * (8.4 - j * 0.42) * k,
          4.4,
          2.1,
          2,
          0.29,
          segment,
        )
      }
      a.tube(
        ember,
        [
          [x - 3, y - 5, s * 7 * k, 0.13],
          [x, y - 4, s * 9 * k, 0.39],
          [x + 2, y - 2, s * 8 * k, 0.1],
        ],
        segment,
        -1,
        6,
      )
      a.tube(
        copper,
        [
          [x, y + 3, s * 5 * k, 1.6],
          [x - 1, y + 7, s * 6 * k, 2.1],
          [x - 5, y + 11, s * 8 * k, 0.05],
        ],
        segment,
        0.72,
        9,
        2,
        0.13,
      )
    }
    a.tube(
      0x5790b7,
      [
        [x, y + 4, 0, 2],
        [x - 1, y + 8, 0, 2],
        [x - 6, y + 10, 0, 0.1],
      ],
      segment,
      0.7,
      9,
    )
  }
  const h = a.joint([32, 16, 0], (b, m) => {
    b.rotation.y = 0.17 * sin(0.65 * m.phase - 7)
    b.rotation.z = -0.2 * m.brace
  })
  a.oval(0x482430, 38, 15, 0, 8, 7.6, 10, h, 0.54, 0, 18)
  for (const s of sides) {
    a.scute(blue, 35, 19, s * 8, 6, 4, 3, 0.43, h)
    for (let j = 0; j < 4; j++)
      a.oval(0xff9309, 36 + j * 2, 15, s * (10 - 0.22 * j * j), 0.85, 0.78, 0.85, h, -1.2)
    const jaw = a.joint(
      [39, 12, s * 6],
      (b, m) => {
        b.rotation.y = s * 0.28 * sin(m.time * 5)
        b.rotation.z = 0.15 * cos(m.time * 4)
      },
      h,
    )
    a.tube(
      copper,
      [
        [38, 12, s * 6, 2.5],
        [43, 10, s * 9, 3],
        [48, 11, s * 8, 1.8],
        [51, 16, s * 4, 0.08],
      ],
      jaw,
      0.62,
      12,
      3,
      0.08,
    )
    a.tube(
      0x72aacc,
      [
        [39, 20, s * 5, 1.5],
        [44, 23, s * 9, 1],
        [49, 25, s * 14, 0.58],
        [54, 24, s * 20, 0.05],
      ],
      h,
      0.66,
      9,
    )
  }
  return a.build(29)
}
