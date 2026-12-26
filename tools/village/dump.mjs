// The map as the game has it, for matches in plain Node. The same as tools/hold/dump.mjs, and the second place for C (the village square) comes along:
//   node tools/shot.mjs --port 5231 --query "only=world&manual=1&village=1" --script tools/village/dump.mjs
//   node tools/hold/matches.mjs --n 200 --mode hold --map tools/village/map-look.json
import fs from 'node:fs'
import dump from '../hold/dump.mjs'
export default async (o) => {
  const real = 'tools/hold/map.json', keep = fs.existsSync(real) ? fs.readFileSync(real) : null; process.env.OUT ??= 'tools/village/map-look.json'; await dump(o); const out = process.env.OUT; if (keep) fs.writeFileSync(real, keep)
  const more = await o.run(() => window.__game.world.zones.map((z) => z.other && { name: z.other.name, box: { min: z.other.box.min.toArray(), max: z.other.box.max.toArray() } })), d = JSON.parse(fs.readFileSync(out)); more.forEach((m, i) => { if (m) d.zones[i].other = m }); fs.writeFileSync(out, JSON.stringify(d)); console.log('C can also lie at', JSON.stringify(more.filter(Boolean)))
}
