// Other soldiers climbing, seen from the side, from the front (the wall is taken away, its edges stay) and from behind. One strip of pictures per movement.
//   CASE=ladder,box OUT=shots/climb node tools/shot.mjs --port 5222 --query "stub=world&only=soldiers&auto=1&manual=1&seed=7" --script tools/climb/outside.mjs
// Prints how far each hand and foot is from what it holds, in centimetres (the worst of the whole movement).
import { setup } from '../soldiers/lib.mjs'
import { save, dressYard } from './lib.mjs'
const W = Math.PI / 2
const CASES = { // start x y z yaw, how it begins, what it wants, seconds between pictures, number of pictures, seconds before the first
  crate: { at: [-12, 0, -19.2, 0], ledge: true, gap: 0.065, n: 9 }, box16: { at: [-7, 0, -19.2, 0], ledge: true, gap: 0.095, n: 9 }, box: { at: [3, 0, -19.2, 0], ledge: true, gap: 0.145, n: 9 },
  runbox: { at: [3, 0, -17.2, 0], v: 5.8, ledge: true, gap: 0.12, n: 10 }, wall: { at: [-28, 0, 21, -W], v: 5.6, ledge: true, gap: 0.07, n: 10 },
  ladder: { at: [-21.2, 0, -18, W], ladder: true, want: 1, gap: 0.09, n: 10, skip: 1.2 }, on: { at: [-21.2, 0, -18, W], ladder: true, want: 1, gap: 0.09, n: 9 }, down: { at: [-21.2, 0, -18, W], ladder: true, want: 1, then: [2.4, -1], gap: 0.09, n: 10, skip: 2.7 },
  top: { at: [-21.2, 0, -18, W], ladder: true, want: 1, gap: 0.09, n: 10, skip: 3.45 }, over: { at: [-22.3, 7, -18, -W], v: 1.5, ladder: true, want: -1, gap: 0.11, n: 10 },
  zip: { at: [-22.9, 7, -17, -2.21], zip: true, gap: 0.09, n: 10 }, ride: { at: [-22.9, 7, -17, -2.21], zip: true, gap: 0.32, n: 10, skip: 0.6 }, land: { at: [-22.9, 7, -17, -2.21], zip: true, gap: 0.09, n: 10, skip: 2.95 },
  letgo: { at: [-22.9, 7, -17, -2.21], zip: true, drop: 1.6, gap: 0.09, n: 10, skip: 1.5 },
  shotladder: { at: [-21.2, 0, -18, W], ladder: true, want: 1, kill: 2.0, gap: 0.12, n: 10, skip: 1.95 }, shotzip: { at: [-22.9, 7, -17, -2.21], zip: true, kill: 1.3, gap: 0.12, n: 10, skip: 1.25 },
}
export default async (t) => {
  await setup(t); await dressYard(t)
  await t.run(() => {
    const g = window.__game, T = g.THREE, grey = new T.MeshStandardMaterial({ color: 0x8d8a84 }), m = new T.Mesh(new T.BoxGeometry(0.4, 1, 3), grey); m.position.set(-26, 0.5, 21); g.scene.add(m); m.castShadow = m.receiveShadow = true
    const lines = (window.__lines = new T.Group()); for (const o of [...g.world.root.children, m]) if (o.isMesh && o.position.y > 0) { const l = new T.LineSegments(new T.EdgesGeometry(o.geometry), new T.LineBasicMaterial({ color: 0x203040 })); l.position.copy(o.position); l.rotation.copy(o.rotation); lines.add(l); o.userData.wall = true } lines.visible = false; g.scene.add(lines, new T.HemisphereLight(0xffffff, 0xb0a090, 1.6))
    window.__walls = [...g.world.root.children, m].filter((o) => o.userData.wall)
  })
  await t.run(async () => { const { makeBox } = await import('/src/core/physics.js'); window.__game.physics.add(makeBox({ center: [-26, 0.5, 21], size: [0.4, 1, 3], surface: 'concrete' })) })
  const E = process.env, dir = E.OUT || 'shots/climb', weapon = E.WEAPON || 'ar', views = (E.VIEW || 'side,front,behind').split(','), who = +(E.WHO || 0)
  for (const name of (E.CASE || Object.keys(CASES).join()).split(',')) {
    const r = await t.run(({ C, weapon, views, who }) => {
      const g = window.__game, T = g.THREE, H = window.__h, climb = g.climb, cw = 250, ch = 330, src = g.renderer.domElement, sheet = document.createElement('canvas'); sheet.width = cw * C.n; sheet.height = ch * views.length; const x = sheet.getContext('2d')
      H.clear(); g.step(0.05)
      const [px, py, pz, yaw] = C.at, f = new T.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), want = { up: 1, fast: false, drop: false }, slip = {}, st = { t: 0, begun: false }
      const a = H.place(who, { x: px, y: py, z: pz, yaw, weapon, ads: false, v: [0, 0] }); a.velocity.copy(f).multiplyScalar(C.v || 0)
      // the test moves this one through the same doors as the game
      g.ai.update = (dt) => {
        g.climb.update(dt); g.climb.cables.update(dt)
        if (!a.alive) return; st.t += dt
        if (C.kill && st.t >= C.kill) { g.combat.damage(a, 999, { weaponId: 'ar', part: 'torso', dir: new T.Vector3(0.6, 0, -0.8).normalize(), point: a.eye() }); return }
        if (a.climb) { want.up = C.then && st.t > C.then[0] ? C.then[1] : C.want ?? 1; want.drop = !!C.drop && st.t >= C.drop; climb.step(a, want, dt); return }
        if (!st.begun && st.t > 0.05) {
          if (C.ledge) st.begun = climb.tryLedge(a, f, { far: 0.8 + (C.v || 0) * 0.09 }); else if (C.zip) st.begun = !!climb.takeLine(a, climb.lines[0]); else { const l = climb.ladderAt(a, f) || (py < 1 ? { l: climb.ladders[0], top: false } : null); if (l) { climb.takeLadder(a, l.l, l.top); st.begun = true } }
          if (st.begun) return
        }
        const go = st.begun ? (a.grounded ? 0 : 1) : 1, k = st.begun && a.grounded ? Math.exp(-6 * dt) : go; a.velocity.x *= k; a.velocity.z *= k; g.physics.moveBody(a, dt)
      }
      const anim = () => g.soldiers.live.get(a)?.body?.anim, watch = (s) => { for (let i = 0; i < Math.round(s * 120); i++) { H.cam([a.position.x + 4, a.position.y + 2, a.position.z + 4], [a.position.x, a.position.y + 1, a.position.z], 40); g.step(1 / 120, 1 / 120); const an = anim(); if (an && a.climb && an.mix === 0) for (const k in an.slip) if (an.slip[k] > (slip[k]?.[0] || 0)) slip[k] = [an.slip[k], a.climb.t, a.climb.k.pull, a.climb.k.over] } }
      if (C.skip) watch(C.skip)
      const s = Math.min(src.width / cw, src.height / ch)
      for (let i = 0; i < C.n; i++) {
        watch(C.gap); const c = g.soldiers.corpses?.at(-1), p = a.alive || !c ? a.position.clone() : c.rag.center.clone().setY(c.rag.center.y - 0.7), F = a.climb ? a.climb.yaw : yaw
        views.forEach((v, j) => {
          const an = F + { side: -Math.PI / 2 - 0.12, front: Math.PI - 0.35, behind: 0.45, left: Math.PI / 2 + 0.2 }[v], d = 5.6, up = { side: 1.05, front: 1.25, behind: 1.5, left: 1.1 }[v]
          const hide = v === 'front'; for (const o of window.__walls) o.visible = !hide; window.__lines.visible = hide
          if (v.startsWith('hands')) { const G = a.climb?.grip, h = G ? G.hL.p.clone().add(G.hR.p).multiplyScalar(0.5) : p.clone().setY(p.y + 1.4), q = F + (v === 'handsfront' ? Math.PI - 0.5 : -0.9); for (const o of window.__walls) o.visible = v !== 'handsfront'; H.cam([h.x + Math.sin(q) * 1.6, h.y + 0.35, h.z + Math.cos(q) * 1.6], [h.x, h.y - 0.12, h.z], 30) }
          else H.cam([p.x + Math.sin(an) * d, p.y + up, p.z + Math.cos(an) * d], [p.x, p.y + 1.02, p.z], 26); g.step(1e-6, 1e-6)
          x.drawImage(src, (src.width - cw * s) / 2, (src.height - ch * s) / 2, cw * s, ch * s, i * cw, j * ch, cw, ch)
        })
      }
      for (const o of window.__walls) o.visible = true; window.__lines.visible = false
      return [sheet.toDataURL('image/png'), Object.entries(slip).map(([k, v]) => `${k} ${(v[0] * 100).toFixed(1)} (at ${v.slice(1).map((n) => n.toFixed(2)).join(' ')})`).join('  ')]
    }, { C: CASES[name], weapon, views, who })
    save(`${dir}/out-${name}${weapon === 'ar' ? '' : '-' + weapon}.png`, r[0]); console.log('   misses, cm:', r[1])
  }
}
