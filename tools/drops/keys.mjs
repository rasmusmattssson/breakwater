// A present opened the way a player does it, by keys: walk up, hold X, get the gun, fire it empty, own gun back. Then: letting go, firing, dying and the end of the match while opening.
//   node tools/shot.mjs --port 5226 --query "auto=1&manual=1&bots=0&seed=7" --script tools/drops/keys.mjs        PICS=1 saves pictures
const pics = !!process.env.PICS
export default async ({ run, step, shot, page }) => {
  let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? 'PASS' : 'FAIL'} ${n} ${x}`) }
  const get = (f, a) => run(f, a), K = { interact: 'KeyX', fire: 'AltLeft' }, key = (n, on) => (on ? page.keyboard.down(K[n]) : page.keyboard.up(K[n]))
  await step(0.6)
  const land = async (at, gun) => { await get(([at, gun]) => { const g = window.__game; g.match.drops.begin({ at, weaponId: gun }); const d = g.match.drops.live, a = g.player.actor; d.startAt -= 16.9; d.chuteAt -= 16.9; d.landAt -= 16.9; a.position.set(d.ground.x + 1.5, d.ground.y, d.ground.z); a.velocity.set(0, 0, 0); a.yaw = Math.PI / 2; a.pitch = -0.35 }, [at, gun]); await step(0.5) }
  const s = () => get(() => { const g = window.__game, d = g.match.drops.live, w = g.weapons; return { state: d?.state, progress: d?.progress ?? null, opener: d?.opener?.name || null, special: w.special, id: w.current.id, mag: w.current.mag, reserve: w.current.reserve, prompt: [...document.querySelectorAll('.hud .hint:not(.off)')].map((e) => e.textContent.trim()).join('|'), bar: !document.querySelector('.undo').classList.contains('off'), card: document.querySelector('.prize').classList.contains('off') ? '' : document.querySelector('.prize').innerText.replace(/\n/g, ', '), count: g.match.drops.count, busy: g.player.handsBusy } })
  const own = (await s()).id
  await land(0, 'firework'); let q = await s(); ok('landed, and it says what to do', q.state === 'landed' && /Hold to open/.test(q.prompt), q.prompt)
  await key('interact', true); await step(1.2); q = await s(); ok('opening half way', q.progress > 0.35 && q.progress < 0.65 && q.bar && q.busy > 0.6, JSON.stringify([q.progress, q.prompt, q.busy])); if (pics) await shot('drops/k-opening')
  await key('interact', false); await step(0.5); q = await s(); ok('letting go stops it', !q.opener && q.state === 'landed' && !q.bar && q.progress < 0.4, q.progress.toFixed(2))
  await key('interact', true); await step(3); await key('interact', false); q = await s(); ok('got the launcher', q.state === undefined && q.special === 'firework' && /Firework|Midnight/i.test(q.card) && /5 rockets/.test(q.card), q.card); if (pics) await shot('drops/k-card')
  await step(1.4); q = await s(); ok('in the hand, 1 + 4', q.id === 'firework' && q.mag === 1 && q.reserve === 4, `${q.id} ${q.mag}+${q.reserve}`)
  ok('counted for our team', q.count.blue === 1 && q.count.red === 0, JSON.stringify(q.count))
  await land(3, 'snowball'); await key('interact', true); await step(1); await key('fire', true); await step(0.3); q = await s(); ok('firing breaks it off', !q.opener, q.progress?.toFixed(2)); await key('fire', false); await key('interact', false); await step(1)
  await key('interact', true); await step(1); await get(() => { const g = window.__game, a = g.player.actor; g.combat.damage(a, 999, { weaponId: 'fall' }) }); await step(0.4)
  q = await get(() => { const g = window.__game, d = g.match.drops.live; return { alive: g.player.actor.alive, opener: d?.opener?.name || null, state: d?.state, bar: !document.querySelector('.undo').classList.contains('off') } }); ok('dying lets go of it', !q.alive && !q.opener && q.state === 'landed' && !q.bar, JSON.stringify(q)); await key('interact', false)
  await get(() => { const g = window.__game; g.match.timeLeft = 0.01 }); await step(0.5); q = await get(() => { const g = window.__game; return { st: g.match.state, live: !!g.match.drops.live, mark: !document.querySelector('.mark.gift').parentNode.classList.contains('off') } }); ok('the end of the match clears it', !q.live && !q.mark, JSON.stringify(q))
  console.log(bad ? `FAIL ${bad} wrong` : 'PASS all')
}
