// A thrown grenade on the ground, and soldiers with their light guns close by.   node tools/shot.mjs --port 5215 --query "auto=1&manual=1&god=1&seed=7" --script tools/weapons/ground.mjs
export default async ({ run, page }) => {
  const pic = (n) => page.screenshot({ path: `shots/weapons/ground-${n}.png` })
  await run(() => {
    const g = window.__game, V = g.THREE.Vector3, a = g.player.actor; g.weapons.setLoadout({ primary: 'ar', secondary: 'pistol' }); g.actors.spawn(a, { position: new V(-20, 0, 6), yaw: -0.9 }); g.step(1, 1 / 60); g.ai.update = () => {}
    const f = new V(-Math.sin(a.yaw), 0, -Math.cos(a.yaw)); g.weapons.throwGrenade({ owner: a, origin: a.position.clone().add(new V(0, 0.4, 0)).addScaledVector(f, 0.7), velocity: f.clone().multiplyScalar(0.3), fuse: 99 }); g.step(2, 1 / 60)
    const n = g.weapons.live.at(-1).position, e = g.camera.position, d = n.clone().sub(e); window.__look = [Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))]; g.player.yaw = a.yaw = window.__look[0]; g.player.pitch = a.pitch = window.__look[1]; g.camera.fov = 25; g.step(1 / 60, 1 / 60); g.camera.fov = 25; g.camera.updateProjectionMatrix(); g.weapons.view.gun.mesh.visible = false; g.post.render(1 / 60)
  }); await pic('nade')
  const ids = await run(() => {
    const g = window.__game, V = g.THREE.Vector3, a = g.player.actor, f = new V(-Math.sin(-0.9), 0, -Math.cos(-0.9)), r = new V(-f.z, 0, f.x), guns = ['smg', 'shotgun', 'sniper', 'ar']; g.camera.fov = 60
    const l = g.actors.list.filter((x) => x !== a).slice(0, 4); l.forEach((x, i) => { if (x.setWeapon) x.setWeapon(guns[i]); x.weaponId = guns[i]; g.actors.spawn(x, { position: a.position.clone().addScaledVector(f, 4).addScaledVector(r, (i - 1.5) * 1.1), yaw: -0.9 + 1.5 }) }); g.player.yaw = a.yaw = -0.9; g.player.pitch = a.pitch = -0.02; g.step(0.4, 1 / 60); return l.map((x) => x.weaponId)
  }); await pic('soldiers'); console.log('guns', ids.join())
}
