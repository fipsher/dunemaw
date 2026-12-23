// Cave painting units, positive down. Solve each arc at its exact contact
// time so an unloaded room and a low frame rate produce the same talus.
const gravity = 325
export function trajectory(height: number, vx: number, restitution: number, age: number) {
  const fall = Math.sqrt((2 * height) / gravity)
  let t = Math.max(0, age)
  if (t < fall) return { x: vx * t, y: (gravity * t * t) / 2 - height, landed: false, fall }
  let x = vx * fall
  t -= fall
  let rebound = fall * restitution
  while (rebound > 0.024) {
    vx *= 0.62
    if (t < 2 * rebound) return { x: x + vx * t, y: gravity * t * (t / 2 - rebound), landed: false, fall }
    x += vx * 2 * rebound
    t -= 2 * rebound
    rebound *= restitution
  }
  // Coulomb friction arrests the last short skid.
  vx *= 0.5
  const stop = Math.abs(vx) / 48
  t = Math.min(t, stop)
  return { x: x + vx * t - Math.sign(vx) * 24 * t * t, y: 0, landed: t >= stop, fall }
}
