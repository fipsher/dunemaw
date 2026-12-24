import type { Game } from './game.ts'

// Keep the sight line ahead of the jaws. Open up the field gradually as
// the rig grows so neighbouring burrows enter the frame before the next molt.
export function huntingView(g: Game, width: number, height: number, shake = 0, reduce = false) {
  const m = g.m,
    cam = m.camera,
    portrait = height > width
  const body = g.size
  const wide = Math.min(1, Math.max(0, (body - 0.18) / 0.35))
  const micro = Math.min(8, 0.38 / body)
  const normal = Math.max(1, (0.92 / (body + 0.008)) ** 0.88)
  const focus = g.abyssFocus
  const zoom =
    (1 - Math.abs(focus) * (portrait ? 0.31 : 0.11)) *
    Math.max(0.53, cam.zoom) *
    (micro + (normal - micro) * wide)
  const unit =
    Math.min(height / 376, width / (portrait ? 393 : 396)) *
    zoom *
    (1 - (portrait ? 0.23 : 0.14) * g.encounterView)
  const w = width / unit,
    h = height / unit
  const lead = Math.max(-w * 0.18, Math.min(w * 0.18, cam.x - m.x))
  const recoil = reduce ? 0 : Math.min(1, body * 1.6)
  const x =
    m.x + lead + focus * w * 0.16 - w / 2 + recoil * (g.drive.recoilX + shake * 0.29 * Math.sin(g.time * 82))
  const y =
    m.y +
    Math.max(-h * 0.085, Math.min(h * 0.085, cam.y - m.y)) -
    h * (portrait ? 0.425 : 0.5) -
    Math.abs(focus) * Math.min(h * 0.13, 62) +
    recoil * (g.drive.recoilY + shake * 0.32 * Math.sin(g.time * 108))
  return { x, y, w, h, unit, zoom }
}
