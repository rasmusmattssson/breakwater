// What the gun costs the graphics card: frame time with and without it (each frame is read back, so it is really finished).
export default async ({ run, set, page }) => {
  await set('ads', process.env.ADS === '1'); await run(() => window.__game.step(1.5))
  console.log(await run(() => { const g = window.__game, gl = g.renderer.getContext(), px = new Uint8Array(4), r = g.weapons.view.rig, up = g.weapons.update
    const time = (n) => { const a = []; for (let i = 0; i < n; i++) { const t = performance.now(); g.renderer.info.reset(); g.viewScene.visible = true; g.post.render(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); a.push(performance.now() - t) } a.sort((x, y) => x - y); return a[n >> 1] }
    time(20); const w = []; for (let k = 0; k < 4; k++) { r.visible = true; const a = time(40); r.visible = false; w.push([a, time(40)]) } r.visible = true
    return w.map(([a, b]) => `with ${a.toFixed(2)} ms, without ${b.toFixed(2)} ms, gun ${(a - b).toFixed(2)} ms`).join('\n') }))
}
