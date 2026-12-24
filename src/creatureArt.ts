// Build each visible pose once. Shading follows the source silhouette and
// highlights, preserving the original gait, contact points and frame bounds.
type Pixel = (
  r: number,
  g: number,
  b: number,
  x: number,
  y: number,
  light: number,
) => [number, number, number]
type Source = HTMLCanvasElement | HTMLImageElement
const cache = new WeakMap<Source, Map<Pixel, HTMLCanvasElement[]>>()
export function creatureArt(src: Source, coat: Pixel, frame = 0, cols = 1, rows = 1) {
  let styles = cache.get(src)
  if (!styles) {
    styles = new Map()
    cache.set(src, styles)
  }
  let poses = styles.get(coat)
  if (!poses) {
    poses = []
    styles.set(coat, poses)
  }
  if (poses[frame]) return poses[frame]
  const tile = document.createElement('canvas')
  const w = (tile.width = Math.round(src.width / cols)),
    h = (tile.height = Math.round(src.height / rows))
  const c = tile.getContext('2d')!
  c.drawImage(src, (frame % cols) * w, Math.floor(frame / cols) * h, w, h, 0, 0, w, h)
  const img = c.getImageData(0, 0, w, h),
    d = img.data
  const luminance = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) luminance[i] = d[4 * i] * 0.21 + d[4 * i + 1] * 0.72 + d[4 * i + 2] * 0.07
  for (let i = 0; i < w * h; i++) {
    const j = i * 4
    if (!d[j + 3]) continue
    const l = luminance[i]
    let edge = 0
    for (const n of [i - 2, i + 2, i - 2 * w, i + 2 * w]) {
      if (d[4 * n + 3] > 100 && Math.abs((i % w) - (n % w)) < 3) edge += l - luminance[n]
    }
    const rgb = coat(d[j], d[j + 1], d[j + 2], (i % w) / w, Math.floor(i / w) / h, l)
    const sharpen = Math.max(-20, Math.min(26, edge * 0.18))
    for (let k = 0; k < 3; k++) d[j + k] = rgb[k] + sharpen
  }
  c.putImageData(img, 0, 0)
  poses[frame] = tile
  return tile
}

// Pale honey segments, with a chestnut head and dark folds.
export const grubCoat: Pixel = (r, g, b, x, y, l) => {
  if (x > 0.75 && r > g * 1.35) return [r * 1.53, g * 0.95, b * 0.72]
  const ivory = Math.max(0, l - 36) * 0.94
  return [r * 1.22 + ivory, g * 1.18 + ivory * 0.86, b + ivory * 0.47]
}

// Iridescent elytra separated from the warm copper thorax.
export const bugCoat: Pixel = (r, g, b, x, y, l) => {
  if (x < 0.54 && y < 0.66 && r < g * 1.54) {
    const shine = Math.max(0, l - 95)
    return [l * 0.23 + shine * 0.62, l * 1.35 + shine * 0.22, l * 1.92 + 15]
  }
  return [r * 1.54, g * 1.43, b * 0.91]
}

// Dun coat, cream belly and a pale whisker pad. Keep the eye dark.
export const mouseCoat: Pixel = (r, g, b, x, y, l) => {
  const bib = Math.max(0, Math.min(1, (y - 0.48) * 9 + (x - 0.63) * 2))
  const fur = Math.max(0, l - 19) * (0.56 + bib * 0.98)
  return [r * 1.35 + fur, g * 1.23 + fur * 0.88, b * 1.13 + fur * 0.66]
}

// Jade scales, sunlit dorsal spines and amber eyes.
export const lizardCoat: Pixel = (r, g, b, x, y, l) => {
  if (r > g * 1.95 && r > 132) return [r * 1.32, g * 1.35, b * 0.82]
  const crest = Math.max(0, l - 95)
  const stripe = Math.max(0, 1 - Math.abs(y - 0.52 - 0.042 * Math.sin(x * 11)) * 21)
  const olive = l * (0.16 + stripe * 0.72)
  return [l * 0.76 + crest * 0.64 + olive * 0.76, l * 1.41 + olive, b * 1.53 + crest * 0.18]
}

// Red lacquered pincers and pale articulated plates around the sting.
export const stingerCoat: Pixel = (r, g, b, x, y, l) => {
  const hot = Math.max(0, l - 43)
  if (r > g * 1.35) return [r * 1.83, g * 1.14 + hot * 0.24, b * 0.85]
  if (y < 0.46 && x > 0.27) return [r * 1.6 + hot * 0.33, g * 1.44, b * 1.02]
  return [r * 1.35 + hot * 0.35, g * 1.22, b * 1.22 + hot * 0.28]
}

export const crabCoat: Pixel = (r, g, b, x, y, l) =>
  g > r ? [r * 0.89, g * 1.12, b * 1.26] : [r * 1.21, g * 1.08, b * 0.89]

// A dark saddle and cream muzzle separate the ibex from light sandstone.
export const goatCoat: Pixel = (r, g, b, x, y, l) => {
  const saddle = 1 - 0.39 * Math.exp(-((x - 0.35) ** 2 * 17 + (y - 0.5) ** 2 * 75))
  const t = (l < 105 ? 0.73 : 1) * saddle
  return [r * t, g * t * 0.92, b * t * 0.84]
}

export const boarCoat: Pixel = (r, g, b, x, y, l) => {
  const t = l > 152 ? 1.18 : 0.82
  return [r * t, g * t * 0.82, b * t * 0.79]
}

export const rhinoCoat: Pixel = (r, g, b, x, y, l) => {
  const t = l > 92 ? 1.18 : 1.04
  return [r * t, g * t * 1.14, b * t * 1.37]
}

// Cobalt lamellae and brass spines carry a repeating pattern down the spine.
export const centipedeCoat: Pixel = (r, g, b, x, y, l) => {
  const cool = Math.min(1, Math.max(0, (b - r * 0.72 + 9) / 19))
  const fire = Math.min(1, Math.max(0, (r - g - 52) / 48))
  return [
    r * (1.4 - 0.54 * cool) + cool * 8,
    g * (1.31 + 0.1 * cool + 0.29 * fire),
    b * (0.98 + 0.78 * cool) + 17 * cool,
  ]
}

// The titan carries cooled slate plates around incandescent seams.
export const colossusCoat: Pixel = (r, g, b, x, y, l) => {
  const lava = Math.max(0, Math.min(1, (r - g - 74) / 45)) * Math.min(1, r / 195)
  const white = Math.max(0, l - 145) * 0.58
  return [
    (l * 0.83 + white) * (1 - lava) + r * lava * 1.35,
    (l + white) * (1 - lava) + (g * 1.36 + 28) * lava,
    (l * 1.34 + 14) * (1 - lava) + b * lava * 0.78,
  ]
}
