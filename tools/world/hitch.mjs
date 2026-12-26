// Pauses: how long single frames take the first time one looks round, place by place, and what was made ready in them (programs, geometry, pictures).
//   node tools/shot.mjs --port 5221 --query "auto=1&manual=1&seed=7&god=1&bots=15" --script tools/world/hitch.mjs
export default async ({ run }) => {
  const r = await run(() => { const g = window.__game, R = g.renderer, gl = R.getContext(), a = g.player.actor, out = [], px = new Uint8Array(4); g.step(3)
    const old = R.renderBufferDirect; let seen = new WeakSet(), fresh = []
    R.renderBufferDirect = function (camera, scene, geometry, material, object, group) { if (!seen.has(object)) { seen.add(object); let n = object; while (n.parent && n.parent.type !== 'Scene') n = n.parent; fresh.push((n.name || '?') + '/' + (object.name || object.type)) } old.call(this, camera, scene, geometry, material, object, group) }
    const frame = (x, z, yaw, tag) => { a.position.set(x, 0.05, z); a.velocity.set(0, 0, 0); a.yaw = yaw; if (g.player.yaw !== undefined) g.player.yaw = yaw; const m = R.info.memory, p0 = R.info.programs.length, g0 = m.geometries, t0 = m.textures; fresh = []; const t = performance.now(); g.step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const ms = performance.now() - t; out.push({ tag, ms, programs: R.info.programs.length - p0, geometries: m.geometries - g0, textures: m.textures - t0, fresh: fresh.slice(0, 9) }) }
    for (const [name, x, z] of [['spawn', -42.9, -5], ['warehouse', -3, 0.4], ['yard', 3.4, -17.2], ['quay', 0, 16.5], ['woods', 2, -39], ['office', -36, -4], ['tank farm', 33.6, -4], ['ship', 0, 21.6]]) for (let i = 0; i < 24; i++) frame(x, z, i * Math.PI / 12, name + ' ' + i * 15)
    R.renderBufferDirect = old; return out })
  const s = r.map((o) => o.ms).sort((a, b) => a - b), med = s[s.length >> 1]; console.log(`${r.length} frames, median ${med.toFixed(1)} ms, longest ${s.at(-1).toFixed(0)} ms`)
  for (const o of [...r].sort((a, b) => b.ms - a.ms).slice(0, 12)) console.log(`${o.ms.toFixed(0).padStart(5)} ms  ${o.tag.padEnd(16)} programs +${o.programs} geometries +${o.geometries} textures +${o.textures}  ${o.fresh.join(', ')}`)
  const late = r.slice(1).reduce((n, o) => n + o.programs + o.geometries + o.textures, 0); console.log(`${late ? 'FAIL' : 'PASS'} nothing is made ready after the first picture: ${late}`)
}
