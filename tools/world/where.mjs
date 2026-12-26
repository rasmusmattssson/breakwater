// Which meshes the triangles of one frame go to, per pass (picture, shadow map, mirror, hands).   AT=x,z,yaw   query: auto=1&manual=1&seed=7&god=1&bots=12
export default async ({ run }) => {
  const [x, z, yaw] = (process.env.AT || '-24,14,-0.9').split(',').map(Number)
  const r = await run(([x, z, yaw]) => {
    const g = window.__game, a = g.player.actor, R = g.renderer, I = R.info.render, by = {}; g.match.scoreLimit = 1e9; g.step(3)
    const look = () => { a.position.set(x, 0.05, z); a.yaw = yaw; if (g.player.yaw !== undefined) g.player.yaw = yaw }
    const old = R.renderBufferDirect; let best = null
    R.renderBufferDirect = function (camera, scene, geometry, material, object, group) { const t = I.triangles; old.call(this, camera, scene, geometry, material, object, group); let n = object, name = object.name; while (n.parent && n.parent.type !== 'Scene') { n = n.parent } name = (n.name || '?') + '/' + (name || object.type); const pass = camera === g.camera ? 'picture' : camera.isOrthographicCamera ? 'shadow' : camera === g.viewCamera ? 'hands' : 'other'; const k = pass + ' ' + name.replace(/[0-9]+$/, ''); (cur[k] ||= [0, 0]); cur[k][0]++; cur[k][1] += I.triangles - t }
    let cur; for (let i = 0; i < 12; i++) { look(); cur = {}; g.step(1 / 60); if (!best || I.triangles > best.tris) best = { tris: I.triangles, calls: I.calls, by: cur } }
    R.renderBufferDirect = old; return best
  }, [x, z, yaw])
  console.log('frame', r.tris, 'triangles', r.calls, 'calls'); for (const [k, v] of Object.entries(r.by).sort((a, b) => b[1][1] - a[1][1]).slice(0, 26)) console.log(k.padEnd(52), String(v[0]).padStart(4), 'x', v[1])
}
