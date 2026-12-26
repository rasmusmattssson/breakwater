// Pictures of the surface blocks from blender/gun_swatch.py, with the gun shader, in even light and in the port's own light.
//   node tools/shot.mjs --port 5215 --query "only=world&auto=1&manual=1&bots=0" --script tools/weapons/swatch.mjs      (AXIS=0.04 height of the candy axis)
export default async ({ page, run }) => {
  for (const view of ['even', 'port', 'behind']) { const light = view === 'behind' ? 'port' : view
    const n = await run(async ({ light, axis, view: eye }) => {
      const G = window.__game, T = G.THREE, r = G.renderer, { uberMaterial, buildEnvironment } = await import('/src/weapons/materials.js'), { modelParts } = await import('/src/weapons/mesh.js')
      const { S } = await import('/src/weapons/guns/common.js'), { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js').catch(() => ({}))
      const t = Date.now(), g = await new (window.__GL ??= GLTFLoader)().parseAsync(await (await fetch(`/blender/out/swatch.glb?${t}`)).arrayBuffer(), ''), view = { body: [] }
      g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isMesh) { const q = new T.BufferGeometry(); for (const [k, a] of Object.entries(o.geometry.attributes)) { const z = a.itemSize, f = new Float32Array(a.count * z); for (let i = 0; i < a.count; i++) for (let j = 0; j < z; j++) f[i * z + j] = a.getComponent(i, j); q.setAttribute(k, new T.BufferAttribute(f, z)) } q.setIndex(new T.BufferAttribute(new Uint32Array(o.geometry.index.array), 1)); q.applyMatrix4(new T.Matrix4().fromArray(o.matrixWorld.elements)); view.body.push({ geometry: q, surface: o.material.name.replace(/\.\d+$/, '') }) } })
      const tex = async (n, srgb) => { const x = await new T.TextureLoader().loadAsync(`/blender/out/swatch-${n}.png?${t}`); x.flipY = false; x.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; x.anisotropy = 8; return x }
      const baked = { view, color: await tex('color', true), orm: await tex('orm'), normal: await tex('normal') }, geo = modelParts(baked).body, m = new T.Mesh(geo, uberMaterial({ baked }))
      const e = geo.attributes.aEdge; for (let i = 0; i < e.count; i++) e.setX(i, geo.attributes.position.getY(i) > .02 ? .04 : geo.attributes.position.getY(i) > -.02 ? 0 : -.04)
      const s = new T.Scene(), sun = new T.Vector3(-0.6, 0.55, 0.45); s.add(m)
      if (light === 'even') { window.__env ??= buildEnvironment(r, sun); s.environment = window.__env } else { s.environment = G.scene.environment; s.environmentIntensity = G.scene.environmentIntensity ?? 1; s.environmentRotation.copy(G.scene.environmentRotation) }
      s.background = new T.Color(light === 'even' ? 0x6f7680 : 0x30343c); const l = new T.DirectionalLight(light === 'even' ? 0xffd2a0 : 0xffc890, light === 'even' ? 3.2 : 1.6); l.position.copy(sun); s.add(l, new T.HemisphereLight(0x9db8d8, 0x6a5a48, light === 'even' ? .6 : .35))
      geo.computeBoundingBox(); const c = geo.boundingBox.getCenter(new T.Vector3()), z = geo.boundingBox.getSize(new T.Vector3()), cam = new T.PerspectiveCamera(20, innerWidth / innerHeight, .01, 50), d = Math.max(z.z / cam.aspect, z.y) / 2 / Math.tan(Math.PI / 18) * 1.08
      cam.position.copy((eye === 'behind' ? new T.Vector3(-.75, .8, .9) : new T.Vector3(-1, .42, .25)).normalize().multiplyScalar(eye === 'behind' ? d * .86 : d).add(c)); cam.lookAt(c); r.setRenderTarget(null); r.setClearColor(s.background); r.clear(); r.render(s, cam); return z.toArray()
    }, { light, view, axis: +(process.env.AXIS || .04) })
    console.log(view, JSON.stringify(n)); await page.screenshot({ path: `shots/weapons/swatch-${view}.png` })
  }
}
