// Depth in metres, measured down from the surface. The last stratum has no floor.
export const layers = [
  { name: 'Sand', depth: 0, power: 10, reward: 1 },
  { name: 'Compacted soil', depth: 100, power: 20, reward: 1.5 },
  { name: 'Sedimentary', depth: 250, power: 35, reward: 2 },
  { name: 'Granite', depth: 500, power: 60, reward: 3 },
  { name: 'Basalt', depth: 1000, power: 100, reward: 5 },
  { name: 'Crystal caverns', depth: 2000, power: 160, reward: 8 },
  { name: 'Volcanic', depth: 4000, power: 250, reward: 12 },
  { name: 'Ancient', depth: 8000, power: 400, reward: 20 },
  { name: 'Abyss', depth: 15000, power: 600, reward: 30 },
]

export function layerAt(y: number): number {
  for (let i = 1; i < layers.length; i++) if (y < layers[i].depth) return i - 1
  return layers.length - 1
}
