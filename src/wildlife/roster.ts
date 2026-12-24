import { fromBlender } from './blender.ts'
const [boar, rhino, lizard, crab, goat, bird, mouse, stinger, bug, grub, cell, colossus, centipede] =
  await Promise.all([
    fromBlender(new URL('./boar.glb', import.meta.url)),
    fromBlender(new URL('./rhino.glb', import.meta.url)),
    fromBlender(new URL('./lizard.glb', import.meta.url)),
    fromBlender(new URL('./crab.glb', import.meta.url)),
    fromBlender(new URL('./goat.glb', import.meta.url)),
    fromBlender(new URL('./bird.glb', import.meta.url)),
    fromBlender(new URL('./mouse.glb', import.meta.url)),
    fromBlender(new URL('./stinger.glb', import.meta.url)),
    fromBlender(new URL('./bug.glb', import.meta.url)),
    fromBlender(new URL('./grub.glb', import.meta.url)),
    fromBlender(new URL('./cell.glb', import.meta.url)),
    fromBlender(new URL('./colossus.glb', import.meta.url)),
    fromBlender(new URL('./centipede.glb', import.meta.url)),
  ])
export const builders = {
  boar,
  rhino,
  lizard,
  crab,
  goat,
  bird,
  mouse,
  stinger,
  bug,
  grub,
  cell,
  colossus,
  centipede,
}
