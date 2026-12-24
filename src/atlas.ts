import { artReady } from './graphics.ts'
// Source rectangles are in the original sheet's pixel coordinates.
export function sheet(name: string) {
  const image = new Image()
  image.addEventListener('load', artReady)
  image.src = './art/' + name + '.webp'
  return image
}
export const geologyArt = sheet('geology'),
  bedrockArt = sheet('bedrock')
const frontier = sheet('frontier'),
  crusher = sheet('crusher'),
  fauna = sheet('fauna'),
  fleet = sheet('fleet'),
  borers = sheet('borers')
type Frame = [HTMLImageElement, number, number, number, number]
const frames = {
  grub: [frontier, 18, 57, 373, 220],
  scorpion: [frontier, 412, 12, 409, 295],
  crab: [frontier, 834, 44, 414, 240],
  boar: [frontier, 6, 320, 405, 250],
  rhino: [frontier, 414, 320, 412, 250],
  centipede: [sheet('centipede'), 0, 120, 1983, 510],
  scout: [frontier, 3, 601, 390, 244],
  spider: [frontier, 407, 591, 393, 271],
  excavator: [frontier, 828, 605, 426, 245],
  hover: [frontier, 0, 939, 401, 212],
  saw: [frontier, 403, 915, 427, 264],
  walker: [frontier, 831, 879, 423, 330],
  cutter: [crusher, 4, 10, 633, 554],
  jacket: [crusher, 655, 105, 577, 431],
  engine: [crusher, 16, 714, 587, 429],
  nozzle: [crusher, 638, 714, 606, 430],
  goat: [fauna, 43, 9, 546, 577],
  bird: [fauna, 651, 210, 661, 205],
  bug: [fauna, 10, 667, 589, 491],
  factory: [fauna, 603, 568, 709, 600],
  truck: [fleet, 4, 112, 599, 431],
  tank: [fleet, 622, 180, 632, 328],
  heli: [fleet, 4, 766, 612, 299],
  train: [fleet, 622, 766, 632, 299],
  rock: [borers, 34, 80, 546, 521],
  ore: [borers, 652, 79, 560, 515],
  mole: [borers, 4, 780, 597, 342],
  guardian: [borers, 606, 745, 648, 379],
} satisfies Record<string, Frame>
type Name = keyof typeof frames
const sprites = new Map<string, HTMLCanvasElement>()
// Downsample once with high quality filtering to keep fine features legible at phone scale.
export function sprite(key: Name, pixels = 0) {
  const id = pixels ? key + pixels : key
  const ready = sprites.get(id)
  if (ready) return ready
  const [img, x, y, w, h] = frames[key]
  if (!img.naturalWidth) return
  const tile = document.createElement('canvas')
  tile.width =
    pixels ||
    (img === crusher
      ? key === 'cutter'
        ? 512
        : 320
      : key === 'factory'
        ? 320
        : ['goat', 'bird', 'bug'].includes(key)
          ? 88
          : 192)
  tile.height = Math.round((tile.width * h) / w)
  const c = tile.getContext('2d')!
  c.imageSmoothingQuality = 'high'
  c.drawImage(img, x, y, w, h, 0, 0, tile.width, tile.height)
  sprites.set(id, tile)
  return tile
}

// Chrome may defer decoding a whole sheet until the first cropped draw.
// Prepare the small, frequently encountered tiles before entering a gallery.
for (const [image, keys] of [
  [borers, ['rock', 'ore']],
  [frontier, ['spider']],
] as const) {
  if (typeof image.decode !== 'function') continue
  void image
    .decode()
    .then(() => {
      for (const key of keys) sprite(key, key === 'spider' ? 120 : 0)
    })
    .catch(() => {
      /* The ordinary load event and on-demand path still work. */
    })
}
