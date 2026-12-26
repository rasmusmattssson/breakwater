// What sheets miss: one-frame jumps, open sleeve ends, things in front of the crosshair, the first shot out of a run.
//   GUN=ar,smg,... CASE=run,start,... node tools/shot.mjs --port 5212 --query "only=weapons&auto=1&manual=1&bots=0&god=1" --script tools/sprint/numbers.mjs
import { setup } from './lib.mjs'
export default async (t) => {
  const { run } = t; await setup(t)
  const out = await run(([guns, only]) => {
    const g = window.__game, H = window.__m, W = g.weapons, V = g.THREE.Vector3, Q = g.THREE.Quaternion, view = W.view, p = g.player, D = 1 / 60, real = g.post.render
    g.post.render = () => {}; g.viewCamera.updateMatrixWorld()
    const elbow = { L: new V(), R: new V() }; for (const s of ['L', 'R']) { const A = view.arms[s], f = A.place.bind(A); A.place = (a, b, e) => { elbow[s].copy(e); f(a, b, e) } }
    let shots = []; g.events.on('shot', (e) => { if (e.shooter === p.actor) { const m = view.gun.mesh; shots.push([g.time.now, new V(0, 0, -1).applyQuaternion(m.quaternion).angleTo(new V(0, 0, -1)) * 57.3]) } })
    const v = new V(), ndc = (q) => { v.copy(q).project(g.viewCamera); return [v.x, v.y, q.z < -0.03] }, vis = (q, m = 1) => { const [x, y, f] = ndc(q); return f && Math.abs(x) < m && Math.abs(y) < m }
    const box = [0.16, 0.30] // the area round the crosshair, half width and half height in screen halves
    const keys = (l) => l
    const S = { fwd: [[0, 'forward', 1], [0, 'sprint', 1]], still: [] }
    const CASES = {
      run: [1, 1.6, []], start: [0, 0.9, S.fwd], stop: [1, 0.8, [[0.05, 'sprint', 0], [0.05, 'forward', 0]]], towalk: [1, 0.8, [[0.05, 'sprint', 0]]],
      fire: [1, 0.7, [[0.05, 'fire', 1], [0.25, 'fire', 0]]], tap: [1, 1.2, [[0.05, 'fire', 1], [0.08, 'fire', 0]]], late: [1, 0.7, [[0.05, 'sprint', 0], [0.11, 'fire', 1], [0.25, 'fire', 0]]], early: [0, 0.8, [...S.fwd, [0.12, 'fire', 1], [0.15, 'fire', 0]]],
      aim: [1, 1, [[0.05, 'ads', 1]]], aimout: [1, 1.6, [[0.05, 'ads', 1], [0.6, 'ads', 0]]], slide: [1, 1.8, [[0.05, 'crouch', 1], [0.08, 'crouch', 0]]], jump: [1, 1.6, [[0.05, 'jump', 1], [0.08, 'jump', 0]]], hop: [0, 1.4, [[0.05, 'jump', 1], [0.08, 'jump', 0]]],
      reload: [1, 4.2, [[0.05, 'reload', 1], [0.08, 'reload', 0]]], swap: [1, 1.6, [[0.05, 'swap', 1], [0.08, 'swap', 0]]], nade: [1, 2.4, [[0.05, 'grenade', 1], [0.7, 'grenade', 0]]], knife: [1, 1.4, [[0.05, 'melee', 1], [0.08, 'melee', 0]]],
      turn: [1, 1, [], 6], shotrun: [0, 1.8, [[0, 'forward', 1], [0, 'fire', 1], [0.04, 'fire', 0], [0.05, 'sprint', 1]]], stutter: [0, 1.2, [...S.fwd, [0.15, 'sprint', 0], [0.25, 'sprint', 1], [0.4, 'sprint', 0], [0.5, 'sprint', 1]]],
    }
    const rows = []
    for (const id of guns) for (const [c, [fromRun, dur, ks, turn = 0]] of Object.entries(CASES)) for (const lag of fromRun ? [0, 0.2, 0.4, 0.6] : [0]) {
      if (only && !only.includes(c)) continue
      H.gun(id); if (c === 'reload') W.ammo[id].mag = 3; if (fromRun) { g.input.set('forward', true); g.input.set('sprint', true); g.step(1 + lag, D); H.back() }
      shots = []; let time = 0, k = 0, press = 0; const list = keys(ks).slice(), names = ['gun', 'muz', 'handL', 'handR', 'elbL', 'elbR'], hist = Object.fromEntries(names.map((n) => [n, []])), r = { gun: id, case: c, lag, step: 0, stepAt: '', kick: 0, kickAt: '', turnDeg: 0, turnAt: 0, sleeve: 0, centre: 0, wristL: 0, wristR: 0, sight: 0 }
      let lastQ = null, sleeveN = 0, frames = 0
      while (time < dur) {
        while (k < list.length && list[k][0] <= time + 1e-6) { g.input.set(list[k][1], !!list[k][2]); if (list[k][1] === 'fire' && list[k][2]) press = g.time.now; k++ }
        if (turn) g.input.lookX -= turn * D / (0.0021 * g.settings.sensitivity)
        g.step(D, D); time += D; frames++
        const m = view.gun.mesh, mz = view.muzzle(new V()), L = view.arms.L, R = view.arms.R, pts = { gun: m.position, muz: mz, handL: L.hand.position, handR: R.hand.position, elbL: elbow.L, elbR: elbow.R }, seen = { gun: vis(m.position, 1.3), muz: vis(mz, 1.05), handL: vis(L.hand.position, 1.15), handR: vis(R.hand.position, 1.15), elbL: vis(L.hand.position, 1.1), elbR: vis(R.hand.position, 1.1) }
        if (!view.rig.visible) { for (const n of names) hist[n].length = 0; lastQ = null; continue }
        for (const n of names) { const h = hist[n]; h.push([pts[n].clone(), seen[n]]); if (h.length > 3) h.shift(); const N = h.length; if (N < 2) continue
          if (!h[N - 1][1] && !h[N - 2][1]) continue
          const s = h[N - 1][0].distanceTo(h[N - 2][0]) * 100; if (s > r.step && !n.startsWith('elb')) { r.step = s; r.stepAt = `${n} ${time.toFixed(2)}` }
          if (N === 3) { const a = h[2][0].clone().sub(h[1][0]).sub(h[1][0].clone().sub(h[0][0])).length() * 100 * (n.startsWith('elb') ? 0.4 : 1); if (a > r.kick) { r.kick = a; r.kickAt = `${n} ${time.toFixed(2)}` } } }
        if (lastQ) { const a = lastQ.angleTo(m.quaternion) * 57.3; if (a > r.turnDeg) { r.turnDeg = a; r.turnAt = +time.toFixed(2) } } lastQ = m.quaternion.clone()
        // sleeve ends: the far end of the forearm tube, 12 points round
        for (const A of [L, R]) { let on = 0; for (let i = 0; i < 12; i++) { const q = new V(Math.cos(i / 2) * 0.05, Math.sin(i / 2) * 0.05, 0.335).applyQuaternion(A.forearm.quaternion).add(A.forearm.position); if (vis(q)) on++ } if (on) sleeveN++ }
        // wrist bend: angle between the hand and the forearm
        for (const [n, A] of [['wristL', L], ['wristR', R]]) { const a = new V(0, 0, 1).applyQuaternion(A.hand.quaternion), b = elbow[n[5]].clone().sub(A.hand.position).normalize(); r[n] = Math.max(r[n], Math.round(a.angleTo(b) * 57.3)) }
        // the middle of the screen, while the carry is fully in
        if (p.sprintAmount > 0.95 && p.ads < 0.01 && c === 'run') for (const q of [mz, L.hand.position, R.hand.position, view.gun.nodes.sight.getWorldPosition(new V())]) { const [x, y, f] = ndc(q); if (f && Math.abs(x) < box[0] && Math.abs(y) < box[1]) r.centre++ }
        if (c === 'run') { const [, y] = ndc(mz); r.top = Math.max(r.top ?? -9, y); const s = ndc(view.gun.nodes.sight.getWorldPosition(new V())); if (s[2]) r.top = Math.max(r.top, s[1]) }
        if (c === 'aim' && time > 0.05 + W.view.TUNE[id].aimed + 0) 0
        if (c === 'aim' && p.ads >= 1 && !W.state.scoped) { const s = ndc(view.gun.nodes.sight.getWorldPosition(new V())); r.sight = Math.max(r.sight, Math.hypot(s[0] * 800, s[1] * 450)) }
      }
      r.sleeve = sleeveN; if (shots.length && ks.some((x) => x[1] === 'fire')) { r.shotMs = Math.round((shots[0][0] - press) * 1000); r.off = +shots[0][1].toFixed(1) }
      for (const n of ['step', 'kick', 'turnDeg', 'sight', 'top']) if (r[n] !== undefined) r[n] = +r[n].toFixed(2); rows.push(r)
    }
    g.post.render = real; H.clear(); return rows
  }, [(process.env.GUN || 'ar,smg,shotgun,sniper,pistol').split(','), process.env.CASE ? process.env.CASE.split(',') : null])
  // the worst of the four places in the stride
  const best = new Map(); for (const r of out) { const k = r.gun + r.case, b = best.get(k); if (!b) best.set(k, { ...r }); else { for (const [n, at] of [['step', 'stepAt'], ['kick', 'kickAt'], ['turnDeg', 'turnAt']]) if (r[n] > b[n]) { b[n] = r[n]; b[at] = r[at] + (r.lag ? '+' : '') } for (const n of ['sleeve', 'centre', 'wristL', 'wristR', 'sight', 'shotMs', 'off', 'top']) if (r[n] !== undefined) b[n] = Math.max(b[n] ?? -9, r[n]) } }
  const cols = ['gun', 'case', 'step', 'stepAt', 'kick', 'kickAt', 'turnDeg', 'turnAt', 'sleeve', 'centre', 'top', 'wristL', 'wristR', 'sight', 'shotMs', 'off']
  const w = cols.map((c) => Math.max(c.length, ...[...best.values()].map((r) => String(r[c] ?? '').length))), line = (f) => cols.map((c, i) => String(f(c) ?? '').padEnd(w[i])).join('  ')
  console.log('step, kick: cm per frame and its change; off: degrees the gun is turned at the first shot'); console.log(line((c) => c)); for (const r of best.values()) console.log(line((c) => r[c]))
}
