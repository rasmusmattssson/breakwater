// Which shaders are compiled after the match has started (each one is a possible stutter), and what triggers them?
export default async ({ page, run }) => {
  console.log(JSON.stringify(await run(() => { const g = window.__game, a = g.player.actor, V = g.THREE.Vector3, P = () => g.renderer.info.programs, seen = new Set(P().map((p) => p.cacheKey)), out = []
    g.match.scoreLimit = 1e9; g.match.timeLeft = 1e6
    const look = (why) => { const t = performance.now(); g.step(1 / 60); g.renderer.getContext().finish(); const ms = +(performance.now() - t).toFixed(1), n = P().filter((p) => !seen.has(p.cacheKey)); n.forEach((p) => seen.add(p.cacheKey)); out.push([why, ms, n.map((p) => p.name + '/' + p.type)]) }
    look('nothing'); look('nothing'); g.step(3); look('countdown over'); g.input.set('fire', true); look('first shot'); look('shot+1'); g.step(0.5); look('burst'); g.input.set('fire', false)
    const p = a.position.clone().add(new V(4, 0, 4)); g.events.emit('explosion', { position: p, radius: 6.5, weaponId: 'frag', attacker: a }); look('explosion'); look('explosion+1'); g.step(1); look('explosion later')
    g.events.emit('airstrike:incoming', { position: p, direction: new V(1, 0, 0), kind: 'line', attacker: a }); look('airstrike'); g.step(1.5); look('jet'); g.step(6); look('later'); return out })))
}
