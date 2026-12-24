import type { BufferGeometry } from 'three'

// Approximate cavity shading in the rest pose. Six small depth maps are
// shared by all parts of one sculpt, then discarded before GPU upload.
export function bakeOcclusion(g: BufferGeometry) {
  const pos = g.getAttribute('position').array,
    norm = g.getAttribute('normal').array
  const rgb = g.getAttribute('color').array,
    finish = g.getAttribute('finish').array
  const side = 128,
    depth = new Float32Array(side * side),
    cell = new Int32Array(pos.length / 3)
  for (let axis = 0; axis < 3; axis++)
    for (const sign of [-1, 1]) {
      depth.fill(-Infinity)
      const u = (axis + 1) % 3,
        v = (axis + 2) % 3
      for (let i = 0; i < pos.length; i += 3) {
        const x = Math.round(pos[i + u]) + (u === 1 ? 24 : 64),
          y = Math.round(pos[i + v]) + (v === 1 ? 24 : 64)
        // The upright axis extends higher than the horizontal axes.
        const k = x + side * y
        cell[i / 3] = k
        if (k < side + 1 || k >= depth.length - side - 1) continue
        const d = sign * pos[i + axis]
        for (let j = k - side; j <= k + side; j += side) {
          depth[j - 1] = Math.max(depth[j - 1], d)
          depth[j] = Math.max(depth[j], d)
          depth[j + 1] = Math.max(depth[j + 1], d)
        }
      }
      for (let i = 0; i < pos.length; i += 3) {
        const facing = norm[i + axis] * sign
        if (facing <= 0 || finish[i / 3] < 0) continue
        const gap = depth[cell[i / 3]] - sign * pos[i + axis]
        if (!(gap > 1.8)) continue
        const exposure = 1 - 0.76 * facing * facing * Math.min(1, (gap - 1.8) * 0.46)
        for (let j = i; j < i + 3; j++) rgb[j] *= exposure
      }
    }
}
