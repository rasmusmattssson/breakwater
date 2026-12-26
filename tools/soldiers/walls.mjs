// Deaths right beside walls, crates and ledges in the port: does any body end up leaning, hanging or stuck in something?
import { writeFileSync } from 'node:fs'
import { setup } from './lib.mjs'
export default async (t) => {
  await setup(t)
  const out = await t.run(async (seed) => {
    const g = window.__game, H = window.__h, P = g.physics, V = g.THREE.Vector3, B = (await import('/src/soldiers/rig.js')).B, res = [], spots = []; const c = new V(), d = new V()
    // look for standing places with a wall within 0.8 m, or a drop of 0.8 m or more within 0.6 m
    let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 6000 && spots.length < 72; i++) {
      const x = (rnd() - 0.5) * 70, z = (rnd() - 0.5) * 70, h = P.groundAt(x, z, 7, 12); if (!h || h.y < -0.2) continue
      c.set(x, h.y + 0.5, z); if (P.resolveSphere(c, 0.36)) continue; c.set(x, h.y + 1.3, z); if (P.resolveSphere(c, 0.36)) continue
      const a = rnd() * 6.283; d.set(Math.sin(a), 0, Math.cos(a)); const e = P.groundAt(x + d.x * 0.6, z + d.z * 0.6, h.y + 0.1, 9)
      c.set(x + d.x * 0.75, h.y + 1.0, z + d.z * 0.75); const wall = P.resolveSphere(c, 0.2), drop = e && h.y - e.y > 0.8
      const kind = wall ? 'wall' : drop ? 'drop' : ''; if (kind && spots.filter((q) => q.kind === kind).length < 36) spots.push({ x, y: h.y, z, a, kind })
    }
    for (let n = 0; n < spots.length; n += 6) {
      H.clear(); g.step(1.5, 1 / 60); const group = spots.slice(n, n + 6)
      const as = group.map((p, i) => H.place(i, { x: p.x, y: p.y, z: p.z, yaw: rnd() * 6.28 })); g.step(0.2, 1 / 60)
      as.forEach((a, i) => g.combat.damage(a, 500, { weaponId: ['ar', 'shotgun', 'smg'][i % 3], part: 'torso', dir: new V(Math.sin(group[i].a), 0.05, Math.cos(group[i].a)), point: new V(a.position.x, a.position.y + 1.25, a.position.z) }))
      const cs = g.soldiers.corpses.slice(-group.length); for (let f = 0; f < 400; f++) g.soldiers.update(1 / 60)
      const flagged = []
      cs.forEach((k, i) => { k.skel.dirty = true; k.skel.update(); const o = (b) => { const p = k.skel.pos[b], h = P.groundAt(p.x, p.z, p.y + 0.1, 9); return h ? +(p.y - h.y).toFixed(2) : null } ; const hp = o(B.hips), ch = o(B.chest); if (hp > 0.45 || ch > 0.5 || hp === null) flagged.push(k.skel.pos[B.hips].clone()); res.push({ kind: group[i].kind, hips: o(B.hips), chest: o(B.chest), head: o(B.head), feet: [o(B.footL), o(B.footR)], y: +k.skel.pos[B.hips].y.toFixed(2), gone: k.rag.lost || k.age > 8, n, end: k.skel.pos[B.hips].toArray().map((q) => +q.toFixed(1)), touch: k.rag.touch, still: +k.rag.age.toFixed(1), at: [group[i].x, group[i].y, group[i].z].map((q) => +q.toFixed(1)) }) })
      for (const q of flagged) { // the camera from a free side
        let best = null; for (let w = 0; w < 6.28; w += 0.5) { const c = new V(q.x + Math.sin(w) * 3.4, q.y + 1.3, q.z + Math.cos(w) * 3.4); const l = P.lineClear(c, new V(q.x, q.y + 0.3, q.z)) ? 1 : 0; if (l && !best) best = c } best ||= new V(q.x + 2, q.y + 3, q.z + 2)
        H.cam([best.x, best.y, best.z], [q.x, q.y, q.z], 45); g.step(1 / 60, 1 / 60); g.composer?.render?.(); (window.__shots ||= []).push(document.querySelector('canvas').toDataURL('image/jpeg', 0.8))
      }
    }
    return res
  }, Number(process.env.SPOTS || 11))
  const bad = out.filter((r) => r.hips > 0.45 || r.chest > 0.5 || r.hips === null)
  console.log(JSON.stringify({ deaths: out.length, wall: out.filter((r) => r.kind === 'wall').length, drop: out.filter((r) => r.kind === 'drop').length, maxHips: Math.max(...out.map((r) => r.hips)), maxChest: Math.max(...out.map((r) => r.chest)), leaningOrHanging: bad.length })); for (const b of bad) console.log(JSON.stringify(b))
  const pics = await t.run(() => window.__shots || []); pics.slice(0, 6).forEach((p, i) => writeFileSync(`shots/soldiers/ledge-${process.env.SPOTS || 11}-${i}.jpg`, Buffer.from(p.split(',')[1], 'base64')))
}
