// The low crawl alone on a flat floor, from the side, the front and above, to judge the body before the snow hides it.
//   FROM=0 TO=2 N=8 OUT=dir VIEWS=side,front,top node tools/shot.mjs --port 5216 --size 1000x560 --query "only=intro,soldiers,weapons&manual=1&intro=0" --script tools/intro/crawl.mjs
import { execFileSync } from 'node:child_process'
export default async ({ run, page }) => {
  const a = Number(process.env.FROM || 0), b = Number(process.env.TO || 2), N = Number(process.env.N || 8), out = process.env.OUT || 'shots/intro', views = (process.env.VIEWS || 'side,front,top').split(','), extra = JSON.parse(process.env.EXTRA || '{}')
  await run(async () => {
    const g = window.__game, T = g.THREE; g.input.virtual = true; await g.intro.prepare(); const { cast } = g.intro.film.parts, s = window.__studio = new T.Scene(), h = window.__hero = cast.hero; document.getElementById('ui').style.display = 'none'; window.__crawl = await import('/src/intro/crawl.js')
    s.background = new T.Color(0x59616b); s.environment = g.scene.environment; s.environmentIntensity = 0.6; const sun = new T.DirectionalLight(0xfff2e0, 2.8); sun.position.set(-4, 7, -3); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, far: 20 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.01; s.add(sun, new T.HemisphereLight(0xdfe8ff, 0x8a8f98, 1.2))
    // the floor is where the snow gives way: 15 cm under the untouched surface; a grid of 10 cm shows whether anything slides
    const f = new T.Mesh(new T.PlaneGeometry(12, 12), new T.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 1 })); f.rotation.x = -Math.PI / 2; f.position.y = -window.__crawl.SINK.belly; f.receiveShadow = true; const grid = new T.GridHelper(12, 120, 0x555a62, 0x777d86); grid.position.y = f.position.y + 0.001; s.add(f, grid, h.fig.mesh, h.fig.gun); h.held = 0; h.show(true)
  })
  const files = Object.fromEntries(views.map((v) => [v, []])), log = []
  for (let i = 0; i < N; i++) {
    const n = a + (b - a) * i / Math.max(1, N - 1)
    for (const v of views) {
      const r = await run(([n, v, extra]) => { const g = window.__game, T = g.THREE, h = window.__hero; h.slip = 0; const z = window.__crawl.crawl(h, n, { z0: 0, ...extra }), c = new T.PerspectiveCamera(v === 'near' ? 30 : 26, innerWidth / innerHeight, 0.05, 60), at = { side: [[-4.2, 0.25, z - 0.15], [0, 0.1, z - 0.15]], right: [[4.2, 0.25, z - 0.15], [0, 0.1, z - 0.15]], front: [[0, 0.42, z - 4], [0, 0.1, z]], top: [[0, 4.6, z - 0.1], [0, 0, z - 0.11]], near: [[-1.5, 0.75, z - 2.6], [0, 0.1, z - 0.35]] }[v]; if (v === 'top') c.up.set(-1, 0, 0); c.position.set(...at[0]); c.lookAt(...at[1]); c.updateMatrixWorld(); g.viewScene.visible = false; h.fig.mesh.updateMatrixWorld(); h.fig.gun.updateMatrixWorld(true); g.post.film(window.__studio, c); g.post.render(1 / 60)
        const y = (k) => +(h.at(k).y + window.__crawl.SINK.belly).toFixed(3); return { n: +n.toFixed(2), z: +z.toFixed(3), slip: +(h.slip * 100).toFixed(1), elbows: [y('foreL'), y('foreR')], shoulders: [y('armL'), y('armR')], hips: y('hips'), knees: [y('shinL'), y('shinR')], head: y('head') } }, [n, v, extra])
      const p = `${out}/crawl-${v}-${i}.png`; await page.screenshot({ path: p }); files[v].push(p); if (v === views[0]) log.push(r)
    }
  }
  for (const r of log) console.log(JSON.stringify(r))
  for (const v of views) { const cols = Number(process.env.COLS || 2), L = files[v].map((_, i) => `${i % cols ? `w0${'+w0'.repeat(i % cols - 1)}` : 0}_${Math.floor(i / cols) ? `h0${'+h0'.repeat(Math.floor(i / cols) - 1)}` : 0}`).join('|'); execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...files[v].flatMap((f) => ['-i', f]), '-filter_complex', `xstack=inputs=${N}:layout=${L}:fill=black,scale=${process.env.W || 2000}:-1`, `${out}/crawl-${v}.png`]) }
}
