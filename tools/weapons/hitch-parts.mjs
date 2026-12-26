// How long the first frames with a new set of parts take when it was chosen in the menu a moment before.
//   node tools/shot.mjs --port 5223 --query "only=weapons,world,match&auto=1&manual=1&bots=0&god=1" --script tools/weapons/hitch-parts.mjs
export default async ({ run }) => { await new Promise((r) => setTimeout(r, 2500)); console.log(await run(() => {
  const g = window.__game, gl = g.renderer.getContext(), px = new Uint8Array(4), out = []
  const frame = () => { const t = performance.now(); g.step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return Math.round(performance.now() - t) }
  for (let i = 0; i < 20; i++) frame()
  for (const [id, parts] of [['ar', { sight: 'scope4', muzzle: 'silencer', mag: 'big' }], ['smg', { sight: 'iron', mag: 'big' }], ['sniper', { sight: 'scope4', muzzle: 'silencer' }], ['ar', { sight: 'dot' }], ['shotgun', { sight: 'holo' }], ['dmr', { sight: 'iron', muzzle: 'silencer', mag: 'big' }], ['lmg', { sight: 'scope4' }], ['lmg', {}]]) {
    const l = { primary: id, secondary: 'pistol', parts: { [id]: parts, pistol: { sight: 'dot', muzzle: 'silencer' } }, own: true }
    const t = performance.now(); g.events.emit('match:loadout', l); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const chosen = Math.round(performance.now() - t); for (let i = 0; i < 5; i++) frame()
    g.weapons.setLoadout(l); const a = []; for (let i = 0; i < 6; i++) a.push(frame()); g.input.set('ads', true); for (let i = 0; i < 24; i++) a.push(frame()); g.input.set('ads', false); out.push(`${id} ${Object.values(parts).join(' ')}: choosing ${chosen} ms, then the slowest of 30 frames ${Math.max(...a)} ms`)
  }
  return out.join('\n')
})) }
