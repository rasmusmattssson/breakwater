// Everything that stops bodies or bullets must stay exactly where it was. SAVE=1 writes the reference, without it the map is compared with it.
//   node tools/shot.mjs --port 5224 --query "only=world&auto=1&manual=1&god=1&bots=0" --script tools/ship/colliders.mjs
import fs from 'node:fs'
const FILE = 'tools/ship/colliders.json'
export default async ({ run }) => {
  const now = await run(() => { const g = window.__game, r = (v) => v.toArray().map((x) => Math.round(x * 1e4) / 1e4), w = g.world
    return { boxes: w.colliders.filter((c) => c.center.z > 19.6 && Math.abs(c.center.x) < 46 && c.surface !== 'water').map((c) => JSON.stringify([r(c.center), r(c.half), r(c.quat), c.surface, c.blocksMove, c.blocksBullets, c.blocksSight, c.climb])), all: w.colliders.length, ladders: w.ladders.map((l) => [r(l.bottom), r(l.top)]), zips: w.ziplines.map((z) => [r(z.from), r(z.to)]), console: r(w.shipGuns.console) } })
  if (process.env.SAVE) { fs.writeFileSync(FILE, JSON.stringify(now)); console.log('saved', now.boxes.length, 'boxes of the ship,', now.all, 'in all'); return }
  const old = JSON.parse(fs.readFileSync(FILE)), a = new Set(old.boxes), b = new Set(now.boxes), gone = old.boxes.filter((x) => !b.has(x)), extra = now.boxes.filter((x) => !a.has(x))
  for (const x of gone.slice(0, 12)) console.log('  gone ', x); for (const x of extra.slice(0, 12)) console.log('  new  ', x)
  const hooks = JSON.stringify([old.ladders, old.zips, old.console]) === JSON.stringify([now.ladders, now.zips, now.console])
  console.log(`${gone.length + extra.length === 0 ? 'PASS' : 'FAIL'} ship colliders the same: ${now.boxes.length} boxes, ${gone.length} gone, ${extra.length} new`); console.log(`${hooks ? 'PASS' : 'FAIL'} ladders, ziplines and console the same`)
}
