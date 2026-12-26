// The heaviest frame of a running match: triangles and draw calls over SEC simulated seconds.   node tools/shot.mjs --query "auto=1&manual=1&seed=7&god=1" --script tools/peak.mjs
export default async ({ run }) => {
  const out = []
  for (let k = 0; k < Number(process.env.SEC || 40); k++) out.push(await run(() => { const g = window.__game, i = g.renderer.info.render; let t = 0, c = 0; for (let n = 0; n < 4; n++) { g.player.actor.yaw += 0.4; if (g.player.yaw !== undefined) g.player.yaw += 0.4; g.step(0.25, 1 / 60); t = Math.max(t, i.triangles); c = Math.max(c, i.calls) } return [t, c] }))
  const T = out.map((o) => o[0]).sort((a, b) => a - b); console.log('[peak]', JSON.stringify({ frames: out.length * 4, medianTris: T[T.length >> 1], peakTris: T.at(-1), peakCalls: Math.max(...out.map((o) => o[1])) }))
}
