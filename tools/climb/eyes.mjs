// What the player sees while climbing: one strip of pictures per movement.
//   CASE=ladder,box node tools/shot.mjs --port 5222 --query "stub=world&only=weapons,ui&auto=1&manual=1&bots=0&god=1&seed=7" --size 960x600 --script tools/climb/eyes.mjs
import { kit, facing, save, dressYard } from './lib.mjs'
const CASES = { // [start, keys before, seconds between pictures, number of pictures]
  crate: [[-12, 0, -18.9, facing.north, -0.1], async (k) => { await k.down('W'); await k.go(0.12); await k.tap('space') }, 0.07, 10],
  box: [[3, 0, -18.9, facing.north, 0.05], async (k) => { await k.down('W'); await k.go(0.12); await k.tap('space') }, 0.145, 10],
  wall: [[-28.4, 0, 21, facing.east, -0.1], async (k) => { await k.down('W'); await k.down('shift'); await k.go(0.24); await k.tap('space') }, 0.075, 10],
  ladder: [[-20.7, 0, -18, facing.west, 0.05], async (k) => { await k.down('W'); await k.go(0.2) }, 0.14, 10],
  ladderdown: [[-20.7, 0, -18, facing.west, -0.55], async (k) => { await k.down('W'); await k.go(1.4) }, 0.1, 5],
  top: [[-20.7, 0, -18, facing.west, 0.05], async (k) => { await k.down('W'); await k.go(3.55) }, 0.14, 10],
  over: [[-23.0, 7, -18, facing.east, -0.1], async (k) => { await k.down('W'); await k.go(0.05) }, 0.15, 10],
  zip: [[-22.8, 7, -17, facing.east, 0.05], async (k) => { await k.go(0.2); await k.tap('X') }, 0.1, 5],
  zipgrab: [[-22.8, 7, -17, facing.east, 0.0], async (k) => { await k.go(0.2); await k.tap('X') }, 0.05, 15],
  atzip: [[-23.2, 7, -17.4, -2.2, 0.35], async (k) => {}, 0.1, 5],
  zipride: [[-22.8, 7, -17, facing.east, 0.0], async (k) => { await k.tap('X'); await k.go(0.7) }, 0.6, 5],
}
// STILL=box:0.45,box:0.8   single large pictures, so many seconds after the start, instead of strips
export default async (t) => {
  const k = await kit(t), list = (process.env.CASE || Object.keys(CASES).join()).split(','), dir = process.env.OUT || 'shots/climb'
  await dressYard(t); await t.run(() => { const g = window.__game; g.physics.add(window.__box([-26, 0.5, 21], [0.4, 1, 3])); const m = new g.THREE.Mesh(new g.THREE.BoxGeometry(0.4, 1, 3), new g.THREE.MeshStandardMaterial({ color: 0x8d8a84 })); m.position.set(-26, 0.5, 21); g.scene.add(m) })
  if (process.env.STILL) {
    const all = process.env.STILL.split(','); await t.run((n) => { const c = (window.__sheet = document.createElement('canvas')); c.width = 1600; c.height = Math.ceil(n / 2) * 500 }, all.length)
    for (const [i, s] of all.entries()) {
      const [name, at, pitch] = s.split(':'), [start, before] = CASES[name]; await k.put(...start); await before(k); await k.go(+at)
      await t.run(([i, p]) => { const g = window.__game, src = g.renderer.domElement; if (p) { g.player.actor.pitch = +p; for (let q = 0; q < 3; q++) g.step(1e-5) } g.step(1e-5); window.__sheet.getContext('2d').drawImage(src, (i % 2) * 800, Math.floor(i / 2) * 500, 800, 500) }, [i, pitch])
    }
    return save(`${dir}/stills.png`, await t.run(() => window.__sheet.toDataURL('image/png')))
  }
  for (const name of list) {
    const [start, before, gap, n] = CASES[name]; await k.put(...start); await before(k)
    await t.run((n) => { const c = (window.__sheet = document.createElement('canvas')); c.width = 5 * 480; c.height = Math.ceil(n / 5) * 300 }, n)
    for (let i = 0; i < n; i++) { await k.go(gap); await t.run((i) => { const g = window.__game, src = g.renderer.domElement; g.step(1e-5); const x = window.__sheet.getContext('2d'); x.drawImage(src, (i % 5) * 480, Math.floor(i / 5) * 300, 480, 300) }, i) }
    save(`${dir}/eyes-${name}.png`, await t.run(() => window.__sheet.toDataURL('image/png')))
  }
}
