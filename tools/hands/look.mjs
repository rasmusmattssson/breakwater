// Measures every hold in tuning.js against the gun it belongs to (minus = inside the gun, millimetres), or closes the hand round it.
//   GUN=ar,smg HOLD=left,right,mag node tools/shot.mjs --port 5214 --query "only=none&auto=1&manual=1&bots=0" --script tools/hands/look.mjs
export default async ({ run }) => {
  const ids = (process.env.GUN || 'ar,smg,shotgun,sniper,pistol').split(','), only = process.env.HOLD ? process.env.HOLD.split(',') : null
  for (const id of ids) console.log(await run(async ({ id, only }) => {
    const { Bench } = await import('/tools/hands/fit.js'), H = await import('/src/weapons/hands.js'), { buildWeaponMesh } = await import('/src/weapons/mesh.js'), { TUNE } = await import('/src/weapons/tuning.js'), t0 = performance.now()
    const b = (window.__bench ??= new Bench(H, buildWeaponMesh)), g = b.gun(id), T = TUNE[id], out = [`== ${id}  parts: ${Object.keys(g.F).join(' ')}  (${Math.round(performance.now() - t0)} ms)`]
    for (const [n, h] of [['right', T.right], ['left', T.left], ...Object.entries(T.holds)]) {
      if (only && !only.includes(n)) continue; const side = n === 'right' || n === 'bolt' ? 'right' : 'left', { a } = b.arm(side); a.setPose(h.pose, h.pose, 0); a.place(h.pos, h.quat, h.pos.clone().add({ x: 0, y: -0.2, z: 0.3 })); a.group.updateMatrixWorld(true)
      const r = b.report(side, b.dist(id, Object.keys(g.F).filter((x) => x !== 'shell'))); out.push(`${n.padEnd(6)} palm ${String(r.palm).padStart(5)}  ` + ['index', 'middle', 'ring', 'little', 'thumb'].map((f) => `${f} ${r[f].map((x) => String(x).padStart(5)).join(' ')}`).join('   '))
    }
    return out.join('\n')
  }, { id, only }))
}
