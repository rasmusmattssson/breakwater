import * as THREE from 'three'

// Where a big body can walk: every point of the bots' grid, moved sideways until the body fits there, and every step between two of them that it can take
// upright. Ladders, ledges, ziplines and drops are left out. `ok` marks the points one can reach from both bases and also get back from: whoever is sent
// only there never stands before a door that is too low. It is worked out in small portions while a match runs, so loading takes no longer.
const _s = new THREE.Vector3(), _q = new THREE.Vector3()

export function createHeavy(ctx, tac, body) {
  const { physics, world } = ctx, { N, X, Y, Z, start, linkTo, linkHands } = tac, R = body.radius + 0.02, H = body.stand.height
  const HX = Float32Array.from(X), HZ = Float32Array.from(Z), fits = new Uint8Array(N), link = new Uint8Array(linkTo.length), ok = new Uint8Array(N)
  let at = 0, phase = 0

  function settle(n) {
    _q.set(X[n], Y[n], Z[n])
    for (let it = 0; it < 14; it++) {
      let hit = false
      for (let y = physics.STEP + R; ; y += R) {
        const yy = Math.min(y, H - R); _s.set(_q.x, _q.y + yy, _q.z)
        if (physics.resolveSphere(_s, R)) { const dx = _s.x - _q.x, dz = _s.z - _q.z; if (Math.hypot(dx, dz) > 0.004) { hit = true; _q.x += dx * 1.02; _q.z += dz * 1.02 } else if (Math.abs(_s.y - _q.y - yy) > 0.02) return false }
        if (yy >= H - R) break
      }
      if (Math.hypot(_q.x - X[n], _q.z - Z[n]) > 0.45) return false
      if (!hit) { HX[n] = _q.x; HZ[n] = _q.z; return true }
    }
    return false
  }
  /** Can the body walk straight from one spot to another? Tried every 0.2 to 0.3 m. */
  function clear(x0, y0, z0, x1, y1, z1) {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.28))
    for (let i = 1; i < n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, g = physics.groundAt(x, z, y0 + (y1 - y0) * t + 0.5, 1.1)
      if (!g || !physics.bodyFits(_q.set(x, g.y, z), H, body.radius)) return false
    }
    return true
  }
  /** The same for a slope, by really walking it: on stairs the body stands on the highest step under its feet, and its head may hit the floor above although it fits everywhere. */
  const walker = { position: new THREE.Vector3(), velocity: new THREE.Vector3(), radius: body.radius, height: H, grounded: true }
  function walks(x0, y0, z0, x1, y1, z1) {
    const p = walker.position.set(x0, y0, z0), v = walker.velocity.set(0, 0, 0), dt = 1 / 15; walker.grounded = true
    for (let i = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.09) + 4; i > 0; i--) {
      const dx = x1 - p.x, dz = z1 - p.z, d = Math.hypot(dx, dz); if (d < 0.12) return Math.abs(p.y - y1) < 0.5
      v.x = dx / d * 1.4; v.z = dz / d * 1.4; physics.moveBody(walker, dt)
    }
    return false
  }
  function finish() {
    const back = Array.from({ length: N }, () => []); for (let n = 0; n < N; n++) for (let l = start[n]; l < start[n + 1]; l++) if (link[l]) back[linkTo[l]].push(n)
    const flood = (s, next) => { const seen = new Uint8Array(N), st = [s]; seen[s] = 1; while (st.length) next(st.pop(), (m) => { if (!seen[m]) { seen[m] = 1; st.push(m) } }); return seen }
    ok.set(fits); const p = world.spawns.blue[0].position, s = nearest(p.x, p.y, p.z)
    const a = flood(s, (n, go) => { for (let l = start[n]; l < start[n + 1]; l++) if (link[l]) go(linkTo[l]) }), b = flood(s, (n, go) => back[n].forEach(go))
    for (let n = 0; n < N; n++) ok[n] = a[n] && b[n] ? 1 : 0
  }
  /** One portion of the work (walking a slope counts for more). Returns true when all is done. */
  function step(count = 60) {
    for (; count > 0 && phase < 2; count--) {
      if (phase === 0) fits[at] = settle(at) ? 1 : 0
      else if (fits[at]) for (let l = start[at]; l < start[at + 1]; l++) { const m = linkTo[l]; link[l] = !linkHands[l] && fits[m] && clear(HX[at], Y[at], HZ[at], HX[m], Y[m], HZ[m]) && (Math.abs(Y[m] - Y[at]) < 0.06 || (count -= 2, walks(HX[at], Y[at], HZ[at], HX[m], Y[m], HZ[m]))) ? 1 : 0 }
      if (++at === N) { at = 0; if (++phase === 2) { finish(); phase = 3 } }
    }
    return phase === 3
  }
  /** Nearest point it may stand on. */
  function nearest(x, y, z, far = 1e9) {
    let best = -1, bd = far * far
    for (let n = 0; n < N; n++) { if (!ok[n]) continue; const h = Math.abs(Y[n] - y), d = (HX[n] - x) ** 2 + (HZ[n] - z) ** 2 + (h > 0.9 ? 30 + 20 * h : 4 * h * h); if (d < bd) { bd = d; best = n } }
    return best
  }
  return { HX, HZ, ok, link, step, clear, nearest, get ready() { return phase === 3 } }
}
