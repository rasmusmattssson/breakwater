// PARTS="sight=dot,muzzle=silencer,mag=big" puts parts on it.
// Turntable pictures of one gun on its own: GUN=ar node tools/shot.mjs --port 5183 --query "only=none&auto=1&manual=1&bots=0" --script tools/weapons/studio.mjs
export default async ({ page, run }) => {
  const ids = (process.env.GUN || 'ar').split(','), views = (process.env.VIEW || 'left,right,back').split(process.env.VIEW?.includes('at:') ? ' ' : ','), detail = process.env.DETAIL || 'view', parts = process.env.PARTS ? Object.fromEntries(process.env.PARTS.split(',').map((p) => p.split('='))) : null, tag = process.env.TAG ? '-' + process.env.TAG : ''
  for (const id of ids) for (const view of views) {
    const info = await run(async ({ id, view, detail, parts }) => {
      const T = window.__game.THREE, r = window.__game.renderer
      const { buildWeaponMesh } = await import('/src/weapons/mesh.js'), { buildEnvironment } = await import('/src/weapons/materials.js')
      const props = await import('/src/weapons/props.js')
      const t0 = performance.now(), g = id === 'grenade' ? props.buildGrenade() : id === 'knife' ? props.buildKnife() : buildWeaponMesh(id, { detail, parts }), ms = performance.now() - t0
      const s = new T.Scene(), sun = new T.Vector3(-0.6, 0.55, 0.45)
      window.__env ??= buildEnvironment(r, sun); s.environment = window.__env; s.background = new T.Color(0x6f7680)
      const l = new T.DirectionalLight(0xffd2a0, 3.2); l.position.copy(sun.multiplyScalar(5)); s.add(l, new T.HemisphereLight(0x9db8d8, 0x6a5a48, 0.6), g)
      const box = new T.Box3().setFromObject(g), c = box.getCenter(new T.Vector3()), z = box.getSize(new T.Vector3())
      const cam = new T.PerspectiveCamera(20, innerWidth / innerHeight, 0.01, 50), d = Math.max(z.z / 1.6, z.y) / 2 / Math.tan(Math.PI / 18) * 1.12
      const dirs = { left: [-1, 0.12, 0.1], right: [1, 0.12, 0.1], back: [-0.45, 0.45, 1], front: [0.8, 0.3, -1], top: [-0.05, 1, 0.12], close: [-0.7, 0.35, 0.6], closeR: [0.8, 0.3, 0.5] }
      const close = view.startsWith('close'); if (close) c.set(0, 0.05, -0.06)
      if (view.startsWith('at:')) { const [x, y, f, size, a, b, c2] = view.slice(3).split(',').map(Number); c.set(x, y, -f); cam.position.copy(new T.Vector3(a, b, c2).normalize().multiplyScalar(size / 2 / Math.tan(Math.PI / 18)).add(c)) } else cam.position.copy(new T.Vector3(...dirs[view]).normalize().multiplyScalar(close ? 1.0 : d).add(c)); cam.lookAt(c)
      r.setRenderTarget(null); r.setClearColor(0x6f7680); r.clear(); r.info.reset(); r.render(s, cam)
      let tris = 0; g.traverse((o) => { if (o.geometry) tris += o.geometry.index.count / 3 })
      return { id, view, ms: Math.round(ms), tris, calls: r.info.render.calls, size: z.toArray().map((v) => +v.toFixed(3)) }
    }, { id, view, detail, parts })
    console.log(JSON.stringify(info)); await page.screenshot({ path: `shots/weapons/studio-${id}-${view.startsWith('at:') ? 'at' + views.indexOf(view) : view}${detail === 'world' ? '-lo' : ''}${tag}.png` })
  }
}
