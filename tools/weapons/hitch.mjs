// After the time a menu takes: how long the first frame with each gun takes (shaders and pictures are sent to the graphics card then), next to the frame after it.
// Add &preload to the address to send the pictures of every gun to the card first.
//   node tools/shot.mjs --port 5215 --query "only=weapons,world&auto=1&manual=1&bots=0&god=1" --script tools/weapons/hitch.mjs
export default async ({ run }) => { await new Promise((r) => setTimeout(r, 2500)); console.log(JSON.stringify(await run(() => {
  const g = window.__game, gl = g.renderer.getContext(), px = new Uint8Array(4), out = {}
  const frame = () => { const t = performance.now(); g.step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return Math.round(performance.now() - t) }
  for (let i = 0; i < 20; i++) frame()
  if (location.search.includes('preload')) for (const id of ['smg', 'pistol', 'shotgun', 'sniper', 'ar']) { const l = g.weapons.view.gunOf(id).mesh.userData.textures || []; out['pictures ' + id] = l.length; for (const t of l) g.renderer.initTexture(t) }
  for (const id of ['smg', 'pistol', 'shotgun', 'sniper', 'ar']) { g.weapons.setLoadout({ primary: id === 'pistol' ? 'ar' : id, secondary: 'pistol' }); if (id === 'pistol') g.weapons.view.equip?.('pistol'); else g.weapons.refill?.(); const a = []; for (let i = 0; i < 6; i++) a.push(frame()); out[id] = a }
  return out
}), null, 0)) }
