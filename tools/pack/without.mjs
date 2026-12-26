// A computer whose graphics card cannot take squeezed pictures (phones, some older cards): the game must look and run as before, without an error.
//   OFF=both|bptc|rgtc   node tools/shot.mjs --port 5230 --size 1600x900 --query "manual=1&seed=7&bots=15&god=1" --script tools/pack/without.mjs
export default async ({ page, run }) => {
  const off = process.env.OFF || 'both', errors = [], ok = (n, y, x = '') => console.log(y ? 'PASS' : 'FAIL', `without ${off}: ${n}`, x)
  await page.evaluateOnNewDocument((off) => { const gone = (n) => (off !== 'rgtc' && /bptc/i.test(n)) || (off !== 'bptc' && /rgtc/i.test(n)), P = WebGL2RenderingContext.prototype, get = P.getExtension, all = P.getSupportedExtensions; P.getExtension = function (n) { return gone(n) ? null : get.call(this, n) }; P.getSupportedExtensions = function () { return all.call(this).filter((n) => !gone(n)) } }, off)
  page.on('pageerror', (e) => errors.push(String(e.message))); page.on('console', (m) => { if (['error', 'warn', 'warning'].includes(m.type())) errors.push(m.text()) })
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready', { timeout: 60000 })
  await run(() => { const g = window.__game; g.match.start({}); g.step(6, 1 / 30); document.getElementById('ui').style.display = 'none'; g.step(1 / 60, 1 / 60) })
  const r = await run(() => { const g = window.__game, gl = g.renderer.getContext(); let two = 0; for (const s of [g.scene, g.viewScene]) s.traverse((o) => { for (const m of [o.material].flat()) for (const k in m || {}) if (m[k]?.isTexture && m[k].isCompressedTexture) two++ }); return { state: g.match.state, ready: g.pictures.ready, check: g.pictures.check?.(), two, gl: gl.getError() } })
  ok('the match runs', ['playing', 'countdown'].includes(r.state), r.state); ok('every picture is there', r.ready && !r.check?.missing?.length, (r.check?.missing || []).join(', ')); ok('no picture was squeezed', off !== 'both' || !r.two, `${r.two} squeezed`); ok('the graphics card reports no error', !r.gl, r.gl || ''); ok('no error, no warning', !errors.length, errors.slice(0, 3).join(' | ').slice(0, 300))
  await run(() => { const g = window.__game, a = g.player.actor; g.ai.update = () => {}; a.position.set(-20, 0, 6); a.velocity.set(0, 0, 0); g.step(1, 1 / 60) }); await page.screenshot({ path: `shots/pack/without-${off}.png` })
}
