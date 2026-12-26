import * as THREE from 'three'
import { sample, smooth, ramp } from './spring.js'

// The working parts of a revolver on screen: hammer, cylinder on its crane, ejector rod, rounds, spent cases, the loader. view.js calls it once per frame.
// Chamber i lies i * 60 degrees clockwise from the top, seen by the shooter. The cylinder turns the other way, so the next one comes up from the right.
const { damp, clamp } = THREE.MathUtils, STEP = Math.PI / 3, FALL = 0.022
/** Seconds after a shot: the thumb reaches the spur, pulls it back while the cylinder turns, and lets go. */
export const COCK = { start: 0.12, end: 0.31, thumb: [[0.03, 0.12, 'cock'], [0.12, 0.31, 'cocked'], [0.33, 0.43, 'right']] }

export function createDrum(events) {
  const Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), spinQ = new THREE.Quaternion(), swing = new THREE.Quaternion(), hinge = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), m = new THREE.Matrix4(), one = new Float64Array(1), off = new Float64Array(5), SCALE = new THREE.Vector3(1, 1, 1)
  const cell = new Uint8Array(6) // 0 empty, 1 loaded, 2 spent
  let up = 0, since = 9, from = 0, hammer = 1, open = 0, push = 0, known = null, dumped = false, filled = false, was = null, spun = 0
  const live = () => { let n = 0; for (const c of cell) if (c === 1) n++; return n }
  /** Loads the chambers so that the next shots find `n` rounds; the others are spent (or empty). */
  function lay(n, rest) { for (let i = 0; i < 6; i++) cell[(up + i) % 6] = i < n ? 1 : rest }
  const place = (p, turn) => { p.position.copy(p.userData.rest).sub(hinge).applyQuaternion(swing).add(hinge); p.quaternion.copy(swing); if (turn) p.quaternion.multiply(turn) }

  return {
    get since() { return since }, get open() { return open }, cell,
    equip(rounds) { up = 0; from = 0; lay(rounds, 2); since = 9; hammer = rounds ? 1 : 0; open = push = 0; was = null },
    shot() { cell[up] = 2; from = up; up = (up + 1) % 6; since = 0 },
    /** Where the six chambers open towards the shooter, in the gun's space. */
    mouth(i, D, out) { const a = i * STEP - up * STEP; return out.set(Math.sin(a) * D.ring, D.axis + Math.cos(a) * D.ring, -0.012).sub(hinge).applyQuaternion(swing).add(hinge) },
    update(dt, parts, D, T, track, t, st) {
      const r = track ? t : -1, before = since; since += dt; hinge.set(D.hinge[0], D.hinge[1], 0)
      if (track !== was) { if (track) dumped = filled = false; else if (since > 1) since = COCK.start - 0.09; was = track } // loaded and shut: the thumb cocks it again
      // --- what the reload does
      if (track) {
        open = sample(track.drum, r, one, 1)[0]; push = sample(track.push, r, one, 1)[0]
        if (!dumped && r >= track.dump) { dumped = true; cell.fill(0) }
        if (!filled && r >= track.fill) { filled = true; up = from = 0; lay(st.rounds, 0) } // the logic has counted them by now
      } else {
        open = damp(open, 0, 20, dt); push = damp(push, 0, 20, dt); if (open < 0.002) open = 0
        if (live() !== st.rounds && since > FALL) lay(st.rounds, dumped && !filled ? 0 : 2)
      }
      if (!track && st.rounds > 0 && before < COCK.start + 0.02 && since >= COCK.start + 0.02) events.emit('weapon:cycle', { weaponId: st.id, phase: 'cock' })
      // --- hammer and cylinder
      const u = smooth((since - COCK.start) / (COCK.end - COCK.start)), ready = st.rounds > 0 && !track
      hammer = since < FALL ? 1 - since / FALL : ready ? (since < COCK.end + 0.05 ? u : 1) : damp(hammer, 0, 16, dt)
      const turn = from === up ? up * STEP : (from + (since < 9 && st.rounds > 0 ? u : 1)) * STEP; spun = turn; if (u >= 1) from = up
      swing.setFromAxisAngle(Z, smooth(open) * D.open); spinQ.setFromAxisAngle(Z, turn)
      for (const n of D.parts) if (parts[n]) place(parts[n], n === 'cylinder' || n === 'rod' ? spinQ : null)
      if (push) { v.set(0, 0, push * T.rodBack).applyQuaternion(parts.rod.quaternion); parts.rod.position.add(v) }
      if (parts.hammer) parts.hammer.rotation.x = hammer * T.hammerBack
      if (parts.bell) parts.bell.visible = true
      // --- the loader, in the hand or behind the cylinder
      const L = parts.loader, carried = track && r > track.loader[0][0] && r < track.loader[track.loader.length - 1][0]
      L.visible = !!carried
      if (carried) { sample(track.loader, r, off, 5); v.set(off[0], off[1], -off[2]); L.position.add(v); L.quaternion.multiply(q.setFromAxisAngle(Z, off[4])); L.rotateX(off[3]) }
      // --- rounds and cases
      const R = parts.round, C = parts.case; let nr = 0, nc = 0; const held = carried && !filled
      R.position.set(0, 0, 0); C.position.set(0, 0, 0)
      const put = (mesh, k, a, base, quat, back) => { v.set(Math.sin(a) * D.ring, Math.cos(a) * D.ring, back).applyQuaternion(quat).add(base); mesh.setMatrixAt(k, m.compose(v, quat, SCALE)) }
      w.set(0, D.axis, 0).sub(hinge).applyQuaternion(swing).add(hinge); q.copy(swing).multiply(spinQ)
      for (let i = 0; i < 6; i++) { if (cell[i] === 1) put(R, nr++, i * STEP, w, q, push * T.rodBack); else if (cell[i] === 2) put(C, nc++, i * STEP, w, q, push * T.rodBack) }
      if (held) { const n = Math.min(6, st.rounds + st.spare); nr = 0; for (let i = 0; i < n; i++) put(R, nr++, i * STEP, L.position, L.quaternion, 0) }
      R.count = nr; C.count = nc; R.visible = nr > 0; C.visible = nc > 0; R.instanceMatrix.needsUpdate = C.instanceMatrix.needsUpdate = true
    },
    get debug() { return { up, from, hammer, open, push, spun, cell: [...cell], since } },
  }
}
