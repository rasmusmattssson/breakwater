// One part of the film, drawn frame by frame and sent straight to ffmpeg. Started by tools/intro/export.sh.
//   A=0 B=14.5 FPS=60 OUT=part.mp4      parts begin and end at cuts, where every shot starts from nothing anyway
import { spawn } from 'node:child_process'
import { LENGTH } from '../../src/intro/timing.js'
const env = process.env, fps = Number(env.FPS) || 60, a = Number(env.A) || 0, b = Math.min(LENGTH, Number(env.B) || LENGTH), hold = b >= LENGTH - 1e-6 ? Math.round(1.6 * fps) : 0
export default async ({ page, run }) => {
  await run(async (from) => { const g = window.__game; g.input.virtual = true; document.getElementById('ui').style.visibility = 'hidden'; await g.intro.prepare(); g.intro.play(); await new Promise((r) => setTimeout(r, 60)); const f = g.intro.film; f.start(); if (from > 0) f.seek(from + 1e-5); window.__draw = (dt, black) => { if (black) { document.querySelector('canvas').style.visibility = 'hidden'; document.documentElement.style.background = document.body.style.background = '#000'; g.intro.over.close(); return } if (dt) f.update(dt); g.intro.showHands = f.S.hands; f.post.render(1 / 60); g.intro.over.update(f.time, f.post.rect, false) } }, a)
  const ff = spawn('ffmpeg', ['-nostdin', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', env.CRF || '20', '-maxrate', env.RATE || '20M', '-bufsize', '40M', '-g', String(fps), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', env.OUT], { stdio: ['pipe', 'inherit', 'inherit'] }).on('error', (e) => { console.log('FAILED', e.message) })
  const first = Math.round(a * fps), last = Math.round(b * fps), t0 = Date.now(), send = async (img) => { if (!ff.stdin.write(img)) await new Promise((r) => ff.stdin.once('drain', r)) }
  for (let i = first; i < last; i++) { await run((dt) => window.__draw(dt), i === first ? 0 : 1 / fps); await send(await page.screenshot({ type: 'jpeg', quality: 96, optimizeForSpeed: true })) }
  if (hold) { await run(() => window.__draw(0, true)); const black = await page.screenshot({ type: 'jpeg', quality: 90 }); for (let i = 0; i < hold; i++) await send(black) }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r)); console.log(`part ${a}-${b}: ${last - first + hold} pictures in ${((Date.now() - t0) / 1000).toFixed(0)} s`)
}
