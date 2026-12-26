// Is everybody whole while they climb? Every joint and every hold must be a real number, and no long gun on the back may go through head, neck or trunk.
//   node tools/shot.mjs --port 5222 --size 640x480 --query "stub=world&only=soldiers&auto=1&manual=1&seed=7" --script tools/climb/whole.mjs
import { setup } from '../soldiers/lib.mjs'
import { dressYard, tally } from './lib.mjs'
const W = Math.PI / 2
const CASES = { ladder: [-21.2, 0, -18, W], over: [-22.3, 7, -18, -W, 1.5], box: [3, 0, -19.2, 0], box16: [-7, 0, -19.2, 0], crate: [-12, 0, -19.2, 0], wall: [-28, 0, 21, -W, 5.6], zip: [-22.9, 7, -17, -2.21] }
export default async (t) => {
  await setup(t); await dressYard(t); const T = tally()
  const r = await t.run(async (CASES) => {
    const { makeBox } = await import('/src/core/physics.js'), { B, BONES } = await import('/src/soldiers/rig.js'); window.__game.physics.add(makeBox({ center: [-26, 0.5, 21], size: [0.4, 1, 3], surface: 'concrete' }))
    const g = window.__game, V = g.THREE.Vector3, H = window.__h, climb = g.climb, out = [], want = { up: 1, fast: false, drop: false }, p = new V(), d = new V(), e = new V()
    const guns = Object.keys((await import('/src/shared/weaponData.js')).WEAPONS).filter((w) => w !== 'pistol' && w !== 'knife' && w !== 'grenade')
    const inside = (a, b, ra, rb) => { d.subVectors(b, a); const k = Math.min(1, Math.max(0, e.subVectors(p, a).dot(d) / (d.lengthSq() || 1))); return ra + (rb - ra) * k - e.copy(a).addScaledVector(d, k).distanceTo(p) }
    const real = (v) => Number.isFinite(v.x + v.y + v.z), names = Object.keys(CASES)
    for (const [ci, name] of names.entries()) for (const [gi, weapon] of guns.entries()) {
      const [x, y, z, yaw, speed = 0] = CASES[name], f = new V(-Math.sin(yaw), 0, -Math.cos(yaw)); H.clear(); g.step(0.05)
      const a = H.place((ci + gi) % 4, { x, y, z, yaw, weapon, ads: false, v: [0, 0] }); a.velocity.copy(f).multiplyScalar(speed); let begun = false, time = 0; want.up = name === 'over' ? -1 : 1
      g.ai.update = (dt) => {
        climb.update(dt); climb.cables.update(dt); time += dt; if (a.climb) return climb.step(a, want, dt)
        if (!begun && time > 0.05) { if (name === 'zip') begun = !!climb.takeLine(a, climb.lines[0]); else if (name === 'ladder' || name === 'over') { const l = climb.ladderAt(a, f) || (y < 1 ? { l: climb.ladders[0], top: false } : null); if (l) { climb.takeLadder(a, l.l, l.top); begun = true } } else begun = climb.tryLedge(a, f, { far: 0.8 + speed * 0.09 }); if (begun) return }
        if (begun && a.grounded) { a.velocity.x *= 0.9; a.velocity.z *= 0.9 } g.physics.moveBody(a, dt)
      }
      const bad = new Set(), R = { name, weapon, frames: 0, bad: 0, head: -1, trunk: -1, kinds: new Set() }
      for (let i = 0; i < (name === 'ladder' || name === 'over' || name === 'zip' ? 330 : 110); i++) {
        g.step(1 / 60, 1 / 60); const b = g.soldiers.live.get(a)?.body, s = b?.anim.sk; if (!s) continue; let n = 0
        s.pos.forEach((v, k) => { const q = s.quat[k]; if (!real(v) || !(q.lengthSq() > 0.5 && q.lengthSq() < 1.5)) { bad.add(BONES[k]); n = 1 } }); if (!real(b.anim.gunPos)) { bad.add('gun'); n = 1 }
        if (a.climb) { R.frames++; R.kinds.add(a.climb.kind); for (const [k, h] of Object.entries(a.climb.grip || {})) if (h?.p && ![h.p, h.f, h.b].every((v) => !v || real(v))) { bad.add('hold ' + k); n = 1 } } R.bad += n
        if (!a.climb || b.anim.mix !== 0 || n || i % 6) continue
        const P = s.pos, top = p.clone().set(0, 0.115, -0.012).applyQuaternion(s.quat[B.head]).add(P[B.head])
        for (const m of b.spec.meshes) { const q = m.geometry.attributes.position, st = Math.max(1, Math.ceil(q.count / 300)); for (let k = 0; k < q.count; k += st) { p.fromBufferAttribute(q, k).applyQuaternion(b.anim.gunQuat).add(b.anim.gunPos); R.head = Math.max(R.head, inside(top, top, 0.115, 0.115), inside(P[B.neck], P[B.head], 0.07, 0.07)); R.trunk = Math.max(R.trunk, inside(P[B.hips], P[B.spine], 0.125, 0.12), inside(P[B.spine], P[B.chest], 0.12, 0.125), inside(P[B.chest], P[B.neck], 0.125, 0.08)) } }
      }
      out.push({ ...R, kinds: [...R.kinds].join('+'), which: [...bad].join(' ') })
    }
    return out
  }, CASES)
  for (const name of Object.keys(CASES)) {
    const q = r.filter((x) => x.name === name), bad = q.filter((x) => x.bad), worst = (k) => q.reduce((a, b) => (b[k] > a[k] ? b : a)), h = worst('head'), b = worst('trunk'), few = q.filter((x) => x.frames < 15)
    T.check(!bad.length && !few.length, `whole: ${name}`, bad.length ? `${bad[0].bad} broken frames with ${bad[0].weapon}: ${bad[0].which}` : few.length ? `did not climb with ${few.map((x) => x.weapon)}` : `${q[0].kinds}, ${q[0].frames} frames, ${q.length} guns`)
    T.check(h.head < 0 && b.trunk < 0.03, `gun on the back: ${name}`, `head and neck ${(-h.head * 100).toFixed(1)} cm away (${h.weapon}), trunk ${(-b.trunk * 100).toFixed(1)} cm (${b.weapon})`)
  }
  T.done()
}
