import { seq, stage, range } from './lib.mjs'
export default async ({ page, run }) => {
  await range(page)
  await stage(page, [188, 0, 0], [188, 1.3, -8])
  await seq(page, 'shot-ar', () => window.__game.input.set('fire', true), null, { times: [0, 16, 33, 50, 83, 100] }); await run(() => window.__game.input.set('fire', false))
  await stage(page, [188, 0, 10], [188, 1, 0])
  await seq(page, 'frag', () => { const g = window.__game; g.combat.explode({ position: new g.THREE.Vector3(188, 0.1, -1), attacker: null, weaponId: 'frag', maxDamage: 0.01 }) })
  console.log(JSON.stringify(await run(() => window.__game.fx.stats())))
}
