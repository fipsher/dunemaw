import { Sculpt, sides, ink, ivory, ember } from './sculpt.ts'
const { sin, cos, PI } = Math

// Swing from the shoulder. The knee flexes on recovery and the toes
// counter-rotate to plant. Coordinates are normalized to 100 units long.
export function legs(
  a: Sculpt,
  front: number,
  rear: number,
  hipY: number,
  spread: number,
  r: number,
  hide: number,
  boot: number,
  plated = false,
) {
  const limbs = []
  for (const s of sides)
    for (const end of sides) {
      const x = (end === 1 ? front : rear) + s * (end === 1 ? 2 : -2)
      const z = s * spread,
        bend = end * r * 0.65
      const cycle = s * end > 0 ? 0 : PI
      const thigh = a.joint([x, hipY, z], (b, m) => {
        b.rotation.z = m.effort * 0.32 * sin(m.phase + cycle)
      })
      const kneeY = hipY * 0.46,
        footX = x + bend * 0.5
      const shin = a.joint(
        [x - bend, kneeY, z],
        (b, m) => {
          b.rotation.z = -m.effort * 0.58 * Math.max(0, cos(m.phase + cycle))
        },
        thigh,
      )
      const foot = a.joint(
        [footX, r * 0.52, z],
        (b, m) => {
          b.rotation.z = m.effort * (0.58 * Math.max(0, cos(m.phase + cycle)) - 0.32 * sin(m.phase + cycle))
        },
        shin,
      )
      limbs.push({ thigh, shin, foot, x, z, end })
      a.tube(
        hide,
        [
          [x, hipY + r, z, 0.2],
          [x, hipY, z, r * 1.24, r * 0.85],
          [x - bend * 0.42, hipY * 0.74, z, r, r * 0.79],
          [x - bend, kneeY, z, r * 0.72, r * 0.71, shin],
          [footX, r * 0.77, z, r * 0.57, r * 0.56, shin],
          [footX, r * 0.36, z, 0.25, 0.25, foot],
        ],
        thigh,
        0.14,
        16,
        3,
        0.07,
      )
      a.oval(boot, footX + 0.7, r * 0.47, z, r * 0.88, r * 0.48, r * 0.7, foot, 0.33)
      for (let j = -1; j <= 1; j++) {
        const tz = z + j * r * 0.39
        a.tube(
          plated ? 0xffcf78 : ink,
          [
            [footX, r * 0.29, tz, r * 0.18],
            [footX + r * 0.54, r * 0.27, tz, r * 0.28, r * 0.23],
            [footX + r * (1.13 - 0.12 * Math.abs(j)), r * 0.09, tz, 0.07],
          ],
          foot,
          0.54,
          9,
        )
      }
      if (plated) {
        for (let i = 0; i < 3; i++)
          a.scute(
            [0xe0a14c, 0x70657a, 0xba8d56][i],
            x - bend * (1 - i * 0.52),
            kneeY + (i - 1) * r * 0.58,
            z + s * r * 0.69,
            r * (0.75 + i * 0.09),
            r * 0.57,
            r * 0.31,
            0.22,
            i === 0 ? shin : thigh,
          )
        a.scute(0x766272, x, hipY, z + s * r * 0.7, r * 1.04, r * 1.36, r * 0.51, 0.32, thigh, 1.2)
      }
    }
  return limbs
}
export function rhino() {
  const a = new Sculpt(),
    hide = 0x423540,
    bronze = 0xe39c42
  a.tube(
    hide,
    [
      [-46, 29, 0, 1],
      [-42, 30, 0, 12, 10],
      [-33, 31, 0, 16, 14],
      [-16, 32, 0, 18, 16],
      [3, 33, 0, 21, 17],
      [16, 34, 0, 17, 14],
      [25, 32, 0, 9, 10],
      [28, 31, 0, 1],
    ],
    0,
    1.3,
    24,
    4,
    0.07,
  )
  const limbs = legs(a, 8, -30, 25, 10, 8.2, hide, 0x382429, true)
  for (const { thigh, shin, foot, x, z, end } of limbs) {
    const s = Math.sign(z)
    for (let j = -1; j <= 1; j++) {
      const u = x + end * 2.7,
        w = z + j * 3.8
      a.tube(
        0xd19a58,
        [
          [u, 4, w, 1.8],
          [u + 4, 3.8, w, 3.1, 2.1],
          [u + 8, 2, w, 1.85, 1.8],
          [u + 9, 0.5, w, 0.11],
        ],
        foot,
        0.54,
        11,
        3,
        0.1,
      )
    }
    for (let i = 0; i < 4; i++) {
      const u = x - end * (i === 0 ? -1 : 3),
        v = 9 + i * 5.2,
        w = s * (17 + i * 0.75),
        bone = i < 2 ? shin : thigh
      a.scute(0xe4ac51, u, v, w, 8, 5, 4, 0.34 * end, bone)
      a.scute(0x41384b, u, v + 0.93, w + s, 7.6, 4.2, 4.3, 0.34 * end, bone, 0.86)
      a.tube(
        0xb89263,
        [
          [u + 1, v, w + s * 3, 1.8],
          [u - 3, v + 1, w + s * 5, 2],
          [u - 9, v + 5, w + s * 6, 0.07],
        ],
        bone,
        0.75,
        9,
      )
    }
  }
  // Overlapping shields and recessed amber fault lines.
  for (let i = 0; i < 6; i++) {
    const x = -37 + 9 * i,
      y = 32 + 1.1 * i,
      z = [10, 13, 15, 16, 17, 17][i]
    for (const s of sides) {
      const shade = [0x56352e, 0x78442c, 0x442d30, 0x58312c, 0x643a28, 0x87512e][i]
      a.scute(shade, x, y, s * z, 6.45, 10 + i * 0.54, 3.8, 0.18, 0, 1.35)
      a.tube(
        ember,
        [
          [x - 4, y + 6, s * (z + 1), 0.12],
          [x - 3, y + 1, s * (z + 3), 0.52],
          [x - 4, y - 2, s * (z + 2), 0.34],
          [x - 2, y - 7, s * (z + 1.5), 0.09],
        ],
        0,
        -1.7,
        6,
      )
      a.scute(bronze, x - 1, y + 9, s * z * 0.73, 8, 6, 5, 0.25)
      a.tube(
        0xd09748,
        [
          [x + 2, y + 7, s * 8, 3.4],
          [x - 1, y + 13, s * 9, 3.9],
          [x - 8, y + 18, s * 10, 0.14],
        ],
        0,
        0.54,
        8,
        2,
        0.13,
      )
    }
    a.tube(
      bronze,
      [
        [x + 2, y + 10, 0, 4],
        [x, y + 16, 0, 5],
        [x - 8, y + 20 + i * 0.75, 0, 0.1],
      ],
      0,
      0.56,
      10,
      2,
      0.1,
    )
  }
  const neck = a.joint([16, 35, 0], (b, m) => {
    b.rotation.z = 0.046 * sin(m.time * 2 + m.phase) - 0.24 * m.brace
  })
  a.tube(
    0x604045,
    [
      [11, 36, 0, 7],
      [20, 35, 0, 13, 13],
      [27, 31, 0, 12, 11],
      [35, 26, 0, 8.3, 9],
      [42, 25, 0, 7, 8],
      [46, 26, 0, 2, 4],
    ],
    neck,
    1.2,
    20,
    3,
    0.09,
  )
  a.tube(
    0x432635,
    [
      [26, 22, 0, 3],
      [32, 17, 0, 4.7, 7],
      [40, 16, 0, 3, 6],
      [43, 17, 0, 1],
    ],
    neck,
    0.12,
  )
  for (const s of sides) {
    a.scute(0x846372, 20, 36, s * 11, 9, 12, 5, -0.35, neck)
    a.scute(0x593844, 28, 29, s * 10, 6, 7, 3, -0.48, neck)
    a.tube(
      hide,
      [
        [20, 42, s * 7, 1],
        [19, 46, s * 9, 3.1, 2],
        [16, 52, s * 12, 0.18],
      ],
      neck,
    )
    for (let j = 0; j < 3; j++)
      a.scute(j === 1 ? 0xf8b447 : 0x736072, 25 + j * 1.5, 26 + j * 4, s * 12, 6, 2.8, 2.3, 0.28, neck)
    a.eye(32, 31, s * 10.6, 2.1, neck, ember)
    a.scute(bronze, 30, 33.3, s * 11.3, 6, 1.8, 1.7, -0.38, neck)
    a.tube(
      0x382336,
      [
        [29, 27, s * 9, 2],
        [34, 25, s * 10, 2],
        [39, 23, s * 8, 1],
        [44, 23, s * 7, 0.1],
      ],
      neck,
      0.45,
    )
    a.tube(
      0xf6b846,
      [
        [30, 28, s * 10, 0.3],
        [35, 26, s * 11, 0.66],
        [40, 24, s * 8, 0.15],
      ],
      neck,
      0.77,
    )
    a.oval(ink, 42, 26, s * 7.2, 2, 1.2, 0.7, neck, 0.3, 0.28)
    for (let i = 0; i < 4; i++)
      a.tube(
        ivory,
        [
          [34 + i * 2, 22, s * 7.7, 1.25],
          [35 + i * 2, 18 + (i % 2), s * 7.8, 0.04],
        ],
        neck,
        0.34,
        7,
      )
    for (let i = 0; i < 3; i++)
      a.scute(0xc18039, 13 - i * 1.6, 29 + i * 6, s * 17, 8, 4, 4, 0.1 + i * 0.12, neck)
  }
  for (const [x, y, r] of [
    [35, 33, 0.52],
    [41, 30, 1],
  ]) {
    const p = (u: number, v: number, t: number): [number, number, number, number] => [
      x + u * r,
      y + v * r,
      0,
      t * r,
    ]
    a.tube(
      0xffbb4a,
      [p(0, -2, 4), p(1, 3, 4.8), p(4, 9, 3.4), p(6, 16, 1.86), p(6, 23, 0.06)],
      neck,
      0.38,
      16,
      4,
      0.1,
    )
    for (let j = 0; j < 4; j++)
      a.oval(
        0x8c562d,
        x + (1 + j * 0.32) * r,
        y + (2 + j * 0.81) * r,
        0,
        (5 - j * 0.23) * r,
        0.38 * r,
        (5 - j * 0.23) * r,
        neck,
        0.4,
        -0.33,
      )
  }
  return a.build(60)
}

export function colossus() {
  const a = new Sculpt(),
    basalt = 0x3e4563,
    steel = 0x798bb0,
    slate = 0x313049
  a.tube(
    basalt,
    [
      [-47, 24, 0, 1],
      [-38, 26, 0, 12, 11],
      [-19, 27, 0, 18, 16],
      [0, 30, 0, 20, 19],
      [15, 30, 0, 17, 15],
      [24, 27, 0, 10],
      [28, 22, 0, 1],
    ],
    0,
    1.3,
    25,
    4,
    0.13,
  )
  const limbs = legs(a, 15, -32, 23, 11, 9, basalt, slate)
  for (const { thigh, shin, foot, x, z, end } of limbs) {
    const s = Math.sign(z)
    for (let i = 0; i < 4; i++) {
      const u = x - end * (i === 0 ? -2 : 3),
        v = 9 + i * 5,
        w = s * (17 + i * 0.8),
        bone = i < 2 ? shin : thigh
      a.scute(0x9caace, u, v, w, 7 + i, 5.6, 4, 0.24 * end, bone)
      a.scute(i === 2 ? 0x54618a : basalt, u - 1, v + 1, w + s, 7 + i, 5, 4.2, 0.24 * end, bone)
      for (let j = 0; j < 3; j++) {
        a.tube(
          j === 1 ? steel : 0x586487,
          [
            [u + 3, v + 1, w + s * 3, 1],
            [u - j * 2, v + j, w + s * 4, 1.35],
            [u - 7 - j * 2, v + j * 3, w + s * 5, 0.06],
          ],
          bone,
          0.75,
          8,
          2,
          0.09,
        )
      }
    }
    for (let j = -1; j <= 1; j++)
      a.tube(
        steel,
        [
          [x + end * 3, 4, z + j * 3, 2],
          [x + end * 3 + 5, 3, z + j * 3, 3, 2],
          [x + end * 3 + 10, 1, z + j * 3, 0.3],
        ],
        foot,
        0.78,
        9,
      )
  }
  for (const s of sides) {
    for (let i = 0; i < 6; i++) {
      const x = -37 + 9 * i,
        y = 32 + 9 * sin(i * 0.43),
        z = s * (10 + 5 * sin(i * 0.5))
      a.scute(steel, x, y, z, 10, 7, 5, 0.3)
      a.scute(basalt, x + 1, y - 3, z + s * 2, 9, 6, 5, 0.34)
      a.tube(
        steel,
        [
          [x + 2, y, z, 3],
          [x - 3, y + 4, z, 4],
          [x - 11, y + 9, z + s * 5, 0.1],
        ],
        0,
        0.8,
        8,
        2,
        0.19,
      )
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = -31 + i * 9,
      y = 37 + 11 * sin(0.49 * i)
    const vent = a.joint([x, y - 6, 0], (b, m) => {
      b.scale.y = 1 + 0.09 * sin(m.time * 3 + i)
    })
    for (let j = 0; j < 4; j++)
      a.tube(
        j === 2 ? steel : slate,
        [
          [x - j, y - 6 + 4 * j, 0, 5, 7],
          [x - j - 0.7, y - 3 + 4 * j, 0, 6, 7],
          [x - j - 1, y - 2 + 4 * j, 0, 4.7, 6],
        ],
        vent,
        0.7,
        7,
        1,
        0.13,
      )
    a.oval(ember, x - 4, y + 10, 0, 4.5, 1.4, 5, vent, -1.7, 0.16)
    for (const s of sides) a.scute(ember, x - 3, y + 7, 6 * s, 1.1, 3, 1, 0.42, vent, -1.2)
  }
  const neck = a.joint([15, 29, 0], (b, m) => {
    b.rotation.z = 0.06 * cos(m.phase) - 0.3 * m.brace
  })
  a.tube(
    basalt,
    [
      [11, 32, 0, 8],
      [21, 30, 0, 14],
      [32, 24, 0, 10, 11],
      [42, 22, 0, 6, 7],
      [47, 22, 0, 2],
    ],
    neck,
    1.3,
    20,
    4,
    0.11,
  )
  const jaw = a.joint(
    [29, 19, 0],
    (b, m) => {
      b.rotation.z = -0.12 - 0.13 * sin(m.time * 2)
    },
    neck,
  )
  a.tube(
    slate,
    [
      [26, 22, 0, 2],
      [32, 16, 0, 4, 8],
      [41, 14, 0, 3, 6],
      [45, 16, 0, 1],
    ],
    jaw,
    0.5,
  )
  for (const s of sides) {
    a.eye(35, 25, s * 12.1, 1.9, neck, ember)
    a.scute(steel, 33, 27.6, s * 11.6, 6, 1.65, 2.2, -0.37, neck)
    a.scute(slate, 31, 22, s * 11, 6, 3, 2, 0.31, neck)
    a.tube(
      steel,
      [
        [25, 19, s * 9, 2],
        [31, 22, s * 12, 2],
        [37, 23, s * 11, 0.15],
      ],
      neck,
      0.76,
    )
    a.oval(ink, 43, 23, s * 6.7, 1.8, 1, 0.6, neck, 0.36, 0.33)
    for (let j = 0; j < 4; j++)
      a.tube(
        ivory,
        [
          [35 + j * 2, 19, s * 7, 1],
          [36 + j * 2, 16 - (j % 2), s * 7, 0.04],
        ],
        neck,
        0.42,
        7,
      )
    for (let i = 0; i < 3; i++) {
      a.scute(i === 2 ? steel : basalt, 19 + i * 4, 30 + i, s * (14 - i), 7, 8 - i * 2, 4, -0.23, neck)
      a.tube(
        steel,
        [
          [26, 29 + i * 3, s * 8, 3],
          [20, 32 + i * 4, s * 11, 4],
          [11, 35 + i * 6, s * 14, 0.1],
        ],
        neck,
        0.73,
        8,
      )
    }
    for (let i = 0; i < 5; i++)
      a.tube(
        ivory,
        [
          [34 + 2 * i, 15, s * 6, 1],
          [35 + 2 * i, 18 + (i % 2), s * 6, 0.04],
        ],
        jaw,
        0.4,
        7,
      )
    a.tube(
      steel,
      [
        [38, 14, s * 6, 2],
        [44, 16, s * 8, 2.2],
        [48, 22, s * 10, 0.9],
        [47, 26, s * 10, 0.05],
      ],
      jaw,
      0.77,
    )
  }
  for (const [x, r] of [
    [35, 0.59],
    [43, 1],
  ])
    a.tube(
      steel,
      [
        [x, 23, 0, 4],
        [x + 2 * r, 30, 0, 5 * r],
        [x + 7 * r, 30 + 8 * r, 0, 3 * r],
        [x + 8 * r, 30 + 15 * r, 0, 1.5 * r],
        [x + 6 * r, 30 + 22 * r, 0, 0.06],
      ],
      neck,
      0.8,
      13,
      4,
      0.13,
    )
  return a.build(60)
}

export function goat() {
  const a = new Sculpt(),
    coat = 0x89562e,
    dark = 0x503425
  const limbs = legs(a, 14, -28, 31, 8, 5.1, dark, ink)
  a.tube(
    coat,
    [
      [-41, 37, 0, 1],
      [-32, 36, 0, 11, 10],
      [-13, 34, 0, 14, 12],
      [8, 35, 0, 14, 13],
      [21, 40, 0, 10, 9],
      [26, 47, 0, 7],
    ],
    0,
    0.04,
    20,
    3,
    0.06,
  )
  a.tube(ivory, [
    [-34, 40, 0, 3],
    [-42, 45, 0, 4],
    [-49, 49, 0, 0.1],
  ])
  const h = a.joint([14, 38, 0], (b, m) => {
    b.rotation.z = 0.034 * sin(m.time * 2) - 0.45 * m.brace
  })
  a.tube(
    coat,
    [
      [11, 34, 0, 9],
      [20, 44, 0, 11],
      [26, 56, 0, 9],
      [34, 56, 0, 9],
      [43, 49, 0, 5],
      [49, 47, 0, 3],
    ],
    h,
    0.06,
    18,
    3,
    0.06,
  )
  a.oval(ink, 48, 48, 0, 3, 2, 4, h)
  for (const s of sides) {
    a.tube(
      ivory,
      [
        [25, 59, s * 6, 2],
        [32, 56, s * 8, 2],
        [40, 50, s * 6, 1.7],
        [46, 46, s * 4, 2],
      ],
      h,
    )
    a.eye(36, 56, s * 8.6, 1.65, h)
    a.tube(
      dark,
      [
        [28, 55, s * 5, 2],
        [20, 57, s * 10, 3],
        [13, 59, s * 15, 0.15],
      ],
      h,
    )
    for (let i = 0; i < 8; i++)
      a.tube(
        i % 2 ? dark : coat,
        [
          [27 + i, 50, s * 4, 2],
          [29 + i, 42, s * 4, 1.7],
          [26 + i, 31 + (i % 4), s * 4, 0.08],
        ],
        h,
        0,
        7,
      )
    const curve = (u: number): [number, number, number, number] => [
      7 + 24 * cos(u),
      60 + 23 * sin(u),
      s * (5 + 5 * u),
      4.6 - 1.6 * u,
    ]
    for (let i = 0; i < 24; i++) {
      const t = i * 0.115
      const [x, y, z, r] = curve(t + 0.05)
      a.tube(
        i % 3 ? 0x774627 : 0xa47644,
        [curve(t), [x, y, z, r * 1.14], curve(t + 0.118)],
        h,
        0.36,
        10,
        1,
        0.05,
      )
    }
    for (const { x, z, thigh } of limbs)
      if (s * z > 0) {
        a.oval(coat, x, 31, s * 9, 7, 11, 5, thigh, 0.05, x > 0 ? -0.2 : 0.3)
      }
  }
  return a.build(86)
}

export function bird() {
  const a = new Sculpt(),
    brown = 0x4c261c,
    gold = 0xd98b30
  a.tube(
    brown,
    [
      [-34, 15, 0, 1],
      [-20, 15, 0, 8, 7],
      [1, 15, 0, 11, 10],
      [14, 17, 0, 11, 9],
      [26, 19, 0, 6],
      [31, 20, 0, 3],
    ],
    0,
    0.1,
    18,
    3,
    0.04,
  )
  const h = a.joint([24, 19, 0], (b, m) => {
    b.rotation.z = 0.1 * cos(m.phase)
  })
  a.tube(
    ivory,
    [
      [15, 19, 0, 6],
      [24, 21, 0, 8],
      [32, 22, 0, 7],
      [39, 21, 0, 4],
    ],
    h,
  )
  a.tube(
    gold,
    [
      [35, 21, 0, 4],
      [42, 21, 0, 4],
      [48, 19, 0, 2.4],
      [49, 14, 0, 0.1],
    ],
    h,
    0.42,
  )
  for (let i = -4; i <= 4; i++)
    a.tube(
      i % 2 ? brown : 0xa56737,
      [
        [-13, 14, 0, 3],
        [-32, 15, i * 1.6, 2, 3],
        [-51 + Math.abs(i), 18, i * 3, 0.1],
      ],
      0,
      0.1,
      8,
    )
  for (const s of sides) {
    a.eye(34, 22, s * 6, 1.7, h)
    a.scute(0x986328, 32, 24, s * 6, 5, 1.2, 1, -0.12, h)
    a.tube(gold, [
      [-4, 10, s * 4, 2],
      [-12, 6, s * 5, 1.6],
      [-20, 5, s * 6, 1],
    ])
    for (let i = -1; i <= 1; i++)
      a.tube(ink, [
        [-17, 5, s * 6, 1],
        [-23, 4, s * 6 + i * 2, 1],
        [-22, 2, s * 6 + i * 2, 0.1],
      ])
    const wing = a.joint([10, 19, s * 6], (b, m) => {
      b.rotation.x = s * (0.31 - 0.55 * sin(m.time * 7 + m.phase))
    })
    const wrist = a.joint(
      [8, 37, s * 26],
      (b, m) => {
        b.rotation.x = s * -0.16 * sin(m.time * 7 + m.phase - 0.65)
      },
      wing,
    )
    a.tube(
      brown,
      [
        [9, 17, s * 5, 5],
        [0, 28, s * 16, 6],
        [2, 37, s * 26, 3, 3, wrist],
        [1, 48, s * 38, 1, 1, wrist],
      ],
      wing,
    )
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 11; i++) {
        const u = i / 10,
          x = 9 - u * 12,
          y = 21 + 15 * u,
          z = s * (10 + 16 * u + row * 2)
        const tx = x - (41 - 31 * u) * (1 - 0.29 * row),
          ty = y + (1 + 27 * u) * (1 - 0.29 * row),
          tz = z + s * (12 + 12 * u) * (1 - 0.3 * row)
        const b = i < 5 ? wing : wrist
        a.tube(
          [i % 2 ? 0x4c2832 : 0x351e2b, 0x985732, i % 2 ? gold : 0xc07431][row],
          [
            [x, y, z, 2],
            [(x + tx) * 0.5, (y + ty) * 0.5, (z + tz) * 0.5, 4.7 - row * 0.83, 1.35],
            [tx, ty, tz, 0.14],
          ],
          b,
          0.23,
          10,
        )
        a.tube(
          0xdfad66,
          [
            [x, y, z + s * 1.3, 0.44],
            [tx, ty, tz + s * 0.35, 0.05],
          ],
          b,
          0.12,
          5,
        )
      }
  }
  return a.build(72)
}

export function mouse() {
  const a = new Sculpt(),
    coat = 0xa65d31,
    pink = 0xe69479
  const limbs = legs(a, 23, -9, 11, 9, 3.8, coat, pink)
  a.tube(
    coat,
    [
      [-23, 13, 0, 1],
      [-17, 14, 0, 10],
      [-5, 14, 0, 13],
      [10, 14, 0, 12, 11],
      [24, 14, 0, 8],
      [28, 14, 0, 4],
    ],
    0,
    0.05,
    20,
    3,
  )
  for (const { thigh, x, z, end, foot } of limbs) {
    if (end < 0) a.oval(coat, x, 11, z, 10, 10, 6, thigh, 0.04, -0.35)
    for (let j = -1; j <= 1; j++)
      a.tube(
        pink,
        [
          [x + end, 2, z + j, 1],
          [x + 5, 1.3, z + j * 1.6, 0.9],
          [x + 8, 0.7, z + j * 2, 0.1],
        ],
        foot,
        0.08,
        6,
      )
  }
  const h = a.joint([21, 14, 0], (b, m) => {
    b.rotation.y = 0.18 * sin(m.time * 4)
    b.rotation.z = 0.1 * cos(m.phase)
  })
  a.tube(
    0xb8753b,
    [
      [17, 14, 0, 6],
      [26, 16, 0, 11],
      [34, 15, 0, 8, 9],
      [45, 11, 0, 4],
      [49, 11, 0, 1],
    ],
    h,
    0.04,
    16,
    3,
  )
  a.oval(0x5c3031, 48, 12, 0, 2.1, 2.5, 3, h, 0.4)
  for (const s of sides) {
    const ear = a.joint(
      [23, 21, s * 6],
      (b, m) => {
        b.rotation.z = 0.18 * sin(6 * m.time + s)
      },
      h,
    )
    a.oval(0x8c4e2f, 21, 26, s * 8, 7.6, 9, 3.7, ear, 0, 0.4, 16)
    a.oval(pink, 22, 26, s * 10, 6, 7, 2.3, ear, 0.06, 0.4, 16)
    a.oval(0xab5245, 23, 24, s * 11, 4, 4, 1.6, ear)
    a.eye(35, 17, s * 8.4, 2.7, h, 0x522714)
    a.oval(ivory, 39, 11, s * 5, 6, 4, 3, h)
    for (let i = 0; i < 5; i++)
      a.tube(
        ivory,
        [
          [41, 12, s * 7, 0.24],
          [46, 12 + i - 2, s * 13, 0.16],
          [51 - i, 5 + i * 3, s * (20 + i), 0.04],
        ],
        h,
        0,
        5,
      )
  }
  const t = a.joint([-19, 11, 0], (b, m) => {
    b.rotation.y = 0.34 * sin(m.phase)
  })
  const tip = a.joint(
    [-37, 6, 3],
    (b, m) => {
      b.rotation.z = 0.26 * cos(m.phase)
    },
    t,
  )
  a.tube(
    pink,
    [
      [-16, 14, 0, 2.3],
      [-25, 8, 0, 1.7],
      [-37, 6, 3, 1.3, 1.3, tip],
      [-47, 12, 6, 0.86, 0.86, tip],
      [-55, 14, 5, 0.06, 0.06, tip],
    ],
    t,
    0.04,
    10,
    4,
  )
  return a.build(35)
}

export function lizard() {
  const a = new Sculpt(),
    jade = 0x218761,
    light = 0x82df99
  const tail = a.joint([-10, 12, 0], (b, m) => {
    b.rotation.y = 0.33 * sin(m.phase)
  })
  const tip = a.joint(
    [-32, 7, 0],
    (b, m) => {
      b.rotation.y = 0.5 * cos(m.phase)
    },
    tail,
  )
  a.tube(
    jade,
    [
      [-55, 5, 3, 0.1, 0.1, tip],
      [-41, 5, 1, 2.4, 2.4, tip],
      [-31, 8, 0, 3.8, 4, tail],
      [-16, 11, 0, 6, 7, tail],
      [-5, 12, 0, 7, 9],
      [13, 13, 0, 9, 10],
      [25, 14, 0, 6],
      [32, 14, 0, 6],
    ],
    0,
    0.4,
    16,
    4,
    0.07,
  )
  for (const s of sides) {
    for (const end of sides) {
      const x = end > 0 ? 21 : -9,
        z = s * 6
      const hip = a.joint([x, 12, z], (b, m) => {
        b.rotation.y = 0.61 * sin(m.phase) * s * end * m.effort
      })
      const knee = a.joint(
        [x - end * 6, 9, s * 15],
        (b, m) => {
          b.rotation.z = 0.46 * cos(m.phase) * end * s * m.effort
        },
        hip,
      )
      a.tube(
        jade,
        [
          [x, 12, z, 3],
          [x - end * 4, 11, s * 11, 4],
          [x - end * 7, 8, s * 15, 2.8, 3, knee],
          [x, 2, s * 17, 1.3, 1.3, knee],
        ],
        hip,
        0.31,
        12,
        3,
        0.06,
      )
      for (let j = -2; j <= 2; j++)
        a.tube(
          light,
          [
            [x, 2, s * 17, 0.95],
            [x + 3, 0.9, s * 17 + j * 1.6, 0.67],
            [x + 7 - Math.abs(j), 0.25, s * 17 + j * 3, 0.08],
          ],
          knee,
          0.2,
          6,
        )
    }
    for (let i = 0; i < 10; i++) {
      const x = -13 + i * 4,
        y = 12 + i * 0.31,
        z = s * (6 + 4 * sin(i * 0.27))
      a.scute(i % 2 ? 0x299e6b : 0x50c99b, x, y, z, 3, 2, 1.6, -0.26)
      a.scute(0x13634c, x - 1, y + 3, z * 0.85, 3, 2, 2, -0.26)
    }
  }
  for (let i = 0; i < 12; i++) {
    const x = i * 3.4 - 14,
      y = 15 + 5 * sin(i * 0.207)
    a.tube(
      light,
      [
        [x, y - 3, 0, 2],
        [x, y, 0, 2.4],
        [x - 5, y + 5 + (i % 3), 0, 0.1],
      ],
      0,
      0.57,
      8,
    )
  }
  const h = a.joint([25, 14, 0], (b, m) => {
    b.rotation.z = 0.08 * cos(m.phase) - 0.24 * m.brace
  })
  a.tube(
    jade,
    [
      [22, 14, 0, 4],
      [30, 16, 0, 9, 10],
      [40, 15, 0, 6, 8],
      [49, 13, 0, 2, 4],
    ],
    h,
    0.4,
    16,
    3,
    0.06,
  )
  a.tube(
    0xb6d987,
    [
      [26, 12, 0, 3],
      [34, 10, 0, 4, 9],
      [46, 11, 0, 1.7, 6],
      [48, 12, 0, 0.4],
    ],
    h,
  )
  for (const s of sides) {
    a.eye(37, 17, s * 8.6, 2.6, h)
    a.scute(light, 34, 20, s * 8, 6, 2, 2, -0.2, h)
    a.scute(0x318e63, 28, 15, s * 10, 5, 5, 2, 0.4, h)
    a.oval(ink, 45, 15, s * 6, 1, 0.6, 0.5, h)
  }
  return a.build(28)
}
