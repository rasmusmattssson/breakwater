// Every pose from the sides that matter. POSES=open,fist VIEW=back,palm,thumb OUT=shots/hands/poses  node tools/shot.mjs --port 5214 --size 1600x900 --query "only=none&auto=1&manual=1&bots=0" --script tools/hands/poses.mjs
export default async ({ page, run }) => {
  const all = ['open', 'relaxed', 'grip', 'trigger', 'guard', 'mag', 'pinch', 'fist', 'support', 'ball'], poses = (process.env.POSES || all.join()).split(','), views = (process.env.VIEW || 'back,palm,thumb').split(','), tag = process.env.TAG || ''
  for (const view of views) {
    console.log(await run(async ({ poses, view, sun, from }) => {
      const T = window.__game.THREE, r = window.__game.renderer, H = await import('/src/weapons/hands.js'), Mt = await import('/src/weapons/materials.js'), s = new T.Scene(), n = Math.min(5, poses.length), rows = Math.ceil(poses.length / n)
      window.__env ??= Mt.buildEnvironment(r, new T.Vector3(-0.6, 0.55, 0.45)); s.environment = window.__env; s.environmentIntensity = sun ? 1 : 0.8; s.background = new T.Color(0x6f7680)
      const l = new T.DirectionalLight(0xffd2a0, sun); l.position.set(...from); s.add(l, new T.HemisphereLight(0x9db8d8, 0x6a5a48, 0.6)); const t = performance.now(), mat = H.handMaterial({ volume: null }); Mt.SUN.value = 1
      const dir = { back: [-0.15, 0.95, 0.35], palm: [0.1, -0.95, 0.1], thumb: [-0.95, 0.25, 0.1], little: [0.95, 0.15, 0.2], eye: [-0.55, 0.5, 0.75], front: [-0.2, 0.3, -0.95] }[view], d = new T.Vector3(...dir).normalize(), up = Math.abs(d.y) > 0.8 ? new T.Vector3(0, 0, -1) : new T.Vector3(0, 1, 0), cam = new T.OrthographicCamera(); cam.position.copy(d).multiplyScalar(2); cam.up.copy(up); cam.lookAt(0, 0, 0); cam.updateMatrixWorld()
      const right = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), top = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1), S = 0.235; let tris = 0
      poses.forEach((p, i) => { const arm = new H.Arm('right', mat); arm.setPose(H.POSES[p], H.POSES[p], 0); const c = right.clone().multiplyScalar(((i % n) - (n - 1) / 2) * S).addScaledVector(top, ((rows - 1) / 2 - Math.floor(i / n)) * S); arm.place(c.clone().add(new T.Vector3(0.012, 0.02, 0.06)), new T.Quaternion(), c.clone().add(new T.Vector3(0.05, -0.05, 0.6))); s.add(arm.group); tris = arm.mesh.geometry.index.count / 3 })
      const h = Math.max(rows * S, n * S * innerHeight / innerWidth) / 2; cam.top = h; cam.bottom = -h; cam.right = h * innerWidth / innerHeight; cam.left = -cam.right; cam.near = 0.1; cam.far = 5; cam.updateProjectionMatrix()
      r.setRenderTarget(null); r.setClearColor(0x6f7680); r.clear(); r.render(s, cam); return JSON.stringify({ view, tris, ms: Math.round(performance.now() - t) })
    }, { poses, view, sun: +(process.env.SUN ?? 3.2), from: (process.env.FROM || '-3,3,2').split(',').map(Number) }))
    await page.screenshot({ path: `${process.env.OUT || 'shots/hands/poses'}/${view}${tag}.png` })
  }
}
