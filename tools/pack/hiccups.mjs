// What a match still has to make ready while it runs: new shaders, pictures and big shapes, with the moment they came and what they belong to. Every gun, throwable, special and streak is used.
//   PART=guns|rest|walk, each about a minute; without it all of them.
//   node tools/shot.mjs --port 5230 --size 1280x720 --query "manual=1&seed=7&bots=15&god=1" --script tools/pack/hiccups.mjs      PASS = nothing new after "Play". Counts causes, not time, so a busy computer does not matter.
export default async ({ run, page }) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  await run(() => {
    const g = window.__game, r = g.renderer, gl = r.getContext(), H = window.H = { what: 'lobby', out: [], seen: new Set(), now: { tex: 0, buf: 0, link: 0, texMs: 0, linkMs: 0 } }
    const hook = (f, add) => { const o = gl[f]; gl[f] = function () { const t = performance.now(), x = o.apply(this, arguments); add(arguments, performance.now() - t); return x } }
    const size = (a) => { const l = a[a.length - 1]; return l?.byteLength || (l?.width ? l.width * l.height * 4 : 0) }
    for (const f of ['texImage2D', 'texSubImage2D', 'texSubImage3D', 'texImage3D', 'compressedTexSubImage2D', 'compressedTexSubImage3D']) hook(f, (a, ms) => { H.now.tex += size(a); H.now.texMs += ms })
    for (const f of ['bufferData', 'bufferSubData']) hook(f, (a) => { H.now.buf += typeof a[1] === 'number' ? 0 : a[1]?.byteLength || a[2]?.byteLength || 0 })
    hook('linkProgram', () => H.now.link++); hook('getProgramParameter', (a, ms) => { H.now.linkMs += ms }); hook('getUniformLocation', (a, ms) => { H.now.linkMs += ms }); hook('getActiveUniform', (a, ms) => { H.now.linkMs += ms })
    for (const p of r.info.programs) H.seen.add(p)
    const owner = (p) => { const names = new Set(); for (const s of [g.scene, g.viewScene]) s.traverse((o) => { for (const m of [o.material, o.customDepthMaterial, o.customDistanceMaterial].flat()) if (m && r.properties.get(m).programs && [...r.properties.get(m).programs.values()].includes(p)) names.add(`${o.name || o.parent?.name || o.type}/${m.name || m.type}`) }); return [...names].slice(0, 3).join(' ') || '?' }
    const shown = new WeakSet(), look = () => { const n = []; for (const s of [g.scene, g.viewScene]) { const go = (o, path) => { if (!o.visible) return; const at = path + '/' + (o.name || o.type); if ((o.isMesh || o.isPoints || o.isLine) && !shown.has(o)) { shown.add(o); n.push(`${at}${o.isSkinnedMesh ? ' skinned' : ''}${o.isInstancedMesh ? ' x' + o.count : ''}${o.castShadow ? ' shadow' : ''} ${[o.material].flat()[0].type}`) } for (const c of o.children) go(c, at) }; go(s, '') } return n }; look()
    H.go = (s, what) => {
      if (what) H.what = what
      for (let i = 0; i < s * 15; i++) {
        H.now = { tex: 0, buf: 0, link: 0, texMs: 0, linkMs: 0 }; const n = r.info.programs.length, before = new Set(r.info.programs); g.step(1 / 15, 1 / 30); const came = look(), fresh = r.info.programs.filter((p) => !before.has(p) && !H.seen.has(p)); for (const p of fresh) H.seen.add(p)
        if (fresh.length || H.now.tex > 1.5e6 || H.now.buf > 6e6) H.out.push({ what: H.what, shaders: fresh.map((p) => `${p.name} ${owner(p)} [${p.cacheKey.slice(0, 50).replace(/\s+/g, ' ')}]`), waitMs: +H.now.linkMs.toFixed(0), picturesMB: +(H.now.tex / 1e6).toFixed(1), shapesMB: +(H.now.buf / 1e6).toFixed(1), came: came.slice(0, 14) })
      }
    }
    H.press = (k, s) => { g.input.set(k, true); H.go(s); g.input.set(k, false) }
    H.me = () => { const a = g.player.actor; if (!a.alive) H.go(6); a.position.set(4.2, 2.2, 31); a.yaw = 0; a.pitch = -0.1 }
  })
  await run(() => window.H.go(1)); for (let i = 0; i < Number(process.env.LOBBY || 4); i++) { await wait(1000); await run(() => window.H.go(0.2)) } // somebody chooses a gun
  const lobby = await run(() => { const n = window.H.out.length; window.H.out.length = 0; return n })
  await run(() => { const g = window.__game; g.match.start({}); g.match.timeLeft = 9999; g.match.scoreLimit = 1e9; window.H.go(5, 'first seconds') })
  await wait(1200); await run(() => window.H.go(1, 'a second later'))
  const T = [['guns 1', () => { const g = window.__game, H = window.H; for (const id of ['ar', 'smg', 'shotgun', 'sniper']) { H.what = id; H.me(); g.weapons.setLoadout({ primary: id, secondary: 'pistol' }); H.go(1.2); H.press('fire', 0.5); H.press('ads', 0.6); H.press('reload', 0.1); H.go(0.6) } }],
    ['guns 2', () => { const g = window.__game, H = window.H; for (const id of ['dmr', 'lmg']) { H.what = id; H.me(); g.weapons.setLoadout({ primary: id, secondary: 'revolver' }); H.go(1.2); H.press('fire', 0.6); H.press('ads', 0.6) } H.what = 'revolver'; H.press('weapon2', 0.1); H.go(1); H.press('fire', 0.2); H.go(0.5) }],
    ['specials', () => { const g = window.__game, H = window.H; for (const id of ['snowball', 'firework', 'sniper']) { H.what = 'special ' + id; H.me(); g.weapons.giveSpecial(id); H.go(1.8); H.press('fire', 0.3); H.go(1.5) } }],
    ['hands', () => { const g = window.__game, H = window.H; H.what = 'grenade'; H.me(); H.press('grenade', 0.3); H.go(3.5); H.what = 'knife'; H.press('melee', 0.1); H.go(1); H.what = 'crouch, run'; H.press('crouch', 0.5); g.input.set('sprint', true); H.press('forward', 1.5); g.input.set('sprint', false) }],
    ['streaks', () => { const g = window.__game, H = window.H; for (const [k, id] of [['streak1', 'uav'], ['streak2', 'airstrike'], ['streak3', 'broadside']]) { H.what = id; H.me(); for (const s of g.match.streaks) s.ready = s.id === id; H.press(k, 0.1); H.go(1); H.press('fire', 0.1); H.go(4) } }],
    ['drop and storm', () => { const g = window.__game, H = window.H; H.what = 'supply drop'; H.me(); const d = g.match.drops; (d?.call || d?.begin || d?.start || (() => {})).call(d); H.go(8); H.what = 'storm'; g.match.storm?.begin(); H.go(6) }],
    ['death', () => { const g = window.__game, H = window.H; H.what = 'death and back'; H.me(); g.player.actor.protectedUntil = 0; g.params.god = false; g.combat.damage(g.player.actor, 500, { attacker: g.actors.list.find((a) => a.team !== g.player.actor.team), weaponId: 'ar', part: 'torso', distance: 10 }); H.go(6); g.params.god = true }],
    ['a walk', () => { const g = window.__game, H = window.H; for (const [x, y, z] of [[4.2, 3.8, 31], [-43, 1.6, 8.6], [0, 8, -20], [40, 2, 0], [20, 2, -30]]) for (let k = 0; k < 8; k++) { H.what = `look from ${x} ${z}`; const a = g.player.actor; a.position.set(x, y, z); a.yaw = k * Math.PI / 4; g.player.yaw = a.yaw; H.go(1 / 15) } }]]
  const PART = { guns: ['guns 1', 'guns 2', 'specials'], rest: ['hands', 'streaks', 'drop and storm', 'death'], walk: ['a walk'] }[process.env.PART]
  let where = ''; const c = await page.createCDPSession(); c.on('Debugger.paused', (e) => { console.log('FAIL', `the game hangs in "${where}":`, e.callFrames.slice(0, 10).map((f) => `${f.functionName || '?'} ${f.url.split('/').slice(-2).join('/').split('?')[0]}:${f.location.lineNumber + 1}`).join(' < ')); process.exit(1) }); await c.send('Debugger.enable') // must be on before a loop begins
  for (const [n, f] of T.filter(([n]) => !PART || PART.includes(n))) {
    const stuck = setTimeout(async () => { // a step takes a few seconds; after 45 the page hangs: say where
      where = n; await c.send('Debugger.pause')
    }, 45000)
    try { await run(f) } catch (e) { console.log('could not do', n, String(e.message).split('\n')[0]) } clearTimeout(stuck)
  }
  const out = await run(() => window.H.out); for (const o of out) console.log(JSON.stringify(o))
  const s = out.reduce((n, o) => n + o.shaders.length, 0); console.log(s ? 'FAIL' : 'PASS', `no new shader in a match: ${s} (in the lobby ${lobby} slow pictures)`); const big = out.filter((o) => o.picturesMB > 1.5 || o.shapesMB > 6); console.log(big.length ? 'FAIL' : 'PASS', `no big picture or shape in a match: ${big.length}`); if (s || big.length) process.exitCode = 1
}
