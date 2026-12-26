// Every weapon fired from the hands, at 0, 16, 33, 66, 130 and 400 ms.
import { seq, stage, range, advance } from './lib.mjs'
export default async ({ page, run }) => {
  await range(page)
  for (const w of (process.env.GUNS || 'ar,smg,shotgun,sniper,pistol').split(',')) {
    await stage(page, [188, 0, 0], [188, 1.3, -8], { weapon: w })
    if (w === 'pistol') { await run(() => window.__game.input.set('swap', true)); await advance(page, 0.6); await run(() => window.__game.input.set('swap', false)) }
    await run(() => window.__game.input.set('fire', true)); await advance(page, 0.008); await run(() => window.__game.input.set('fire', false))
    await advance(page, 1.6)
    await seq(page, `gun-${w}`, () => window.__game.input.set('fire', true), null, { times: [0, 16, 33, 66, 130, 400], scale: 800 }); await run(() => window.__game.input.set('fire', false))
  }
}
