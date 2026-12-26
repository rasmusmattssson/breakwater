// Fits the holds listed in holds.js to the guns, prints the numbers for tuning.js and takes a picture of each from four sides.
//   GUN=ar HOLD=right,left node tools/shot.mjs --port 5214 --size 1600x900 --query "only=none&auto=1&manual=1&bots=0" --script tools/hands/fit.mjs     NOW=1: show what tuning.js has now instead of fitting
import fs from 'node:fs'
export default async ({ run, page }) => {
  const ids = (process.env.GUN || 'ar,smg,shotgun,sniper,pistol,thing').split(','), only = process.env.HOLD ? process.env.HOLD.split(',') : null
  for (const id of ids) {
    const names = await run(async ({ id, only, now }) => { const { HOLDS } = await import('/tools/hands/holds.js'), { TUNE } = await import('/src/weapons/tuning.js'); return (now ? ['right', 'left', ...Object.keys(TUNE[id].holds)] : Object.keys(HOLDS[id])).filter((n) => !only || only.includes(n) || only.includes(n.split('~')[0] + '~')) }, { id, only, now: !!process.env.NOW })
    for (const n of names) {
      const r = await run(async ({ id, n, now }) => {
        const T = window.__game.THREE, r = window.__game.renderer, { Bench } = await import('/tools/hands/fit.js'), { HOLDS } = await import('/tools/hands/holds.js'), H = await import('/src/weapons/hands.js'), { buildWeaponMesh } = await import('/src/weapons/mesh.js'), { TUNE } = await import('/src/weapons/tuning.js'), Mt = await import('/src/weapons/materials.js')
        const b = (window.__bench ??= new Bench(H, buildWeaponMesh)), P = await import('/src/weapons/props.js')
        b.things ??= {
          grenade: () => { const m = new T.Group(), x = P.buildGrenade(); x.position.set(-0.004, -0.05, -0.088); x.quaternion.setFromEuler(new T.Euler(-0.5, 0.4, -0.2)); m.add(x); return m },
          knife: () => { const m = new T.Group(), x = P.buildKnife(); x.position.set(0.012, -0.0385, -0.078); x.quaternion.setFromEuler(new T.Euler(Math.PI, 0, 0)); m.add(x); return m },
          round: () => { const m = new T.Group(), x = buildWeaponMesh('shotgun', { detail: 'view' }).userData.parts.shell.clone(); x.name = 'round'; x.visible = true; x.position.set(-0.002, -0.05, -0.118); const gq = new T.Quaternion().setFromEuler(new T.Euler(0.174, 0.144, -0.64, 'YXZ')); x.quaternion.copy(H.handQuat([0.4, 0.3, -0.85], [-0.62, -0.75, -0.1])).invert().multiply(gq); m.add(x); return m },
        }
        const spec = HOLDS[id][n], gid = spec?.gun || id, g = b.gun(gid), t0 = performance.now(); let out, side, palm, fit = null; b.other = null
        if (now) {
          const h = n === 'left' || n === 'right' ? TUNE[id][n] : TUNE[id].holds[n]; side = n === 'right' || n === 'bolt' ? 'right' : 'left'; const { a } = b.arm(side); a.setPose(h.pose, h.pose, 0); a.place(h.pos, h.quat, h.pos.clone().add(new T.Vector3(side === 'left' ? -0.12 : 0.12, -0.2, 0.3))); a.group.updateMatrixWorld(true); palm = h.palm
          const all = Object.keys(g.F).filter((x) => x !== 'shell' && x !== 'loader'), line = (r) => `palm ${r.palm}  ` + ['index', 'middle', 'ring', 'little', 'thumb'].map((f) => `${f} ${r[f].join('/')}`).join('  '); out = `${id}.${n}  hold: ${line(b.report(side, b.dist(id, h.on === 'body' ? all : [h.on])))}\n      solid: ${line(b.report(side, b.dist(id, all)))}`
        } else {
          const o = { gun: id, side: 'left', ...spec }
          if (o.grab === 'round') { const x = g.m.children[0], ax = new T.Vector3(0, 0, -1).applyQuaternion(x.quaternion), c = x.position, r = 0.0112, at = (up, t) => { const u = new T.Vector3(...up).projectOnPlane(ax).normalize(); return c.clone().addScaledVector(ax, t).addScaledVector(u, r) }, k = (v) => [v.x, v.y, -v.z]; o.aim = { 0: k(at([0.2, 1, 0], 0.012)), 1: k(at([-0.5, 1, 0], -0.004)), 4: k(at([0.35, -1, 0.1], -0.004)) } } side = o.side; if (o.with) { b.solve({ gun: id, ...HOLDS[id][o.with] }); b.other = b.skinField(o.with) } const part = g.F[o.on]?.p, axis = new T.Vector3(0, 0, 1); if (gid === 'sniper') g.F.bolt.p.quaternion.identity(); if (o.turn) { part.quaternion.setFromAxisAngle(axis, o.turn); g.m.updateMatrixWorld(true) } // turn: the part is held in this position (radians round the barrel)
          const s = b.solve(o); palm = new T.Vector3(s.palm[0], s.palm[1], -s.palm[2]); const home = palm.clone(); if (o.turn) home.sub(part.position).applyAxisAngle(axis, -o.turn).add(part.position); fit = { on: o.on || 'body', palm: [home.x, home.y, -home.z].map((x) => +x.toFixed(4)), fingers: s.fingers, back: s.back, pose: s.pose }
          const line = (r) => `palm ${r.palm}  ` + ['index', 'middle', 'ring', 'little', 'thumb'].map((f) => `${f} ${r[f].join('/')}`).join('  ')
          out = `${id}.${n}: hold('${o.on || 'body'}', [${s.palm}], [${s.fingers}], [${s.back}], { fingers: ${JSON.stringify(s.pose.fingers)}, thumb: ${JSON.stringify(s.pose.thumb)} })   // cost ${s.cost}, ${Math.round(performance.now() - t0)} ms\n      hold: ${line(s.report)}\n      solid: ${line(s.solid)}`
          if (o.turn) { part.quaternion.identity(); g.m.updateMatrixWorld(true); b.put(side, fit.palm, s.fingers, s.back, s.pose); out += `\n      at rest: ${line(b.report(side, b.dist(gid, Object.keys(g.F).filter((x) => x !== 'shell' && x !== 'loader'))))}`; part.quaternion.setFromAxisAngle(axis, o.turn); g.m.updateMatrixWorld(true); b.put(side, s.palm, s.fingers, s.back, s.pose) }
        }
        // four views
        const s = new T.Scene(), arm = b.arm(side).a; window.__env ??= Mt.buildEnvironment(r, new T.Vector3(-0.6, 0.55, 0.45)); s.environment = window.__env; s.environmentIntensity = 1; s.background = new T.Color(0x6f7680); Mt.SUN.value = 1
        const l = new T.DirectionalLight(0xffd2a0, 3); l.position.set(-3, 4, 2); s.add(l, new T.HemisphereLight(0x9db8d8, 0x6a5a48, 1)); g.mat ??= H.handMaterial({ volume: g.m.userData.volume || null }); arm.mesh.material = g.mat; s.add(g.m, arm.group); if (spec?.with) { const w = b.arm(spec.with).a; w.mesh.material = g.mat; s.add(w.group) }
        const w = innerWidth / 2, h = innerHeight / 2, sg = side === 'left' ? -1 : 1; r.setRenderTarget(null); r.autoClear = false; r.setClearColor(0x6f7680); r.clear(); r.setScissorTest(true)
        const c = new T.PerspectiveCamera(22, w / h, 0.02, 5), TU = TUNE[id] || { hip: { pos: [-0.05, -0.12, 0.45], rot: [0, 0, 0] }, eye: 0.3, elbowL: [-0.26, -0.44, 0.02], elbowR: [0.3, -0.42, 0] }, S = g.m.userData.info?.nodes.sight || [0.05, 0.02, 0], bonesPos = arm.hand.position.clone(), handQ = arm.hand.quaternion.clone()
        // from the player's eye: hip and aimed, with the elbow where view.js puts it; then from the far side and from below
        const eyes = [[TU.hip.pos, TU.hip.rot, side === 'left' ? TU.elbowL : TU.elbowR], [[-S[0], -S[1], TU.eye - S[2]], [0, 0, 0], (side === 'left' ? TU.elbowL : TU.elbowR).map((x, k) => (k === 0 ? x * 0.75 : k === 1 ? x - 0.02 : x))]]
        const free = [[palm.x - sg * 0.5, palm.y + 0.1, palm.z - 0.16], [palm.x + sg * 0.14, palm.y - 0.5, palm.z - 0.2]]
        for (let i = 0; i < 4; i++) {
          const M = new T.Matrix4(); if (i < 2) { const [p, q, e] = eyes[i]; M.compose(new T.Vector3(p[0], p[1], -p[2]), new T.Quaternion().setFromEuler(new T.Euler(q[0], q[1], q[2], 'YXZ')), new T.Vector3(1, 1, 1)).invert(); arm.place(bonesPos, handQ, new T.Vector3(e[0], e[1], -e[2]).applyMatrix4(M)); arm.group.updateMatrixWorld(true); c.position.set(0, 0, 0).applyMatrix4(M); c.up.set(0, 1, 0).transformDirection(M) } else { c.position.set(...free[i - 2]); c.up.set(0, i === 3 ? 0 : 1, i === 3 ? -1 : 0) }
          c.lookAt(palm.x, palm.y, palm.z + (i < 2 ? 0.02 : -0.01)); c.fov = i < 2 ? 34 : 24; c.updateProjectionMatrix(); const x = (i % 2) * w, y = i < 2 ? h : 0; r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.clear(); r.render(s, c)
        }
        r.setScissorTest(false); r.setViewport(0, 0, innerWidth, innerHeight); return { out, fit }
      }, { id, n, now: !!process.env.NOW }); console.log(r.out); if (r.fit) fs.mkdirSync('shots/hands/fit', { recursive: true }), fs.writeFileSync(`shots/hands/fit/${id}-${n}.json`, JSON.stringify(r.fit))
      await page.screenshot({ path: `shots/hands/fit/${id}-${n}${process.env.NOW ? '-now' : ''}.png` })
    }
  }
}
