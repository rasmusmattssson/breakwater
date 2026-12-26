// Do the hit shapes of a lying body fit what you see, do planted elbows and feet stay put, and is nothing under the ground?
//   node tools/shot.mjs --port 5229 --query "stub=world&only=soldiers,weapons&auto=1&manual=1&bots=7&god=1&seed=7" --size 640x360 --script tools/crawl/shape.mjs
import { setup } from '../soldiers/lib.mjs'
import { tally } from './lib.mjs'
export default async (t) => {
  const { run } = t, T = tally(); await setup(t)
  const all = await run(async () => {
    const g = window.__game, H = window.__h, V = g.THREE.Vector3, L = g.posture, { B } = await import('/src/soldiers/rig.js'), { bodyOf, postureOf, floorAlong } = await import('/src/core/physics.js'), out = []
    g.ai.update = (dt) => { for (const [a, s] of H.script) { if (!a.alive) continue; s.each?.(a, dt); const x = a.position.x, z = a.position.z; if (a.lying) L.move(a, s.go?.[0] || 0, s.go?.[1] || 0, a.ads ? 0.62 : 1, dt); else { a.velocity.x = a.velocity.z = 0 } g.physics.moveBody(a, dt); if (a.lying) L.after(a, dt, x, z) } }
    /** The skin as it is right now, vertex by vertex, in the world. */
    const skin = (b) => { const m = [b.mesh, b.head].filter(Boolean), M = b.skel.boneMatrices, pts = []; b.skel.update?.()
      for (const o of m) { const p = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, v = new V(), r = new V(), q = new V(); for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i); r.set(0, 0, 0); let tot = 0; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (!w) continue; tot += w; const e = si.getComponent(i, k) * 16; q.set(M[e] * v.x + M[e + 4] * v.y + M[e + 8] * v.z + M[e + 12], M[e + 1] * v.x + M[e + 5] * v.y + M[e + 9] * v.z + M[e + 13], M[e + 2] * v.x + M[e + 6] * v.y + M[e + 10] * v.z + M[e + 14]); r.addScaledVector(q, w) } if (tot) { const e = r.clone().divideScalar(tot); e.arm = si.getComponent(i, 0) >= B.clavL && si.getComponent(i, 0) <= B.handR; pts.push(e) } } } return pts }
    const caps = (a) => { const pose = bodyOf(a)[postureOf(a)], yaw = a.prone.yaw, s = Math.sin(yaw), c = Math.cos(yaw), p = a.position, at = (x, y, z) => new V(p.x + c * x + s * z, p.y + y + floorAlong(a.prone, z), p.z - s * x + c * z); const J = a.prone.legs, raw = (i) => new V(p.x + c * J[i] + s * J[i + 2], p.y + J[i + 1], p.z - s * J[i] + c * J[i + 2]); return pose.more.map(([part, x0, y0, z0, x1, y1, z1, r]) => ({ part, a: at(x0, y0, z0), b: at(x1, y1, z1), r })).concat([0, 3, 9, 12].map((i, j) => ({ part: 'legs', a: raw(i), b: raw(i + 3), r: j & 1 ? pose.shin : pose.thigh }))) }
    const far = (p, k) => { const ab = k.b.clone().sub(k.a), t = Math.max(0, Math.min(1, p.clone().sub(k.a).dot(ab) / (ab.lengthSq() || 1))); return p.distanceTo(k.a.clone().addScaledVector(ab, t)) - k.r }
    const run = (name, { yaw = 0, go = null, ads = true, pitch = 0, weapon = 'ar', wait = 1.5, frames = 60, each = null }) => {
      H.clear(); g.step(0.05, 1 / 60); const a = H.place(0, { x: -6, y: 0, z: 6, yaw, ads, pitch, weapon }), s = H.script.get(a); g.step(0.3, 1 / 60); if (!L.down(a)) return out.push({ name, error: 'no room' }); g.step(1.2, 1 / 60)
      const f = [-Math.sin(yaw), -Math.cos(yaw)]; if (go) s.go = [f[0] * go[1] - f[1] * go[0], f[1] * go[1] + f[0] * go[0]]; if (each) s.each = each; g.step(wait - 1.2 + 0.4, 1 / 60)
      const b = g.soldiers.live.get(a).body, low = b.anim.low, r = { name, out: 0, wide: 0, lowest: 9, drift: { elbow: 0, foot: 0 }, bones: {} }, last = {}
      let n = 0, tot = 0, outN = 0, wideN = 0, wideT = 0
      for (let i = 0; i < frames; i++) {
        g.step(1 / 60, 1 / 60); const P = b.skel.pos
        for (const k of ['L', 'R']) for (const kind of ['elbow', 'foot']) { const q = low[k][kind], bone = P[B[(kind === 'elbow' ? 'fore' : 'foot') + k]], key = k + kind, was = last[key]; if (was && !q.swing && !was.swing && (kind === 'foot' || low.ready < 0.05)) { const d = Math.hypot(bone.x - was.x, bone.z - was.z) * 60; r.drift[kind] = Math.max(r.drift[kind], d); const m = (r.mean ||= { elbow: [0, 0, 0], foot: [0, 0, 0] })[kind]; m[0] += d; m[1]++; if (d > 0.1) m[2]++ } last[key] = { x: bone.x, z: bone.z, swing: q.swing } }
        for (const k of ['foreL', 'foreR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR', 'handL', 'handR', 'hips']) r.lowest = Math.min(r.lowest, P[B[k]].y - a.position.y)
        if (i % 12 === 0) {
          const pts = skin(b), K = caps(a), y = a.position; n++
          for (const p of pts) { let d = 9; for (const k of K) d = Math.min(d, far(p, k)); if (p.arm) continue; tot++; if (d > 0.06) outN++; r.out = Math.max(r.out, d) }
          // points on the shapes that have no skin near them: air that would count as a hit
          for (const k of K) for (let j = 0; j < 40; j++) { const u = new V(Math.random() - 0.5, Math.random() * 0.5, Math.random() - 0.5).normalize(), q = k.a.clone().lerp(k.b, Math.random()).addScaledVector(u, k.r); if (q.y < a.position.y + 0.03) continue; let d = 9; for (const p of pts) d = Math.min(d, p.distanceTo(q)); wideT++; if (d > 0.09) wideN++; r.wide = Math.max(r.wide, d) }
          if (i === 24) { const s = Math.sin(a.prone.yaw), c = Math.cos(a.prone.yaw); for (const k of ['head', 'neck', 'chest', 'spine', 'hips', 'shinL', 'shinR', 'footL', 'footR', 'foreL', 'foreR']) { const q = P[B[k]], x = q.x - y.x, z = q.z - y.z; r.bones[k] = [x * c - z * s, q.y - y.y, x * s + z * c].map((v) => +v.toFixed(2)).join(' ') } let lo = 9; for (const p of pts) lo = Math.min(lo, p.y - y.y); r.skinLow = lo }
        }
      }
      r.outShare = outN / tot; r.wideShare = wideN / wideT; out.push(r)
    }
    run('still, aiming', {}); run('still, turned 2 rad', { yaw: 2 }); run('looking up', { pitch: 0.5 }); run('crawl', { go: [0, 1], ads: false, frames: 120 }); run('crawl back', { go: [0, -1], ads: false, frames: 120 }); run('crawl left', { go: [-1, 0], ads: false, frames: 120 }); run('crawl, sniper', { go: [0, 1], ads: false, weapon: 'sniper', yaw: 1 }); run('crawl aiming', { go: [0, 1], ads: true, frames: 120 })
    run('turning', { frames: 90, each: (a, dt) => { a.yaw += 1.6 * dt } })
    // rays at the bones: they must hit the right part. Beside the body they must miss
    const rays = []
    for (const yaw of [0, 0.8, 2.3, -1.6]) { H.clear(); g.step(0.05, 1 / 60); const a = H.place(0, { x: -6, y: 0, z: 6, yaw }); g.step(0.3, 1 / 60); L.down(a); g.step(1.6, 1 / 60); const P = g.soldiers.live.get(a).body.skel.pos
      for (const [k, part, dy] of [['head', 'head', 0.09], ['chest', 'torso', 0], ['spine', 'torso', 0], ['hips', 'torso|legs', 0], ['shinL', 'legs', 0], ['shinR', 'legs', 0], ['footL', 'legs', 0], ['footR', 'legs', 0]]) for (const [dx, h, dz] of [[4, 1.5, 0], [-4, 1.5, 1], [0, 3, 0.2], [2, 0.8, -5]]) {
        const q = P[B[k]].clone(); q.y += dy; const o = q.clone().add(new V(dx, h, dz)), d = q.clone().sub(o).normalize(), hit = g.combat ? (await import('/src/core/physics.js')).raycastActors([a], o, d, 20) : null; rays.push([k, part, hit?.part || 'miss', yaw]) }
    }
    return { out, rays }
  })
  for (const r of all.out) { if (r.error) { T.check(false, r.name, r.error); continue }
    console.log(`  ${r.name}: skin outside the shapes ${(r.outShare * 100).toFixed(1)}% (at most ${(r.out * 100).toFixed(0)} cm), shapes without skin ${(r.wideShare * 100).toFixed(1)}% (at most ${(r.wide * 100).toFixed(0)} cm), planted elbow moves ${(r.drift.elbow * 100).toFixed(1)} cm/s, foot ${(r.drift.foot * 100).toFixed(1)} cm/s, (on average ${['elbow', 'foot'].map((k) => (r.mean?.[k] ? (r.mean[k][0] / Math.max(1, r.mean[k][1]) * 100).toFixed(1) + ' in ' + r.mean[k][1] + ', faster than 10 in ' + r.mean[k][2] : '-')).join(' and ')}), lowest joint ${(r.lowest * 100).toFixed(1)} cm, lowest skin ${(r.skinLow * 100).toFixed(1)} cm`)
    if (process.env.BONES) console.log('   ', JSON.stringify(r.bones)) }
  const bad = all.rays.filter(([k, want, got]) => !want.split('|').includes(got)); T.check(bad.length <= all.rays.length * 0.1, 'rays at head, chest, hips, knees and feet hit the right part', `${all.rays.length - bad.length} of ${all.rays.length}; ${bad.slice(0, 8).map((b) => b.join(' ')).join(', ')}`)
  for (const r of all.out) if (!r.error) { T.check(r.outShare < 0.1 && r.wideShare < 0.2, `${r.name}: shapes fit`, `${(r.outShare * 100).toFixed(0)}% / ${(r.wideShare * 100).toFixed(0)}%`); if (/^crawl/.test(r.name)) T.check(Math.max(r.drift.elbow, r.drift.foot) < (/left/.test(r.name) ? 0.8 : 0.2), `${r.name}: planted limbs stay`, `${(r.drift.elbow * 100).toFixed(0)} and ${(r.drift.foot * 100).toFixed(0)} cm/s`) }
  T.done?.()
}
