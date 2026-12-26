// OLD: this one does not notice when something stands in front of the soldier, so its numbers can describe a crate. Use spot.mjs for numbers; this is only for pictures of a chosen place.
// Can you see an enemy on snow? A red and a blue soldier side by side at 5, 15 and 40 m, in moonlight, in shadow, by lamps and against dark containers.
// FOES=quay,yard picks places. Pictures: shots/world/foe_<place>_<metres>.png, and foe numbers: how far the soldier's brightness is from what is behind them (0-255).
const PLACES = { quay: [[-14, 0, 15.4], [30, 0, 15]], quayR: [[31, 0, 15.6], [-30, 0, 15]], yard: [[-28, 0, -17.6], [30, 0, -18]], yardR: [[27, 0, -17.6], [-30, 0, -18]], west: [[-24.8, 0, 14], [-24.6, 0, -18]], east: [[23.2, 0, -10.6], [23.4, 0, 15]], north: [[-32, 0, -24], [20, 0, -23.9]], inside: [[-12, 0, 3.4], [12, 0, 1.4]], barge: [[-15.5, 0.9, 24.2], [15, 0.9, 24.2]], tunnel: [[-28.4, 0.14, -21.4], [-14, 0.14, -21.4]],
  // third value: the soldiers stay at the first point, right in front of red wrapping paper, and the viewer moves back
  red: [[-26.7, 0, 10.6], [-14, 0, 14.5], 1], redTree: [[-0.4, 0, 14.0], [-2.6, 0, 19], 1], redTreeLong: [[2.2, 0, 14.0], [22, 0, 25], 1], redYard: [[9.5, 0, -18.3], [16, 0, -16.6], 1],
  // plain containers, and (last value) crouched in front of a big red present
  plainW: [[-27.4, 0, -9], [-10, 0, -8.6], 1], plainE: [[27.3, 0, 10.1], [10, 0, 14.5], 1], plainN: [[19.1, 0, -11.9], [12, 0, -8.8], 1], plainLane: [[-9.5, 0, -16.1], [-16, 0, -17.6], 1], plainN2: [[-10.8, 0, -12.7], [-18, 0, -8.8], 1], present: [[17, 0, 11.7], [15.6, 0, 18.6], 1, 1], present2: [[-10.9, 0, -0.2], [-7, 0, 3], 1, 1] }
export default async ({ page, run, step }) => {
  await step(1); await run(() => { window.__game.uiRoot.style.display = 'none' }); const pick = process.env.FOES?.split(',') || Object.keys(PLACES)
  for (const n of pick) for (const d of [5, 15, 40]) {
    const [a, b, back, low] = PLACES[n]; if (Math.hypot(b[0] - a[0], b[2] - a[2]) < d) continue
    await run(([a, b, d, back, low]) => {
      const g = window.__game, V = g.THREE.Vector3, p = new V(...a), dir = new V(...b).sub(p).setY(0).normalize(); if (back) { p.addScaledVector(dir, d); dir.negate() } const sd = new V(-dir.z, 0, dir.x), q = p.clone().addScaledVector(dir, d), y = Math.atan2(-dir.x, -dir.z)
      g.ai.update = () => {}; g.player.actor.god = true; const foe = g.actors.list.find((x) => x.isBot && x.team === 'red'), pal = g.actors.list.find((x) => x.isBot && x.team === 'blue'); let i = 0
      for (const x of g.actors.list) if (x.isBot && x !== foe && x !== pal) g.actors.spawn(x, { position: new V(-12 + i++ * 1.2, 3.3, -7.2), yaw: 0 })
      const w = d > 20 ? 0.9 : 0.55; g.actors.spawn(foe, { position: q.clone().addScaledVector(sd, w), yaw: y + Math.PI + 0.4 }); g.actors.spawn(pal, { position: q.clone().addScaledVector(sd, -w), yaw: y + Math.PI - 0.4 }); g.actors.spawn(g.player.actor, { position: p, yaw: y }); window.__foe = [foe, pal]
      for (const x of [foe, pal]) x.crouching = !!low
    }, [a, b, d, back, low])
    await step(1.1); const f = `shots/world/foe_${n}_${d}.png`; await page.screenshot({ path: f })
    const r = await run(() => {
      const g = window.__game, src = g.renderer.domElement, W = src.width, H = src.height, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }), out = []
      g.viewScene.visible = false; g.post.render(1 / 60); x.drawImage(src, 0, 0)
      for (const a of window.__foe) { const s = (dy) => { const v = a.position.clone(); v.y += dy; v.project(g.camera); return [(v.x * .5 + .5) * W, (.5 - v.y * .5) * H] }, [px, t] = s(1.55), [, b] = s(0.35), h = b - t, w = Math.max(2, h * .16), lum = (x0, x1) => { x0 = Math.max(0, Math.round(x0)); const D = x.getImageData(x0, Math.max(0, Math.round(t)), Math.max(1, Math.round(x1 - x0)), Math.max(1, Math.round(h))).data; let L = 0, S = 0; for (let i = 0; i < D.length; i += 4) { L += .3 * D[i] + .59 * D[i + 1] + .11 * D[i + 2]; S += Math.max(D[i], D[i + 1], D[i + 2]) - Math.min(D[i], D[i + 1], D[i + 2]) } return [L / D.length * 4, S / D.length * 4].map(Math.round) }
        out.push({ team: a.team, self: lum(px - w, px + w), around: lum(px + h * .45, px + h * .8) }) }
      g.viewScene.visible = true; return out })
    console.log(n, d, r.map((o) => `${o.team} light ${o.self[0]} (behind ${o.around[0]}) colour ${o.self[1]}`).join(' | '))
  }
}
