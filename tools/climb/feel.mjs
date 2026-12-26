// Does ordinary movement still feel exactly as before climbing was added? Plays fixed key presses and compares every frame with a recording.
//   SAVE=1 node tools/shot.mjs --port 5222 --query "only=none&auto=1&manual=1&bots=0&god=1" --script tools/climb/feel.mjs     records (done on 24 December, before any change)
//   node tools/shot.mjs ... the same without SAVE     compares: every position and the camera must be equal to the micrometre
import fs from 'node:fs'
const FILE = 'tools/climb/feel-before.json'
// [name, start x y z yaw, seconds, [[time, action, on], ...]]
const E = -Math.PI / 2, CASES = [
  ['walk and stop', [-28, 0, 21, E], 2, [[0, 'forward', 1], [1.3, 'forward', 0]]],
  ['strafe and back', [0, 0, 18, 0], 2.4, [[0, 'left', 1], [0.8, 'left', 0], [0.8, 'back', 1], [1.6, 'back', 0]]],
  ['sprint and jump', [-28, 0, 21, E], 2.6, [[0, 'forward', 1], [0, 'sprint', 1], [1, 'jump', 1], [1.1, 'jump', 0], [2, 'sprint', 0]]],
  ['slide', [-28, 0, 21, E], 3, [[0, 'forward', 1], [0, 'sprint', 1], [1, 'crouch', 1], [1.1, 'crouch', 0], [2.2, 'jump', 1], [2.3, 'jump', 0]]],
  ['jump on the spot, crouch', [-28, 0, 21, E], 3, [[0.1, 'jump', 1], [0.2, 'jump', 0], [1.4, 'crouch', 1], [1.5, 'crouch', 0], [2.2, 'crouch', 1], [2.3, 'crouch', 0]]],
  ['jump at a high wall', [-28, 0, 21, Math.PI / 2], 2.4, [[0, 'forward', 1], [1, 'jump', 1], [1.1, 'jump', 0]]],
  ['up the ramp and off the platform', [0, 0, 14, 0], 4, [[0, 'forward', 1], [3.4, 'jump', 1], [3.5, 'jump', 0]]],
  ['fall from 7 m', [-24, 7, -17, Math.PI], 2.4, [[0, 'forward', 1], [0.9, 'forward', 0]]],
]
export default async ({ run }) => {
  const got = await run((CASES) => {
    const g = window.__game, a = g.player.actor, V = g.THREE.Vector3, out = {}
    for (const [name, [x, y, z, yaw], secs, keys] of CASES) {
      for (const k of ['forward', 'back', 'left', 'right', 'sprint', 'crouch', 'jump']) g.input.set(k, false)
      g.step(1 / 60); g.actors.spawn(a, { position: new V(x, y, z), yaw }); g.player.bob = g.player.bobAmount = g.player.sprintAmount = g.player.slide = 0
      a.crouching = false; g.step(0.3); const f = []; let k = 0
      for (let i = 0; i < secs * 60; i++) { while (k < keys.length && keys[k][0] <= i / 60 + 1e-6) { g.input.set(keys[k][1], !!keys[k][2]); k++ } g.step(1 / 60); f.push([...a.position.toArray(), ...a.velocity.toArray(), g.camera.position.y, g.camera.fov, a.health, a.grounded ? 1 : 0].map((v) => +v.toFixed(6))) }
      out[name] = f
    }
    return out
  }, CASES)
  if (process.env.SAVE) { fs.writeFileSync(FILE, JSON.stringify(got)); return console.log('saved', FILE) }
  const was = JSON.parse(fs.readFileSync(FILE))
  for (const [name] of CASES) {
    let worst = 0, at = -1; was[name].forEach((f, i) => f.forEach((v, c) => { const d = Math.abs(v - got[name][i][c]); if (d > worst) { worst = d; at = i } }))
    console.log(worst < 2e-6 ? 'PASS' : 'FAIL', name, worst < 2e-6 ? `${was[name].length} frames equal` : `differs by ${worst.toFixed(4)} from ${(at / 60).toFixed(2)} s`)
  }
}
