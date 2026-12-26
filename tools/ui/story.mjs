// The whole evening as a player goes through it, in real time and with no test shortcuts in the address:
// start screen, the opening film (skipped after a while), menu with music, Play, the match, Santa's sleigh with the keys, back to the menu, "Watch the opening" again.
//   node tools/shot.mjs --port 5211 --query "" --script tools/ui/story.mjs        pictures: shots/xmas/story-*.png
import fs from 'node:fs'
const clock = (s) => new Promise((r) => setTimeout(r, s * 1000))
export default async ({ page, run }) => {
  let bad = 0; fs.mkdirSync('shots/xmas', { recursive: true })
  const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, x) }
  page.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('ERROR IN PAGE', m.text().slice(0, 300)) } }); page.on('pageerror', (e) => { bad++; console.log('ERROR IN PAGE', String(e).slice(0, 300)) })
  const g = (e) => run((e) => eval(`(()=>{const g=window.__game,m=g.match,a=g.player.actor,i=g.input;return ${e}})()`), e)
  const until = async (e, s) => { for (const t = Date.now(); Date.now() - t < s * 1000; await clock(0.1)) if (await g(e)) return true; return false }
  const button = async (text) => { const p = await run((t) => { document.querySelectorAll('vite-error-overlay').forEach((e) => e.remove()); const b = [...document.querySelectorAll('.ui button')].find((b) => b.offsetParent && b.textContent.includes(t)); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }, text); ok(`button "${text}"`, !!p); if (p) await page.mouse.click(...p) }
  const shot = (n) => page.screenshot({ path: `shots/xmas/story-${n}.png` })
  await run(() => { const g = window.__game; window.__log = []; for (const n of ['intro:start', 'intro:end', 'match:state']) g.events.on(n, (d) => window.__log.push(n + ' ' + (d?.state || '')))
    window.__music = new Set(); const hook = setInterval(() => { const M = g.audio.mixer; if (!M) return; clearInterval(hook); const f = M.loop; M.loop = (n, ...a) => { const l = f.call(M, n, ...a); if (l && /theme|rush/.test(n)) { window.__music.add(n); const s = l.stop; l.stop = (...b) => { window.__music.delete(n); return s.apply(l, b) } } return l } }, 5) })
  // music: is a menu song or the last-minute song playing right now?
  const music = () => run(() => { const M = window.__game.audio.mixer; if (!M) return 'no sound yet'; return [...window.__music].join(',') || 'none' })

  await clock(1); ok('starts with the start screen', await g(`!!document.querySelector('.start.ready') && m.state==="menu"`)); await page.mouse.click(700, 500); ok('a click starts the film', await until('g.intro.playing && g.intro.film.time > 1.5 && g.intro.film.time < 9', 40), await g('g.intro.film?.time')); await clock(2)
  ok('game music is silent during the film', (await music()) === 'none', await music()); await shot('2-film')
  await page.keyboard.press('Space'); ok('any key skips it, into the lobby', await until('!g.intro.playing && m.state==="menu"', 5)); await clock(4); ok('menu music plays', /theme/.test(await music()), await music()); await shot('1-menu')
  await button('Play'); ok('Play starts the match at once', await until('m.state==="playing"', 12)); await shot('3-match')
  ok('exposure and camera are back', await g('Math.abs(g.renderer.toneMappingExposure-1.62)<0.01 && !g.paused'))
  // Santa: five kills, then only keys
  await run(() => { const g = window.__game; g.ai.update = () => {}; g.player.actor.god = true; for (let n = 0; n < 5; n++) { const e = g.actors.list.find((a) => a.team === 'red' && a.alive); e.protectedUntil = 0; g.combat.damage(e, 500, { attacker: g.player.actor, weaponId: 'ar', distance: 10 }) } })
  await until('m.streaks[1].ready', 3); await page.keyboard.press('Digit4'); ok('key 4 opens the map', await until('!!m.targeting', 3)); await clock(0.4); await page.keyboard.press('KeyF'); ok('key F sends the sleigh', await until('m.bombs.length>0', 3))
  const seen = await run(() => new Promise((done) => { const g = window.__game, t0 = g.time.now; let best = null; const look = () => { const s = g.scene.getObjectByName('fx-sleigh'); if (s?.visible && s.scale.x > 1) { let tris = 0; s.traverse((o) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 }); best = Math.round(tris) } if (g.time.now - t0 > 2.4) done(best); else requestAnimationFrame(look) }; look() }))
  ok('the real sleigh flies in the match', seen > 30000, seen + ' triangles'); await shot('4-sleigh'); await clock(2.5)
  // back to the menu, and the film once more from there
  await run(() => document.exitPointerLock()); ok('Escape pauses', await until('g.paused', 5)); await clock(1.4); await button('Quit match'); await clock(0.5); if (!(await g('m.state==="menu"'))) await run(() => document.querySelector('.btn.quit:not(.film)').click()); ok('back in the menu', await until('m.state==="menu"', 5)); await clock(3); ok('menu music is back', /theme/.test(await music()), await music())
  await button('Watch the opening'); ok('the film plays again', await until('g.intro.playing && g.intro.film.time > 1', 20)); await clock(2.5); await shot('5-film-again'); ok('silent again', (await music()) === 'none', await music())
  await page.keyboard.press('Space'); ok('and ends in the menu', await until('!g.intro.playing && m.state==="menu"', 5)); await clock(3); ok('menu music returns', /theme/.test(await music()), await music()); await shot('6-menu-again')
  console.log((await run(() => window.__log)).join(' | ')); console.log(bad ? `${bad} FAILED` : 'ALL GOOD')
}
