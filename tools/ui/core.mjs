// The core's own movement test with this match module. Bots stand still, or they may shoot the player halfway through.
import core from '../coretest.mjs'
export default async (t) => { await t.run(() => { window.__game.ai.update = () => {} }); await core(t) }
