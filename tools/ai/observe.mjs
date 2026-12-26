// Follows one bot with a camera behind it and saves a contact sheet of moments.
//   BOT=Kask FROM=8 GAP=0.5 OUT=shots/ai/follow.png node tools/shot.mjs --port 5185 --size 640x360 --query "auto=1&manual=1&worldnew" --script tools/ai/observe.mjs
//   WAIT=fight starts at the first moment that bot is in that mode after FROM.
import fs from 'node:fs'
export default async ({ run }) => {
  const o = { bot: process.env.BOT || 'Kask', from: Number(process.env.FROM || 8), gap: Number(process.env.GAP || 0.5), wait: process.env.WAIT || '', back: Number(process.env.BACK || 3.4), up: Number(process.env.UP || 0.9), n: Number(process.env.N || 12) }
  const res = await run(async (o) => {
    const g = window.__game, V = g.THREE.Vector3
    g.params.god = true; g.player.actor.position.set(0, -50, 0)
    const keep = g.player.update; g.player.update = () => {} // the parked player must not steal the camera
    g.actors.list.find((a) => a.isPlayer).alive = false; g.player.actor.diedAt = 1e9
    let bot = g.actors.list.find((a) => a.name === o.bot) || g.actors.list.find((a) => a.isBot)
    const cv = g.renderer.domElement, W = 640, H = Math.round(640 * cv.height / cv.width), C = 3, R = Math.ceil(o.n / C)
    const sheet = document.createElement('canvas'); sheet.width = W * C; sheet.height = H * R; const x = sheet.getContext('2d')
    const eye = new V(), at = new V(), d = new V(), cam = g.camera, log = []
    const look = () => {
      bot.eye(eye); const f = new V(-Math.sin(bot.yaw), 0, -Math.cos(bot.yaw))
      at.copy(eye).addScaledVector(f, 6); at.y += Math.sin(bot.pitch) * 6
      const want = eye.clone().addScaledVector(f, -o.back); want.x += f.z * -0.7; want.z += f.x * 0.7; want.y += o.up
      d.subVectors(want, eye); const L = d.length(); d.divideScalar(L); const h = g.physics.raycast(eye, d, L + 0.2); want.copy(eye).addScaledVector(d, h ? Math.max(0.4, h.distance - 0.2) : L)
      cam.position.copy(want); cam.lookAt(at); cam.fov = 62; cam.updateProjectionMatrix(); cam.updateMatrixWorld()
    }
    const r = g.post.render.bind(g.post); g.post.render = (dt) => { look(); g.viewScene.visible = false; r(dt) }
    g.step(o.from)
    if (o.wait) for (let i = 0; i < 1200; i++) { const b = g.ai.brains.get(bot); if (bot.alive && b.mode === o.wait) break; g.step(0.05) }
    for (let i = 0; i < o.n; i++) {
      g.step(i ? o.gap : 0.02); const b = g.ai.brains.get(bot)
      x.drawImage(cv, (i % C) * W, Math.floor(i / C) * H, W, H)
      const s = `${g.time.now.toFixed(1)}s ${bot.name} ${bot.weaponId} ${bot.alive ? b.mode : 'dead'}${b.target ? ' target ' + b.target.e.name + (b.target.vis ? '' : ' (lost)') : ''} hp ${Math.round(bot.health)} mag ${b.mag}${bot.sprinting ? ' sprint' : ''}${bot.crouching ? ' crouch' : ''}${bot.ads ? ' ads' : ''}${bot.reloading ? ' reload' : ''}`
      x.fillStyle = '#000a'; x.fillRect((i % C) * W, Math.floor(i / C) * H, W, 20); x.fillStyle = '#fff'; x.font = '14px monospace'; x.fillText(s, (i % C) * W + 6, Math.floor(i / C) * H + 15); log.push(s)
    }
    return { png: sheet.toDataURL('image/jpeg', 0.85), log }
  }, o)
  const out = process.env.OUT || 'shots/ai/follow.jpg'; fs.mkdirSync('shots/ai', { recursive: true }); fs.writeFileSync(out, Buffer.from(res.png.split(',')[1], 'base64')); console.log('saved', out)
}
