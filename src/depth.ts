// Depth in metres, measured down from the surface. The last stratum has no floor.
export const layers = [
  { name: 'Sand', depth: 0, power: 10, reward: 1 },
  { name: 'Compacted soil', depth: 600, power: 20, reward: 1.5 },
  { name: 'Sedimentary', depth: 1300, power: 35, reward: 2 },
  { name: 'Granite', depth: 2100, power: 60, reward: 3 },
  { name: 'Basalt', depth: 3000, power: 100, reward: 5 },
  { name: 'Crystal seams', depth: 4100, power: 160, reward: 8 },
  { name: 'Volcanic', depth: 5500, power: 250, reward: 12 },
  { name: 'Ancient', depth: 8000, power: 400, reward: 20 },
  { name: 'Abyss', depth: 15000, power: 600, reward: 30 },
]

export function layerAt(y: number): number {
  for (let i = 1; i < layers.length; i++) if (y < layers[i].depth) return i - 1
  return layers.length - 1
}

export function arrivalStage(index: number) {
  return index === 0 ? 1 : index + 2
}

// Three streaming rows per Abyss band. Region levels never depend on the player.
export const abyssBand = 2160
export function arrivalAt(y: number) {
  const index = layerAt(y)
  return arrivalStage(index) + Math.max(0, Math.floor((y - layers.at(-1)!.depth) / abyssBand))
}
