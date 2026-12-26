// Shared by the pictures of the nutcracker and the scouts. Takes the game over like tools/soldiers/lib.mjs, in the real map or without it.
import fs from 'node:fs'
import { setup } from '../soldiers/lib.mjs'
export async function stage(t) {
  await setup(t)
  await t.run(async () => {
    const g = window.__game, H = window.__h, T = g.THREE
    if (!g.match.kinds) { const { createKinds } = await import('/src/match/kinds.js'); g.match.announce ??= () => {}; g.match.kinds = createKinds(g, g.match) } // the match does this itself as soon as its lines are in
    const { BODY } = await import('/src/core/physics.js'); window.__NUT = (await import('/src/match/kinds.js')).NUT
    /** A nutcracker at x, z. walk: metres per second along its yaw, in its real steps; turn: radians per second; fire: true. */
    H.nut = (i, o) => {
      const a = H.actors[i]; g.match.kinds.next.add(a); a.weaponId = 'lmg'; const p = new T.Vector3(o.x || 0, 0, o.z || 0), q = g.physics.groundAt(p.x, p.z, o.y ?? 3, 9); p.y = q ? q.y : 0
      g.actors.spawn(a, { position: p, yaw: o.yaw || 0 }); a.protectedUntil = 0; a.march = { t: 0, foot: 1, len: 0, n: 0, on: false, slow: false }; a.spin = a.hot = 0; a.pitch = o.pitch || 0; a.grounded = true
      let turned = 0, shot = 0
      H.script.set(a, { v: () => [0, 0], each: (_, dt) => {
        const m = a.march, go = !!o.walk, slow = !!o.fire, N = window.__NUT, T0 = (slow ? N.slow : N.step).time, L = (slow ? N.slow : N.step).len; if (o.turn) { a.yaw += o.turn * dt; turned += Math.abs(o.turn) * dt }
        if (!m.on && (go || turned > 0.34)) { m.on = true; m.t = 0; m.len = go ? 1 : 0; m.slow = slow; turned = 0 }
        let v = 0; if (m.on) { m.t += dt / T0; if (m.len) { const s = Math.sin(Math.PI * Math.min(1, m.t)); v = L / T0 * (0.42 + 1.16 * s * s) } if (m.t >= 1) { g.events.emit('footstep', { actor: a, surface: a.groundSurface || 'dirt', sprinting: false, crouching: false, heavy: true, soft: !m.len }); m.foot = -m.foot; m.n++; m.t = 0; m.on = go; m.len = go ? 1 : 0; m.slow = slow } }
        a.velocity.set(-Math.sin(a.yaw) * v, 0, -Math.cos(a.yaw) * v); a.position.x += a.velocity.x * dt; a.position.z += a.velocity.z * dt; const f = g.physics.groundAt(a.position.x, a.position.z, a.position.y + 0.6, 2); if (f) a.position.y = f.y
        a.spin = Math.max(0, Math.min(1, a.spin + (o.fire ? dt / 0.95 : -dt / 1.5))); if (o.hot !== undefined) a.hot = o.hot
        if (o.fire && a.spin >= 1 && (shot -= dt) <= 0) { shot = 60 / 660; const e = a.eye(new T.Vector3()), d = new T.Vector3(-Math.sin(a.yaw) * Math.cos(a.pitch), Math.sin(a.pitch), -Math.cos(a.yaw) * Math.cos(a.pitch)); d.x += (Math.random() - 0.5) * 0.04; d.y += (Math.random() - 0.5) * 0.04; g.combat.fire({ shooter: a, weaponId: 'crank', origin: e, dirs: [d.normalize()] }) }
      } }); return a
    }
    H.hurt = (i, amount, dir = [0, 0, -1], weaponId = 'ar', part = 'torso') => { const a = H.actors[i]; g.combat.damage(a, amount, { attacker: null, weaponId, part, dir: new T.Vector3(...dir), point: new T.Vector3(a.position.x, a.position.y + 1.3, a.position.z) }) }
    /** The hit shapes as see-through capsules. */
    H.shapes = (on) => {
      if (H.vol) { g.scene.remove(H.vol); H.vol = null } if (!on) return; H.vol = new T.Group(); const col = { head: 0xff3030, torso: 0x30ff60, legs: 0x3080ff, key: 0xffd020 }
      const cap = (a, b, r, c) => { const l = a.distanceTo(b), m = new T.Mesh(new T.CapsuleGeometry(r, l, 6, 16), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.3, depthWrite: false })); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), l > 1e-4 ? b.clone().sub(a).normalize() : new T.Vector3(0, 1, 0)); H.vol.add(m) }
      for (const [a] of H.script) { const S = (BODY[a.kind] || BODY.soldier).stand, s = Math.sin(a.yaw), c = Math.cos(a.yaw), at = (x, y, z) => new T.Vector3(a.position.x + c * x + s * z, a.position.y + y, a.position.z - s * x + c * z)
        for (const [k, [lo, hi, r]] of Object.entries(S.hit)) cap(at(0, lo, 0), at(0, hi, 0), r, col[k]); for (const [k, x0, y0, z0, x1, y1, z1, r] of S.more || []) cap(at(x0, y0, z0), at(x1, y1, z1), r, col[k]) }
      g.scene.add(H.vol)
    }
  })
}
/** A strip of n pictures, dt seconds apart, seen from az round actor `follow` (or from a fixed place). before: code run in the page before each. */
export async function strip({ run }, name, o) {
  const url = await run((o) => {
    const g = window.__game, H = window.__h, src = g.renderer.domElement, rows = Math.ceil(o.n / o.cols), c = document.createElement('canvas'); c.width = o.cols * o.w; c.height = rows * o.h; const x = c.getContext('2d'), k = src.width / src.clientWidth, z = o.zoom || 1.6
    for (let i = 0; i < o.n; i++) {
      if (o.follow !== undefined) { const p = H.actors[o.follow].position, a = (o.az || 0) + (o.with ? H.actors[o.follow].yaw : 0); H.cam([p.x + Math.sin(a) * o.dist, p.y + (o.height ?? 1.3), p.z + Math.cos(a) * o.dist], [p.x, p.y + (o.look ?? 1.05), p.z], o.fov || 30) }
      g.step(o.dt, 1 / 60); x.drawImage(src, (src.width - o.w * k * z) / 2, (src.height - o.h * k * z) / 2, o.w * k * z, o.h * k * z, (i % o.cols) * o.w, Math.floor(i / o.cols) * o.h, o.w, o.h)
    }
    return c.toDataURL('image/jpeg', 0.92)
  }, { cols: 6, w: 260, h: 380, n: 12, dt: 0.08, ...o })
  fs.mkdirSync('shots/kinds', { recursive: true }); fs.writeFileSync(`shots/kinds/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', `shots/kinds/${name}.jpg`)
}
export const P = Math.PI
