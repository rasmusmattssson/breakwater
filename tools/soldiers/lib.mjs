// Shared helpers for the soldier tests: takes the game over so nothing but the script moves actors or the camera.
export async function setup({ run, page }, { bots = 11 } = {}) {
  await run(() => {
    const g = window.__game, T = g.THREE
    document.getElementById('ui').style.display = 'none'
    g.player.update = () => {}; g.match.update = () => {}; g.weapons.update = () => {}
    g.player.actor.alive = false; g.player.actor.health = 100; g.player.actor.position.set(0, -60, 0)
    const H = (window.__h = { script: new Map(), actors: g.actors.list.filter((a) => a.isBot) })
    // everyone parked: not alive, no body, until placed
    for (const a of H.actors) { a.alive = false; a.position.set(0, -50, 0) }
    g.ai.update = (dt) => {
      for (const [a, s] of H.script) {
        if (!a.alive) continue
        const v = typeof s.v === 'function' ? s.v(g.time.now) : s.v || [0, 0]
        a.velocity.x = v[0]; a.velocity.z = v[1]; a.position.x += v[0] * dt; a.position.z += v[1] * dt
        if (s.lift) { a.velocity.y -= 15 * dt; a.position.y += a.velocity.y * dt; if (a.position.y <= 0) { a.position.y = 0; a.velocity.y = 0; s.lift = false } a.grounded = !s.lift } else { a.grounded = true; const q = g.physics.groundAt(a.position.x, a.position.z, a.position.y + 0.6, 2); if (q) a.position.y = q.y }
        if (s.each) s.each(a, dt)
      }
    }
    H.place = (i, o) => {
      const a = H.actors[i]
      a.weaponId = o.weapon || 'ar'
      g.actors.spawn(a, { position: new T.Vector3(o.x || 0, o.y || 0, o.z || 0), yaw: o.yaw || 0 }); a.protectedUntil = 0
      Object.assign(a, { yaw: o.yaw || 0, pitch: o.pitch || 0, crouching: !!o.crouch, sprinting: !!o.sprint, ads: o.ads !== undefined ? o.ads : true, reloading: !!o.reload, grounded: true })
      H.script.set(a, o); return a
    }
    H.clear = () => { for (const a of H.actors) { a.alive = false } H.script.clear(); for (const c of [...(g.soldiers.corpses || [])]) c.age = 99 }
    H.cam = (pos, look, fov = 30) => { const c = g.camera; c.fov = fov; c.updateProjectionMatrix(); c.position.set(...pos); c.lookAt(...look); c.updateMatrixWorld() }
    H.bare = (on) => { g.world.root.traverse((o) => { if (o.isMesh) o.visible = !on || o.position.y < -0.3 }) }
    // hit volumes, for comparing against the model
    H.volumes = async (on) => {
      if (H.vol) { g.scene.remove(H.vol); H.vol = null } if (!on) return
      const { HITBOX } = await import('/src/core/physics.js'); H.vol = new T.Group()
      const col = { head: 0xff3030, torso: 0x30ff60, legs: 0x3080ff }
      for (const [a] of H.script) for (const [k, [lo, hi, r]] of Object.entries(a.crouching ? HITBOX.crouch : HITBOX.stand)) {
        const m = new T.Mesh(new T.CapsuleGeometry(r, hi - lo, 6, 16), new T.MeshBasicMaterial({ color: col[k], transparent: true, opacity: 0.28, depthWrite: false })); m.position.copy(a.position); m.position.y += (lo + hi) / 2; H.vol.add(m)
      }
      g.scene.add(H.vol)
    }
  })
}
export const P = Math.PI
import fs from 'node:fs'
/** Contact sheet: n frames dt apart, each a crop round the screen centre. before(k) runs in the page before each frame. */
export async function sheet({ run }, name, { n = 12, dt = 0.05, cols = 6, w = 260, h = 330, follow = null, dist = 5, height = 1.0, look = 0.9, az = 0, fov = 30, zoom = 2.25, track = false }) {
  const url = await run((o) => {
    const g = window.__game, H = window.__h, T = g.THREE, src = g.renderer.domElement, rows = Math.ceil(o.n / o.cols), c = document.createElement('canvas'); c.width = o.cols * o.w; c.height = rows * o.h
    const x = c.getContext('2d'), k = src.width / src.clientWidth
    for (let i = 0; i < o.n; i++) {
      if (o.follow !== null) { const a = H.actors[o.follow], p = o.track && g.soldiers.corpses.length ? { x: g.soldiers.corpses.at(-1).rag.center.x, y: 0, z: g.soldiers.corpses.at(-1).rag.center.z } : a.position; H.cam([p.x + Math.sin(o.az) * o.dist, p.y + o.height, p.z + Math.cos(o.az) * o.dist], [p.x, p.y + o.look, p.z], o.fov) }
      g.step(o.dt, 1 / 60)
      x.drawImage(src, (src.width - o.w * k * o.zoom) / 2, (src.height - o.h * k * o.zoom) / 2, o.w * k * o.zoom, o.h * k * o.zoom, (i % o.cols) * o.w, Math.floor(i / o.cols) * o.h, o.w, o.h)
    }
    return c.toDataURL('image/png')
  }, { n, dt, cols, w, h, follow, dist, height, look, az, fov, zoom, track })
  fs.mkdirSync('shots/soldiers', { recursive: true }); fs.writeFileSync(`shots/soldiers/${name}.png`, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', `shots/soldiers/${name}.png`)
}
