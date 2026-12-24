import type { Game } from './game.ts'

// Keep the central response linear and ease into the framing limit.
// This avoids a velocity discontinuity when the camera catches a turn.
export function cameraLead(delta: number, limit: number) {
  const u = Math.abs(delta) / limit
  if (u <= 0.7) return delta
  return Math.sign(delta) * limit * (0.7 + 0.3 * Math.tanh((u - 0.7) / 0.3))
}

// Keep the sight line ahead of the jaws. Open up the field gradually as
// the rig grows so neighbouring burrows enter the frame before the next molt.
export function huntingView(
  g: Game,
  width: number,
  height: number,
  shake = 0,
  reduce = false,
  magnification = 1,
) {
  const m = g.m,
    cam = m.camera,
    portrait = height > width
  const body = g.size
  const wide = Math.min(1, Math.max(0, (body - 0.18) / 0.35))
  // Hold the opening lens through the first molt, then ease out slowly
  // enough for a larger jaw and longer spine to remain visible.
  const taper = Math.min(1, Math.max(0, (body - 0.085) / 0.095))
  const micro = Math.min(8, (0.57 - 0.19 * taper * taper * (3 - 2 * taper)) / body)
  const normal = Math.max(1, (0.92 / (body + 0.008)) ** 0.88)
  const focus = g.abyssFocus
  // Pull back for the short pressure front and ease back onto the cutting head.
  const wave = !reduce && g.ring && g.ring.t < 0.4 ? Math.sin((Math.PI * g.ring.t) / 0.4) ** 2 : 0
  const zoom =
    magnification *
    (1 - 0.045 * wave) *
    (reduce ? 1 : 1 + 0.044 * Math.min(1, g.drive.cameraImpulse)) *
    (1 - Math.abs(focus) * (portrait ? 0.31 : 0.11)) *
    Math.max(0.53, cam.zoom) *
    (micro + (normal - micro) * wide)
  const unit =
    Math.min(height / 376, width / (portrait ? 393 : 396)) *
    zoom *
    (1 - (portrait ? 0.23 : 0.14) * g.encounterView)
  const w = width / unit,
    h = height / unit
  const lead = cameraLead(cam.x - m.x, w * 0.18)
  const recoil = reduce ? 0 : Math.min(1, body * 1.6)
  const x =
    m.x + lead + focus * w * 0.16 - w / 2 + recoil * (g.drive.recoilX + shake * 0.22 * Math.sin(g.time * 53))
  const y =
    m.y +
    cameraLead(cam.y - m.y, h * 0.085) -
    h * (portrait ? 0.425 : 0.5) -
    Math.abs(focus) * Math.min(h * 0.13, 62) +
    recoil * (g.drive.recoilY + shake * 0.24 * Math.sin(g.time * 67))
  return { x, y, w, h, unit, zoom }
}
