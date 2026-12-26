// The lobby and the death screen, reached with real clicks and keys, for pictures at several sizes. PART=lobby|death
//   PART=lobby TAG=-720 node tools/shot.mjs --port 5225 --size 1280x720 --query "intro=0" --script tools/hold/screens.mjs
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000))
export default async ({ page, run }) => {
  const T = process.env.TAG || '', S = async (n) => { await page.screenshot({ path: `shots/hold/${n}${T}.png` }) }
  let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, x) }
  const click = async (t) => { const p = await run((t) => { const b = [...document.querySelectorAll('.ui button')].find((b) => b.offsetParent && b.textContent.includes(t)); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }, t); if (!p) return ok(`button ${t}`, false); await page.mouse.click(...p); await wait(0.25) }
  const until = async (f, s = 12) => { for (let t = 0; t < s; t += 0.1) { if (await run(f)) return true; await wait(0.1) } return false }
  // text that is cut off or runs out of its box, and boxes that leave the screen
  const tidy = async (n) => { const l = await run(() => [...document.querySelectorAll('.ui *')].filter((e) => { if (!e.offsetParent || e.classList.contains('sr') || !e.textContent.trim() || e.children.length > 3) return false; const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1 || e.scrollWidth > e.clientWidth + 3 && getComputedStyle(e).display === 'block' && getComputedStyle(e).whiteSpace === 'nowrap') }).map((e) => `${e.tagName}.${e.className}: ${e.textContent.slice(0, 30)}`).slice(0, 6)); ok(`${n}: nothing cut off or outside`, !l.length, l.join(' | ')) }
  await until(() => __game.ui.screen === 'menu'); await wait(0.6)
  if ((process.env.PART || 'lobby') === 'lobby') {
    ok('Hold is the first choice', await run(() => __game.ui.choice.mode === 'hold')); await click('Match'); await S('lobby-hold'); await tidy('lobby, Hold')
    await click('Team Deathmatch'); await S('lobby-tdm'); await tidy('lobby, Team Deathmatch'); ok('chosen with a click', await run(() => __game.ui.choice.mode === 'tdm'))
    await page.reload(); await page.waitForFunction('window.__ready'); await until(() => __game.ui.screen === 'menu'); ok('remembered after a reload', await run(() => __game.ui.choice.mode === 'tdm'))
  } else {
    if (process.env.MIX) { await click('Class'); await click('Put it together'); await wait(0.3); await S('mix') }
    await click('Play'); ok('the match starts', await until(() => __game.match.state === 'playing', 15))
    await run(() => { const g = __game; g.ai.update = () => {}; g.player.actor.protectedUntil = 0; g.combat.damage(g.player.actor, 500, { attacker: g.actors.list.find((a) => a.team === 'red'), weaponId: 'ar', dir: new g.THREE.Vector3(0, 0, 1) }) }); await wait(1)
    const on = () => run(() => [...document.querySelectorAll('.death .opt')].filter((e) => e.offsetParent).map((e) => +e.classList.contains('on')).join(''))
    ok('the right card is lit', await on() === (process.env.MIX ? '00001' : '1000'), await on())
    await page.keyboard.press('Digit2'); await wait(0.15); ok('2 picks the second class', (await on()).startsWith('01'), await on())
    if (process.env.MIX) { await page.keyboard.press('Digit5'); await wait(0.15); ok('5 picks your own mix', await on() === '00001' && await run(() => !!__game.match.nextLoadout?.own), await on()) }
    await S('death' + (process.env.MIX ? '-mix' : '')); await tidy('death screen')
  }
  console.log(bad ? `${bad} PROBLEMS` : 'ALL GOOD')
}
