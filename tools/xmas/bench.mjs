// Close look at one thing: in a neutral studio, and standing in the port.
//   WHAT=branch|tree|... VIEWS="name:x,y,z:x,y,z:fov;…" [LIGHT=studio|port|back] [AT=x,z] node tools/shot.mjs --port 5211 --query "only=world&auto=1&manual=1&god=1&bots=0" --script tools/xmas/bench.mjs
// In the port, the views are measured from the place AT where the thing stands. Pictures: shots/xmas/bench/<name>.png
import fs from 'node:fs'
export default async ({ page, run }) => {
  fs.mkdirSync('shots/xmas/bench', { recursive: true }); const E = process.env, light = E.LIGHT || 'studio'
  console.log(await run(async ([what, light, at, o]) => {
    const g = window.__game, T = g.THREE, F = await import('/src/world/firs.js'), { MODELS, loadModel } = await import('/src/shared/models.js'), t0 = performance.now(); await loadModel('fir'); const kit = MODELS.fir, group = new T.Group(), info = []
    const port = light === 'port', scene = port ? g.scene : new T.Scene(), world = port ? g.world.firWorld : undefined, mat = kit && F.firMaterial(kit, { world, snow: o.dust ?? 1 }), dep = kit && F.firMaterial(kit, { depth: true })
    const mesh = (geo, x = 0, z = 0, m = mat, d = dep) => { const q = new T.Mesh(geo, m); q.position.set(x, 0, z); q.castShadow = q.receiveShadow = true; if (d) q.customDepthMaterial = d; group.add(q); return q }
    const tri = (q) => (q.index ? q.index.count : q.attributes.position.count) / 3
    const THINGS = {
      branch() { const p = { ...F.plan(1, { h: 3 }), list: [{ y: 1.2, a: Math.PI / 2, l: o.l || 1.6, pitch: 0, roll: 0, kind: o.kind || 'g', v: o.v || 0, k: 0 }], top: 0, crown: () => (o.l || 1.6), bow: (y) => new T.Vector3(0, y, 0) }; const q = F.grow(kit, p, o.level || 'near', { trunk: false }); info.push(tri(q)); mesh(q) },
      tree() { const [s, d] = F.WOODS[o.v || 0], q = F.grow(kit, F.plan(s, { ...d, ...(o.plan || {}) }), o.level || 'near', o.grow); info.push(tri(q)); mesh(q) },
      hero() { F.forest(kit, { levels: ['hero'] }).hero.forEach((q, i) => { info.push('hero ' + tri(q)); q.translate(0, 1.4, 0); mesh(q, (i - 1) * 1.7) }) },
      woods() { const f = F.forest(kit, { levels: o.levels || ['near'], lean: o.lean }); let x = -(Object.keys(f).length * 4 - 1) * 2.8; for (const l in f) f[l].forEach((q) => { info.push(l + ' ' + tri(q)); mesh(q, x); x += 5.6 }) },
      rows() { const f = F.forest(kit, { lean: o.lean }); let z = 0; for (const l of ['near', 'mid', 'low', 'far']) { f[l].forEach((q, i) => { info.push(l + ' ' + tri(q)); mesh(q, (i - 1.5) * 5.6, z) }); z -= 9 } },
    }
    const X = await import('/tools/xmas/things.js').catch(() => null); if (X?.default) Object.assign(THINGS, X.default({ T, g, F, kit, mesh, group, o, info, MODELS, tri, port }))
    await THINGS[what](); const ms = Math.round(performance.now() - t0); group.position.set(at[0], port ? 0 : 0, at[1]); if (!port) group.position.set(0, 0, 0); scene.add(group)
    if (!port) {
      const env = new T.Scene(), box = (c, k, x, y, z, w, h, d) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.BackSide })); q.material.side = T.DoubleSide; q.position.set(x, y, z); env.add(q) }; box(0xa8b0ba, 1.1, 0, 0, 0, 40, 40, 40); box(0xffffff, 5, -10, 12, 6, 10, 0.2, 6); box(0xfff2e0, 3, 14, 5, -4, 0.2, 9, 5); box(0x222428, 1, 0, -8, 0, 38, 0.2, 38); const pm = new T.PMREMGenerator(g.renderer); scene.environment = pm.fromScene(env).texture; scene.environmentIntensity = light === 'back' ? 0.35 : 0.55; scene.background = new T.Color(light === 'back' ? 0x20262e : 0x6d747c)
      const sun = new T.DirectionalLight(0xfff4e6, light === 'back' ? 3.4 : 2.3); sun.position.set(...(light === 'back' ? [3, 5, -9] : [-6, 7, 4])); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); const c = sun.shadow.camera, R = o.size || 7; c.left = c.bottom = -R; c.right = c.top = R; sun.target.position.set(0, R * 0.5, 0); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.01; scene.add(sun, sun.target)
      const fl = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x8b9096, roughness: 0.95 })); fl.receiveShadow = true; scene.add(fl)
    }
    window.__bench = { scene, port, at: port ? at : [0, 0] }; return `${what}: ${info.join(', ')} triangles, built in ${ms} ms`
  }, [E.WHAT || 'branch', light, (E.AT || '0,0').split(',').map(Number), JSON.parse(E.O || '{}')]))
  for (const s of (E.VIEWS || 'x:1,1.5,1:0,1,0:50').split(';')) {
    const [n, p, q, f] = s.split(':')
    console.log(n, JSON.stringify(await run(([p, t, f]) => {
      const g = window.__game, { scene, port, at } = window.__bench, c = g.camera; if (!window.__stepped) { g.step(1 / 60); window.__stepped = 1 }
      if (!port) { g.renderer.toneMappingExposure = 1; g.post.film(scene, c) }
      c.position.set(p[0] + at[0], p[1], p[2] + at[1]); c.up.set(0, 1, 0); c.lookAt(t[0] + at[0], t[1], t[2] + at[1]); c.near = 0.03; c.fov = f; c.updateProjectionMatrix(); c.updateMatrixWorld(); g.uiRoot.style.display = 'none'; g.viewScene.visible = false; if (port) g.world.update(1 / 60); g.renderer.shadowMap.needsUpdate = true; g.renderer.info.reset(); g.post.render(1 / 60); return { calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }
    }, [p.split(',').map(Number), q.split(',').map(Number), Number(f || 50)])))
    await page.screenshot({ path: `shots/xmas/bench/${n}.png` })
  }
}
