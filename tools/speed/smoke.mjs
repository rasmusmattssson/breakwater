// Smoke while the picture changes size: the picture before, the first one after and the next. They must look the same (the smoke reads how deep the picture before was, and a new size starts empty).
//   node tools/shot.mjs --port 5228 --size 1512x900 --dpr 2 --query "auto=1&manual=1&bots=0&god=1&seed=7" --script tools/speed/smoke.mjs     shots/speed/smoke-<n>.png
export default async ({ run, page }) => {
  await run(() => { const g = window.__game, V = g.THREE.Vector3; g.uiRoot.style.display = 'none'; g.actors.spawn(g.player.actor, { position: new V(-43, 0, 8.6), yaw: Math.PI * 1.5 }); g.step(1.5); g.events.emit('explosion', { position: new V(-34, 0.3, 8.6), radius: 6, weaponId: 'frag', attacker: g.player.actor }); g.step(0.7); g.post.uniforms.grain.value = 0; window.__look = (k) => { if (k) g.post.setScale(k); g.post.render(0) } })
  const pics = []; for (const [n, k] of [['1-before', 1], ['2-again', 0], ['3-first-after', 0.81], ['4-next', 0], ['5-next', 0]]) { await run((k) => window.__look(k), k); pics.push((await page.screenshot({ path: `shots/speed/smoke-${n}.png` })).toString('base64')) }
  const d = await run(async (pics) => { // compares coarsely (blocks of 24 points), so that sharpness does not count
    const c = new OffscreenCanvas(126, 75), x = c.getContext('2d', { willReadFrequently: true }), L = []; for (const p of pics) { const b = await createImageBitmap(await (await fetch('data:image/png;base64,' + p)).blob(), { resizeWidth: 126, resizeHeight: 75, resizeQuality: 'high' }); x.drawImage(b, 0, 0); L.push(x.getImageData(0, 0, 126, 75).data) }
    return L.slice(1).map((l, i) => { let sum = 0, most = 0; for (let k = 0; k < l.length; k += 4) { const e = Math.abs(l[k + 1] - L[i][k + 1]); sum += e; if (e > most) most = e } return [+(sum / (l.length / 4)).toFixed(2), most] }) }, pics)
  const [still, first, next, last] = d; console.log('mean and largest difference from the picture before, of 255:', JSON.stringify({ still, first, next, last }))
  console.log(first[0] < 1.5 && next[0] < 1.5 ? 'PASS' : 'FAIL', 'the smoke does not blink when the size changes')
}
