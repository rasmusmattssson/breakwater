// A first look: the player lies down, crawls and gets up with real keys. Numbers and small pictures.
//   node tools/shot.mjs --port 5229 --query "stub=world&only=weapons&auto=1&manual=1&bots=0&god=1&seed=7" --script tools/crawl/try.mjs
import { kit, facing } from '../climb/lib.mjs'
export default async (t) => {
  const cut = (sx, sy, w, h) => t.run((a) => window.__cut?.(...a), [sx, sy, w, h])
  const k = await kit(t), look = () => t.run(() => { const a = window.__game.player.actor, P = a.prone; return `${a.lying ? 'lying' : a.crouching ? 'crouch' : 'stand'} s${P.s.toFixed(2)} eye ${a.eyeHeight.toFixed(2)} v ${Math.hypot(a.velocity.x, a.velocity.z).toFixed(2)} at ${a.position.toArray().map((v) => v.toFixed(2))} busy ${window.__game.player.handsBusy.toFixed(2)} yaw ${a.yaw.toFixed(2)}/${P.yaw.toFixed(2)} tuck ${window.__game.weapons.view.tucked.toFixed(2)}` })
  const down = async (key, s) => { await k.down(key); await k.go(s); await k.up(key) }
  await k.put(-6, 0, 10, facing.south)
  await k.tap('KeyZ'); for (let i = 0; i < 10; i++) { await k.go(0.1); console.log('down', await look()) }
  await k.down('W'); for (let i = 0; i < 10; i++) { await k.go(0.25); console.log('crawl', await look()) } await k.up('W'); await k.go(0.3)
  await k.tap('KeyC'); for (let i = 0; i < 8; i++) { await k.go(0.1) } console.log('C', await look())
  await k.tap('KeyZ'); await k.go(0.8); console.log('Z', await look()); await k.tap('space'); await k.go(1.1); console.log('space', await look())
  await k.put(-6, 0, 10, facing.south); await k.down('W'); await k.down('shift'); await k.go(0.9); console.log('run', await look()); await k.tap('KeyZ'); for (let i = 0; i < 14; i++) { await k.go(0.1); if (i % 2) console.log('dive', await look()) } await k.up('W'); await k.up('shift')
}
