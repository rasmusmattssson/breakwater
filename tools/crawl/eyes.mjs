// What the player sees: lying down, crawling, aiming on the ground, getting up. Strips of pictures at even times.
//   PART=down,crawl,dive GUN=ar node tools/shot.mjs --port 5229 --query "only=world,weapons,fx&auto=1&manual=1&bots=0&god=1&seed=7" --size 960x540 --script tools/crawl/eyes.mjs
import { kit, sheet, facing } from './lib.mjs'
const PARTS = (process.env.PART || 'down,crawl').split(','), GUN = process.env.GUN || 'ar', AT = JSON.parse(process.env.AT || '[-30,0,-11,0]'), OUT = process.env.OUT || 'shots/crawl'
export default async (t) => {
  const k = await kit(t); await t.run((id) => { window.__game.weapons.setLoadout({ primary: id, secondary: 'pistol' }) }, GUN)
  const start = async () => { await k.put(AT[0], AT[1], AT[2], AT[3], -0.02); await k.go(0.7) }
  const film = async (name, n, every, cols = 4) => { const s = await sheet(t, cols, Math.ceil(n / cols), 480, 270); for (let i = 0; i < n; i++) { await k.go(every - 1 / 60); const l = await k.look(); await s.add(`${((i + 1) * every).toFixed(2)} s  eye ${l.eye.toFixed(2)}`) } await s.save(`${OUT}/eyes-${name}-${GUN}.jpg`) }
  for (const p of PARTS) {
    await start()
    if (p === 'down') { await k.tap('Z'); await film('down', 12, 0.09) }
    if (p === 'crawl') { await k.tap('Z'); await k.go(1); await k.down('W'); await k.go(0.8); await film('crawl', 12, 0.08); await k.up('W') }
    if (p === 'dive') { await k.down('W'); await k.down('shift'); await k.go(0.6); await k.tap('Z'); await film('dive', 12, 0.09); await k.up('W'); await k.up('shift') }
    if (p === 'up') { await k.tap('Z'); await k.go(1.1); await k.tap('Z'); await film('up', 12, 0.1) }
    if (p === 'aim') { await k.tap('Z'); await k.go(1.1); await k.tap('E'); await k.go(0.6); await film('aim', 4, 0.1); await k.down('W'); await k.go(0.5); await film('aimcrawl', 8, 0.1); await k.up('W') }
  }
}
