// Saves the current level's colliders and spawns for the Node simulation:
//   node tools/shot.mjs --port 5185 --query "only=world&manual=1" --script tools/ai/dumpmap.mjs
import fs from 'node:fs'
export default async ({ run }) => {
  const d = await run(() => {
    const w = window.__game.world, r = (v) => Math.round(v * 1e5) / 1e5, a = (v) => v.toArray().map(r), s = (l) => l.map((p) => ({ position: a(p.position), yaw: p.yaw }))
    return {
      colliders: w.colliders.map((c) => ({ center: a(c.center), half: a(c.half), quat: c.quat.toArray(), surface: c.surface, blocksMove: c.blocksMove, blocksBullets: c.blocksBullets, blocksSight: c.blocksSight, minimap: c.minimap })),
      bounds: { min: a(w.bounds.min), max: a(w.bounds.max) }, spawns: { blue: s(w.spawns.blue), red: s(w.spawns.red) },
    }
  })
  fs.mkdirSync('tools/ai/maps', { recursive: true })
  fs.writeFileSync('tools/ai/maps/world.json', JSON.stringify(d))
  console.log('saved', d.colliders.length, 'colliders', JSON.stringify(d.bounds))
}
