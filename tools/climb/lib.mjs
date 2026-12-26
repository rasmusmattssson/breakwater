// Helpers for the climbing tests: real key presses, a place to start from, and a log of what the player did.
import fs from 'node:fs'
export const KEY = { W: 'KeyW', S: 'KeyS', A: 'KeyA', D: 'KeyD', space: 'Space', shift: 'ShiftLeft', X: 'KeyX', C: 'KeyC', F: 'KeyF', E: 'KeyE' }
export const YARD = 'stub=world&auto=1&manual=1&bots=0&god=1&seed=7'
export async function kit(t) {
  const { page, run } = t, held = new Set()
  await run(async () => {
    window.__box = await import('/src/core/physics.js').then((m) => (center, size, o = {}) => m.makeBox({ center, size, surface: 'metal', ...o }))
    const g = window.__game, V = g.THREE.Vector3, L = (window.__log = { ev: [], tr: [] }), a = g.player.actor
    for (const n of ['climb', 'zipline', 'climb:touch', 'jump', 'land', 'damage', 'kill']) g.events.on(n, (e) => { if ((e.actor || e.victim) === a) L.ev.push([+(g.time.now - L.t0).toFixed(3), n, e.phase || e.limb || (e.amount && Math.round(e.amount)) || '', e.kind || '']) })
    window.__put = (x, y, z, yaw, pitch = 0) => { if (g.match.state !== 'playing') g.match.state = 'playing'; g.input.clear(); g.actors.spawn(a, { position: new V(x, y, z), yaw }); a.pitch = pitch; a.protectedUntil = 0; g.step(0.35); L.ev.length = L.tr.length = 0; L.t0 = g.time.now }
    window.__go = (s) => { const n = Math.round(s * 60); for (let i = 0; i < n; i++) { g.step(1 / 60); const c = a.climb, e = g.camera; L.tr.push([+(g.time.now - L.t0).toFixed(3), a.position.x, a.position.y, a.position.z, c?.kind || '', a.grounded ? 1 : 0, Math.hypot(a.velocity.x, a.velocity.z), e.position.y, e.rotation.z, e.rotation.x, a.yaw, c?.v || 0]) } const c = a.climb; return { p: a.position.toArray().map((v) => +v.toFixed(2)), kind: c?.kind || '', grounded: a.grounded, alive: a.alive, health: a.health, busy: +g.player.handsBusy.toFixed(2), v: +Math.hypot(a.velocity.x, a.velocity.z).toFixed(2), yaw: +a.yaw.toFixed(2), prompt: document.querySelector('.hint:not(.off)')?.textContent || '' } }
  })
  const down = async (k) => { await page.keyboard.down(KEY[k] || k); held.add(k) }, up = async (k) => { await page.keyboard.up(KEY[k] || k); held.delete(k) }
  return {
    down, up, held,
    put: async (...a) => { for (const k of [...held]) await up(k); await run((a) => window.__put(...a), a) },
    go: (s) => run((s) => window.__go(s), s),
    tap: async (k) => { await down(k); await run(() => window.__go(1 / 60)); await up(k) },
    log: () => run(() => window.__log),
  }
}
export const facing = { north: 0, west: Math.PI / 2, south: Math.PI, east: -Math.PI / 2 } // yaw: north is -Z
export function tally() { let bad = 0; return { check(ok, name, more = '') { if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', name, more) }, done() { console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); return bad } } }
/** Small pictures side by side in one file. shots: [dataURL], cols wide. */
export const save = (file, url) => { fs.mkdirSync(file.replace(/[^/]*$/, ''), { recursive: true }); fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', file) }
/** Draws rungs, rails and rough posts on the yard, where the map's own ladder and masts will be. Pictures only. */
export const dressYard = (t) => t.run(() => {
  const g = window.__game, T = g.THREE, m = new T.MeshStandardMaterial({ color: 0xc9a13a, roughness: 0.6, metalness: 0.2 }), add = (geo, x, y, z, rx = 0, rz = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = o.receiveShadow = true; g.scene.add(o); return o }
  for (const l of g.climb.ladders) { const p = l.line.clone().addScaledVector(l.f, 0.38), bar = new T.CylinderGeometry(0.016, 0.016, 0.46, 10); for (let i = 1; i <= l.rungs; i++) { const o = add(bar, p.x, l.bottom.y + i * l.rung, p.z); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), l.r) } for (const s of [-0.24, 0.24]) add(new T.BoxGeometry(0.05, l.H, 0.05), p.x + l.r.x * s, l.bottom.y + l.H / 2, p.z + l.r.z * s) }
  const plate = g.physics.colliders.find((c) => Math.abs(c.half.x - 0.06) < 1e-6 && Math.abs(c.half.z - 0.3) < 1e-6); g.scene.traverse((o) => { if (plate && o.isMesh && o.position.distanceTo(plate.center) < 1e-3) o.visible = false })
})
