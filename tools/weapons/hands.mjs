// Looks at the hand mesh on its own in several poses.
export default async ({ page, run }) => {
  for (const [pose, view] of [['open', 'back'], ['fist', 'back'], ['relaxed', 'palm'], ['grip', 'side']]) {
    console.log(await run(async ({ pose, view }) => {
      const T = window.__game.THREE, r = window.__game.renderer
      const H = await import('/src/weapons/hands.js'), Mt = await import('/src/weapons/materials.js')
      const t = performance.now(), mat = Mt.uberMaterial({}), arm = new H.Arm('right', mat), arm2 = new H.Arm('left', mat), ms = performance.now() - t
      arm.setPose(H.POSES[pose], H.POSES[pose], 0); arm2.setPose(H.POSES[pose], H.POSES[pose], 0)
      arm.place(new T.Vector3(0.11, 0, 0), new T.Quaternion(), new T.Vector3(0.13, -0.05, 0.4)); arm2.place(new T.Vector3(-0.11, 0, 0), new T.Quaternion(), new T.Vector3(-0.13, -0.05, 0.4))
      const s = new T.Scene(); window.__env ??= Mt.buildEnvironment(r, new T.Vector3(-0.6, 0.55, 0.45)); s.environment = window.__env; s.background = new T.Color(0x6f7680)
      const l = new T.DirectionalLight(0xffd2a0, 3.2); l.position.set(-3, 3, 2); s.add(l, new T.HemisphereLight(0x9db8d8, 0x6a5a48, 0.6), arm.group, arm2.group)
      const cam = new T.PerspectiveCamera(24, innerWidth / innerHeight, 0.01, 50); cam.position.set(...{ back: [0, 0.75, 0.35], palm: [0, -0.75, 0.1], side: [-0.75, 0.2, -0.25] }[view]); cam.lookAt(0, 0, -0.03)
      r.setRenderTarget(null); r.clear(); r.render(s, cam)
      return JSON.stringify({ pose, ms: Math.round(ms), tris: arm.mesh.geometry.index.count / 3 })
    }, { pose, view }))
    await page.screenshot({ path: `shots/weapons/hand-${pose}.png` })
  }
}
