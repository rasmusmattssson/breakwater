// How good are the edges? Every setting is compared with a nearly perfect picture (64 samples per point), standing still and in small steps sideways: flicker shows only in movement.
//   LOOK=1 saves the whole pictures of the places instead.   SPOTS=gun,iron,...   VARY="4 4,2 2,2 0 even"  (world, gun, "even" = smoothing in the last pass, "x1.2" = another resolution)
//   node tools/shot.mjs --port 5228 --size 1512x900 --dpr 2 --query "auto=1&manual=1&bots=15&god=1&seed=7" --script tools/speed/smooth.mjs     -> shots/speed/edges-<place>.png
import fs from 'node:fs'
const PLACES = { // x, y (feet), z, yaw, pitch, gun, aiming, the part to look at (share of the width, height, and its size in points)
  gun: [4.2, 2.2, 31, 0, 0, 'ar', 0, 0.62, 0.5], sleeve: [4.2, 2.2, 31, 0, 0, 'ar', 0, 0.46, 0.74], iron: [-43, 0, 8.6, 270, 0, 'shotgun', 1, 0.42, 0.42], scope: [-43, 0, 8.6, 270, 2, 'sniper', 1, 0.23, 0.42],
  cables: [-33.4, 2.2, 29.4, 285, 22, 'ar', 0, 0.40, 0.13], rails: [-20, 0, 17, 215, 4, 'ar', 0, 0.06, 0.5], woods: [-10, 0.3, -44, 200, 14, 'ar', 0, 0.42, 0.28], crane: [-43, 0, 8.6, 270, 0, 'ar', 0, 0.44, 0.04], soldier: [-43, 0, 8.6, 270, 0, 'ar', 0, 0.42, 0.40],
}
export default async ({ run, page }) => {
  fs.mkdirSync('shots/speed', { recursive: true })
  await run((P) => {
    const g = window.__game, R = g.renderer, gl = R.getContext(), V = g.THREE.Vector3, me = g.player.actor, c = g.camera, vc = g.viewCamera, post = g.post, T = post.targets, W = innerWidth, H = innerHeight, CW = 440, CH = 280
    g.step(1); g.ai.update = () => {}; g.match.timeLeft = 9999; const draw = post.render
    const J = window.J = {}
    J.go = (n) => { const [x, y, z, yaw, pitch, gun, ads] = P[n]; post.render = () => {}; g.input.set('ads', false)
      const a = yaw * Math.PI / 180, f = [-Math.sin(a), -Math.cos(a)]; g.actors.spawn(me, { position: new V(x, y, z), yaw: a }); me.pitch = pitch * Math.PI / 180; g.weapons.setLoadout({ primary: gun, secondary: 'pistol' })
      let i = 0; for (const b of g.actors.list) if (b.isBot) { const near = n === 'soldier', d = near ? 4 + i * 2.5 : 40, s = near ? (i % 3 - 1) * 1.1 : 0; g.actors.spawn(b, { position: near ? new V(x + f[0] * d - f[1] * s, y, z + f[1] * d + f[0] * s) : new V(-12 + i * 1.2, 3.3, -7.2), yaw: a + Math.PI }); i++ }
      if (ads) g.input.set('ads', true); g.step(2); me.pitch = pitch * Math.PI / 180; g.step(0.2); post.render = draw; post.uniforms.grain.value = 0; g.uiRoot.style.display = 'none' }
    J.set = (v) => { const [m, k, ...o] = v.split(' '), pr = +(o.find((q) => q[0] === 'x') || 'x1.6').slice(1); for (const [t, n] of [[T.main, +m], [T.comp, +k]]) if (t.samples !== n) { t.samples = n; t.dispose() } if (T.main.width !== Math.floor(W * pr)) post.setSize(W, H, pr); post.uniforms.edges.value = o.includes('even') ? 1 : 0 }
    // one picture, moved by (jx, jy) points, seen from `side` metres further right
    J.one = (jx = 0, jy = 0, side = 0) => { const w = T.main.width, h = T.main.height, p = c.position.clone(); c.translateX(side); c.updateMatrixWorld(); const r = vc.rotation.y; vc.rotation.y = side * 0.06; vc.updateMatrixWorld(); for (const q of [c, vc]) { q.setViewOffset(w, h, jx, jy, w, h) } g.world.update(0); g.world.update(0); g.viewScene.visible = true; post.render(0); for (const q of [c, vc]) q.clearViewOffset(); c.position.copy(p); c.updateMatrixWorld(); vc.rotation.y = r; vc.updateMatrixWorld() }
    const at = (n) => { const X = Math.round(P[n][7] * gl.drawingBufferWidth), Y = Math.round((1 - P[n][8]) * gl.drawingBufferHeight) - CH; return [Math.min(X, gl.drawingBufferWidth - CW), Math.max(0, Y)] }
    J.grab = (n) => { const b = new Uint8Array(CW * CH * 4), [x, y] = at(n); R.setRenderTarget(null); gl.readPixels(x, y, CW, CH, gl.RGBA, gl.UNSIGNED_BYTE, b); return b }
    J.best = (n, side) => { const s = new Float32Array(CW * CH * 4); for (let i = 0; i < 16; i++) { J.one(((i * 5 % 16) + 0.5) / 16 - 0.5, (i + 0.5) / 16 - 0.5, side); const b = J.grab(n); for (let k = 0; k < b.length; k++) s[k] += b[k] / 16 } return s }
    J.judge = (n, vary) => { const N = 6, STEP = 0.0035, refs = [], out = {}, pics = {}; J.set('4 4'); J.one(); for (let k = 0; k < N; k++) refs.push(J.best(n, k * STEP)); pics.perfect = refs[0]
      for (const v of vary) { J.set(v); J.one(); let still = 0, move = 0, last = null; for (let k = 0; k < N; k++) { J.one(0, 0, k * STEP); const b = J.grab(n), e = new Float32Array(b.length); if (!k) pics[v] = b; for (let i = 0; i < b.length; i++) { if ((i & 3) === 3) continue; e[i] = b[i] - refs[k][i]; still += e[i] * e[i]; if (last) move += (e[i] - last[i]) ** 2 } last = e } out[v] = [Math.sqrt(still / N / CW / CH / 3), Math.sqrt(move / (N - 1) / CW / CH / 3)] }
      const names = Object.keys(pics), Z = 2, cols = names.length === 4 ? 2 : Math.min(3, names.length), title = { perfect: 'nearly perfect (64 samples)', '4 4': '4x, as before', '4 4 even': 'now: 4x and the edge step', '2 2 even': '2x and the edge step (not chosen)' }, cv = document.createElement('canvas'); cv.width = CW * Z * cols; cv.height = (CH * Z + 24) * Math.ceil(names.length / cols); const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.font = '18px sans-serif'
      names.forEach((v, i) => { const t = document.createElement('canvas'); t.width = CW; t.height = CH; const im = new ImageData(CW, CH), p = pics[v]; for (let r = 0; r < CH; r++) for (let q = 0; q < CW * 4; q++) im.data[r * CW * 4 + q] = (q & 3) === 3 ? 255 : p[(CH - 1 - r) * CW * 4 + q]; t.getContext('2d').putImageData(im, 0, 0); const X = (i % cols) * CW * Z, Y = (i / cols | 0) * (CH * Z + 24); x.fillStyle = '#fff'; x.fillText(title[v] || v, X + 6, Y + 18); x.drawImage(t, X, Y + 24, CW * Z, CH * Z) }); J.set('4 4'); return { out, png: cv.toDataURL('image/png') } }
  }, PLACES)
  const names = process.env.SPOTS ? process.env.SPOTS.split(',') : Object.keys(PLACES), vary = (process.env.VARY || '4 4,4 4 even,4 2 even,2 4 even,2 2 even').split(','), sum = {}
  for (const n of names) {
    await run((n) => window.J.go(n), n)
    if (process.env.LOOK) { await run(() => { window.J.one() }); await page.screenshot({ path: `shots/speed/look-${n}.jpg`, type: 'jpeg', quality: 80 }); continue }
    const { out, png } = await run(([n, v]) => window.J.judge(n, v), [n, vary]); fs.writeFileSync(`shots/speed/edges-${n}.png`, Buffer.from(png.split(',')[1], 'base64'))
    console.log(n.padEnd(9), Object.entries(out).map(([k, [a, b]]) => { (sum[k] ||= []).push([a, b]); return `${k}: ${a.toFixed(2)} / ${b.toFixed(2)}` }).join('   '))
  }
  if (!process.env.LOOK) console.log('mean     ', Object.entries(sum).map(([k, l]) => `${k}: ${[0, 1].map((i) => (l.reduce((s, q) => s + q[i], 0) / l.length).toFixed(2)).join(' / ')}`).join('   '), '  (off from perfect standing still / flicker in movement, 0..255)')
}
