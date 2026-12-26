// Saves the map as it is now for the matches in plain Node (tools/ai/boot.mjs, tools/hold/*.mjs): colliders, spawns, places to hold, ladders,
// ziplines, drops and the ship's guns.
//   node tools/shot.mjs --port 5225 --query "only=world&manual=1" --script tools/hold/dump.mjs      OUT=tools/hold/map.json
import fs from 'node:fs'
export default async ({ run }) => {
  const d = await run(() => {
    const w = window.__game.world, r = (v) => Math.round(v * 1e5) / 1e5, a = (v) => v.toArray().map(r), s = (l) => l.map((p) => ({ position: a(p.position), yaw: p.yaw })), g = w.shipGuns
    return {
      colliders: w.colliders.map((c) => ({ center: a(c.center), half: a(c.half), quat: c.quat.toArray(), surface: c.surface, blocksMove: c.blocksMove, blocksBullets: c.blocksBullets, blocksSight: c.blocksSight, minimap: c.minimap, climb: c.climb, ...(c.hit ? { hit: c.hit } : {}) })),
      bounds: { min: a(w.bounds.min), max: a(w.bounds.max) }, spawns: { blue: s(w.spawns.blue), red: s(w.spawns.red) },
      ladders: w.ladders.map((l) => ({ bottom: a(l.bottom), top: a(l.top), yaw: l.yaw })), ziplines: w.ziplines.map((z) => ({ from: a(z.from), to: a(z.to) })),
      zones: w.zones.map((z) => ({ id: z.id, letter: z.letter, name: z.name, box: { min: a(z.box.min), max: a(z.box.max) }, ...(z.other ? { other: { name: z.other.name, box: { min: a(z.other.box.min), max: a(z.other.box.max) } } } : {}) })),
      drops: (w.drops || []).map((p) => a(p.position || p)), shipGuns: g ? { muzzle: a(g.muzzle), muzzles: g.muzzles.map(a), console: a(g.console) } : null,
    }
  })
  const out = process.env.OUT || 'tools/hold/map.json'; fs.writeFileSync(out, JSON.stringify(d))
  console.log('saved', out, d.colliders.length, 'colliders', JSON.stringify(d.bounds), JSON.stringify(d.zones), JSON.stringify(d.shipGuns), d.drops.length, 'drops')
}
