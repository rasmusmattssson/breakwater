// Helpers for the tests of lying down: real keys (from the climbing tests) and strips of pictures in one file.
import fs from 'node:fs'
import { kit as climbKit, KEY } from '../climb/lib.mjs'
export { facing, tally } from '../climb/lib.mjs'
Object.assign(KEY, { Z: 'KeyZ', R: 'KeyR', G: 'KeyG', V: 'KeyV', Q: 'KeyQ', alt: 'AltLeft' })
export async function kit(t) {
  const k = await climbKit(t)
  await t.run(() => { const g = window.__game, a = g.player.actor; for (const n of ['lie', 'crawl', 'footstep', 'shot', 'melee', 'explosion']) g.events.on(n, (e) => { if ((e.actor || e.shooter || e.attacker) === a) window.__log.ev.push([+(g.time.now - window.__log.t0).toFixed(3), n, e.phase || '', e.from || e.to || '']) }) })
  return { ...k, look: () => t.run(() => { const g = window.__game, a = g.player.actor, P = a.prone; return { lying: a.lying, crouching: a.crouching, busy: P.busy, s: P.s, eye: a.eyeHeight, v: Math.hypot(a.velocity.x, a.velocity.z), p: a.position.toArray(), yaw: a.yaw, body: P.yaw, pitch: a.pitch, height: a.height, grounded: a.grounded, alive: a.alive, hands: g.player.handsBusy, ads: g.player.ads, phase: P.phase, cam: g.camera.position.toArray(), health: a.health, prompt: document.querySelector('.hint:not(.off)')?.textContent || '' } }) }
}
/** A sheet that the game's picture is copied to, small, after one more step of 1/60 s: await s.add(label); await s.save(file) */
export async function sheet(t, cols, rows, w = 480, h = 270) {
  await t.run(([w, h]) => { const c = (window.__sheet = document.createElement('canvas')); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, w, h) }, [cols * w, rows * h]); let n = 0
  return {
    add: async (label = '', cut = null) => { await t.run(([n, cols, w, h, label, cut]) => { window.__game.step(1 / 60); const c = window.__sheet.getContext('2d'), e = window.__game.renderer.domElement, x = (n % cols) * w, y = Math.floor(n / cols) * h; if (cut) c.drawImage(e, cut[0] * e.width, cut[1] * e.height, cut[2] * e.width, cut[3] * e.height, x, y, w, h); else c.drawImage(e, x, y, w, h); if (label) { c.font = 'bold 15px sans-serif'; c.fillStyle = '#000'; c.fillText(label, x + 9, y + 21); c.fillStyle = '#ffe28a'; c.fillText(label, x + 8, y + 20) } }, [n, cols, w, h, label, cut]); n++ },
    save: async (file) => { const u = await t.run(() => window.__sheet.toDataURL('image/jpeg', 0.86)); fs.mkdirSync(file.replace(/[^/]*$/, ''), { recursive: true }); fs.writeFileSync(file, Buffer.from(u.split(',')[1], 'base64')); console.log('saved', file) },
  }
}
