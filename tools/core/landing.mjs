// How far the view moves in one frame at landing, and whether footsteps fall together with the view's lowest point.
//   node tools/shot.mjs --query "auto=1&manual=1&intro=0" --script tools/core/landing.mjs
export default async ({ run, step }) => {
  await step(0.5)
  console.log(JSON.stringify(await run(() => {
    const g = window.__game, p = g.player, a = p.actor, V = g.THREE.Vector3, f = 1 / 60
    a.protectedUntil = 1e9; g.actors.spawn(a, { position: new V(-26, 0.01, -18), yaw: -Math.PI / 2 }); a.protectedUntil = 1e9
    let land = 0, steps = []; g.events.on('land', (e) => { if (e.actor === a) land = 1 }); g.events.on('footstep', (e) => { if (e.actor === a) steps.push(((p.bob / Math.PI) % 1).toFixed(2)) })
    for (let i = 0; i < 20; i++) g.step(f)
    land = 0; g.input.set('jump', true); g.step(f); g.input.set('jump', false)
    let y = g.camera.position.y, worst = 0, low = 9, before = 0, row = []
    for (let i = 0; i < 90; i++) { const l = land; g.step(f); const d = g.camera.position.y - y; y += d; if (land && row.length < 12) row.push(+(d * 100).toFixed(1)); if (land && !l) before = d; else if (l) { worst = Math.max(worst, Math.abs(d)); low = Math.min(low, y) } }
    steps = []; const n = []
    for (let k = 0; k < 3; k++) { g.input.set('forward', true); for (let i = 0; i < 37; i++) g.step(f); g.input.set('sprint', true); for (let i = 0; i < 41; i++) g.step(f); g.input.set('sprint', false); g.input.set('forward', false); for (let i = 0; i < 15; i++) g.step(f); a.yaw += Math.PI }
    return { cm_per_frame: row.join(' '), landFrame_cm: +(before * 100).toFixed(1), afterLanding_worst_cm: +(worst * 100).toFixed(1), dip_cm: +((1.64 - low) * 100).toFixed(1), stepPhase: steps.join(' ') }
  })))
}
