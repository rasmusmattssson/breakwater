// The menu pages for classes and your own mix, at one screen size.   PORT=5223 bash tools/ui/sizes.sh tools/weapons/mix-menu.mjs
export default async ({ page, run, step, shot }) => {
  const H = page.viewport().height, wait = (ms) => new Promise((r) => setTimeout(r, ms))
  page.on('pageerror', (e) => console.log('CRASH', e.message))
  const click = (sel, text) => run(([sel, text]) => { const b = [...document.querySelectorAll('.ui ' + sel)].find((b) => b.offsetParent && b.textContent.includes(text)); if (!b) return console.warn('no button', sel, text); b.click() }, [sel, text])
  const pic = async (n) => { await step(1 / 60); await wait(300); await shot(`weapons/menu/${n}-${H}`) }
  const fits = async (n) => { const r = await run(() => { const p = document.querySelector('.panel').getBoundingClientRect(), bad = []; if (p.top < 30 || p.bottom > innerHeight - 6) bad.push(`panel ${p.top.toFixed(0)}..${p.bottom.toFixed(0)} of ${innerHeight}`); for (const e of document.querySelectorAll('.page:not(.off) button,.page:not(.off) span,.page:not(.off) b')) if (e.offsetParent && !e.matches('.card') && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') bad.push(`cut: ${e.textContent.slice(0, 30)}`); return bad }); console.log(r.length ? 'TOO BIG' : 'fits', n, r.join('; ')) }
  await step(0.5); await click('.nav button', 'Class'); await pic('class'); await fits('class')
  await click('.yours .btn', ''); await pic('mix-ar'); await fits('mix')
  await click('.part button', 'Silencer'); await click('.part button', '45'); await click('.part button', 'Red dot'); await pic('mix-ar-parts')
  await click('.pick', 'Longwatch'); await pic('mix-sniper'); await fits('sniper')
  await click('.pick', 'Lodestar'); await pic('mix-dmr'); await fits('dmr')
  await click('.pick', 'Bellringer'); await pic('mix-lmg'); await fits('lmg')
  await click('.pick', 'Dockhand'); await pic('mix-shotgun')
  await click('.side', 'Side arm'); await click('.part button', 'Silencer'); await pic('mix-pistol'); await fits('pistol')
  await click('.pick', 'Krampus'); await pic('mix-revolver'); await fits('revolver')
  await click('.nav button', 'Class'); await pic('class-own'); await fits('class own')
  await click('.nav button', 'Match'); await pic('match-own'); await fits('match own')
}
