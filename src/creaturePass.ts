import type { Entity } from './world.ts'
import type { Pose } from './gait.ts'

// Only the quarry actor context owns a model pass. Keep Three out of Canvas.
export const modelPass = new WeakMap<
  CanvasRenderingContext2D,
  (e: Entity, t: number, pose: Pose | undefined, brace: number) => boolean
>()
