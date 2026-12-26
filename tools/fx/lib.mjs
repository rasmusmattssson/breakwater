// Frame sequences at exact times. `seq` runs `act` in the page, then takes a cropped picture at each time (ms after the event) and tiles them.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
export const TIMES = [0, 30, 80, 200, 600, 1500]
export async function advance(page, seconds) { await page.evaluate((s) => { const g = window.__game, n = Math.max(1, Math.round(s / (1 / 120))); g.step(s, s / n); g.post.flash *= Math.exp(-6 * s); g.post.hurt *= Math.exp(-4 * s) }, seconds) }
export async function seq(page, name, act, arg, { times = TIMES, scale = 640, cols = 3 } = {}) {
  await page.evaluate(act, arg)
  const files = []; let t = 0
  await page.evaluate(() => window.__game.step(0.004, 0.004))         // the event has happened: this is frame 0
  for (const ms of times) {
    if (ms > t) { await advance(page, (ms - t) / 1000); t = ms }
    const f = `/tmp/fxseq-${process.pid}-${files.length}.jpg`; await page.screenshot({ path: f, type: "jpeg", quality: 92, optimizeForSpeed: true }); files.push(f)
  }
  const n = files.length, inputs = files.flatMap((f) => ['-i', f]), rows = Math.ceil(n / cols)
  const lay = files.map((_, i) => `${i % cols ? Array.from({ length: i % cols }, () => 'w0').join('+') : 0}_${Math.floor(i / cols) ? Array.from({ length: Math.floor(i / cols) }, () => 'h0').join('+') : 0}`).join('|')
  fs.mkdirSync('shots/fx', { recursive: true })
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', `${files.map((_, i) => `[${i}]scale=${scale}:-1[a${i}]`).join(';')};${files.map((_, i) => `[a${i}]`).join('')}xstack=inputs=${n}:layout=${lay}:fill=black`, '-frames:v', '1', `shots/fx/${name}.png`])
  files.forEach((f) => fs.unlinkSync(f)); console.log(`saved shots/fx/${name}.png (${times.join(', ')} ms, ${rows} rows)`)
}
/** Put the player somewhere looking at a point, without bots. */
export const stage = (page, pos, look, opts = {}) => page.evaluate(([pos, look, opts]) => {
  const g = window.__game, V = g.THREE.Vector3, a = g.player.actor, p = new V(...pos), l = new V(...look)
  g.actors.spawn(a, { position: p, yaw: Math.atan2(-(l.x - p.x), -(l.z - p.z)) })
  a.pitch = Math.atan2(l.y - (p.y + 1.64), Math.hypot(l.x - p.x, l.z - p.z)); if (opts.weapon) { g.loadout.primary = opts.weapon; g.weapons.setLoadout?.({ primary: opts.weapon, secondary: 'pistol' }); g.actors.spawn(a, { position: p, yaw: a.yaw }); a.pitch = Math.atan2(l.y - (p.y + 1.64), Math.hypot(l.x - p.x, l.z - p.z)) }
  g.step(0.5)
}, [pos, look, opts])

/** A clean shooting range far from the arena: concrete floor, one wall panel per surface, a pool and some crates. Panel i stands at x = 200 + i * 4 - 12, z = -8. */
export const range = (page) => page.evaluate(async () => {
  const g = window.__game, THREE = g.THREE, { makeBox } = await import('/src/core/physics.js')
  const add = (center, size, surface, color, o = {}) => {
    g.physics.add(makeBox({ center, size, surface, ...o }))
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color, roughness: surface === 'glass' ? 0.1 : surface === 'water' ? 0.08 : 0.85, metalness: surface === 'metal' ? 0.35 : 0, transparent: surface === 'glass', opacity: surface === 'glass' ? 0.35 : 1 }))
    m.position.set(...center); m.castShadow = m.receiveShadow = true; g.scene.add(m)
  }
  add([200, -0.5, 0], [70, 1, 70], 'concrete', 0x8d8a84)
  const C = { concrete: 0x9a958c, metal: 0x2f5a78, wood: 0x8a6440, dirt: 0x5a4a38, sandbag: 0xa08c66, glass: 0x9fc4cc, water: 0x24404a }
  Object.entries(C).forEach(([s, c], i) => s === 'water' ? add([200 + i * 4 - 12, 0.02, -7], [3.6, 0.1, 5], s, c) : add([200 + i * 4 - 12, 1.5, -8], [3.6, 3, 0.4], s, c))
  add([200, 3, -24], [60, 6, 1], 'concrete', 0x77736b)
  add([208, 1.3, 8], [6, 2.6, 2.4], 'metal', 0x7a3f2a); add([193, 0.55, 6], [1.1, 1.1, 1.1], 'wood', 0x8a6440)
  g.world.bounds.expandByPoint(new THREE.Vector3(240, 10, 40)); g.match.scoreLimit = 1e9; g.match.timeLeft = 1e6
})
