// From launch to match as a player does it: start screen, film, lobby, the film once more from its button, Play.
//   PART=wait|fast|click node tools/shot.mjs --port 5204 --query "seed=7" --script tools/core/launch.mjs     wait: the film is ready before the key; fast: key at once; click: trackpad, film runs to its end
import fs from 'node:fs'
const part = process.env.PART || 'wait', sleep = (s) => new Promise((r) => setTimeout(r, s * 1000))
export default async ({ page, run }) => {
  fs.mkdirSync('shots/launch', { recursive: true }); const ok = (n, v, x = '') => { if (!v) process.exitCode = 1; console.log(v ? 'PASS' : 'FAIL', n, x) }
  const g = (e) => run((e) => eval(`(()=>{const g=window.__game,m=g.match;return ${e}})()`), e), until = async (e, s) => { for (const t = Date.now(); Date.now() - t < s * 1000; await sleep(0.08)) if (await g(e)) return ((Date.now() - t) / 1000).toFixed(1) + ' s'; return null }
  const shot = (n) => page.screenshot({ path: `shots/launch/${part}-${n}.png` }), seen = `getComputedStyle(document.getElementById('ui')).visibility==='visible' && !!document.querySelector('.shell:not(.off) .go')?.offsetParent`
  const button = async (t) => { const p = await run((t) => { const b = [...document.querySelectorAll('.ui button')].find((b) => b.offsetParent && b.textContent.trim().startsWith(t)); if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.bottom <= innerHeight] }, t); if (p) await page.mouse.click(p[0], p[1]); return p }
  const press = () => (part === 'click' ? page.mouse.click(900, 500) : page.keyboard.press('Space'))
  ok('start screen first, no lobby yet', await g(`!!document.querySelector('.start.ready') && !(${seen}) && !g.intro.playing`)); if (part !== 'fast') { await sleep(1.6); await shot('1-start'); await until('g.intro.film?.built', 25); await sleep(1) }
  if (part === 'wait') { await page.keyboard.press('Escape'); await sleep(0.3); ok('Escape does not count as the key', await g('!g.intro.playing')) }
  await press(); if (part === 'fast') { await sleep(0.25); await shot('1-loading') }
  ok('the film starts after the press', await until('g.intro.playing && g.intro.film.time > 0.2 && g.intro.film.time < 5', 30), await g(`'at ' + g.intro.film.time?.toFixed(1) + ' s'`)); ok('sound is on', await g(`g.audio.stats().state === 'running'`)); ok('no start screen, lobby or pointer over the film', await g(`document.querySelector('.start')?.hidden !== false && !(${seen}) && getComputedStyle(document.body).cursor==='none'`)); await sleep(1.5); await shot('2-film')
  if (part === 'click') { await run(() => window.__game.intro.film.seek(43.2)); ok('the film runs to its end', await until('!g.intro.playing', 8)) } else { await page.keyboard.press('Space'); ok('a key skips it', await until('!g.intro.playing', 3)) }
  ok('then the lobby, not a match', await until(`m.state==='menu' && (${seen})`, 3)); ok('the start screen is gone', await until(`!document.querySelector('.start') && !document.body.classList.contains('film')`, 2)); await sleep(1); await shot('3-lobby')
  const b = await button('Watch the opening film'); ok('the button is in the lobby and fits on the screen', b?.[2]); ok('it plays the film again', await until('g.intro.playing && g.intro.film.time > 0.2 && g.intro.film.time < 5', 10)); await sleep(1); await page.keyboard.press('Space'); ok('and comes back to the lobby', await until(`!g.intro.playing && m.state==='menu' && (${seen})`, 3))
  await sleep(0.4); await button('Play'); ok('Play starts the match, no film', await until(`m.state==='playing' || m.state==='countdown'`, 8)); await sleep(0.5); ok('still no film', await g('!g.intro.playing')); await shot('4-match')
}
