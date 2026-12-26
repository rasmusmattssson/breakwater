import { execFileSync } from 'node:child_process'
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'
/** n pictures in rows of cols. each(i) moves the scene and draws. */
export async function sheet(page, out, n, cols, each, { w = 480, labels } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sheet-')); fs.mkdirSync(path.dirname(out), { recursive: true })
  for (let i = 0; i < n; i++) { await each(i); await page.screenshot({ path: `${dir}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 90 }) }
  const vp = page.viewport(), h = Math.round(w * vp.height / vp.width / 2) * 2
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '1', '-i', `${dir}/%04d.jpg`, '-vf', `scale=${w}:${h},pad=${w + 4}:${h + 4}:2:2:black,tile=${cols}x${Math.ceil(n / cols)}`, '-frames:v', '1', out]); fs.rmSync(dir, { recursive: true, force: true }); console.log('saved', out)
}
