// The hands around the sniper's bolt after a shot and at the end of shotgun loading: 12 moments each as the player sees them, and how evenly the wrist moves.   TAG=   writes shots/sprint/bolt<TAG>.jpg
import fs from 'node:fs'
export default async (t) => {
  await t.run((id) => 0)
  const url = await t.run(() => { const g = window.__game, src = g.renderer.domElement, w = 400, h = 225, c = document.createElement('canvas'), x = c.getContext('2d'), V = g.THREE.Vector3, v = g.weapons.view, log = []; c.width = 6 * w; c.height = 4 * h
    const at = (s) => { v.arms[s].group.updateMatrixWorld(true); const b = v.arms[s].hand || v.arms[s].group; return b.getWorldPosition(new V()).applyMatrix4(g.viewCamera.matrixWorldInverse) }
    const film = (row, side, steps, every, name) => { let p = at(side), sp = 0, top = 0, jerk = 0, n = 0; for (let i = 0; i < steps; i++) { if (i % every === 0 && n < 12) { x.drawImage(src, (n % 6) * w, (row + (n / 6 | 0)) * h, w, h); x.fillStyle = '#fff'; x.font = '600 13px sans-serif'; x.fillText(`${name} ${(i / 60).toFixed(2)} s`, (n % 6) * w + 6, (row + (n / 6 | 0)) * h + 16); n++ } g.step(1 / 60, 1 / 60); const q = at(side), d = q.distanceTo(p) * 100; top = Math.max(top, d); jerk = Math.max(jerk, Math.abs(d - sp)); sp = d; p = q } log.push(`${name}: fastest ${top.toFixed(1)} cm per frame, biggest change of speed ${jerk.toFixed(1)}`) }
    const take = (id) => { g.weapons.setLoadout({ primary: id, secondary: 'pistol' }); g.actors.spawn(g.player.actor, { position: new V(-20, 0, 6), yaw: -0.9 }); g.step(1.5, 1 / 60) }
    take('sniper'); g.weapons.ammo.sniper.mag = 5; g.input.set('fire', true); g.step(1 / 60, 1 / 60); g.input.set('fire', false); film(0, 'R', 84, 7, 'sniper')
    take('shotgun'); g.weapons.ammo.shotgun.mag = 5; g.weapons.ammo.shotgun.reserve = 20; g.input.set('reload', true); g.step(1 / 60, 1 / 60); g.input.set('reload', false); for (let i = 0; i < 400 && g.weapons.state.reload?.stage !== 'done'; i++) g.step(1 / 60, 1 / 60)
    film(2, 'L', 30, 2, 'shotgun'); console.log(log.join('\n')); window.__log = log
    return c.toDataURL('image/jpeg', 0.92) })
  console.log((await t.run(() => window.__log)).join('\n'))
  const f = `shots/sprint/bolt${process.env.TAG || ''}.jpg`; fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', f)
}
