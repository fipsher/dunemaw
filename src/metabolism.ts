// Nominal time to the next size in seconds. Opening cells are caught roughly
// once a second. From stage two onward, target one matching catch every 4s.
const interval = [30, 30, 60, 60, 120, 120, 180, 180, 240, 300, 300]

export function meal(rank: number, preyStage: number, machine: boolean) {
  const gap = preyStage - rank
  if (gap < -2 || gap > 1) return { food: 0, energy: 0, mass: 0 }
  const organic = machine ? 0.25 : 1
  const nutrition = [0.06, 0.3, 1, 1.8][gap + 2]
  const growth = [0.025, 0.2, 1, 2.4][gap + 2]
  const catches = Math.ceil((interval[rank - 1] ?? 300) / (rank === 1 ? 1 : 4))
  return {
    food: 10 * nutrition * organic,
    energy: (machine ? 9 : 3) * nutrition,
    // Fraction of this stage's mass interval, not absolute worm mass.
    mass: (growth * organic) / catches,
  }
}
