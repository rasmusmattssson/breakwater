// Pictures of the opening film.
//   node tools/shot.mjs --port 5216 --query "manual=1&intro=0" --script tools/intro/frames.mjs
//   EVERY=1            one picture a second of the whole film (default), saved as one sheet
//   FROM=14.5 TO=17 N=16 COLS=4   closely spaced pictures, to judge motion
//   SHOT=hit N=12      the same for one shot     AT=3.2,8.1   single pictures at full size     OUT=name
import fs from 'node:fs'
import { sheet } from './sheet.mjs'
import { START, SHOTS, LENGTH } from '../../src/intro/timing.js'
const env = process.env, out = (n) => `shots/intro/${env.OUT || n}.png`
export default async ({ page, run }) => {
  await run(async () => { const g = window.__game; g.input.virtual = true; document.getElementById('ui').style.visibility = 'hidden'; const p = g.intro.prepare(); await p; g.intro.play(); await new Promise((r) => setTimeout(r, 50)); window.__f = g.intro.film; window.__go = (t, hint) => { const f = g.intro.film; const a = Math.max(0.001, t - 1 / 60); if (a < f.time || a - f.time > 1.2) f.seek(a); else f.update(a - f.time); g.intro.showHands = f.S.hands; f.post.render(1 / 60); f.update(t - f.time); g.intro.showHands = f.S.hands; g.intro.over.update(t, f.post.rect, !!hint); g.renderer.info.reset(); f.post.render(1 / 60); const i = g.renderer.info; return [i.render.calls, i.render.triangles, i.memory.geometries, i.memory.textures] } })
  const show = async (t) => run((x) => window.__go(x), Math.min(t, LENGTH - 0.02)); fs.mkdirSync('shots/intro', { recursive: true })
  if (env.AT) { for (const a of env.AT.split(',')) { const s = await show(Number(a)); await page.screenshot({ path: out(`at-${a}`).replace('.png', env.OUT ? `-${a}.png` : '.png') }); console.log(a, 'calls', s[0], 'triangles', s[1]) } return }
  let from = 0, to = LENGTH, n = Math.ceil(LENGTH / (Number(env.EVERY) || 1)), cols = 6, name = 'film-sheet'
  if (env.SHOT) { const d = SHOTS.find((s) => s[0] === env.SHOT)[1]; from = START[env.SHOT]; to = from + d; n = 12; cols = 4; name = `shot-${env.SHOT}` } else if (env.FROM) { from = Number(env.FROM); to = Number(env.TO); n = 16; cols = 4; name = 'motion' }
  n = Number(env.N) || n; cols = Number(env.COLS) || cols; let calls = 0, tri = 0
  await sheet(page, out(name), n, cols, async (i) => { const t = from + (to - from) * (i + (env.SHOT || env.FROM ? 0.02 : 0.5)) / n; const s = await show(t); if (s[1] > 1.5e6 || s[0] > 300) console.log('heavy at', t.toFixed(2), s.join(' ')); calls = Math.max(calls, s[0]); tri = Math.max(tri, s[1]) }, { w: Number(env.W) || 480 }); console.log('most calls', calls, 'most triangles', tri)
}
