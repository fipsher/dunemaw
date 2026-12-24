// Fixed-step drivetrain. The visual suspension follows the collision spine, so
// combat reach and steering remain independent of engine vibration and recoil.
export class Drive {
  spin = 0
  rpm = 0
  pressure = 0
  load = 0
  cameraImpulse = 0
  impact = 0
  strength = 0
  recoilX = 0
  recoilY = 0
  private vx = 0
  private vy = 0
  private lock = 0
  private boost = false
  private readonly compression = new Float32Array(20)
  private readonly velocity = new Float32Array(20)

  offset(i: number) {
    return this.compression[i] ?? 0
  }
  strike(force: number, angle: number) {
    const amount = Math.min(1.5, force)
    if (this.lock > 0 && amount <= this.strength) return
    this.lock = 0.095
    this.impact++
    this.strength = amount
    this.load = Math.max(this.load, amount)
    this.velocity[0] = -amount * 175
    this.vx = amount * 212 * Math.cos(angle)
    this.vy = amount * 212 * Math.sin(angle)
  }
  step(dt: number, speed: number, boost: boolean, buried: boolean) {
    if (boost && !this.boost) this.velocity[0] += 95
    this.boost = boost
    this.lock = Math.max(0, this.lock - dt)
    this.load *= Math.exp(-dt * 8)
    this.cameraImpulse += (this.load - this.cameraImpulse) * (1 - Math.exp(-dt * 17))
    this.pressure += ((boost ? 1 : 0) - this.pressure) * (1 - Math.exp(-dt * (boost ? 11 : 5)))
    const target = (34 + Math.min(300, speed) * 0.27 + this.pressure * 46) * (buried ? 1 : 1.12)
    this.rpm +=
      (target * (1 - 0.45 * this.load) - this.rpm) * (1 - Math.exp(-dt * (this.load > 0.3 ? 20 : 6)))
    this.spin = (this.spin + (dt * this.rpm * Math.PI) / 30) % (Math.PI * 2)
    // An underdamped camera spring follows the direction of the blow.
    this.vx -= dt * (590 * this.recoilX + 23 * this.vx)
    this.vy -= dt * (590 * this.recoilY + 23 * this.vy)
    this.recoilX += this.vx * dt
    this.recoilY += this.vy * dt
    for (let i = 0; i < this.velocity.length; i++) {
      const target = i ? this.compression[i - 1] * 0.83 : 0
      this.velocity[i] += dt * ((target - this.compression[i]) * 2100 - this.velocity[i] * 58)
      this.compression[i] = Math.max(-3.5, Math.min(3.5, this.compression[i] + this.velocity[i] * dt))
    }
  }
}
