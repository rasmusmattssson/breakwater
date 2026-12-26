// What one frame is made of, per mesh and pass, with the camera set free.   AT=x,y,z,yawDegrees[;more]   TOP=30   query: auto=1&manual=1&seed=7&god=1&bots=15 (CROWD=1: all soldiers in front)
export default async ({ run }) => {
  for (const at of (process.env.AT || '37.6,7.84,-7,270').split(';')) {
    const v = at.split(',').map(Number)
    const r = await run(([v, crowd]) => {
      const g = window.__game, R = g.renderer, I = R.info.render, c = g.camera, y = v[3] * Math.PI / 180; if (!window.__cost) { g.step(6); g.ai.update = () => {}; g.fx.update(1 / 60); g.post.render(1 / 60); g.fx.update(1 / 60) /* or the sleigh counts, see flight.mjs */; window.__cost = 1 }
      if (crowd) { const f = [-Math.sin(y), -Math.cos(y)]; let i = 0; for (const a of g.actors.list) if (a.isBot) { const d = 6 + i * 1.6, s = ((i % 5) - 2) * d * 0.16; a.alive = true; a.position.set(v[0] + f[0] * d - f[1] * s, v[1] - 1.64, v[2] + f[1] * d + f[0] * s); i++ } }
      const old = R.renderBufferDirect; let by
      R.renderBufferDirect = function (camera, scene, geometry, material, object, group) { const t = I.triangles; old.call(this, camera, scene, geometry, material, object, group); let n = object; while (n.parent && n.parent.type !== 'Scene') n = n.parent
        const pass = camera === c ? 'picture' : camera.isOrthographicCamera ? 'shadow' : camera === g.viewCamera ? 'hands' : 'mirror', k = pass.padEnd(8) + (n.name || '?') + '/' + (object.name || object.type); (by[k] ||= [0, 0])[0]++; by[k][1] += I.triangles - t }
      let best = null; for (let i = 0; i < 2; i++) { by = {}; const put = () => { c.position.set(v[0], v[1], v[2]); c.rotation.set(0, y, 0, 'YXZ'); c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld() }; g.viewScene.visible = true; put(); g.world.update(1 / 60); g.soldiers?.update?.(1 / 60); put(); I.triangles = 0; R.info.reset(); g.post.render(1 / 60); if (!best || I.triangles > best.t) best = { t: I.triangles, n: I.calls, by } }
      R.renderBufferDirect = old; return best
    }, [v, !!process.env.CROWD])
    console.log(`--- ${at}: ${r.t} triangles, ${r.n} calls`); const sum = {}; for (const [k, q] of Object.entries(r.by)) { const p = k.slice(0, 8); sum[p] ||= [0, 0]; sum[p][0] += q[0]; sum[p][1] += q[1] } console.log(JSON.stringify(sum)); for (const [k, q] of Object.entries(r.by).sort((a, b) => b[1][1] - a[1][1]).slice(0, Number(process.env.TOP || 30))) console.log(k.padEnd(60), String(q[0]).padStart(4), 'x', q[1])
  }
}
