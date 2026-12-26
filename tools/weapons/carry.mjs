// Soldiers running with the two new guns, with the numbers in LINES put into CARRY (src/soldiers/anim.js) on the way to the page.   TRY='{"lmg":[...]}' TAG=b
//   node tools/shot.mjs --port 5223 --size 1600x900 --query "only=soldiers&auto=1&manual=1&seed=7" --script tools/weapons/carry.mjs
import { setup, P } from '../soldiers/lib.mjs'
const LINES = { dmr: [0.140, -0.335, -0.255, 0.94, 0.28, -0.20], lmg: [0.145, -0.355, -0.245, 0.92, 0.24, -0.16], ...JSON.parse(process.env.TRY || '{}') }, Z = 13, TAG = process.env.TAG || 'a'
export default async (t) => {
  const { page, run, step, shot } = t
  if (TAG !== 'ar') {
    await page.setRequestInterception(true)
    page.on('request', async (r) => {
      if (!/\/src\/soldiers\/anim\.js/.test(r.url())) return r.continue()
      const body = await (await fetch(r.url())).text(), n = body.split('const CARRY = {').length - 1; if (n !== 1) console.log('FAIL no CARRY found')
      r.respond({ status: 200, contentType: 'text/javascript', body: body.replace('const CARRY = {', `const CARRY = { ${Object.entries(LINES).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(', ')}, `) })
    })
    await page.reload({ waitUntil: 'load' }); await page.waitForFunction('window.__ready || window.__error', { timeout: 60000 })
  }
  await setup(t)
  const cam = (...a) => run((x) => window.__h.cam(...x), a), IDS = ['sniper', 'dmr', 'lmg']
  // how deep any point of the gun goes into a body of simple round shapes (hips, belly, chest, thighs) over two whole strides: compare the new guns with the old
  console.log(TAG + ' deepest point, mm (hips+belly+chest / thighs), share of frames over 20 mm: ' + await run(async (ids) => {
    const g = window.__game, H = window.__h, V = g.THREE.Vector3, { B } = await import('/src/soldiers/rig.js'), p = new V(), d = new V(), e = new V(), out = []
    const cap = (a, b, ra, rb) => { d.subVectors(b, a); const k = Math.min(1, Math.max(0, e.subVectors(p, a).dot(d) / d.lengthSq())); return ra + (rb - ra) * k - e.copy(a).addScaledVector(d, k).distanceTo(p) }
    for (const id of ids) {
      H.clear(); H.place(6, { x: -12, z: 13, yaw: -Math.PI / 2, weapon: id, v: [6.5, 0], ads: false, sprint: true }); g.step(1.2, 1 / 60); let t = -1, l = -1, over = 0, n = 0
      for (let i = 0; i < 80; i++) {
        g.step(1 / 60, 1 / 60); const b = g.soldiers.bodies.find((q) => q.actor === H.actors[6]), P = b.anim.sk.pos; let ft = -1
        for (const m of b.spec.meshes) { const q = m.geometry.attributes.position; for (let k = 0; k < q.count; k += 3) { p.fromBufferAttribute(q, k).applyQuaternion(b.anim.gunQuat).add(b.anim.gunPos)
          ft = Math.max(ft, cap(P[B.thighL], P[B.thighR], 0.12, 0.12), cap(P[B.hips], P[B.spine], 0.125, 0.12), cap(P[B.spine], P[B.chest], 0.12, 0.125)); l = Math.max(l, cap(P[B.thighL], P[B.shinL], 0.085, 0.06), cap(P[B.thighR], P[B.shinR], 0.085, 0.06)) } }
        t = Math.max(t, ft); n++; if (ft > 0.02) over++
      }
      out.push(`${id} ${(t * 1000).toFixed(0)} / ${(l * 1000).toFixed(0)}, ${Math.round(100 * over / n)} %`)
    } return out.join(' | ') }, ['ar', 'smg', 'shotgun', 'sniper', 'dmr', 'lmg']))
  if (process.env.ONLY) return
  await run(() => window.__h.bare?.(true))
  for (const [n, yaw, v] of [['side', -P / 2, [6.5, 0]], ['front', P, [0, 6.5]]]) {
    await run((l) => { window.__h.clear(); l.forEach(([i, o]) => window.__h.place(i, o)) }, IDS.map((weapon, k) => [k + 5, { x: (k - 1) * 1.7 - (v[0] ? 8 : 0), z: Z - (v[1] ? 8 : 0), yaw, weapon, v, ads: false, sprint: true }]))
    await step(1.1)
    for (const ph of [1, 2]) { await step(ph === 1 ? 0.1 : 0.17); const c = await run(() => { const a = window.__h.actors[6].position; return [a.x, a.z] }); if (n === 'side') await cam([c[0], 1.35, c[1] + 4.6], [c[0], 1.05, c[1]], 40); else await cam([c[0], 1.45, c[1] + 4.6], [c[0], 1.05, c[1]], 40); await shot(`weapons/carry-${TAG}-${n}${ph}`) }
  }
}
