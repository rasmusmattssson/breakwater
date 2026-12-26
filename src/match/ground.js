import { Vector3 } from 'three'

const from = new Vector3(), down = new Vector3(0, -1, 0)
/** Highest solid thing at x, z: roofs, containers, ground. Everything that falls from the sky lands there. */
export function surfaceY(ctx, x, z) {
  const b = ctx.world.bounds, top = b.max.y + 40
  const h = ctx.physics.raycast(from.set(x, top, z), down, top - b.min.y + 5, 'blocksBullets')
  return h ? h.point.y : 0
}
