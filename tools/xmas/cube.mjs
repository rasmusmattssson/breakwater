// Looks for impossible light (below zero, endless) in the picture the glass balls mirror, and which part of the world makes it.
//   node tools/shot.mjs --port 5211 --query "only=world&auto=1&manual=1&bots=0" --script tools/xmas/cube.mjs
export default async ({ run }) => {
  console.log(await run(() => {
    const g = window.__game, T = g.THREE, R = g.renderer, S = g.scene, N = 64, rt = new T.WebGLCubeRenderTarget(N, { type: T.FloatType }), cam = new T.CubeCamera(0.3, 300, rt), root = g.world.root, buf = new Float32Array(N * N * 4), out = []
    g.world.trees.group.visible = false; cam.position.set(-0.3, 4.6, 16.6); S.add(cam); S.updateMatrixWorld(true); R.shadowMap.autoUpdate = false; R.autoClear = true
    const look = (name) => { cam.update(R, S); let neg = 0, bad = 0, lo = 0, hi = 0, face = [0, 0, 0, 0, 0, 0]; for (let f = 0; f < 6; f++) { R.readRenderTargetPixels(rt, 0, 0, N, N, buf, f); for (let i = 0; i < buf.length; i++) { if (i % 4 === 3) continue; const v = buf[i]; if (!Number.isFinite(v)) bad++; else { if (v < -1e-4) { neg++; face[f]++ } lo = Math.min(lo, v); hi = Math.max(hi, v) } } } out.push(`${name}: below zero ${neg} (${face}), not a number ${bad}, lowest ${lo.toFixed(2)}, highest ${hi.toFixed(1)}`); return neg + bad }
    look('everything'); const kids = root.children.filter((o) => o.visible && o !== g.world.trees.group), show = kids.map((o) => o.visible); kids.forEach((o) => { o.visible = false }); look('without the world')
    kids.forEach((o) => { o.visible = true; const before = out.length; if (!look(o.name || o.type)) out.length = before; o.visible = false }); kids.forEach((o, i) => { o.visible = show[i] }); S.remove(cam); return out.join('\n')
  }))
}
