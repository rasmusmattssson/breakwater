// A real match with bots that carry the two new guns: who fires what, who is killed by what, what a frame costs. The lines that src/ai/config.js
// does not have yet are added on the way to the page.
//   node tools/shot.mjs --port 5223 --size 1600x900 --query "auto=1&manual=1&bots=15&seed=7&god=1&intro=0" --script tools/weapons/bots.mjs
import fs from 'node:fs'
const src = fs.readFileSync(new URL('./bot-lines.mjs', import.meta.url), 'utf8'), lines = src.slice(src.indexOf('export const LINES'), src.indexOf('for (const k in LINES)')).replace('export ', '')
export default async ({ page, run, shot }) => {
  await page.setRequestInterception(true)
  page.on('request', async (r) => {
    if (!/\/src\/ai\/config\.js/.test(r.url())) return r.continue()
    const body = await (await fetch(r.url())).text(); r.respond({ status: 200, contentType: 'text/javascript', body: `${body}\n${lines}\nfor (const k in LINES) PROFILE[k] ??= LINES[k]\n` })
  })
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction('window.__ready || window.__error', { timeout: 60000 })
  await run(() => { const g = window.__game, s = (window.S = { shots: {}, kills: {}, reload: {}, calls: 0, tris: 0, carried: g.actors.list.filter((a) => a.isBot).map((a) => a.weaponId).join(' ') }), n = (o, k) => (o[k] = (o[k] || 0) + 1)
    g.events.on('shot', (e) => { if (e.shooter?.isBot) n(s.shots, e.weaponId) }); g.events.on('kill', (e) => { if (e.attacker?.isBot) n(s.kills, e.weaponId) }); g.events.on('reload', (e) => { if (e.phase === 'end' && e.actor.isBot) n(s.reload, e.actor.weaponId) }); g.match.scoreLimit = 9999 })
  const t = Date.now(); for (let i = 0; i < 30 && Date.now() - t < 38000; i++) await run(() => { const g = window.__game, s = window.S, r = g.post.render; g.post.render = () => {}; g.step(1.9); g.post.render = r; g.step(1 / 60); const i = g.renderer.info.render; if (i.calls > s.calls) s.calls = i.calls; if (i.triangles > s.tris) s.tris = i.triangles; s.time = 600 - g.match.timeLeft })
  await shot('weapons/bots-match'); console.log(JSON.stringify(await run(() => window.S), null, 1))
}
