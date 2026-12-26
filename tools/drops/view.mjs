// Pictures of a present coming down, from the player's eyes, from a spot that can really see it.
//   AT=3 DIST=11 GUN=firework node tools/shot.mjs --port 5226 --query "auto=1&manual=1&bots=0&god=1&seed=7" --script tools/drops/view.mjs
// SHOTS=open,air,low,land,lies,taken,snowed picks which. STORM=1 takes them in the blizzard.
const at = Number(process.env.AT || 0), dist = Number(process.env.DIST || 10), want = (process.env.SHOTS || 'air,low,land,lies').split(','), tag = process.env.TAG || `p${at}`
export default async ({ run, step, shot }) => {
  await step(0.6)
  const info = await run(({ at, dist, gun, storm }) => {
    const g = window.__game, d = g.match.drops.begin({ at, weaponId: gun }), p = d.ground, V = p.constructor, eye = new V(), to = new V(); let best = null
    if (storm) g.match.storm.begin?.()
    for (let i = 0; i < 48; i++) for (const r of [dist, dist * 0.8, dist * 1.25]) { // the spot from which most of the way down can be seen
      const a = i * Math.PI / 24, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, f = g.physics.groundAt(x, z, p.y + 2.4, 5); if (!f || Math.abs(f.y - p.y) > 0.6) continue
      eye.set(x, f.y + 1.65, z); if (!g.physics.lineClear(eye, to.set(x, f.y + 0.4, z), 'blocksMove')) continue
      let n = 0; for (const h of [0.6, 1.2, 3, 5, 7, 9, 12, 16]) for (const s of [-1.6, 0, 1.6]) if (g.physics.lineClear(eye, to.set(p.x - Math.sin(a) * s, p.y + h, p.z + Math.cos(a) * s), 'blocksSight')) n += h < 6 ? 2 : 1
      if (!best || n > best.n + 0.5) best = { n, x, y: f.y, z }
    }
    window.__spot = best; return { place: p.toArray().map((v) => +v.toFixed(1)), best, slant: d.slant, name: d.name }
  }, { at, dist, gun: process.env.GUN, storm: !!process.env.STORM })
  console.log(JSON.stringify(info))
  let t = 0
  const hold = async (until, aim) => { while (t < until) { const s = Math.min(0.2, until - t); await run((aim) => { const g = window.__game, a = g.player.actor, d = g.match.drops.live, b = window.__spot; a.position.set(b.x, b.y, b.z); a.velocity.set(0, 0, 0); const p = window.__last = d ? d.position.clone() : window.__last, dx = p.x - b.x, dz = p.z - b.z, y = p.y + aim - b.y - 1.65; a.yaw = Math.atan2(-dx, -dz); a.pitch = Math.max(-0.4, Math.min(1.35, Math.atan2(y, Math.hypot(dx, dz)))) }, aim); await step(s); t += s } }
  const plan = [['stream', 5.35, 3], ['open', 6.4, 3], ['air', 10.5, 3], ['low', 15.2, 3], ['land', 17.35, 2.2], ['tip', 18.2, 1.4], ['lies', 21.5, 0.4]]
  for (const [n, s, aim] of plan) { if (!want.some((w) => plan.findIndex((q) => q[0] === w) >= plan.findIndex((q) => q[0] === n)) && !want.includes('taken') && !want.includes('snowed')) break; await hold(s, aim); if (want.includes(n)) await shot(`drops/${tag}-${n}`) }
  if (want.includes('taken') || want.includes('snowed')) {
    await run(() => { const g = window.__game, d = g.match.drops.live; window.__eat = setInterval; for (let i = 0; i < 1; i++); window.__d = d })
    for (let i = 0; i < 32; i++) { await run(() => { const g = window.__game, d = g.match.drops.live, a = g.player.actor, b = window.__spot; if (d) { a.position.set(d.ground.x + (b.x - d.ground.x) * 0.16, d.ground.y, d.ground.z + (b.z - d.ground.z) * 0.16); a.velocity.set(0, 0, 0); g.input.virtual?.press?.('interact'); g.match.drops.open(a) } }); await step(0.1) }
    if (want.includes('taken')) await shot(`drops/${tag}-taken`)
    if (want.includes('snowed')) { await step(11); await hold(t + 0.4, 0.4); await shot(`drops/${tag}-snowed`) }
  }
}
