// Your own mix with nothing but the keyboard, in real time: choose, play, die, change, come back tomorrow.
//   node tools/shot.mjs --port 5223 --query "intro=0&seed=7&bots=4" --script tools/weapons/mix-flow.mjs
export default async ({ page, run }) => {
  const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), key = async (k, n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.press(k); await wait(0.05) } }
  let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : i) }
  const g = (e) => run((e) => { const g = window.__game, m = g.match, a = g.player.actor, w = g.weapons; return eval(`(${e})`) }, e), until = async (e, s = 8) => { for (let t = 0; t < s; t += 0.1) { if (await g(e)) return true; await wait(0.1) } return false }
  const at = () => run(() => document.activeElement?.textContent?.trim().slice(0, 40) || document.activeElement?.className)
  /** Walk with the arrows until the focus is on a button with this text. */
  const goto = async (text, keys) => { for (const k of keys) { if ((await at()).includes(text)) return true; await key(k) } return (await at()).includes(text) }
  await wait(1)
  await key('ArrowDown'); ok('an arrow key takes hold of the menu', (await at()).includes('Match'), await at())
  await goto('Class', ['ArrowDown']); await key('Enter')
  ok('arrows reach the own mix', await goto('Put it together', ['ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight']), await at()); await key('Enter')
  ok('the page opens', await run(() => !!document.querySelector('.page.mix:not(.off)')))
  await key('ArrowDown'); ok('and the arrows work in it', await run(() => !!document.activeElement.closest('.page.mix')), await at())
  const pick = async (label, text) => { const ks = ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown']; for (const k of ks) { if (await run((l) => document.activeElement.closest('.part')?.firstChild.textContent === l, label)) break; await key(k) } for (const k of ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight']) { if ((await at()).includes(text)) break; await key(k) } const hit = (await at()).includes(text); await key('Enter'); return hit }
  ok('sight by arrows', await pick('Sight', '4x scope'), await at()); ok('muzzle by arrows', await pick('Muzzle', 'Silencer'), await at()); ok('magazine by arrows', await pick('Magazine', '45'), await at())
  ok('the choice is carried at once in the menu', await g('g.loadout.own && w.stats.mag===45 && w.stats.quiet && w.stats.fit.sight==="scope4" && w.current.mag===45'), await g('JSON.stringify([g.loadout,w.current])'))
  await key('Escape'); ok('Escape goes back to the classes', await run(() => !!document.querySelector('.page.class:not(.off)'))); await key('Escape')
  await run(() => document.querySelector('.go').focus()); await key('Enter'); ok('the match starts with it', await until('m.state==="playing" && a.alive && w.current.id==="ar" && w.current.mag===45'))
  await run(() => { const g = window.__game; g.ai.update = () => {}; g.params.god = false }); const die = () => run(() => { const g = window.__game, a = g.player.actor; a.protectedUntil = 0; g.combat.damage(a, 999, { weaponId: 'ar' }) })
  await die(); await wait(0.7); await run(() => window.__game.events.emit('input:unlock')); await wait(0.3); ok('pause while dead', await g('g.ui.screen==="pause"'), await g('g.ui.screen'))
  await run(() => [...document.querySelectorAll('.yours .btn')][0].focus()); await key('Enter'); await run(() => [...document.querySelectorAll('.pick')].find((b) => b.textContent.includes('Wasp')).focus()); await key('Enter')
  ok('waits for the next spawn', await g('m.nextLoadout?.primary==="smg" && g.loadout.primary==="ar"')); await wait(1.5); await run(() => document.querySelector('.go').focus()); await key('Enter')
  ok('and comes with it', await until('!g.paused && a.alive && w.current.id==="smg" && g.loadout.own', 9), await g('JSON.stringify([g.paused,a.alive,w.current.id])'))
  await die(); await wait(0.8); await key('Digit1'); ok('1 on the death screen takes the ready-made class', await g('m.nextLoadout?.own===false && m.nextLoadout.primary==="ar"')); await until('a.alive'); ok('with standard parts', await g('w.stats.mag===30 && !w.stats.quiet && !g.loadout.own'))
  const fresh = async () => { await page.reload({ waitUntil: 'load' }); await page.waitForFunction('window.__ready'); await wait(0.8) }
  await fresh(); ok('next time: the class that was in use', await g('!g.loadout.own && g.loadout.primary==="ar"'))
  await run(() => [...document.querySelectorAll('.nav button')].find((b) => b.textContent === 'Class').click()); await run(() => document.querySelector('.yours .card').click())
  ok('the mix is still there', await g('g.loadout.own && g.loadout.primary==="smg"')); await fresh()
  ok('next time: the mix that was in use, every gun with its own parts', await g('g.loadout.own && g.loadout.primary==="smg"') && await run(() => JSON.parse(localStorage.getItem('breakwater.mix.v1')).mix.parts.ar.sight === 'scope4'))
  console.log(bad ? `${bad} FAILED` : 'ALL GOOD')
}
