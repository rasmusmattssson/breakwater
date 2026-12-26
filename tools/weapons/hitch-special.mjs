// How long the first frames take: a launcher comes into the hands, its first shot, its first burst
//   node tools/shot.mjs --port 5223 --query "auto=1&manual=1&bots=15&god=1&seed=7&intro=0" --script tools/weapons/hitch-special.mjs
export default async ({ run }) => { await new Promise((r) => setTimeout(r, 2500)); console.log(await run(() => {
  const g = window.__game, gl = g.renderer.getContext(), px = new Uint8Array(4), out = [], V = g.THREE.Vector3, me = g.player.actor; g.match.timeLeft = 9999
  const frame = () => { const t = performance.now(); g.step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return Math.round(performance.now() - t) }, most = (n) => Math.max(...Array.from({ length: n }, frame))
  for (let i = 0; i < 60; i++) frame(); out.push('ordinary frames, slowest of 60: ' + most(60) + ' ms')
  for (const id of ['snowball', 'firework', 'snowball', 'firework']) { g.weapons.giveSpecial(id); const a = most(90), e = me.eye(new V()), d = new V(0, 0, -1).applyQuaternion(g.camera.quaternion); let hit = 0; g.events.on('launch:burst', () => hit++); g.weapons.launch({ shooter: me, weaponId: id, origin: e, dir: d }); const b = most(3); let c = 0, n = 0; while (!hit && n++ < 200) c = Math.max(c, frame()); const b2 = most(30); out.push(`${id}: into the hands ${a} ms, first shot ${b} ms, flight ${c} ms, burst ${b2} ms`) }
  return out.join('\n')
})) }
