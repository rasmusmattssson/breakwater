// Contact sheets of the gun in your hands: many moments of one movement on one picture.
import fs from 'node:fs'
/** Takes the match over: the player stands on a long clear lane, bots do nothing, only the script presses keys. */
export async function setup({ run }) {
  await run(async () => {
    const g = window.__game, V = g.THREE.Vector3, W = g.weapons
    g.ai.update = () => {}; for (const a of g.actors.list) if (a.isBot) { a.alive = false; a.position.set(0, -50, 0) }
    g.actors.pickSpawn && (g.params.god = true)
    const best = (() => { let b = null; for (let k = 0; k < 24; k++) { const yaw = k * Math.PI / 12, dx = -Math.sin(yaw), dz = -Math.cos(yaw); for (let z = -24; z <= 24; z += 3) for (let x = -36; x <= 36; x += 3) { const f = g.physics.raycast(new V(x, 1.5, z), new V(0, -1, 0), 3); if (!f || Math.abs(f.point.y) > 0.06) continue; let d = 99; for (const [y, s] of [[0.35, 0], [1.6, 0], [1, 0.6], [1, -0.6]]) { const h = g.physics.raycast(new V(x - dz * s, y, z + dx * s), new V(dx, 0, dz), 99); d = Math.min(d, h ? h.distance : 60) } if (!b || d > b.d) b = { x, z, yaw, d } } } return b })()
    const H = (window.__m = { best, keys: ['fire', 'ads', 'forward', 'back', 'left', 'right', 'sprint', 'crouch', 'jump', 'grenade', 'melee', 'reload', 'weapon1', 'weapon2'] })
    H.clear = () => { for (const k of H.keys) g.input.set(k, false) }
    H.gun = (id) => { H.clear(); const p = id === 'pistol'; W.setLoadout({ primary: p ? 'ar' : id, secondary: 'pistol' }); H.home(); if (p) H.tap('weapon2'); g.step(1.7, 1 / 60); W.refill() }
    H.home = () => { g.actors.spawn(g.player.actor, { position: new V(best.x, 0, best.z), yaw: best.yaw }); g.player.actor.pitch = 0; g.player.bob = 0 }
    H.tap = (k) => { g.input.set(k, true); g.step(1 / 60, 1 / 60); g.input.set(k, false) }
    H.back = () => { const a = g.player.actor; a.position.set(best.x, 0, best.z) } // carry on running from the start of the lane
    g.match.timeLeft = 6000
  })
}
/**
 * One picture with n moments, dt apart. keys: [[moment in seconds, action, on], ...]; turn(t) radians per second.
 * crop [x, y, w, h] in parts of the screen.
 */
export async function sheet({ run }, file, { n = 16, dt = 0.05, cols = 4, w = 480, keys = [], turn = 0, look = 0, crop = [0, 0, 1, 1], label = '' }) {
  const url = await run((o) => {
    const g = window.__game, src = g.renderer.domElement, h = Math.round(o.w * (src.height * o.crop[3]) / (src.width * o.crop[2])), rows = Math.ceil(o.n / o.cols), c = document.createElement('canvas'); c.width = o.cols * o.w; c.height = rows * h
    const x = c.getContext('2d'), keys = o.keys.slice().sort((a, b) => a[0] - b[0]), step = 1 / 60; let t = 0, k = 0
    x.font = '600 15px sans-serif'
    const s = () => 0.0021 * g.settings.sensitivity
    for (let i = 0; i < o.n; i++) {
      while (t < i * o.dt - 1e-6) { while (k < keys.length && keys[k][0] <= t + 1e-6) { g.input.set(keys[k][1], keys[k][2]); k++ } if (o.turn) g.input.lookX -= o.turn * step / s(); if (o.look) g.input.lookY -= o.look * step / s(); g.step(step, step); t += step }
      if (i === 0) { while (k < keys.length && keys[k][0] <= 1e-6) { g.input.set(keys[k][1], keys[k][2]); k++ } g.step(step, step); t += step }
      x.drawImage(src, src.width * o.crop[0], src.height * o.crop[1], src.width * o.crop[2], src.height * o.crop[3], (i % o.cols) * o.w, Math.floor(i / o.cols) * h, o.w, h)
      x.fillStyle = '#000a'; x.fillRect((i % o.cols) * o.w, Math.floor(i / o.cols) * h, 150, 20); x.fillStyle = '#fff'; x.fillText(`${o.label} ${t.toFixed(2)} s  ${((g.player.bob / Math.PI) % 2).toFixed(2)}`, (i % o.cols) * o.w + 4, Math.floor(i / o.cols) * h + 15)
    }
    return c.toDataURL('image/jpeg', 0.9)
  }, { n, dt, cols, w, keys, turn, look, crop, label })
  fs.mkdirSync('shots/sprint', { recursive: true }); const f = `shots/sprint/${file}.jpg`; fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', f)
}
export const go = ({ run }, s) => run((x) => window.__game.step(x, 1 / 60), s)
