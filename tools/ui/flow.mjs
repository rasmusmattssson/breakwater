// The whole flow in real time with real clicks and keys. No test shortcuts in the address.
//   PART=menu|pause|fight|loose node tools/shot.mjs --port 5222 --query "only=ui,match" --script tools/ui/flow.mjs
// The parts do not depend on each other; tools/ui/all.sh runs them side by side.
const clock = (s) => new Promise((r) => setTimeout(r, s * 1000))
export default async ({ page, run }) => {
  let bad = 0
  page.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('ERROR IN PAGE', m.text()) } })
  page.on('pageerror', () => bad++)
  const ok = (name, v, extra = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', name, extra) }
  const g = (expr) => run((e) => eval(`(()=>{const g=window.__game,m=g.match,a=g.player.actor,i=g.input;return ${e}})()`), expr)
  // Waits for the clock and for the game: on a busy computer 150 ms can pass without a single frame, and a
  // slow frame counts as 50 ms at most. Gives up on the game after 8 s, so a frozen page still fails.
  const wait = (s) => Promise.all([clock(s), run((s) => new Promise((done) => {
    const g = window.__game, t0 = performance.now(), f0 = g?.time.frame, u0 = window.__drawn
    const look = () => { if (u0 === undefined || (window.__drawn - u0 >= s - 0.02 && g.time.frame - f0 >= 3) || performance.now() - t0 > 8000) done(); else setTimeout(look, 10) }
    look()
  }), s)])
  const until = async (expr, s = 6) => { for (let t = 0; t < s; t += 0.05) { if (await g(expr)) return true; await wait(0.05) } return false }
  const why = () => run(() => { const g = window.__game; return JSON.stringify({ now: Math.round(performance.now() - window.__esc), fps: Math.round(g.fps), frames: g.time.frame, screen: g.ui.screen, state: g.match.state, countdown: g.match.countdown, locked: g.input.locked, loose: g.input.loose, alive: g.player.actor.alive, streaks: g.match.streaks.map((s) => s.ready), ev: window.__ev.slice(-26) }) })
  const button = async (text) => {
    const p = await run((t) => { const b = [...document.querySelectorAll('.ui button')].find((b) => b.offsetParent && b.textContent.includes(t)); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }, text)
    if (!p) { ok(`button "${text}" is there`, false, await why()); return }
    await page.mouse.click(...p)
  }
  const seen = (sel) => run((s) => { const e = document.querySelector('.ui ' + s); return !!e && !!e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.01 }, sel)
  // a browser that refuses the mouse for 1.25 s after Escape, like the real one (the headless one does not)
  const strict = () => run(() => {
    // Vite covers every page with its error panel when any file is broken. It would take the clicks.
    const clear = () => document.querySelectorAll('vite-error-overlay').forEach((e) => e.remove())
    clear(); new MutationObserver(clear).observe(document.body, { childList: true })
    window.__ev = []; window.__t0 = performance.now(); const say = (t) => window.__ev.push(`${Math.round(performance.now() - window.__esc)}ms ${t}`)
    for (const n of ['mousedown', 'mouseup', 'click']) addEventListener(n, (e) => say(`${n} ${e.target.className || e.target.id || e.target.tagName}`), true)
    for (const n of ['keydown', 'keyup']) addEventListener(n, (e) => say(`${n} ${e.code}${e.repeat ? ' repeat' : ''} active ${window.__game.input.active}`))
    addEventListener('blur', () => say('window blur'))
    { const u = window.__game.ui, f = u.update; window.__drawn = 0; u.update = (dt) => { window.__drawn += dt; f(dt) } }
    { const m = window.__game.match, i = window.__game.input; let v = m.targeting; Object.defineProperty(m, 'targeting', { configurable: true, get: () => v, set(x) { if (!!x !== !!v) say(`${x ? 'map opens' : 'map closes'} frame ${window.__game.time.frame} ads ${i.pressed('ads')} streak2 ${i.pressed('streak2')} fire ${i.pressed('fire')} ${x ? '' : new Error().stack.split('\n').slice(2, 4).map((l) => l.trim().replace(/http:..localhost:\d+/, '')).join(' < ')}`); v = x } }) }
    window.__game.events.on('announce', (d) => say('announce ' + d.text)); window.__game.events.on('kill', (d) => say(`kill ${d.victim.name} by ${d.attacker?.name} with ${d.weaponId}`)); window.__game.events.on('spawn', (d) => { if (d.actor.isPlayer) say('player spawns') })
    for (const n of ['match:state', 'input:lock', 'input:unlock']) window.__game.events.on(n, (d) => say(`${n} ${d?.state || ''}`))
    const real = HTMLCanvasElement.prototype.requestPointerLock; window.__esc = -1e9; window.__no = false; window.__refused = 0
    HTMLCanvasElement.prototype.requestPointerLock = function (o) { if (window.__no || performance.now() - window.__esc < 1250) { window.__refused++; return Promise.reject(new DOMException('refused', 'SecurityError')) } return real.call(this, o) }
  })
  const escape = async () => { await run(() => { window.__esc = performance.now(); document.exitPointerLock() }); await wait(0.15) }
  const kill = (n = 1) => run((n) => { const g = window.__game, P = g.player.actor; for (let i = 0; i < n; i++) { const e = g.actors.list.find((a) => a.team === 'red' && a.alive); if (!e) return; e.protectedUntil = 0; g.combat.damage(e, 500, { attacker: P, weaponId: 'ar', distance: 10 }) } }, n)
  const die = () => run(() => { const g = window.__game, P = g.player.actor; P.protectedUntil = 0; g.combat.damage(P, 500, { attacker: g.actors.list.find((a) => a.team === 'red'), weaponId: 'ar', dir: new g.THREE.Vector3(0, 0, 1) }) })
  const calm = () => run(() => { window.__game.ai.update = () => {} })
  await strict(); await calm()
  // the parts after the menu test Team Deathmatch, where a kill is a point; Hold has its own test in tools/hold/play.mjs
  const into = async () => { await button('Match'); await button('Team Deathmatch'); await button('Play'); await until('m.state==="playing"', 12); await calm() }
  const parts = {
    async menu() {
      ok('starts in the menu', await seen('.shell') && await g('m.state==="menu" && !i.active') && await run(() => window.__game.ui.screen === 'menu'))
      await button('Class'); await button('Runner'); ok('class picked', await g('g.loadout.primary==="smg"'))
      await button('Settings')
      const track = await run(() => { const r = document.querySelectorAll('.page.settings input')[0].getBoundingClientRect(); return [r.left, r.top + r.height / 2, r.width] })
      await page.mouse.move(track[0] + 30, track[1]); await page.mouse.down(); await page.mouse.move(track[0] + track[2] * 0.5, track[1], { steps: 6 }); await page.mouse.up(); await wait(0.3)
      ok('sensitivity slider works', await g('Math.abs(g.settings.sensitivity-2.1)<0.1'), await g('g.settings.sensitivity'))
      await button('Inverted'); await button('Low'); await wait(0.2); ok('look and quality', await g('g.settings.invertY===true && g.settings.quality==="low" && g.post.aoEnabled===false'))
      await button('Normal'); await button('High'); await button('Match'); await button('Team Deathmatch'); await button('50'); await button('Nice'); await wait(0.15)
      ok('saved', await run(() => { const s = JSON.parse(localStorage.getItem('breakwater.v1')); return s.primary === 'smg' && s.mode === 'tdm' && s.limits.tdm.scoreLimit === 50 && s.limits.hold.scoreLimit === 200 && s.difficulty === 'recruit' && s.quality === 'high' || JSON.stringify(s) }) === true)

      await button('Play'); await until('m.state==="countdown"', 8); await wait(0.2) // a loading bar may come first
      ok('play: countdown with the mouse taken', await g('m.state==="countdown" && i.locked && !i.loose && !g.paused') && !(await seen('.shell')) && await seen('.count'))
      const yaw = await g('a.yaw'); await page.mouse.move(900, 460); await page.mouse.move(960, 460); await wait(0.1); ok('can look around in the countdown', yaw !== await g('a.yaw'))
      ok('match begins', await until('m.state==="playing"', 4)); await calm()
      ok('chosen class and match rules', await g('g.weapons.current.id==="smg" && m.modeId==="tdm" && m.scoreLimit===50 && g.actors.list.length===16 && g.actors.list[1].damageScale===0.55'))
      const pos = await g('a.position.toArray()'); await page.keyboard.down('KeyW'); await wait(0.6); await page.keyboard.up('KeyW'); const pos2 = await g('a.position.toArray()'); ok('W walks', Math.hypot(pos[0] - pos2[0], pos[2] - pos2[2]) > 1)
      await page.mouse.down(); await wait(0.3); await page.mouse.up(); ok('click fires, ammo counts down', await g('m.stats.shots>1 && g.weapons.current.mag<32') && await run(() => document.querySelector('.ammo .mag').textContent === String(window.__game.weapons.current.mag)))
      await page.keyboard.down('Tab'); await wait(0.15); ok('Tab shows the scoreboard', await seen('.board')); await page.keyboard.up('Tab'); await wait(0.1); ok('and hides it', !(await seen('.board')))

      await page.reload(); await page.waitForFunction('window.__ready'); ok('settings survive a reload', await g('g.loadout.primary==="smg" && g.ui.choice.mode==="tdm" && g.ui.choice.limits.tdm.scoreLimit===50 && Math.abs(g.settings.sensitivity-2.1)<0.1'))
    },
    async pause() {
      await into()
      await run(() => window.__game.match.setClass('smg')); await die(); await until('m.canRespawn', 8); await page.keyboard.press('KeyF'); await until('a.alive', 3)
      // pause, and an impatient resume
      await escape(); const t = await g('m.timeLeft'); await wait(0.1); ok('Escape pauses', await seen('.shell') && await g('g.paused && m.state==="playing"') && t === await g('m.timeLeft'))
      await run(() => { window.__f0 = window.__game.time.frame }); await button('Resume'); await wait(0.2); { const r = await run(() => { const g = window.__game; return { paused: g.paused, loose: g.input.loose, text: document.querySelector('.go').textContent, refused: window.__refused, frames: g.time.frame - window.__f0, sinceEscape: Math.round(performance.now() - window.__esc) } }); ok('early resume waits calmly', !r.loose && r.refused === 0 && (r.sinceEscape > 1400 || (r.paused && r.text === 'Resuming')), JSON.stringify(r)) }
      ok('then takes the mouse', await until('!g.paused && i.locked && !i.loose', 2.5)); ok('no refused request', await run(() => window.__refused === 0))
      await escape(); await wait(1.4); await button('Breacher'); ok('class change waits for the next spawn', await g('g.weapons.current.id==="smg" && m.nextLoadout.primary==="shotgun"'), await g('JSON.stringify({ gun: g.weapons.current.id, next: m.nextLoadout, now: g.loadout, alive: a.alive, paused: g.paused, screen: g.ui.screen, since: Math.round(performance.now()-window.__esc) })')); await button('Resume'); await wait(0.2); ok('late resume is instant', await g('!g.paused && i.locked'))

      await escape(); await button('Quit match'); await button('Quit?'); await wait(0.2); ok('quit goes to the menu', await g('m.state==="menu" && !g.paused && g.actors.list.length===1') && await seen('.shell'))
      await button('Play'); { const r = await g('({ state: m.state, since: Math.round(performance.now()-window.__esc) })'); ok('Play right after Escape also waits', r.state === 'menu' || r.since > 1400, JSON.stringify(r)) }; ok('and then starts', await until('m.state==="countdown" && i.locked', 3)); await escape(); ok('pause works in the countdown', await g('g.paused && m.state==="countdown"')); await wait(1.3); await button('Resume'); await until('m.state==="playing"', 4); await calm()
    },
    async fight() {
      await into()
      // death, class change with keys, early respawn
      await die(); await wait(0.8); ok('death screen', await seen('.death') && await run(() => { const t = document.querySelector('.death').textContent; return t.includes('Killed by') && t.includes(window.__game.actors.list.find((a) => a.team === 'red').name) }), await run(() => document.querySelector('.death .by').textContent))
      await page.keyboard.press('Digit4'); await wait(0.1); ok('4 picks the marksman while dead', await g('m.nextLoadout.primary==="sniper"') && await run(() => document.querySelectorAll('.death .opt')[3].classList.contains('on')))
      await until('m.canRespawn', 8); const f0 = await g('g.time.frame'); await page.keyboard.press('KeyF'); await until(`g.time.frame>=${f0 + 3}`, 5); ok('F respawns with the new class', await g('a.alive && g.weapons.current.id==="sniper"') && !(await seen('.death')))

      // streaks by key
      await kill(5); await wait(0.2); ok('five kills light two tiles', await run(() => document.querySelectorAll('.tile.ready').length === 2)); ok('score on screen matches', await run(() => document.querySelector('.score .blue .n').textContent === String(window.__game.match.scores.blue)), await g('m.scores.blue'))
      await page.keyboard.press('Digit3'); const t3 = Date.now(), up = await until('m.uavUntil.blue>g.time.now && !document.querySelector(".radar").classList.contains("off")', 2); ok('3 sends up the Guiding Star', up, `after ${Date.now() - t3} ms, ${await g('Math.round(g.fps)')} fps, left ${await g('(m.uavUntil.blue-g.time.now).toFixed(1)')}, ready ${await g('m.streaks[0].ready')}`)
      const f4 = await g('g.time.frame'); await page.keyboard.press('Digit4'); await wait(0.15)
      { const early = await g('[!!m.targeting, g.time.frame]'); await until(`g.time.frame>=${early[1] + 3}`, 5); const open = await seen('.tac') && await g('!!m.targeting'); ok('4 opens the map', open, `${early[1] - f4} frames in 150 ms, open then: ${early[0]}` + (open ? '' : await why())) }
      const c0 = await g('[m.targeting.x,m.targeting.z,a.yaw]'), shots = await g('m.stats.shots'); await page.mouse.move(700, 400); await page.mouse.move(760, 430); await wait(0.1); const c1 = await g('[m.targeting.x,m.targeting.z,a.yaw]'); ok('mouse moves the target, not the view', (c0[0] !== c1[0] || c0[1] !== c1[1]) && c0[2] === c1[2])
      await page.mouse.down(); await wait(0.06); await page.mouse.up(); await wait(0.1); ok('click sends the sleigh, gun stays silent', await g('!m.targeting && m.bombs.length===7') && shots === await g('m.stats.shots'))

      // end, play again, quit
      await run(() => { window.__game.match.scores.blue = 74 }); await until('g.actors.list.some(x=>x.team==="red"&&x.alive)', 5); await kill(1); await wait(0.6); ok('last kill ends the match', await g('m.state==="ended" && m.winner==="blue"') && await seen('.end .word'))
      ok('end sheet with a free mouse', await until('g.ui.screen==="end" && !i.active', 5)); await wait(0.4); ok('own numbers shown', await run(() => document.querySelector('.own').textContent.includes('Accuracy') && document.querySelectorAll('.won .m').length > 1))
      await button('Play again'); await wait(0.4); ok('plays again without a reload', await g('m.state==="countdown" && m.scores.blue===0 && a.kills===0 && i.locked && !i.loose && g.actors.list.length===16') && !(await seen('.end')))
    },
    async loose() {
      await into()
      // a page that may not lock the mouse at all
      await escape(); await run(() => { window.__no = true }); await wait(1.4); await button('Resume'); await wait(0.3); ok('no lock allowed: plays with the loose mouse', await g('!g.paused && i.loose'))
      await page.keyboard.press('Escape'); await wait(0.15); ok('Escape still pauses', await g('g.paused') && await seen('.shell'))
      await button('Resume'); await wait(0.3); await run(() => { window.__no = false; window.__esc = -1e9 }); await page.mouse.click(700, 450); await wait(0.3); ok('a click gets the lock back when allowed', await g('i.locked && !i.loose && !g.paused'))
    },
  }
  for (const p of process.env.PART ? [process.env.PART] : Object.keys(parts)) { if (process.env.PART === undefined && p !== 'menu') { await page.reload(); await page.waitForFunction('window.__ready'); await strict(); await calm() } await parts[p]() }
  console.log(bad ? `${bad} PROBLEMS` : 'ALL GOOD')
}
